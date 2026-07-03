import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ArrowLeft, Save, Trash2, Trophy, XCircle, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/contexts/AuthContext";
import { useFunnelStages } from "@/hooks/useFunnelStages";
import { formatPhone } from "@/lib/phoneUtils";
import { useTenant } from "@/contexts/TenantContext";
import { LeadActionsSection } from "@/components/leadActions/LeadActionsSection";
import { LeadAppointmentsSection } from "@/components/appointments/LeadAppointmentsSection";
import { LeadCustomFieldsSection } from "@/components/leads/LeadCustomFieldsSection";

interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  stage: string;
  source: string;
  property_type: string | null;
  price_range: string | null;
  interest: string | null;
  assigned_to: string | null;
  property_id: string | null;
  status: string;
  deal_value: number | null;
}

interface Property {
  id: string;
  name: string;
  type: string;
  price: number | null;
}

interface Profile {
  id: string;
  full_name: string;
}

export default function LeadDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin, hasPermission, role } = usePermissions();
  const { user } = useAuth();
  const canDelete = isAdmin || hasPermission("delete_leads");
  const { currentTenant } = useTenant();
  const { stages, getStageValue } = useFunnelStages(currentTenant?.id);
  
  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [linkedFormCount, setLinkedFormCount] = useState(0);
  const [linkedDocCount, setLinkedDocCount] = useState(0);
  const [properties, setProperties] = useState<Property[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [winDialogOpen, setWinDialogOpen] = useState(false);
  const [lostDialogOpen, setLostDialogOpen] = useState(false);
  const [dealValue, setDealValue] = useState("");
  const [closedAtDate, setClosedAtDate] = useState("");

  useEffect(() => {
    if (id) {
      loadData();
    }
  }, [id]);

  const loadData = async () => {
    try {
      // Load lead
      const { data: leadData, error: leadError } = await supabase
        .from("leads")
        .select("*")
        .eq("id", id)
        .single();

      if (leadError) throw leadError;
      
      // Corretor can only see their own leads or unassigned leads
      if (role === "corretor" && user?.id && leadData.assigned_to !== user.id && leadData.assigned_to !== null) {
        setLead(null);
        return;
      }
      
      setLead(leadData);

      // Load properties filtered by tenant
      const propertiesQuery = supabase
        .from("empreendimentos")
        .select("id, name, type, price")
        .order("name", { ascending: true });
      if (currentTenant) propertiesQuery.eq("tenant_id", currentTenant.id);
      const { data: propertiesData, error: propertiesError } = await propertiesQuery;

      if (propertiesError) {
        console.error("Error loading properties:", propertiesError);
      } else {
        setProperties(propertiesData || []);
      }

      // Load profiles - only tenant members
      let profilesData: Profile[] = [];
      if (currentTenant) {
        const { data: members } = await supabase
          .from("tenant_members")
          .select("user_id")
          .eq("tenant_id", currentTenant.id)
          .eq("is_active", true);
        const memberIds = members?.map(m => m.user_id) || [];
        if (memberIds.length > 0) {
          const { data, error: profilesError } = await supabase
            .from("profiles")
            .select("id, full_name")
            .in("id", memberIds);
          if (!profilesError) profilesData = data || [];
        }
      } else {
        profilesData = [];
      }

      setProfiles(profilesData);
    } catch (error) {
      console.error("Error loading lead:", error);
      toast.error("Erro ao carregar lead");
    } finally {
      setLoading(false);
    }
  };

  const goBack = () => {
    // Try to go back to previous page, fallback to /leads
    if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate("/leads");
    }
  };

  const handleSave = async () => {
    if (!lead) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from("leads")
        .update({
          name: lead.name,
          phone: lead.phone,
          email: lead.email,
          stage: lead.stage,
          source: lead.source,
          property_type: lead.property_type,
          price_range: lead.price_range,
          interest: lead.interest,
          property_id: lead.property_id,
          assigned_to: lead.assigned_to,
        })
        .eq("id", lead.id);

      if (error) throw error;

      toast.success("Lead atualizado com sucesso!");
      goBack();
    } catch (error) {
      console.error("Error saving lead:", error);
      toast.error("Erro ao salvar lead");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!lead) return;

    setDeleting(true);
    try {
      const { error } = await supabase
        .from("leads")
        .delete()
        .eq("id", lead.id);

      if (error) throw error;

      toast.success("Lead excluído com sucesso!");
      goBack();
    } catch (error) {
      console.error("Error deleting lead:", error);
      toast.error("Erro ao excluir lead");
    } finally {
      setDeleting(false);
    }
  };

  const handleMarkAsWon = async () => {
    if (!lead) return;

    try {
      const { error } = await supabase
        .from("leads")
        .update({
          status: "won",
          deal_value: dealValue ? parseFloat(dealValue) : null,
          closed_at: closedAtDate
            ? new Date(closedAtDate + "T12:00:00").toISOString()
            : new Date().toISOString(),
        })
        .eq("id", lead.id);

      if (error) throw error;

      toast.success("Lead marcado como ganho!");
      setWinDialogOpen(false);
      setDealValue("");
      setClosedAtDate("");
      goBack();
    } catch (error) {
      console.error("Error marking as won:", error);
      toast.error("Erro ao marcar como ganho");
    }
  };

  const handleMarkAsLost = async () => {
    if (!lead) return;

    try {
      const { error } = await supabase
        .from("leads")
        .update({
          status: "lost",
          closed_at: new Date().toISOString(),
        })
        .eq("id", lead.id);

      if (error) throw error;

      toast.success("Lead marcado como perdido!");
      setLostDialogOpen(false);
      goBack();
    } catch (error) {
      console.error("Error marking as lost:", error);
      toast.error("Erro ao marcar como perdido");
    }
  };

  const handleReopen = async () => {
    if (!lead) return;

    try {
      const { error } = await supabase
        .from("leads")
        .update({
          status: "active",
          closed_at: null,
        })
        .eq("id", lead.id);

      if (error) throw error;

      toast.success("Lead reaberto com sucesso!");
      setLead({ ...lead, status: "active", deal_value: null });
    } catch (error) {
      console.error("Error reopening lead:", error);
      toast.error("Erro ao reabrir lead");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="space-y-6">
        <Button onClick={goBack} variant="outline">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>
        <div className="text-center py-12">
          <p className="text-muted-foreground">Lead não encontrado</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <Button onClick={goBack} variant="outline">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>
        <div className="flex gap-2 flex-wrap">
          {lead.status === "active" ? (
            <>
              <Button
                variant="outline"
                className="border-green-500 text-green-600 hover:bg-green-50 dark:hover:bg-green-950"
                onClick={() => {
                  const today = new Date();
                  const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
                  setClosedAtDate(todayStr);
                  setWinDialogOpen(true);
                }}
              >
                <Trophy className="mr-2 h-4 w-4" />
                Marcar como Ganho
              </Button>
              <Button
                variant="outline"
                className="border-red-500 text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                onClick={() => setLostDialogOpen(true)}
              >
                <XCircle className="mr-2 h-4 w-4" />
                Marcar como Perdido
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={handleReopen}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Reabrir Lead
            </Button>
          )}
          {canDelete && (
            <Button
              variant="destructive"
              onClick={async () => {
                if (lead) {
                  const { count: formCount } = await supabase.from("formularios").select("*", { count: "exact", head: true }).eq("lead_id", lead.id);
                  const { data: formIds } = await supabase.from("formularios").select("id").eq("lead_id", lead.id);
                  let docCount = 0;
                  if (formIds && formIds.length > 0) {
                    const { count } = await supabase.from("formulario_documentos").select("*", { count: "exact", head: true }).in("formulario_id", formIds.map(f => f.id));
                    docCount = count || 0;
                  }
                  setLinkedFormCount(formCount || 0);
                  setLinkedDocCount(docCount);
                }
                setDeleteDialogOpen(true);
              }}
              disabled={saving || deleting}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Excluir
            </Button>
          )}
          <Button onClick={handleSave} disabled={saving || deleting}>
            <Save className="mr-2 h-4 w-4" />
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </div>

      {/* Status indicator */}
      {lead.status !== "active" && (
        <div className={`p-4 rounded-lg ${lead.status === "won" ? "bg-green-100 dark:bg-green-950 border border-green-500" : "bg-red-100 dark:bg-red-950 border border-red-500"}`}>
          <div className="flex items-center gap-2">
            {lead.status === "won" ? (
              <Trophy className="h-5 w-5 text-green-600" />
            ) : (
              <XCircle className="h-5 w-5 text-red-600" />
            )}
            <span className={`font-medium ${lead.status === "won" ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`}>
              {lead.status === "won" ? "Lead Ganho" : "Lead Perdido"}
              {lead.status === "won" && lead.deal_value && ` - Valor: ${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(lead.deal_value)}`}
            </span>
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Detalhes do Lead</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome *</Label>
              <Input
                id="name"
                value={lead.name}
                onChange={(e) => setLead({ ...lead, name: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Telefone *</Label>
              <Input
                id="phone"
                value={lead.phone}
                onChange={(e) => setLead({ ...lead, phone: formatPhone(e.target.value) })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={lead.email || ""}
                onChange={(e) => setLead({ ...lead, email: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="stage">Etapa</Label>
              <Select value={lead.stage} onValueChange={(value) => setLead({ ...lead, stage: value })}>
                <SelectTrigger>
                  <SelectValue />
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
                onValueChange={(value) => setLead({ ...lead, assigned_to: value === "none" ? null : value })}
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
            </div>

            <div className="space-y-2">
              <Label htmlFor="property_id">Imóvel de Interesse</Label>
              <Select
                value={lead.property_id || undefined}
                onValueChange={(value) => setLead({ ...lead, property_id: value === "none" ? null : value })}
              >
                <SelectTrigger>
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
            </div>

            <div className="space-y-2">
              <Label htmlFor="property_type">Tipo de Imóvel Desejado</Label>
              <Input
                id="property_type"
                value={lead.property_type || ""}
                onChange={(e) => setLead({ ...lead, property_type: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="price_range">Faixa de Preço</Label>
              <Input
                id="price_range"
                value={lead.price_range || ""}
                onChange={(e) => setLead({ ...lead, price_range: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="interest">Interesse/Observações</Label>
            <Textarea
              id="interest"
              value={lead.interest || ""}
              onChange={(e) => setLead({ ...lead, interest: e.target.value })}
              rows={4}
            />
          </div>
        </CardContent>
      </Card>

      <LeadCustomFieldsSection leadId={lead.id} />

      <LeadAppointmentsSection leadId={lead.id} />

      <LeadActionsSection leadId={lead.id} />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>Tem certeza que deseja excluir o lead "{lead.name}"? Esta ação não pode ser desfeita.</p>
                {linkedFormCount > 0 && (
                  <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm">
                    <p className="font-medium text-destructive">⚠️ Dados vinculados que serão perdidos:</p>
                    <ul className="mt-1 list-disc list-inside text-muted-foreground">
                      <li>{linkedFormCount} formulário(s)</li>
                      {linkedDocCount > 0 && <li>{linkedDocCount} documento(s)</li>}
                    </ul>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Win Dialog */}
      <Dialog open={winDialogOpen} onOpenChange={setWinDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Marcar Lead como Ganho</DialogTitle>
            <DialogDescription>
              Informe o valor do negócio fechado (opcional).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="closed_at_date">Data do Fechamento</Label>
              <Input
                id="closed_at_date"
                type="date"
                value={closedAtDate}
                onChange={(e) => setClosedAtDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="deal_value">Valor do Negócio (R$)</Label>
              <CurrencyInput
                id="deal_value"
                placeholder="Ex: 450.000"
                value={dealValue}
                onChange={setDealValue}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWinDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleMarkAsWon} className="bg-green-600 hover:bg-green-700">
              <Trophy className="mr-2 h-4 w-4" />
              Confirmar Ganho
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Lost Dialog */}
      <AlertDialog open={lostDialogOpen} onOpenChange={setLostDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Marcar Lead como Perdido</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja marcar o lead "{lead.name}" como perdido?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleMarkAsLost}
              className="bg-red-600 hover:bg-red-700"
            >
              <XCircle className="mr-2 h-4 w-4" />
              Confirmar Perda
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
