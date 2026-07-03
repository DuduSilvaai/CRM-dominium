import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Save } from "lucide-react";
import { toast } from "sonner";

type Tipo = "texto" | "textarea" | "numero" | "data" | "booleano" | "selecao";

interface CampoDef {
  id: string;
  chave: string;
  rotulo: string;
  tipo: Tipo;
  opcoes: string[] | null;
  ordem: number;
  ativo: boolean;
}

interface Props {
  leadId: string;
}

export function LeadCustomFieldsSection({ leadId }: Props) {
  const { currentTenant } = useTenant();
  const [defs, setDefs] = useState<CampoDef[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (!currentTenant) return;
      setLoading(true);
      const [{ data: d }, { data: v }] = await Promise.all([
        (supabase as any).from("campos_personalizados")
          .select("*").eq("tenant_id", currentTenant.id).eq("ativo", true)
          .order("ordem", { ascending: true }).order("created_at", { ascending: true }),
        (supabase as any).from("valores_campos_personalizados")
          .select("campo_chave, valor").eq("lead_id", leadId),
      ]);
      setDefs((d || []) as CampoDef[]);
      const map: Record<string, string> = {};
      for (const r of v || []) map[r.campo_chave] = r.valor ?? "";
      setValues(map);
      setLoading(false);
    };
    load();
  }, [currentTenant?.id, leadId]);

  const set = (k: string, v: string) => setValues(prev => ({ ...prev, [k]: v }));

  const save = async () => {
    if (!currentTenant) return;
    setSaving(true);
    const rows = defs.map(d => ({
      tenant_id: currentTenant.id,
      lead_id: leadId,
      campo_chave: d.chave,
      valor: values[d.chave] ?? null,
      updated_at: new Date().toISOString(),
    }));
    const { error } = await (supabase as any)
      .from("valores_campos_personalizados")
      .upsert(rows, { onConflict: "lead_id,campo_chave" });
    setSaving(false);
    if (error) { toast.error("Erro ao salvar informações"); return; }
    toast.success("Informações salvas");
  };

  if (loading) return null;
  if (defs.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Informações do atendimento</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {defs.map((d) => {
            const v = values[d.chave] ?? "";
            return (
              <div key={d.id} className="space-y-2">
                <Label>{d.rotulo}</Label>
                {d.tipo === "texto" && (
                  <Input value={v} onChange={(e) => set(d.chave, e.target.value)} />
                )}
                {d.tipo === "textarea" && (
                  <Textarea value={v} rows={3} onChange={(e) => set(d.chave, e.target.value)} />
                )}
                {d.tipo === "numero" && (
                  <Input type="number" value={v} onChange={(e) => set(d.chave, e.target.value)} />
                )}
                {d.tipo === "data" && (
                  <Input type="date" value={v} onChange={(e) => set(d.chave, e.target.value)} />
                )}
                {d.tipo === "booleano" && (
                  <div className="flex items-center gap-2 h-10">
                    <Switch checked={v === "true" || v === "Sim"} onCheckedChange={(c) => set(d.chave, c ? "true" : "false")} />
                    <span className="text-sm text-muted-foreground">{v === "true" || v === "Sim" ? "Sim" : "Não"}</span>
                  </div>
                )}
                {d.tipo === "selecao" && (
                  <Select value={v || undefined} onValueChange={(val) => set(d.chave, val)}>
                    <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                    <SelectContent>
                      {(d.opcoes || []).map(op => <SelectItem key={op} value={op}>{op}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex justify-end">
          <Button onClick={save} disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Salvando..." : "Salvar informações"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default LeadCustomFieldsSection;
