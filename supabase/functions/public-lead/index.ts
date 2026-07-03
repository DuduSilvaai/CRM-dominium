import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Simple in-memory rate limiting (per IP)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 5;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(ip);
  
  if (!record || now > record.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return false;
  }
  
  if (record.count >= MAX_REQUESTS_PER_WINDOW) {
    return true;
  }
  
  record.count++;
  return false;
}

// Clean up old entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of rateLimitMap.entries()) {
    if (now > record.resetAt) {
      rateLimitMap.delete(ip);
    }
  }
}, 60 * 1000);

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ success: false, error: 'Method not allowed' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    // Get client IP for rate limiting
    const clientIP = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
                     req.headers.get('cf-connecting-ip') || 
                     'unknown';

    // Check rate limit
    if (isRateLimited(clientIP)) {
      console.log(`Rate limited: ${clientIP}`);
      return new Response(
        JSON.stringify({ success: false, error: 'Muitas solicitações. Tente novamente em 1 minuto.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();
    const { name, phone, property_id, honeypot } = body;

    // Honeypot check - if filled, it's likely a bot
    if (honeypot) {
      console.log(`Honeypot triggered by IP: ${clientIP}`);
      // Return success to fool bots but don't create lead
      return new Response(
        JSON.stringify({ success: true, message: 'Lead criado com sucesso' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Server-side validation
    if (!name || typeof name !== 'string' || name.trim().length < 2 || name.length > 100) {
      return new Response(
        JSON.stringify({ success: false, error: 'Nome inválido' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!phone || typeof phone !== 'string') {
      return new Response(
        JSON.stringify({ success: false, error: 'Telefone inválido' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Normalize phone for validation
    const normalizedPhone = phone.replace(/\D/g, '');
    if (normalizedPhone.length < 10 || normalizedPhone.length > 13) {
      return new Response(
        JSON.stringify({ success: false, error: 'Telefone inválido' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client with service role for database operations
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // CRITICAL FIX: Derive tenant_id from property_id
    let tenantId: string | null = null;
    let propertyData: any = null;

    if (property_id) {
      const { data } = await supabase
        .from('empreendimentos')
        .select('tenant_id, responsible_agent, type, price, title, name')
        .eq('id', property_id)
        .maybeSingle();
      propertyData = data;
      tenantId = data?.tenant_id || null;
    }

    // If no tenant could be derived, reject the request
    if (!tenantId) {
      console.error(`Cannot derive tenant_id for public lead. property_id: ${property_id}`);
      return new Response(
        JSON.stringify({ success: false, error: 'Imóvel não encontrado ou inválido.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check for existing lead by normalized phone WITHIN THE SAME TENANT
    const { data: existingLead } = await supabase
      .from('leads')
      .select('id')
      .eq('phone_normalized', normalizedPhone)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    let leadId: string;
    let isExisting = false;

    if (existingLead) {
      // Update last_interaction for existing lead
      await supabase
        .from('leads')
        .update({ last_interaction: new Date().toISOString() })
        .eq('id', existingLead.id);
      
      leadId = existingLead.id;
      isExisting = true;
      console.log(`Updated existing lead: ${leadId} from IP: ${clientIP}`);
    } else {
      // Create new lead WITH tenant_id
      const { data: newLead, error: insertError } = await supabase
        .from('leads')
        .insert({
          name: name.trim(),
          phone: phone,
          property_id: property_id || null,
          assigned_to: propertyData?.responsible_agent || null,
          source: 'site',
          stage: 'novo',
          status: 'active',
          property_type: propertyData?.type || null,
          price_range: propertyData?.price ? `R$ ${propertyData.price.toLocaleString('pt-BR')}` : null,
          interest: propertyData ? `Interesse no imóvel: ${propertyData.title || propertyData.name}` : null,
          tenant_id: tenantId,
        })
        .select('id')
        .single();

      if (insertError) {
        // Handle duplicate phone constraint
        if (insertError.code === '23505') {
          console.log(`Duplicate lead detected for phone: ${normalizedPhone}`);
          return new Response(
            JSON.stringify({ success: true, message: 'Lead já existe', isExisting: true }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        throw insertError;
      }

      leadId = newLead.id;
      console.log(`Created new lead: ${leadId} for tenant: ${tenantId} from IP: ${clientIP}`);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: isExisting ? 'Lead atualizado' : 'Lead criado com sucesso',
        leadId,
        isExisting
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in public-lead function:', error);
    return new Response(
      JSON.stringify({ success: false, error: 'Erro interno. Tente novamente.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
