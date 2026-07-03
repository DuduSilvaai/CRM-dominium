import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Save, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { formatPhone, normalizePhone } from "@/lib/phoneUtils";
import { useFunnelStages } from "@/hooks/useFunnelStages";
import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";
import { usePermissions } from "@/hooks/usePermissions";
import { z } from "zod";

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

export default function LeadNew() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentTenant } = useTenant();
  const { isAdmin, isManager, role, loading: permissionsLoading } = usePermissions();
  const [saving, setSaving] = useState(false);
  const [properties, setProperties] = useState<Property[]>([]);
  const [profiles, setProfiles] = useState<{ id: string; full_name: string }[]>([]);
  const { stages, loading: stagesLoading, getStageValue } = useFunnelStages(currentTenant?.id);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lead, setLead] = useState({
    name: "",
    phone: "",
    email: "",
    stage: "",
    source: "manual",
    property_type: "",
    price_range: "",
    interest: "",
    property_id: "",
    assigned_to: "",
  });

  const loadProfiles = async () => {
    if (!currentTenant) return;
    // Get member IDs for current tenant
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

    if (!error && data) {
      setProfiles(data);
    }
  };

  useEffect(() => {
    if (currentTenant) loadProperties();
  }, [currentTenant]);

  // Load profiles for all users
  useEffect(() => {
    if (!permissionsLoading) {
      loadProfiles();
    }
  }, [permissionsLoading]);

  // Auto-assign to logged-in corretor
  useEffect(() => {
    if (!permissionsLoading && role === "corretor" && user?.id) {
      setLead(prev => ({ ...prev, assigned_to: user.id }));
    }
  }, [role, user, permissionsLoading]);

  // Set default stage when stages load
  useEffect(() => {
    if (stages.length > 0 && !lead.stage) {
      const firstStage = stages[0];
      setLead(prev => ({ ...prev, stage: getStageValue(firstStage) }));
    }
  }, [stages]);

  const loadProperties = async () => {
    const { data, error } = await supabase
      .from("empreendimentos")
      .select("id, name, type, price")
      .eq("tenant_id", currentTenant!.id)
      .order("name", { ascending: true });

    if (error) {
      console.error("Error loading properties:", error);
    } else {
      setProperties(data || []);
    }
  };

  const handlePhoneChange = (value: string) => {
    const formatted = formatPhone(value);
    setLead({ ...lead, phone: formatted });
    if (errors.phone) {
      setErrors(prev => ({ ...prev, phone: "" }));
    }
  };

  const checkDuplicateLead = async (phone: string): Promise<{ exists: boolean; leadId?: string }> => {
    const normalized = normalizePhone(phone);
    const { data, error } = await supabase
      .from("leads")
      .select("id")
      .eq("phone_normalized", normalized)
      .eq("tenant_id", currentTenant!.id)
      .maybeSingle();

    if (error) {
      console.error("Error checking duplicate:", error);
      return { exists: false };
    }

    return { exists: !!data, leadId: data?.id };
  };

  const handleSave = async () => {
    // Validate with Zod
    const validation = leadSchema.safeParse({
      name: lead.name.trim(),
      phone: normalizePhone(lead.phone),
      email: lead.email.trim() || undefined,
    });

    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.errors.forEach(err => {
        if (err.path[0]) {
          fieldErrors[err.path[0] as string] = err.message;
        }
      });
      setErrors(fieldErrors);
      toast.error("Corrija os erros no formulário");
      return;
    }

    setSaving(true);
    try {
      // Check for duplicate
      const { exists, leadId } = await checkDuplicateLead(lead.phone);
      if (exists) {
        toast.error("Já existe um lead com este telefone", {
          action: {
            label: "Ver lead",
            onClick: () => navigate(`/leads/${leadId}`),
          },
        });
        setSaving(false);
        return;
      }

      const { error } = await supabase.from("leads").insert({
        name: lead.name.trim(),
        phone: lead.phone,
        email: lead.email.trim() || null,
        stage: lead.stage,
        source: lead.source,
        property_type: lead.property_type || null,
        price_range: lead.price_range || null,
        interest: lead.interest || null,
        property_id: lead.property_id || null,
        assigned_to: lead.assigned_to || null,
        tenant_id: currentTenant!.id,
      });

      if (error) throw error;

      toast.success("Lead criado com sucesso!");
      navigate("/leads");
    } catch (error: any) {
      console.error("Error creating lead:", error);
      if (error.code === "23505") {
        toast.error("Já existe um lead com este telefone");
      } else {
        toast.error("Erro ao criar lead");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button onClick={() => navigate("/leads")} variant="outline">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>
        <Button onClick={handleSave} disabled={saving}>
          <Save className="mr-2 h-4 w-4" />
          {saving ? "Salvando..." : "Salvar"}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Novo Lead</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome *</Label>
              <Input
                id="name"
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
              <Label htmlFor="phone">Telefone *</Label>
              <Input
                id="phone"
                value={lead.phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                placeholder="(00) 00000-0000"
                className={errors.phone ? "border-destructive" : ""}
              />
              {errors.phone && <p className="text-sm text-destructive">{errors.phone}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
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
              <Label htmlFor="stage">Etapa</Label>
              <Select 
                value={lead.stage} 
                onValueChange={(value) => setLead({ ...lead, stage: value })}
                disabled={stagesLoading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a etapa" />
                </SelectTrigger>
                <SelectContent>
                  {stages.map((stage) => (
                    <SelectItem key={stage.id} value={getStageValue(stage)}>
                      {stage.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="source">Origem</Label>
              <Select value={lead.source} onValueChange={(value) => setLead({ ...lead, source: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="manual">Manual</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="site">Site</SelectItem>
                  <SelectItem value="indicacao">Indicação</SelectItem>
                  <SelectItem value="facebook">Facebook</SelectItem>
                  <SelectItem value="instagram">Instagram</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="assigned_to">Corretor Responsável</Label>
              <Select
                value={lead.assigned_to || undefined}
                onValueChange={(value) => setLead({ ...lead, assigned_to: value === "none" ? "" : value })}
                disabled={role === "corretor"}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um corretor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum</SelectItem>
                  {profiles.map((profile) => (
                    <SelectItem key={profile.id} value={profile.id}>
                      {profile.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {role === "corretor" && (
                <p className="text-xs text-muted-foreground">
                  Lead será vinculado automaticamente a você
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="property_id">Imóvel de Interesse</Label>
              <div className="flex gap-2">
                <Select
                  value={lead.property_id || undefined}
                  onValueChange={(value) => setLead({ ...lead, property_id: value === "none" ? "" : value })}
                >
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Selecione um imóvel" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nenhum</SelectItem>
                    {properties.map((property) => (
                      <SelectItem key={property.id} value={property.id}>
                        {property.name} - {property.type}
                        {property.price &&
                          ` - ${new Intl.NumberFormat("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                          }).format(property.price)}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="outline" size="icon" asChild title="Cadastrar imóvel">
                  <Link to="/imoveis?new=true">
                    <Plus className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
              {properties.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Nenhum imóvel cadastrado. <Link to="/imoveis?new=true" className="text-primary underline">Cadastrar imóvel</Link>
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="property_type">Tipo de Imóvel Desejado</Label>
              <Input
                id="property_type"
                value={lead.property_type}
                onChange={(e) => setLead({ ...lead, property_type: e.target.value })}
                placeholder="Ex: Apartamento, Casa"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="price_range">Faixa de Preço</Label>
              <Input
                id="price_range"
                value={lead.price_range}
                onChange={(e) => setLead({ ...lead, price_range: e.target.value })}
                placeholder="Ex: R$ 200.000 - R$ 300.000"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="interest">Interesse/Observações</Label>
            <Textarea
              id="interest"
              value={lead.interest}
              onChange={(e) => setLead({ ...lead, interest: e.target.value })}
              rows={4}
              placeholder="Observações sobre o lead..."
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
