import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "sonner";

type Tipo = "texto" | "textarea" | "numero" | "data" | "booleano" | "selecao";

interface Campo {
  id: string;
  tenant_id: string;
  chave: string;
  rotulo: string;
  tipo: Tipo;
  opcoes: string[] | null;
  ordem: number;
  ativo: boolean;
}

const TIPOS: { value: Tipo; label: string }[] = [
  { value: "texto", label: "Texto curto" },
  { value: "textarea", label: "Texto longo" },
  { value: "numero", label: "Número" },
  { value: "data", label: "Data" },
  { value: "booleano", label: "Sim / Não" },
  { value: "selecao", label: "Seleção (lista)" },
];

function slugify(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60);
}

export function CamposPersonalizadosSettings() {
  const { currentTenant } = useTenant();
  const [campos, setCampos] = useState<Campo[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Campo | null>(null);

  const [rotulo, setRotulo] = useState("");
  const [chave, setChave] = useState("");
  const [tipo, setTipo] = useState<Tipo>("texto");
  const [opcoesText, setOpcoesText] = useState("");
  const [ativo, setAtivo] = useState(true);

  const load = async () => {
    if (!currentTenant) return;
    setLoading(true);
    const { data, error } = await (supabase as any)
      .from("campos_personalizados")
      .select("*")
      .eq("tenant_id", currentTenant.id)
      .order("ordem", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) toast.error("Erro ao carregar campos");
    setCampos((data || []) as Campo[]);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [currentTenant?.id]);

  const openNew = () => {
    setEditing(null);
    setRotulo(""); setChave(""); setTipo("texto"); setOpcoesText(""); setAtivo(true);
    setOpen(true);
  };
  const openEdit = (c: Campo) => {
    setEditing(c);
    setRotulo(c.rotulo); setChave(c.chave); setTipo(c.tipo);
    setOpcoesText(Array.isArray(c.opcoes) ? c.opcoes.join("\n") : "");
    setAtivo(c.ativo);
    setOpen(true);
  };

  const save = async () => {
    if (!currentTenant) return;
    const finalChave = slugify(chave || rotulo);
    if (!rotulo.trim() || !finalChave) { toast.error("Informe o rótulo"); return; }
    const opcoes = tipo === "selecao"
      ? opcoesText.split("\n").map(s => s.trim()).filter(Boolean)
      : null;

    if (editing) {
      const { error } = await (supabase as any)
        .from("campos_personalizados")
        .update({ rotulo, tipo, opcoes, ativo })
        .eq("id", editing.id);
      if (error) { toast.error("Erro ao salvar"); return; }
      toast.success("Campo atualizado");
    } else {
      const maxOrdem = campos.reduce((m, c) => Math.max(m, c.ordem), 0);
      const { error } = await (supabase as any)
        .from("campos_personalizados")
        .insert({
          tenant_id: currentTenant.id,
          chave: finalChave,
          rotulo, tipo, opcoes,
          ordem: maxOrdem + 1,
          ativo,
        });
      if (error) {
        if (error.code === "23505") toast.error("Já existe um campo com essa chave");
        else toast.error("Erro ao criar");
        return;
      }
      toast.success("Campo criado");
    }
    setOpen(false);
    load();
  };

  const remove = async (c: Campo) => {
    if (!confirm(`Remover o campo "${c.rotulo}"? Os valores já preenchidos nos leads também serão apagados.`)) return;
    const { error } = await (supabase as any).from("campos_personalizados").delete().eq("id", c.id);
    if (error) { toast.error("Erro ao remover"); return; }
    toast.success("Campo removido");
    load();
  };

  const move = async (c: Campo, dir: -1 | 1) => {
    const sorted = [...campos].sort((a, b) => a.ordem - b.ordem);
    const idx = sorted.findIndex(x => x.id === c.id);
    const target = sorted[idx + dir];
    if (!target) return;
    await (supabase as any).from("campos_personalizados").update({ ordem: target.ordem }).eq("id", c.id);
    await (supabase as any).from("campos_personalizados").update({ ordem: c.ordem }).eq("id", target.id);
    load();
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Campos personalizados</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Crie campos extras que aparecerão na ficha de cada lead.
          </p>
        </div>
        <Button onClick={openNew}><Plus className="h-4 w-4 mr-2" />Novo campo</Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : campos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum campo personalizado ainda.</p>
        ) : (
          <div className="space-y-2">
            {campos.map((c) => (
              <div key={c.id} className="flex items-center gap-2 border rounded-md p-3">
                <div className="flex-1 min-w-0">
                  <div className="font-medium flex items-center gap-2">
                    {c.rotulo}
                    {!c.ativo && <span className="text-xs text-muted-foreground">(inativo)</span>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    chave: <code>{c.chave}</code> · tipo: {TIPOS.find(t => t.value === c.tipo)?.label}
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => move(c, -1)}><ArrowUp className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => move(c, 1)}><ArrowDown className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => openEdit(c)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => remove(c)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Editar campo" : "Novo campo"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Rótulo *</Label>
              <Input value={rotulo} onChange={(e) => {
                setRotulo(e.target.value);
                if (!editing) setChave(slugify(e.target.value));
              }} placeholder="Ex: Estado civil" />
            </div>
            <div className="space-y-2">
              <Label>Chave (identificador único)</Label>
              <Input value={chave} onChange={(e) => setChave(slugify(e.target.value))}
                disabled={!!editing} placeholder="estado_civil" />
              {editing && <p className="text-xs text-muted-foreground">A chave não pode ser alterada após criada.</p>}
            </div>
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as Tipo)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TIPOS.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {tipo === "selecao" && (
              <div className="space-y-2">
                <Label>Opções (uma por linha)</Label>
                <Textarea rows={5} value={opcoesText} onChange={(e) => setOpcoesText(e.target.value)}
                  placeholder={"Solteiro\nCasado\nUnião estável\nDivorciado\nViúvo"} />
              </div>
            )}
            <div className="flex items-center justify-between">
              <Label>Ativo</Label>
              <Switch checked={ativo} onCheckedChange={setAtivo} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export default CamposPersonalizadosSettings;
