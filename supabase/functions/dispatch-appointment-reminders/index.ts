import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const in2h = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  // Window: any appointment whose scheduled_at falls in (now, in24h] needing a 24h reminder
  // and (now, in2h] needing a 2h reminder
  const horizon = new Date(now.getTime() + 25 * 60 * 60 * 1000);

  const { data: appts, error } = await supabase
    .from("lead_appointments")
    .select("id, tenant_id, lead_id, title, scheduled_at, location, status, reminder_24h_sent, reminder_2h_sent")
    .in("status", ["scheduled", "confirmed"])
    .gte("scheduled_at", now.toISOString())
    .lte("scheduled_at", horizon.toISOString());

  if (error) {
    console.error("[appt-reminders] fetch error", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let enqueued24 = 0;
  let enqueued2 = 0;

  for (const a of appts || []) {
    const sched = new Date(a.scheduled_at);
    const want24 = !a.reminder_24h_sent && sched <= in24h;
    const want2 = !a.reminder_2h_sent && sched <= in2h;
    if (!want24 && !want2) continue;

    const { data: lead } = await supabase
      .from("leads")
      .select("id, name, phone, assigned_to")
      .eq("id", a.lead_id)
      .maybeSingle();

    if (want24) {
      await supabase.from("webhook_outbox").insert({
        tenant_id: a.tenant_id,
        event: "appointment.reminder_24h",
        payload: {
          tenant_id: a.tenant_id,
          appointment_id: a.id,
          lead_id: a.lead_id,
          lead_name: lead?.name,
          lead_phone: lead?.phone,
          assigned_to: lead?.assigned_to,
          title: a.title,
          scheduled_at: a.scheduled_at,
          location: a.location,
        },
      });
      await supabase
        .from("lead_appointments")
        .update({ reminder_24h_sent: true })
        .eq("id", a.id);
      enqueued24++;
    }

    if (want2) {
      await supabase.from("webhook_outbox").insert({
        tenant_id: a.tenant_id,
        event: "appointment.reminder_2h",
        payload: {
          tenant_id: a.tenant_id,
          appointment_id: a.id,
          lead_id: a.lead_id,
          lead_name: lead?.name,
          lead_phone: lead?.phone,
          assigned_to: lead?.assigned_to,
          title: a.title,
          scheduled_at: a.scheduled_at,
          location: a.location,
        },
      });
      await supabase
        .from("lead_appointments")
        .update({ reminder_2h_sent: true })
        .eq("id", a.id);
      enqueued2++;
    }
  }

  return new Response(
    JSON.stringify({ enqueued_24h: enqueued24, enqueued_2h: enqueued2 }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});
