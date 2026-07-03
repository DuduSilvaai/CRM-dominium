import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

interface ApiResponse {
  success: boolean;
  data?: any;
  error?: { code: string; message: string; details?: any };
  message?: string;
}

function createResponse(body: ApiResponse, status: number = 200): Response {
  return new Response(JSON.stringify({ ...body, timestamp: new Date().toISOString() }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function validateApiKey(authHeader: string | null, supabase: any, requiredPermission: string): Promise<{ valid: boolean; keyId?: string; tenantId?: string; error?: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false, error: 'Missing or invalid Authorization header' };
  }

  const apiKey = authHeader.replace('Bearer ', '');
  
  // Create SHA-256 hash of the API key
  const encoder = new TextEncoder();
  const data = encoder.encode(apiKey);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const keyHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

  const { data: keyData, error } = await supabase
    .from('api_keys')
    .select('id, permissions, is_active, tenant_id')
    .eq('key_hash', keyHash)
    .maybeSingle();

  if (error || !keyData) {
    return { valid: false, error: 'Invalid API key' };
  }

  if (!keyData.is_active) {
    return { valid: false, error: 'API key is inactive' };
  }

  if (!keyData.permissions.includes(requiredPermission)) {
    return { valid: false, error: `API key does not have '${requiredPermission}' permission` };
  }

  // Update last_used_at
  await supabase
    .from('api_keys')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', keyData.id);

  return { valid: true, keyId: keyData.id, tenantId: keyData.tenant_id };
}

function parsePathAndMethod(url: URL, method: string): { resource: string; id?: string; subAction?: string; action: string; pathParts: string[] } {
  const pathParts = url.pathname.split('/').filter(Boolean);
  // Path format: /api/resource or /api/resource/:id or /api/resource/:id/:subAction
  const resource = pathParts[1] || '';
  const id = pathParts[2];
  const subAction = pathParts[3];

  let action = 'list';
  if (subAction) action = subAction;
  else if (method === 'POST') action = 'create';
  else if (method === 'PUT' || method === 'PATCH') action = 'update';
  else if (method === 'DELETE') action = 'delete';
  else if (method === 'GET' && id) action = 'get';

  return { resource, id, subAction, action, pathParts };
}


serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  const url = new URL(req.url);
  const { resource, id, action, pathParts } = parsePathAndMethod(url, req.method);

  console.log(`[API] ${req.method} ${url.pathname} - Resource: ${resource}, ID: ${id}, Action: ${action}`);

  // Determine required permission based on resource
  const permissionMap: Record<string, string> = {
    'leads': 'leads',
    'properties': 'properties',
    'construtoras': 'construtoras',
    'corretores': 'leads',
    'pipelines': 'leads',
    'tags': 'leads',
    'campos-personalizados': 'leads',
  };

  const requiredPermission = permissionMap[resource];
  if (!requiredPermission) {
    return createResponse({
      success: false,
      error: { code: 'INVALID_RESOURCE', message: `Unknown resource: ${resource}` },
    }, 404);
  }

  // Validate API key
  const authResult = await validateApiKey(req.headers.get('Authorization'), supabase, requiredPermission);
  if (!authResult.valid) {
    return createResponse({
      success: false,
      error: { code: 'UNAUTHORIZED', message: authResult.error! },
    }, 401);
  }

  try {
    let body: any = {};
    if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
      try { body = await req.json(); } catch { body = {}; }
    }

    const tenantId = authResult.tenantId;

    if (!tenantId) {
      return createResponse({
        success: false,
        error: { code: 'TENANT_REQUIRED', message: 'API key is not associated with a tenant' },
      }, 403);
    }

    // Route to appropriate handler
    switch (resource) {
      case 'leads':
        return await handleLeads(supabase, action, id, body, url, tenantId, pathParts, req.method);
      case 'properties':
        return await handleProperties(supabase, action, id, body, url, tenantId);
      case 'construtoras':
        return await handleConstrutoras(supabase, action, id, body, url, tenantId);
      case 'corretores':
        return await handleCorretores(supabase, action, id, url, tenantId);
      case 'pipelines':
        return await handlePipelines(supabase, action, id, tenantId);
      case 'tags':
        return await handleTags(supabase, req.method, id, body, tenantId);
      case 'campos-personalizados':
        return await handleCamposPersonalizados(supabase, req.method, id, body, tenantId);
      default:
        return createResponse({
          success: false,
          error: { code: 'INVALID_RESOURCE', message: `Unknown resource: ${resource}` },
        }, 404);
    }

  } catch (error: any) {
    console.error('[API] Error:', error);
    return createResponse({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: error.message || 'Unknown error' },
    }, 500);
  }
});

// LEADS HANDLER
async function handleLeads(supabase: any, action: string, id: string | undefined, body: any, url: URL, tenantId: string, pathParts: string[], method: string): Promise<Response> {
  const tableName = 'leads';

  // Sub-route: /api/leads/by-telefone/{telefone}/campos
  if (id === 'by-telefone' && pathParts[4] === 'campos') {
    const telefone = decodeURIComponent(pathParts[3] || '');
    return await handleLeadCamposByPhone(supabase, method, telefone, body, tenantId);
  }

  // Sub-route: /api/leads/{lead_id}/campos
  if (id && pathParts[3] === 'campos') {
    return await handleLeadCampos(supabase, method, id, body, tenantId);
  }

  // Sub-route: /api/leads/{lead_id}/tags  or  /api/leads/{lead_id}/tags/{tag_id}
  if (id && pathParts[3] === 'tags') {
    return await handleLeadTags(supabase, method, id, pathParts[4], body, tenantId);
  }



  switch (action) {
    case 'list': {
      let query = supabase.from(tableName).select('*').eq('tenant_id', tenantId);
      
      // Apply filters from query params
      const status = url.searchParams.get('status');
      const stage = url.searchParams.get('stage');
      const source = url.searchParams.get('source');
      const assignedTo = url.searchParams.get('assigned_to');
      const limit = parseInt(url.searchParams.get('limit') || '50');
      const offset = parseInt(url.searchParams.get('offset') || '0');
      
      if (status) query = query.eq('status', status);
      if (stage) query = query.eq('stage', stage);
      if (source) query = query.eq('source', source);
      if (assignedTo) query = query.eq('assigned_to', assignedTo);
      
      query = query.order('created_at', { ascending: false }).range(offset, offset + limit - 1);
      
      const { data, error, count } = await query;
      if (error) throw error;
      
      return createResponse({ success: true, data, message: `Found ${data.length} leads` });
    }

    case 'get': {
      const { data, error } = await supabase.from(tableName).select('*').eq('id', id).eq('tenant_id', tenantId).maybeSingle();
      if (error) throw error;
      if (!data) {
        return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Lead not found' } }, 404);
      }
      return createResponse({ success: true, data });
    }

    case 'create': {
      // Validate required fields
      if (!body.name || !body.phone) {
        return createResponse({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Fields "name" and "phone" are required' },
        }, 400);
      }

      // Check for duplicate lead by normalized phone within tenant
      const normalizedPhone = body.phone.replace(/\D/g, '');
      const dupQuery = supabase
        .from(tableName)
        .select('id')
        .eq('phone_normalized', normalizedPhone)
        .eq('tenant_id', tenantId);
      const { data: existingLead } = await dupQuery.maybeSingle();

      if (existingLead) {
        return createResponse({
          success: false,
          error: { 
            code: 'DUPLICATE_LEAD', 
            message: 'A lead with this phone number already exists',
            details: { existing_lead_id: existingLead.id }
          },
        }, 409);
      }

      // Validate/normalize pipeline_id + stage_id if provided
      let createPipelineId: string | null = body.pipeline_id || null;
      let createStageId: string | null = body.stage_id || null;
      let createStageName: string | null = body.stage || null;
      if (createStageId) {
        const { data: stage } = await supabase
          .from('pipeline_stages')
          .select('id, pipeline_id, name')
          .eq('id', createStageId)
          .eq('tenant_id', tenantId)
          .maybeSingle();
        if (!stage) {
          return createResponse({ success: false, error: { code: 'INVALID_STAGE', message: 'stage_id not found in tenant' } }, 400);
        }
        if (createPipelineId && stage.pipeline_id !== createPipelineId) {
          return createResponse({ success: false, error: { code: 'STAGE_PIPELINE_MISMATCH', message: 'stage_id does not belong to pipeline_id' } }, 400);
        }
        createPipelineId = stage.pipeline_id;
        createStageName = stage.name;
      }

      const insertData = {
        name: body.name,
        phone: body.phone,
        email: body.email || null,
        source: body.source || 'api',
        stage: createStageName || 'novo',
        status: body.status || 'active',
        interest: body.interest || null,
        property_type: body.property_type || null,
        price_range: body.price_range || null,
        property_id: body.property_id || null,
        assigned_to: body.assigned_to || null,
        deal_value: body.deal_value || null,
        pipeline_id: createPipelineId,
        stage_id: createStageId,
        tenant_id: tenantId,
      };

      const { data, error } = await supabase.from(tableName).insert(insertData).select().maybeSingle();

      if (error) {
        // Handle unique constraint violation
        if (error.code === '23505') {
          return createResponse({
            success: false,
            error: { code: 'DUPLICATE_LEAD', message: 'A lead with this phone number already exists' },
          }, 409);
        }
        throw error;
      }

      // Log activity
      await supabase.from('activity_log').insert({
        lead_id: data.id,
        action: 'lead_created',
        description: `Lead criado via API: ${data.name}`,
        tenant_id: tenantId,
      });

      return createResponse({ success: true, data, message: 'Lead created successfully' }, 201);
    }

    case 'update': {
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Lead ID is required' } }, 400);
      }

      const updateData: any = {};
      const allowedFields = ['name', 'phone', 'email', 'source', 'stage', 'status', 'interest', 'property_type', 'price_range', 'property_id', 'assigned_to', 'deal_value', 'closed_at', 'pipeline_id', 'stage_id'];

      for (const field of allowedFields) {
        if (body[field] !== undefined) {
          updateData[field] = body[field];
        }
      }

      // If pipeline_id/stage_id provided, validate and sync stage name
      if (updateData.pipeline_id !== undefined || updateData.stage_id !== undefined) {
        const { data: existing, error: existingErr } = await supabase
          .from(tableName)
          .select('id, pipeline_id, stage_id')
          .eq('id', id)
          .eq('tenant_id', tenantId)
          .maybeSingle();
        if (existingErr) throw existingErr;
        if (!existing) {
          return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Lead not found' } }, 404);
        }

        if (updateData.stage_id) {
          const { data: stage } = await supabase
            .from('pipeline_stages')
            .select('id, pipeline_id, name')
            .eq('id', updateData.stage_id)
            .eq('tenant_id', tenantId)
            .maybeSingle();
          if (!stage) {
            return createResponse({ success: false, error: { code: 'INVALID_STAGE', message: 'stage_id not found in tenant' } }, 400);
          }
          const targetPipeline = updateData.pipeline_id ?? existing.pipeline_id;
          if (targetPipeline && stage.pipeline_id !== targetPipeline) {
            return createResponse({ success: false, error: { code: 'STAGE_PIPELINE_MISMATCH', message: 'stage_id does not belong to pipeline_id' } }, 400);
          }
          updateData.pipeline_id = stage.pipeline_id;
          updateData.stage = stage.name;
        }
        updateData.last_interaction = new Date().toISOString();
      }

      if (Object.keys(updateData).length === 0) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'No updatable fields provided' } }, 400);
      }

      const { data, error } = await supabase.from(tableName).update(updateData).eq('id', id).eq('tenant_id', tenantId).select().maybeSingle();
      if (error) throw error;
      if (!data) {
        return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Lead not found' } }, 404);
      }

      // Log activity
      await supabase.from('activity_log').insert({
        lead_id: id,
        action: 'lead_updated',
        description: `Lead atualizado via API`,
        tenant_id: tenantId,
      });

      return createResponse({ success: true, data, message: 'Lead updated successfully' });
    }


    case 'delete': {
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Lead ID is required' } }, 400);
      }

      const { error } = await supabase.from(tableName).delete().eq('id', id).eq('tenant_id', tenantId);
      if (error) throw error;

      return createResponse({ success: true, message: 'Lead deleted successfully' });
    }

    case 'pipeline': {
      if (req_methodGuard(action)) {/* noop */}
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Lead ID is required' } }, 400);
      }
      const { pipeline_id, stage_id } = body || {};
      if (!pipeline_id || !stage_id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'pipeline_id and stage_id are required' } }, 400);
      }
      // Validate stage belongs to pipeline and tenant
      const { data: stage, error: stageErr } = await supabase
        .from('pipeline_stages')
        .select('id, pipeline_id, tenant_id, name')
        .eq('id', stage_id)
        .eq('tenant_id', tenantId)
        .maybeSingle();
      if (stageErr || !stage) {
        return createResponse({ success: false, error: { code: 'INVALID_STAGE', message: 'Stage not found in tenant' } }, 400);
      }
      if (stage.pipeline_id !== pipeline_id) {
        return createResponse({ success: false, error: { code: 'STAGE_PIPELINE_MISMATCH', message: 'Stage does not belong to the given pipeline' } }, 400);
      }
      const { data, error } = await supabase
        .from(tableName)
        .update({ pipeline_id, stage_id, stage: stage.name, last_interaction: new Date().toISOString() })
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .select()
        .single();
      if (error) throw error;
      await supabase.from('activity_log').insert({
        lead_id: id,
        action: 'lead_pipeline_changed',
        description: `Lead movido para outro funil via API`,
        tenant_id: tenantId,
      });
      return createResponse({ success: true, data, message: 'Lead moved to new pipeline' });
    }

    default:
      return createResponse({ success: false, error: { code: 'INVALID_ACTION', message: 'Invalid action' } }, 400);
  }
}

function req_methodGuard(_a: string) { return false; }

// PIPELINES HANDLER
async function handlePipelines(supabase: any, action: string, id: string | undefined, tenantId: string): Promise<Response> {
  switch (action) {
    case 'list': {
      const { data: pipelines, error } = await supabase
        .from('pipelines')
        .select('id, name, sort_order, is_main, created_at')
        .eq('tenant_id', tenantId)
        .order('is_main', { ascending: false })
        .order('sort_order', { ascending: true });
      if (error) throw error;

      const ids = (pipelines || []).map((p: any) => p.id);
      const { data: stages } = ids.length
        ? await supabase
            .from('pipeline_stages')
            .select('id, pipeline_id, name, color, sort_order, is_won, is_lost')
            .in('pipeline_id', ids)
            .order('sort_order', { ascending: true })
        : { data: [] as any[] };
      const byPipeline = new Map<string, any[]>();
      for (const s of stages || []) {
        if (!byPipeline.has(s.pipeline_id)) byPipeline.set(s.pipeline_id, []);
        byPipeline.get(s.pipeline_id)!.push(s);
      }
      const result = (pipelines || []).map((p: any) => ({ ...p, stages: byPipeline.get(p.id) || [] }));
      return createResponse({ success: true, data: result });
    }
    case 'get': {
      if (!id) return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Pipeline ID required' } }, 400);
      const { data: p, error } = await supabase
        .from('pipelines')
        .select('id, name, sort_order, is_main, created_at')
        .eq('id', id).eq('tenant_id', tenantId).maybeSingle();
      if (error) throw error;
      if (!p) return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Pipeline not found' } }, 404);
      const { data: stages } = await supabase
        .from('pipeline_stages')
        .select('id, pipeline_id, name, color, sort_order, is_won, is_lost')
        .eq('pipeline_id', id)
        .order('sort_order', { ascending: true });
      return createResponse({ success: true, data: { ...p, stages: stages || [] } });
    }
    default:
      return createResponse({ success: false, error: { code: 'INVALID_ACTION', message: 'Invalid action' } }, 400);
  }
}

// PROPERTIES HANDLER
async function handleProperties(supabase: any, action: string, id: string | undefined, body: any, url: URL, tenantId: string): Promise<Response> {
  const tableName = 'empreendimentos';

  switch (action) {
    case 'list': {
      let query = supabase.from(tableName).select('*').eq('tenant_id', tenantId);
      
      const type = url.searchParams.get('type');
      const city = url.searchParams.get('city');
      const status = url.searchParams.get('status');
      const limit = parseInt(url.searchParams.get('limit') || '50');
      const offset = parseInt(url.searchParams.get('offset') || '0');
      
      if (type) query = query.eq('type', type);
      if (city) query = query.ilike('city', `%${city}%`);
      if (status) query = query.eq('status', status);
      
      query = query.order('created_at', { ascending: false }).range(offset, offset + limit - 1);
      
      const { data, error } = await query;
      if (error) throw error;
      
      return createResponse({ success: true, data, message: `Found ${data.length} properties` });
    }

    case 'get': {
      const { data, error } = await supabase.from(tableName).select('*').eq('id', id).eq('tenant_id', tenantId).maybeSingle();
      if (error) throw error;
      if (!data) {
        return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Property not found' } }, 404);
      }
      return createResponse({ success: true, data });
    }

    case 'create': {
      if (!body.name || !body.type) {
        return createResponse({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Fields "name" and "type" are required' },
        }, 400);
      }

      const insertData = {
        name: body.name,
        type: body.type,
        title: body.title || body.name,
        description: body.description || null,
        price: body.price || null,
        area: body.area || null,
        bedrooms: body.bedrooms || null,
        bathrooms: body.bathrooms || null,
        parking_spaces: body.parking_spaces || null,
        construction_year: body.construction_year || null,
        condo_fee: body.condo_fee || null,
        iptu: body.iptu || null,
        address: body.address || null,
        neighborhood: body.neighborhood || null,
        city: body.city || null,
        state: body.state || null,
        postal_code: body.postal_code || null,
        latitude: body.latitude || null,
        longitude: body.longitude || null,
        status: body.status || 'disponivel',
        responsible_agent: body.responsible_agent || null,
        construtora_id: body.construtora_id || null,
        construction_company: body.construction_company || null,
        photos: body.photos || [],
        media_urls: body.media_urls || [],
        tenant_id: tenantId,
      };

      const { data, error } = await supabase.from(tableName).insert(insertData).select().single();
      if (error) throw error;

      return createResponse({ success: true, data, message: 'Property created successfully' }, 201);
    }

    case 'update': {
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Property ID is required' } }, 400);
      }

      const allowedFields = ['name', 'type', 'title', 'description', 'price', 'area', 'bedrooms', 'bathrooms', 'parking_spaces', 'construction_year', 'condo_fee', 'iptu', 'address', 'neighborhood', 'city', 'state', 'postal_code', 'latitude', 'longitude', 'status', 'responsible_agent', 'construtora_id', 'construction_company', 'photos', 'media_urls'];
      
      const updateData: any = {};
      for (const field of allowedFields) {
        if (body[field] !== undefined) {
          updateData[field] = body[field];
        }
      }

      const { data, error } = await supabase.from(tableName).update(updateData).eq('id', id).eq('tenant_id', tenantId).select().single();
      if (error) throw error;

      return createResponse({ success: true, data, message: 'Property updated successfully' });
    }

    case 'delete': {
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Property ID is required' } }, 400);
      }

      const { error } = await supabase.from(tableName).delete().eq('id', id).eq('tenant_id', tenantId);
      if (error) throw error;

      return createResponse({ success: true, message: 'Property deleted successfully' });
    }

    default:
      return createResponse({ success: false, error: { code: 'INVALID_ACTION', message: 'Invalid action' } }, 400);
  }
}

// CONSTRUTORAS HANDLER
async function handleConstrutoras(supabase: any, action: string, id: string | undefined, body: any, url: URL, tenantId: string): Promise<Response> {
  const tableName = 'construtoras';

  switch (action) {
    case 'list': {
      let query = supabase.from(tableName).select('*').eq('tenant_id', tenantId);
      
      const limit = parseInt(url.searchParams.get('limit') || '50');
      const offset = parseInt(url.searchParams.get('offset') || '0');
      
      query = query.order('created_at', { ascending: false }).range(offset, offset + limit - 1);
      
      const { data, error } = await query;
      if (error) throw error;
      
      return createResponse({ success: true, data, message: `Found ${data.length} construtoras` });
    }

    case 'get': {
      const { data, error } = await supabase.from(tableName).select('*').eq('id', id).eq('tenant_id', tenantId).maybeSingle();
      if (error) throw error;
      if (!data) {
        return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Construtora not found' } }, 404);
      }
      return createResponse({ success: true, data });
    }

    case 'create': {
      if (!body.nome) {
        return createResponse({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Field "nome" is required' },
        }, 400);
      }

      const insertData = {
        nome: body.nome,
        cnpj: body.cnpj || null,
        telefone: body.telefone || null,
        email: body.email || null,
        website: body.website || null,
        endereco: body.endereco || null,
        bairro: body.bairro || null,
        cidade: body.cidade || null,
        estado: body.estado || null,
        logo_url: body.logo_url || null,
        observacoes: body.observacoes || null,
        responsavel_nome: body.responsavel_nome || null,
        responsavel_telefone: body.responsavel_telefone || null,
        tenant_id: tenantId,
      };

      const { data, error } = await supabase.from(tableName).insert(insertData).select().single();
      if (error) throw error;

      return createResponse({ success: true, data, message: 'Construtora created successfully' }, 201);
    }

    case 'update': {
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Construtora ID is required' } }, 400);
      }

      const allowedFields = ['nome', 'cnpj', 'telefone', 'email', 'website', 'endereco', 'bairro', 'cidade', 'estado', 'logo_url', 'observacoes', 'responsavel_nome', 'responsavel_telefone'];
      
      const updateData: any = {};
      for (const field of allowedFields) {
        if (body[field] !== undefined) {
          updateData[field] = body[field];
        }
      }

      const { data, error } = await supabase.from(tableName).update(updateData).eq('id', id).eq('tenant_id', tenantId).select().single();
      if (error) throw error;

      return createResponse({ success: true, data, message: 'Construtora updated successfully' });
    }

    case 'delete': {
      if (!id) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Construtora ID is required' } }, 400);
      }

      const { error } = await supabase.from(tableName).delete().eq('id', id).eq('tenant_id', tenantId);
      if (error) throw error;

      return createResponse({ success: true, message: 'Construtora deleted successfully' });
    }

    default:
      return createResponse({ success: false, error: { code: 'INVALID_ACTION', message: 'Invalid action' } }, 400);
  }
}

// Platform admin emails to exclude from API results
const PLATFORM_ADMIN_EMAILS = ['joao.deus@itec.edu.br', 'joao.aalves0407@gmail.com'];

// CORRETORES HANDLER (read-only)
async function handleCorretores(supabase: any, action: string, id: string | undefined, url: URL, tenantId: string): Promise<Response> {
  switch (action) {
    case 'list': {
      const limit = parseInt(url.searchParams.get('limit') || '50');
      const offset = parseInt(url.searchParams.get('offset') || '0');
      const role = url.searchParams.get('role');

      // Get tenant members with their roles
      const { data: members, error: membersError } = await supabase
        .from('tenant_members')
        .select('user_id, role')
        .eq('tenant_id', tenantId)
        .eq('is_active', true);

      if (membersError) throw membersError;
      if (!members || members.length === 0) {
        return createResponse({ success: true, data: [], message: 'Found 0 corretores' });
      }

      // Build a map of user_id -> tenant role
      const roleMap: Record<string, string> = {};
      for (const m of members) {
        roleMap[m.user_id] = m.role;
      }

      const memberIds = members.map((m: any) => m.user_id);

      // Fetch profiles for these members
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, avatar_url')
        .eq('is_approved', true)
        .in('id', memberIds)
        .order('full_name', { ascending: true })
        .range(offset, offset + limit - 1);

      if (error) throw error;

      // Map to response format, using tenant role, filtering platform admins
      let corretores = (data || [])
        .filter((c: any) => !PLATFORM_ADMIN_EMAILS.includes(c.email?.toLowerCase()))
        .map((c: any) => ({
          id: c.id,
          name: c.full_name,
          email: c.email,
          phone: c.phone,
          avatar_url: c.avatar_url,
          role: roleMap[c.id] || 'corretor',
        }));

      // Filter by role if specified
      if (role) {
        corretores = corretores.filter((c: any) => c.role === role);
      }

      return createResponse({ 
        success: true, 
        data: corretores, 
        message: `Found ${corretores.length} corretores` 
      });
    }

    case 'get': {
      if (!id) {
        return createResponse({ 
          success: false, 
          error: { code: 'VALIDATION_ERROR', message: 'Corretor ID is required' } 
        }, 400);
      }

      // Verify the user belongs to this tenant and get their role
      const { data: member } = await supabase
        .from('tenant_members')
        .select('user_id, role')
        .eq('tenant_id', tenantId)
        .eq('user_id', id)
        .eq('is_active', true)
        .maybeSingle();

      if (!member) {
        return createResponse({ 
          success: false, 
          error: { code: 'NOT_FOUND', message: 'Corretor not found' } 
        }, 404);
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, avatar_url')
        .eq('id', id)
        .eq('is_approved', true)
        .maybeSingle();

      if (error) throw error;
      if (!data || PLATFORM_ADMIN_EMAILS.includes(data.email?.toLowerCase())) {
        return createResponse({ 
          success: false, 
          error: { code: 'NOT_FOUND', message: 'Corretor not found' } 
        }, 404);
      }

      return createResponse({ 
        success: true, 
        data: {
          id: data.id,
          name: data.full_name,
          email: data.email,
          phone: data.phone,
          avatar_url: data.avatar_url,
          role: member.role || 'corretor',
        }
      });
    }

    default:
      return createResponse({ 
        success: false, 
        error: { code: 'METHOD_NOT_ALLOWED', message: 'Only GET method is allowed for corretores' } 
      }, 405);
  }
}

// ===================== CAMPOS PERSONALIZADOS =====================

function slugify(s: string): string {
  return String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

const VALID_TIPOS = ['texto','textarea','numero','data','booleano','selecao'];

async function handleCamposPersonalizados(supabase: any, method: string, chaveParam: string | undefined, body: any, tenantId: string): Promise<Response> {
  if (method === 'GET') {
    const { data, error } = await supabase
      .from('campos_personalizados')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('ordem', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw error;
    return createResponse({ success: true, data });
  }

  if (method === 'POST') {
    const chave = slugify(body.chave || body.rotulo || '');
    if (!chave || !body.rotulo) {
      return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: '"chave" (ou "rotulo") e "rotulo" são obrigatórios' } }, 400);
    }
    const tipo = body.tipo || 'texto';
    if (!VALID_TIPOS.includes(tipo)) {
      return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: `tipo inválido. Use: ${VALID_TIPOS.join(', ')}` } }, 400);
    }

    // idempotent: return existing if same chave
    const { data: existing } = await supabase
      .from('campos_personalizados')
      .select('*').eq('tenant_id', tenantId).eq('chave', chave).maybeSingle();
    if (existing) {
      return createResponse({ success: true, data: existing, message: 'Campo já existe' });
    }

    const insertData = {
      tenant_id: tenantId,
      chave,
      rotulo: body.rotulo,
      tipo,
      opcoes: body.opcoes ?? null,
      ordem: typeof body.ordem === 'number' ? body.ordem : 0,
      ativo: body.ativo === false ? false : true,
    };
    const { data, error } = await supabase.from('campos_personalizados').insert(insertData).select().single();
    if (error) throw error;
    return createResponse({ success: true, data }, 201);
  }

  if (method === 'PUT' || method === 'PATCH') {
    if (!chaveParam) return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'chave é obrigatória' } }, 400);
    const update: any = {};
    if (body.rotulo !== undefined) update.rotulo = body.rotulo;
    if (body.tipo !== undefined) {
      if (!VALID_TIPOS.includes(body.tipo)) {
        return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'tipo inválido' } }, 400);
      }
      update.tipo = body.tipo;
    }
    if (body.opcoes !== undefined) update.opcoes = body.opcoes;
    if (body.ordem !== undefined) update.ordem = body.ordem;
    if (body.ativo !== undefined) update.ativo = body.ativo;

    const { data, error } = await supabase
      .from('campos_personalizados')
      .update(update)
      .eq('tenant_id', tenantId)
      .eq('chave', chaveParam)
      .select().maybeSingle();
    if (error) throw error;
    if (!data) return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Campo não encontrado' } }, 404);
    return createResponse({ success: true, data });
  }

  if (method === 'DELETE') {
    if (!chaveParam) return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'chave é obrigatória' } }, 400);
    const { data, error } = await supabase
      .from('campos_personalizados')
      .update({ ativo: false })
      .eq('tenant_id', tenantId)
      .eq('chave', chaveParam)
      .select().maybeSingle();
    if (error) throw error;
    if (!data) return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Campo não encontrado' } }, 404);
    return createResponse({ success: true, data, message: 'Campo desativado' });
  }

  return createResponse({ success: false, error: { code: 'METHOD_NOT_ALLOWED', message: method } }, 405);
}

async function ensureCamposExist(supabase: any, tenantId: string, chaves: string[]): Promise<void> {
  if (!chaves.length) return;
  const { data: existing } = await supabase
    .from('campos_personalizados')
    .select('chave')
    .eq('tenant_id', tenantId)
    .in('chave', chaves);
  const existingSet = new Set((existing || []).map((r: any) => r.chave));
  const missing = chaves.filter(c => !existingSet.has(c));
  if (missing.length) {
    const rows = missing.map((c, i) => ({
      tenant_id: tenantId,
      chave: c,
      rotulo: c.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
      tipo: 'texto',
      ordem: 1000 + i,
      ativo: true,
    }));
    await supabase.from('campos_personalizados').insert(rows);
  }
}

async function upsertLeadCampos(supabase: any, tenantId: string, leadId: string, valores: Record<string, any>): Promise<Record<string, string | null>> {
  const entries = Object.entries(valores || {}).map(([k, v]) => [slugify(k), v] as [string, any]).filter(([k]) => !!k);
  if (!entries.length) return {};

  await ensureCamposExist(supabase, tenantId, entries.map(([k]) => k));

  const rows = entries.map(([chave, valor]) => ({
    tenant_id: tenantId,
    lead_id: leadId,
    campo_chave: chave,
    valor: valor === null || valor === undefined ? null : String(valor),
    updated_at: new Date().toISOString(),
  }));

  const { error } = await supabase
    .from('valores_campos_personalizados')
    .upsert(rows, { onConflict: 'lead_id,campo_chave' });
  if (error) throw error;

  const { data: all } = await supabase
    .from('valores_campos_personalizados')
    .select('campo_chave, valor')
    .eq('lead_id', leadId)
    .eq('tenant_id', tenantId);
  const out: Record<string, string | null> = {};
  for (const r of all || []) out[r.campo_chave] = r.valor;
  return out;
}

async function handleLeadCampos(supabase: any, method: string, leadId: string, body: any, tenantId: string): Promise<Response> {
  // Validate lead belongs to tenant
  const { data: lead } = await supabase.from('leads').select('id').eq('id', leadId).eq('tenant_id', tenantId).maybeSingle();
  if (!lead) return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Lead não encontrado' } }, 404);

  if (method === 'GET') {
    const { data } = await supabase
      .from('valores_campos_personalizados')
      .select('campo_chave, valor')
      .eq('lead_id', leadId)
      .eq('tenant_id', tenantId);
    const out: Record<string, string | null> = {};
    for (const r of data || []) out[r.campo_chave] = r.valor;
    return createResponse({ success: true, data: out });
  }

  if (method === 'PUT' || method === 'PATCH') {
    const out = await upsertLeadCampos(supabase, tenantId, leadId, body || {});
    return createResponse({ success: true, data: out, message: 'Campos atualizados' });
  }

  return createResponse({ success: false, error: { code: 'METHOD_NOT_ALLOWED', message: method } }, 405);
}

async function handleLeadCamposByPhone(supabase: any, method: string, telefone: string, body: any, tenantId: string): Promise<Response> {
  if (method !== 'PUT' && method !== 'PATCH') {
    return createResponse({ success: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Use PUT' } }, 405);
  }
  const normalized = String(telefone || '').replace(/\D/g, '');
  if (!normalized) {
    return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Telefone inválido' } }, 400);
  }

  let { data: lead } = await supabase
    .from('leads')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('phone_normalized', normalized)
    .maybeSingle();

  let created = false;
  if (!lead) {
    const ins = await supabase.from('leads').insert({
      tenant_id: tenantId,
      name: telefone,
      phone: telefone,
      source: 'api',
      stage: 'novo',
      status: 'active',
    }).select('id').single();
    if (ins.error) throw ins.error;
    lead = ins.data;
    created = true;
    await supabase.from('activity_log').insert({
      lead_id: lead.id,
      action: 'lead_created',
      description: 'Lead criado via API (by-telefone)',
      tenant_id: tenantId,
    });
  }

  const campos = await upsertLeadCampos(supabase, tenantId, lead.id, body || {});
  return createResponse({ success: true, data: { lead_id: lead.id, created, campos } }, created ? 201 : 200);
}


// TAGS HANDLER  -  /api/tags
async function handleTags(supabase: any, method: string, id: string | undefined, body: any, tenantId: string): Promise<Response> {
  if (method === 'GET' && !id) {
    const { data, error } = await supabase
      .from('lead_tags')
      .select('id, name, color, created_at')
      .eq('tenant_id', tenantId)
      .order('name', { ascending: true });
    if (error) throw error;
    return createResponse({ success: true, data: data || [] });
  }

  if (method === 'POST' && !id) {
    const name = (body?.name || '').toString().trim();
    const color = (body?.color || '#3b82f6').toString();
    if (!name) {
      return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'name is required' } }, 400);
    }
    const { data, error } = await supabase
      .from('lead_tags')
      .insert({ tenant_id: tenantId, name, color })
      .select('id, name, color, created_at')
      .maybeSingle();
    if (error) {
      if (error.code === '23505') {
        return createResponse({ success: false, error: { code: 'DUPLICATE_TAG', message: 'Tag with this name already exists' } }, 409);
      }
      throw error;
    }
    return createResponse({ success: true, data, message: 'Tag created' }, 201);
  }

  if (method === 'DELETE' && id) {
    const { error } = await supabase.from('lead_tags').delete().eq('id', id).eq('tenant_id', tenantId);
    if (error) throw error;
    return createResponse({ success: true, message: 'Tag deleted' });
  }

  return createResponse({ success: false, error: { code: 'INVALID_ACTION', message: 'Invalid method/path for tags' } }, 400);
}

// LEAD TAGS HANDLER  -  /api/leads/{lead_id}/tags
async function handleLeadTags(supabase: any, method: string, leadId: string, tagId: string | undefined, body: any, tenantId: string): Promise<Response> {
  // Validate lead belongs to tenant
  const { data: lead } = await supabase
    .from('leads').select('id').eq('id', leadId).eq('tenant_id', tenantId).maybeSingle();
  if (!lead) {
    return createResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Lead not found' } }, 404);
  }

  if (method === 'GET') {
    const { data, error } = await supabase
      .from('lead_tag_assignments')
      .select('tag:lead_tags!inner(id, name, color)')
      .eq('lead_id', leadId)
      .eq('tenant_id', tenantId);
    if (error) throw error;
    const tags = (data || []).map((r: any) => r.tag);
    return createResponse({ success: true, data: tags });
  }

  if (method === 'POST') {
    const tag_id = (body?.tag_id || '').toString();
    if (!tag_id) {
      return createResponse({ success: false, error: { code: 'VALIDATION_ERROR', message: 'tag_id is required' } }, 400);
    }
    // Validate tag belongs to tenant
    const { data: tag } = await supabase
      .from('lead_tags').select('id').eq('id', tag_id).eq('tenant_id', tenantId).maybeSingle();
    if (!tag) {
      return createResponse({ success: false, error: { code: 'INVALID_TAG', message: 'tag_id not found in tenant' } }, 400);
    }
    const { error } = await supabase
      .from('lead_tag_assignments')
      .insert({ lead_id: leadId, tag_id, tenant_id: tenantId });
    if (error && error.code !== '23505') throw error;
    return createResponse({ success: true, message: 'Tag applied' }, 201);
  }

  if (method === 'DELETE' && tagId) {
    const { error } = await supabase
      .from('lead_tag_assignments')
      .delete()
      .eq('lead_id', leadId)
      .eq('tag_id', tagId)
      .eq('tenant_id', tenantId);
    if (error) throw error;
    return createResponse({ success: true, message: 'Tag removed from lead' });
  }

  return createResponse({ success: false, error: { code: 'INVALID_ACTION', message: 'Invalid method/path for lead tags' } }, 400);
}
