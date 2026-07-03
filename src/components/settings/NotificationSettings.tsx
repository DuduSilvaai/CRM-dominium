import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Bell, Mail, MessageSquare, Users, Save, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface NotificationPreferences {
  email_new_lead: boolean;
  email_lead_assigned: boolean;
  email_daily_report: boolean;
  push_new_lead: boolean;
  push_messages: boolean;
  push_reminders: boolean;
}

const defaultPreferences: NotificationPreferences = {
  email_new_lead: true,
  email_lead_assigned: true,
  email_daily_report: false,
  push_new_lead: true,
  push_messages: true,
  push_reminders: true,
};

export function NotificationSettings() {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<NotificationPreferences>(defaultPreferences);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      loadPreferences();
    }
  }, [user]);

  const loadPreferences = async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .from("user_notification_settings")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setPreferences({
          email_new_lead: data.email_new_lead ?? true,
          email_lead_assigned: data.email_lead_assigned ?? true,
          email_daily_report: data.email_daily_report ?? false,
          push_new_lead: data.push_new_lead ?? true,
          push_messages: data.push_messages ?? true,
          push_reminders: data.push_reminders ?? true,
        });
      }
    } catch (error) {
      console.error("Error loading notification preferences:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    
    setSaving(true);
    try {
      const { data: existing } = await supabase
        .from("user_notification_settings")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from("user_notification_settings")
          .update({
            ...preferences,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", user.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("user_notification_settings")
          .insert({
            user_id: user.id,
            ...preferences,
          });

        if (error) throw error;
      }

      toast.success("Preferências de notificação salvas!");
    } catch (error) {
      console.error("Error saving notification preferences:", error);
      toast.error("Erro ao salvar preferências");
    } finally {
      setSaving(false);
    }
  };

  const updatePreference = (key: keyof NotificationPreferences, value: boolean) => {
    setPreferences(prev => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Notificações por Email
          </CardTitle>
          <CardDescription>
            Configure quais notificações deseja receber por email
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-3 rounded-lg border">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-muted-foreground" />
              <div>
                <Label className="font-medium">Novo lead recebido</Label>
                <p className="text-xs text-muted-foreground">
                  Receba um email quando um novo lead for criado
                </p>
              </div>
            </div>
            <Switch 
              checked={preferences.email_new_lead} 
              onCheckedChange={(v) => updatePreference("email_new_lead", v)} 
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg border">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-muted-foreground" />
              <div>
                <Label className="font-medium">Lead atribuído a você</Label>
                <p className="text-xs text-muted-foreground">
                  Receba um email quando um lead for atribuído a você
                </p>
              </div>
            </div>
            <Switch 
              checked={preferences.email_lead_assigned} 
              onCheckedChange={(v) => updatePreference("email_lead_assigned", v)} 
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg border">
            <div className="flex items-center gap-3">
              <Mail className="h-5 w-5 text-muted-foreground" />
              <div>
                <Label className="font-medium">Relatório diário</Label>
                <p className="text-xs text-muted-foreground">
                  Receba um resumo diário das atividades
                </p>
              </div>
            </div>
            <Switch 
              checked={preferences.email_daily_report} 
              onCheckedChange={(v) => updatePreference("email_daily_report", v)} 
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Notificações Push
          </CardTitle>
          <CardDescription>
            Configure as notificações no navegador/aplicativo
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-3 rounded-lg border">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-muted-foreground" />
              <div>
                <Label className="font-medium">Novos leads</Label>
                <p className="text-xs text-muted-foreground">
                  Notificação instantânea para novos leads
                </p>
              </div>
            </div>
            <Switch 
              checked={preferences.push_new_lead} 
              onCheckedChange={(v) => updatePreference("push_new_lead", v)} 
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg border">
            <div className="flex items-center gap-3">
              <MessageSquare className="h-5 w-5 text-muted-foreground" />
              <div>
                <Label className="font-medium">Mensagens</Label>
                <p className="text-xs text-muted-foreground">
                  Notificação de novas mensagens recebidas
                </p>
              </div>
            </div>
            <Switch 
              checked={preferences.push_messages} 
              onCheckedChange={(v) => updatePreference("push_messages", v)} 
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg border">
            <div className="flex items-center gap-3">
              <Bell className="h-5 w-5 text-muted-foreground" />
              <div>
                <Label className="font-medium">Lembretes</Label>
                <p className="text-xs text-muted-foreground">
                  Lembretes de follow-up e tarefas
                </p>
              </div>
            </div>
            <Switch 
              checked={preferences.push_reminders} 
              onCheckedChange={(v) => updatePreference("push_reminders", v)} 
            />
          </div>

          <Button onClick={handleSave} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Salvando..." : "Salvar Preferências"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
