import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Phone, Mail, Building2 } from "lucide-react";
import { toast } from "sonner";

interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  property_type: string | null;
  price_range: string | null;
  interest: string | null;
}

// Property interface removed - empreendimento is now free text

interface Corretor {
  id: string;
  full_name: string;
}

interface CreateFormularioDialogProps {
  lead: Lead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function CreateFormularioDialog({ lead, open, onOpenChange, onSuccess }: CreateFormularioDialogProps) {
  const { currentTenant } = useTenant();
  const [corretores, setCorretores] = useState<Corretor[]>([]);
  const [empreendimentoNome, setEmpreendimentoNome] = useState("");
  const [selectedCorretor, setSelectedCorretor] = useState<string>("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [pis, setPis] = useState("");
  const [unidade, setUnidade] = useState("");
  const [bloco, setBloco] = useState("");
  const [avaliacao, setAvaliacao] = useState("");
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (open) {
      loadData();
      setEmpreendimentoNome("");
      setSelectedCorretor("");
      setEmail(lead?.email || "");
      setNotes("");
      setPis("");
      setUnidade("");
      setBloco("");
      setAvaliacao("");
    }
  }, [open, lead]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (!currentTenant) { setCorretores([]); return; }
      const { data: members } = await supabase
        .from("tenant_members")
        .select("user_id")
        .eq("tenant_id", currentTenant.id)
        .eq("is_active", true);
      const memberIds = members?.map(m => m.user_id) || [];
      if (memberIds.length === 0) { setCorretores([]); return; }
      const { data: corretoresData } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", memberIds);
      setCorretores(corretoresData || []);
    } catch (error) {
      console.error("Error loading data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!lead) return;

    if (!email.trim()) {
      toast.error("O e-mail é obrigatório");
      return;
    }

    if (!selectedCorretor || selectedCorretor === "none") {
      toast.error("Selecione o corretor responsável");
      return;
    }

    setCreating(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuário não autenticado");

      const { error } = await supabase
        .from("formularios")
        .insert({
          lead_id: lead.id,
          created_by: user.id,
          corretor_id: selectedCorretor,
          lead_name: lead.name,
          lead_phone: lead.phone,
          lead_email: email.trim(),
          lead_property_type: lead.property_type,
          lead_price_range: lead.price_range,
          lead_interest: lead.interest,
          empreendimento_nome: empreendimentoNome.trim() || null,
          notes: notes || null,
          status: "formularios",
          pis: pis.trim() || null,
          unidade: unidade.trim() || null,
          bloco: bloco.trim() || null,
          avaliacao: avaliacao && avaliacao !== "none" ? avaliacao : null,
          tenant_id: currentTenant!.id,
        });

      if (error) throw error;

      toast.success("Formulário criado com sucesso!");
      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error creating formulario:", error);
      toast.error(error.message || "Erro ao criar formulário");
    } finally {
      setCreating(false);
    }
  };

  if (!lead) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Criar Formulário</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Lead Info Preview */}
          <div className="p-4 rounded-lg bg-muted space-y-2">
            <h4 className="font-medium">{lead.name}</h4>
            
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Phone className="h-3 w-3" />
              <span>{lead.phone}</span>
            </div>
            
            {lead.email && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Mail className="h-3 w-3" />
                <span>{lead.email}</span>
              </div>
            )}

            {lead.property_type && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Building2 className="h-3 w-3" />
                <span>{lead.property_type}</span>
                {lead.price_range && <span>• {lead.price_range}</span>}
              </div>
            )}
          </div>

          {/* Corretor Selection - Required */}
          <div className="space-y-2">
            <Label htmlFor="corretor">Corretor Responsável *</Label>
            <Select
              value={selectedCorretor}
              onValueChange={setSelectedCorretor}
              disabled={loading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione o corretor" />
              </SelectTrigger>
              <SelectContent>
                {corretores.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Email - Required */}
          <div className="space-y-2">
            <Label htmlFor="email">E-mail *</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@exemplo.com"
              required
            />
          </div>

          {/* Empreendimento - Free text */}
          <div className="space-y-2">
            <Label htmlFor="empreendimento">Empreendimento (opcional)</Label>
            <Input
              id="empreendimento"
              value={empreendimentoNome}
              onChange={(e) => setEmpreendimentoNome(e.target.value)}
              placeholder="Nome do empreendimento"
            />
          </div>

          {/* PIS */}
          <div className="space-y-2">
            <Label htmlFor="pis">PIS (opcional)</Label>
            <Input
              id="pis"
              value={pis}
              onChange={(e) => setPis(e.target.value)}
              placeholder="Número do PIS"
            />
          </div>

          {/* Unidade e Bloco */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="unidade">Unidade (opcional)</Label>
              <Input
                id="unidade"
                value={unidade}
                onChange={(e) => setUnidade(e.target.value)}
                placeholder="Ex: 101"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bloco">Bloco (opcional)</Label>
              <Input
                id="bloco"
                value={bloco}
                onChange={(e) => setBloco(e.target.value)}
                placeholder="Ex: A"
              />
            </div>
          </div>

          {/* Avaliação */}
          <div className="space-y-2">
            <Label>Avaliação (opcional)</Label>
            <Select value={avaliacao} onValueChange={setAvaliacao}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nenhuma</SelectItem>
                <SelectItem value="individual">Individual</SelectItem>
                <SelectItem value="alocacao">Alocação</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Observações (opcional)</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Adicione observações..."
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleCreate} disabled={creating}>
            {creating && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Criar Formulário
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
