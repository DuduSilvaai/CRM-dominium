import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { formatPhone, normalizePhone } from "@/lib/phoneUtils";
import { useFunnelStages } from "@/hooks/useFunnelStages";
import { usePipelines, usePipelineStages } from "@/hooks/usePipelines";
import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";
import { usePermissions } from "@/hooks/usePermissions";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

const LEGACY_PIPELINE = "legacy";

interface Property {
  id: string;
  name: string;
  type: string;
  price: number | null;
}

const leadSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres").max(100),
  phone: z.string().min(10, "Telefone deve ter pelo menos 10 dígitos").max(20),
  email: z.string().email("Email inválido").max(255).optional().or(z.literal("")),
});

interface LeadFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  defaultPipelineId?: string | null;
  defaultStageId?: string | null;
}

export function LeadFormDialog({ open, onOpenChange, onSuccess, defaultPipelineId, defaultStageId }: LeadFormDialogProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const { role, loading: permissionsLoading } = usePermissions();
  const [saving, setSaving] = useState(false);
  const [properties, setProperties] = useState<Property[]>([]);
  const [profiles, setProfiles] = useState<{ id: string; full_name: string }[]>([]);
  const { stages: legacyStages, loading: legacyStagesLoading, getStageValue } = useFunnelStages(currentTenant?.id);
  const { data: pipelines = [] } = usePipelines(currentTenant?.id);
  const [pipelineId, setPipelineId] = useState<string>(defaultPipelineId || LEGACY_PIPELINE);
  const isPipelineMode = pipelineId !== LEGACY_PIPELINE;
  const { data: pipelineStages = [], isLoading: pipelineStagesLoading } = usePipelineStages(isPipelineMode ? pipelineId : undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lead, setLead] = useState({
    name: "",
    phone: "",
    email: "",
    stage: "" as string,       // legacy slug
    stage_id: "" as string,    // pipeline stage uuid
    source: "manual",
    property_type: "",
    price_range: "",
    interest: "",
    property_id: "",
    assigned_to: "",
  });

  const resetForm = () => {
    setLead({
      name: "", phone: "", email: "", stage: "", stage_id: "",
      source: "manual", property_type: "", price_range: "",
      interest: "", property_id: "", assigned_to: "",
    });
    setErrors({});
  };

  const loadProfiles = async () => {
    if (!currentTenant) return;
    const { data: members } = await supabase
      .from("tenant_members")
      .select("user_id")
      .eq("tenant_id", currentTenant.id)
      .eq("is_active", true);
    const memberIds = members?.map(m => m.user_id) || [];
    if (memberIds.length === 0) { setProfiles([]); return; }
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", memberIds)
      .eq("is_approved", true)
      .order("full_name", { ascending: true });
    if (!error && data) setProfiles(data);
  };

  const loadProperties = async () => {
    if (!currentTenant) return;
    const { data, error } = await supabase
      .from("empreendimentos")
      .select("id, name, type, price")
      .eq("tenant_id", currentTenant!.id)
      .order("name", { ascending: true });
    if (!error) setProperties(data || []);
  };

  useEffect(() => {
    if (open && currentTenant) {
      loadProperties();
      loadProfiles();
      resetForm();
      setPipelineId(defaultPipelineId || LEGACY_PIPELINE);
    }
  }, [open, currentTenant, defaultPipelineId]);

  useEffect(() => {
    if (!permissionsLoading && role === "corretor" && user?.id) {
      setLead(prev => ({ ...prev, assigned_to: user.id }));
    }
  }, [role, user, permissionsLoading]);

  // Default stage selection whenever pipeline changes / stages load
  useEffect(() => {
    if (isPipelineMode) {
      if (pipelineStages.length > 0) {
        const target = (defaultStageId && pipelineStages.find(s => s.id === defaultStageId)?.id) || pipelineStages[0].id;
        setLead(prev => ({ ...prev, stage_id: target, stage: "" }));
      }
    } else {
      if (legacyStages.length > 0) {
        setLead(prev => ({ ...prev, stage: getStageValue(legacyStages[0]), stage_id: "" }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pipelineId, pipelineStages.length, legacyStages.length]);

  const handlePhoneChange = (value: string) => {
    const formatted = formatPhone(value);
    setLead({ ...lead, phone: formatted });
    if (errors.phone) setErrors(prev => ({ ...prev, phone: "" }));
  };

  const handleSave = async () => {
    const validation = leadSchema.safeParse({
      name: lead.name.trim(),
      phone: normalizePhone(lead.phone),
      email: lead.email.trim() || undefined,
    });

    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.errors.forEach(err => {
        if (err.path[0]) fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      toast.error("Corrija os erros no formulário");
      return;
    }

    setSaving(true);
    try {
      const normalized = normalizePhone(lead.phone);
      const { data: existing } = await supabase
        .from("leads")
        .select("id")
        .eq("phone_normalized", normalized)
        .eq("tenant_id", currentTenant!.id)
        .maybeSingle();

      if (existing) {
        toast.error("Já existe um lead com este telefone", {
          action: {
            label: "Ver lead",
            onClick: () => { onOpenChange(false); navigate(`/leads/${existing.id}`); },
          },
        });
        setSaving(false);
        return;
      }

      const payload: any = {
        name: lead.name.trim(),
        phone: lead.phone,
        email: lead.email.trim() || null,
        source: lead.source,
        property_type: lead.property_type || null,
        price_range: lead.price_range || null,
        interest: lead.interest || null,
        property_id: lead.property_id || null,
        assigned_to: lead.assigned_to || null,
        tenant_id: currentTenant!.id,
      };

      if (isPipelineMode) {
        payload.pipeline_id = pipelineId;
        payload.stage_id = lead.stage_id || null;
        const st = pipelineStages.find(s => s.id === lead.stage_id);
        payload.stage = st?.name || null;
      } else {
        payload.pipeline_id = null;
        payload.stage_id = null;
        payload.stage = lead.stage;
      }

      const { error } = await supabase.from("leads").insert(payload);

      if (error) throw error;

      toast.success("Lead criado com sucesso!");
      onOpenChange(false);
      onSuccess?.();
    } catch (error: any) {
      if (error.code === "23505") {
        toast.error("Já existe um lead com este telefone");
      } else {
        toast.error("Erro ao criar lead");
      }
    } finally {
      setSaving(false);
    }
  };

  const stagesLoading = isPipelineMode ? pipelineStagesLoading : legacyStagesLoading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] p-0">
        <DialogHeader className="px-6 pt-6 pb-2">
          <DialogTitle>Novo Lead</DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[calc(90vh-8rem)] px-6 pb-6">
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="dlg-name">Nome *</Label>
                <Input
                  id="dlg-name"
                  value={lead.name}
                  onChange={(e) => {
                    setLead({ ...lead, name: e.target.value });
                    if (errors.name) setErrors(prev => ({ ...prev, name: "" }));
                  }}
                  placeholder="Nome completo"
                  className={errors.name ? "border-destructive" : ""}
                />
                {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="dlg-phone">Telefone *</Label>
                <Input
                  id="dlg-phone"
                  value={lead.phone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  placeholder="(00) 00000-0000"
                  className={errors.phone ? "border-destructive" : ""}
                />
                {errors.phone && <p className="text-sm text-destructive">{errors.phone}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="dlg-email">Email</Label>
                <Input
                  id="dlg-email"
                  type="email"
                  value={lead.email}
                  onChange={(e) => {
                    setLead({ ...lead, email: e.target.value });
                    if (errors.email) setErrors(prev => ({ ...prev, email: "" }));
                  }}
                  placeholder="email@exemplo.com"
                  className={errors.email ? "border-destructive" : ""}
                />
                {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
              </div>

              <div className="space-y-2">
                <Label>Funil</Label>
                <Select value={pipelineId} onValueChange={setPipelineId}>
                  <SelectTrigger><SelectValue placeholder="Selecione o funil" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={LEGACY_PIPELINE}>Funil Clássico</SelectItem>
                    {pipelines.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}{p.is_main ? " (principal)" : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Etapa</Label>
                {isPipelineMode ? (
                  <Select
                    value={lead.stage_id}
                    onValueChange={(value) => setLead({ ...lead, stage_id: value })}
                    disabled={stagesLoading}
                  >
                    <SelectTrigger><SelectValue placeholder="Selecione a etapa" /></SelectTrigger>
                    <SelectContent>
                      {pipelineStages.map((stage) => (
                        <SelectItem key={stage.id} value={stage.id}>{stage.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Select
                    value={lead.stage}
                    onValueChange={(value) => setLead({ ...lead, stage: value })}
                    disabled={stagesLoading}
                  >
                    <SelectTrigger><SelectValue placeholder="Selecione a etapa" /></SelectTrigger>
                    <SelectContent>
                      {legacyStages.map((stage) => (
                        <SelectItem key={stage.id} value={getStageValue(stage)}>{stage.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="space-y-2">
                <Label>Origem</Label>
                <Select value={lead.source} onValueChange={(value) => setLead({ ...lead, source: value })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">Manual</SelectItem>
                    <SelectItem value="trafego_pago">Tráfego pago</SelectItem>
                    <SelectItem value="indicacao">Indicação</SelectItem>
                    <SelectItem value="whatsapp_organico">WhatsApp orgânico</SelectItem>
                    <SelectItem value="base_importada">Base importada</SelectItem>
                    <SelectItem value="site">Site</SelectItem>
                    <SelectItem value="outro">Outro</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Corretor Responsável</Label>
                <Select
                  value={lead.assigned_to || undefined}
                  onValueChange={(value) => setLead({ ...lead, assigned_to: value === "none" ? "" : value })}
                  disabled={role === "corretor"}
                >
                  <SelectTrigger><SelectValue placeholder="Selecione um corretor" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nenhum</SelectItem>
                    {profiles.map((profile) => (
                      <SelectItem key={profile.id} value={profile.id}>{profile.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {role === "corretor" && (
                  <p className="text-xs text-muted-foreground">Lead será vinculado automaticamente a você</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>Imóvel de Interesse</Label>
                <div className="flex gap-2">
                  <Select
                    value={lead.property_id || undefined}
                    onValueChange={(value) => setLead({ ...lead, property_id: value === "none" ? "" : value })}
                  >
                    <SelectTrigger className="flex-1"><SelectValue placeholder="Selecione um imóvel" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Nenhum</SelectItem>
                      {properties.map((property) => (
                        <SelectItem key={property.id} value={property.id}>
                          {property.name} - {property.type}
                          {property.price && ` - ${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(property.price)}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button variant="outline" size="icon" asChild title="Cadastrar imóvel">
                    <Link to="/imoveis?new=true"><Plus className="h-4 w-4" /></Link>
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Tipo de Imóvel Desejado</Label>
                <Input value={lead.property_type} onChange={(e) => setLead({ ...lead, property_type: e.target.value })} placeholder="Ex: Apartamento, Casa" />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label>Faixa de Preço</Label>
                <Input value={lead.price_range} onChange={(e) => setLead({ ...lead, price_range: e.target.value })} placeholder="Ex: R$ 200.000 - R$ 300.000" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Interesse/Observações</Label>
              <Textarea
                value={lead.interest}
                onChange={(e) => setLead({ ...lead, interest: e.target.value })}
                rows={3}
                placeholder="Observações sobre o lead..."
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={handleSave} disabled={saving}>
                <Save className="mr-2 h-4 w-4" />
                {saving ? "Salvando..." : "Salvar Lead"}
              </Button>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
