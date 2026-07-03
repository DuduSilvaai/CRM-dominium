import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

interface WebhookPayload {
  event: string;
  lead_id?: string;
  data: Record<string, any>;
}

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

async function validateApiKey(authHeader: string | null, supabase: any): Promise<{ valid: boolean; keyId?: string; tenantId?: string; error?: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false, error: 'Missing or invalid Authorization header' };
  }

  const apiKey = authHeader.replace('Bearer ', '');
  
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

  if (!keyData.permissions.includes('webhooks')) {
    return { valid: false, error: 'API key does not have webhook permission' };
  }

  await supabase
    .from('api_keys')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', keyData.id);

  return { valid: true, keyId: keyData.id, tenantId: keyData.tenant_id };
}

async function logWebhook(supabase: any, apiKeyId: string, tenantId: string | undefined, eventType: string, payload: any, status: string, errorMessage?: string, responseData?: any) {
  await supabase.from('webhook_logs').insert({
    api_key_id: apiKeyId,
    event_type: eventType,
    payload,
    status,
    error_message: errorMessage,
    response_data: responseData,
    tenant_id: tenantId || null,
  });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return createResponse({
      success: false,
      error: { code: 'METHOD_NOT_ALLOWED', message: 'Only POST method is allowed' },
    }, 405);
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);
  const url = new URL(req.url);
  const pathParts = url.pathname.split('/').filter(Boolean);
  const eventType = pathParts[1] || '';

  console.log(`[Webhook] Received event: ${eventType}`);

  // Validate API key
  const authResult = await validateApiKey(req.headers.get('Authorization'), supabase);
  if (!authResult.valid) {
    return createResponse({
      success: false,
      error: { code: 'UNAUTHORIZED', message: authResult.error! },
    }, 401);
  }

  try {
    const payload: WebhookPayload = await req.json();
    console.log(`[Webhook] Payload:`, JSON.stringify(payload));

    let result: any;
    const tenantId = authResult.tenantId;

    switch (eventType) {
      case 'lead-processed':
        result = await handleLeadProcessed(supabase, payload, tenantId);
        break;
      case 'lead-qualified':
        result = await handleLeadQualified(supabase, payload, tenantId);
        break;
      case 'lead-contacted':
        result = await handleLeadContacted(supabase, payload, tenantId);
        break;
      case 'lead-status':
        result = await handleLeadStatus(supabase, payload, tenantId);
        break;
      case 'conversation':
        result = await handleConversation(supabase, payload, tenantId);
        break;
      default:
        await logWebhook(supabase, authResult.keyId!, tenantId, eventType, payload, 'error', 'Unknown event type');
        return createResponse({
          success: false,
          error: { code: 'INVALID_EVENT', message: `Unknown event type: ${eventType}` },
        }, 400);
    }

    await logWebhook(supabase, authResult.keyId!, tenantId, eventType, payload, 'success', undefined, result);

    return createResponse({
      success: true,
      data: result,
      message: `Webhook ${eventType} processed successfully`,
    });

  } catch (error: any) {
    console.error('[Webhook] Error:', error);
    
    if (authResult.keyId) {
      await logWebhook(supabase, authResult.keyId, authResult.tenantId, eventType, {}, 'error', error.message || 'Unknown error');
    }

    return createResponse({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: error.message || 'Unknown error' },
    }, 500);
  }
});

// Handle lead-processed webhook
async function handleLeadProcessed(supabase: any, payload: WebhookPayload, tenantId?: string) {
  const { lead_id, data } = payload;
  if (!lead_id) throw new Error('lead_id is required');
  if (data.next_stage) {
    await supabase.from('leads').update({ stage: data.next_stage, last_interaction: new Date().toISOString() }).eq('id', lead_id);
  }
  await supabase.from('activity_log').insert({
    lead_id, action: 'lead_processed',
    description: data.notes || `Lead processado externamente: ${data.result || 'processed'}`,
    tenant_id: tenantId || null,
  });
  return { lead_id, processed: true };
}

// Handle lead-qualified webhook
async function handleLeadQualified(supabase: any, payload: WebhookPayload, tenantId?: string) {
  const { lead_id, data } = payload;
  if (!lead_id) throw new Error('lead_id is required');
  const updateData: any = { last_interaction: new Date().toISOString() };
  if (data.new_stage) updateData.stage = data.new_stage;
  await supabase.from('leads').update(updateData).eq('id', lead_id);
  await supabase.from('activity_log').insert({
    lead_id, action: 'lead_qualified',
    description: data.notes || `Lead qualificado via automação. Score: ${data.qualification_score || 'N/A'}`,
    tenant_id: tenantId || null,
  });
  return { lead_id, qualified: true, new_stage: data.new_stage };
}

async function handleLeadContacted(supabase: any, payload: WebhookPayload, tenantId?: string) {
  const { lead_id, data } = payload;
  if (!lead_id) throw new Error('lead_id is required');
  await supabase.from('leads').update({ last_interaction: new Date().toISOString() }).eq('id', lead_id);
  await supabase.from('activity_log').insert({
    lead_id, action: 'lead_contacted',
    description: data.notes || `Contato realizado via ${data.contact_type || 'automação'}: ${data.contact_result || 'success'}`,
    tenant_id: tenantId || null,
  });
  if (data.message_sent) {
    await supabase.from('conversations').insert({
      lead_id, message: data.message_sent, sender_type: 'agent',
      whatsapp_message_id: data.external_message_id || null,
      tenant_id: tenantId || null,
    });
  }
  return { lead_id, contacted: true };
}

async function handleLeadStatus(supabase: any, payload: WebhookPayload, tenantId?: string) {
  const { lead_id, data } = payload;
  if (!lead_id) throw new Error('lead_id is required');
  if (!data.status || !['active', 'won', 'lost'].includes(data.status)) throw new Error('Valid status (active, won, lost) is required');
  const updateData: any = { status: data.status, last_interaction: new Date().toISOString() };
  if (data.status === 'won' && data.deal_value) { updateData.deal_value = data.deal_value; updateData.closed_at = new Date().toISOString(); }
  if (data.status === 'lost') { updateData.closed_at = new Date().toISOString(); }
  await supabase.from('leads').update(updateData).eq('id', lead_id);
  const actionMap: Record<string, string> = { won: 'lead_won', lost: 'lead_lost', active: 'lead_reopened' };
  await supabase.from('activity_log').insert({
    lead_id, action: actionMap[data.status],
    description: data.notes || `Status atualizado para ${data.status}${data.deal_value ? `. Valor: R$ ${data.deal_value}` : ''}`,
    tenant_id: tenantId || null,
  });
  return { lead_id, status: data.status };
}

async function handleConversation(supabase: any, payload: WebhookPayload, tenantId?: string) {
  const { lead_id, data } = payload;
  if (!lead_id) throw new Error('lead_id is required');
  if (!data.message) throw new Error('message is required');
  const { data: inserted, error } = await supabase.from('conversations').insert({
    lead_id, message: data.message, sender_type: data.sender_type || 'lead',
    media_url: data.media_url || null, media_type: data.media_type || null,
    whatsapp_message_id: data.external_message_id || null,
    tenant_id: tenantId || null,
  }).select().single();
  if (error) throw error;
  await supabase.from('leads').update({ last_interaction: new Date().toISOString() }).eq('id', lead_id);
  return { lead_id, conversation_id: inserted.id };
}
