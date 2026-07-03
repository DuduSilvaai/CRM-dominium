import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Phone, Mail, Building2, Download, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { DocumentUpload } from "./DocumentUpload";
import { DocumentList, handleDownload } from "./DocumentList";
import { usePermissions } from "@/hooks/usePermissions";

interface Document {
  id: string;
  file_name: string;
  file_url: string;
  file_type: string | null;
  file_size: number | null;
  created_at: string;
}

interface Formulario {
  id: string;
  lead_id: string | null;
  lead_name: string;
  lead_phone: string;
  lead_email: string | null;
  lead_property_type: string | null;
  lead_price_range: string | null;
  lead_interest: string | null;
  status: string;
  notes: string | null;
  empreendimento_nome?: string | null;
  pis?: string | null;
  unidade?: string | null;
  bloco?: string | null;
  avaliacao?: string | null;
  created_at: string;
  created_by: string;
  empreendimento?: {
    id: string;
    name: string;
  } | null;
  created_by_profile?: {
    full_name: string;
  } | null;
}

interface FormularioDialogProps {
  formulario: Formulario | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: () => void;
}

const STATUS_OPTIONS = [
  { value: "formularios", label: "Formulários" },
  { value: "enviado", label: "Enviado" },
  { value: "inconforme", label: "Inconforme" },
  { value: "assinados", label: "Assinados" },
];

export function FormularioDialog({ formulario, open, onOpenChange, onUpdate }: FormularioDialogProps) {
  const { isAdmin, isManager, role } = usePermissions();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(formulario?.status || "formularios");
  const [notes, setNotes] = useState(formulario?.notes || "");
  const [empreendimentoNome, setEmpreendimentoNome] = useState(formulario?.empreendimento_nome || "");
  const [pis, setPis] = useState(formulario?.pis || "");
  const [unidade, setUnidade] = useState(formulario?.unidade || "");
  const [bloco, setBloco] = useState(formulario?.bloco || "");
  const [avaliacao, setAvaliacao] = useState(formulario?.avaliacao || "");

  const isCorrespondente = role === "correspondente";
  const canChangeStatus = isAdmin || isManager || isCorrespondente;
  const canDelete = isAdmin || isManager || (formulario?.created_by === undefined);

  useEffect(() => {
    if (formulario && open) {
      setStatus(formulario.status);
      setNotes(formulario.notes || "");
      setEmpreendimentoNome(formulario.empreendimento_nome || "");
      setPis(formulario.pis || "");
      setUnidade(formulario.unidade || "");
      setBloco(formulario.bloco || "");
      setAvaliacao(formulario.avaliacao || "");
      loadDocuments();
    }
  }, [formulario, open]);

  const loadDocuments = async () => {
    if (!formulario) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("formulario_documentos")
        .select("*")
        .eq("formulario_id", formulario.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setDocuments(data || []);
    } catch (error) {
      console.error("Error loading documents:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!formulario) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from("formularios")
        .update({
          status,
          notes,
          empreendimento_nome: empreendimentoNome.trim() || null,
          pis: pis.trim() || null,
          unidade: unidade.trim() || null,
          bloco: bloco.trim() || null,
          avaliacao: avaliacao && avaliacao !== "none" ? avaliacao : null,
        })
        .eq("id", formulario.id);

      if (error) throw error;

      toast.success("Formulário atualizado!");
      onUpdate();
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error saving:", error);
      toast.error("Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDocument = async (documentId: string) => {
    try {
      const { error } = await supabase
        .from("formulario_documentos")
        .delete()
        .eq("id", documentId);

      if (error) throw error;

      toast.success("Documento excluído!");
      loadDocuments();
    } catch (error) {
      console.error("Error deleting document:", error);
      toast.error("Erro ao excluir documento");
    }
  };

  const handleDownloadAll = async () => {
    if (documents.length === 0) return;
    
    for (let i = 0; i < documents.length; i++) {
      toast.info(`Baixando ${i + 1} de ${documents.length}...`);
      try {
        await handleDownload(documents[i].file_url, documents[i].file_name);
      } catch (e) {
        console.error("Erro no download:", e);
      }
      if (i < documents.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    }
    
    toast.success(`Download de ${documents.length} arquivo(s) concluído!`);
  };

  if (!formulario) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>{formulario.lead_name}</span>
            <Badge
              className={
                status === "assinados" ? "bg-green-500" :
                status === "inconforme" ? "bg-orange-500" :
                status === "enviado" ? "bg-blue-500" :
                "bg-yellow-500"
              }
            >
              {STATUS_OPTIONS.find(s => s.value === status)?.label}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Lead Info */}
          <div className="space-y-3">
            <h4 className="font-medium text-sm text-muted-foreground">Informações do Lead</h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="flex items-center gap-2 text-sm">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <span>{formulario.lead_phone}</span>
              </div>
              
              {formulario.lead_email && (
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span>{formulario.lead_email}</span>
                </div>
              )}

              {formulario.empreendimento && (
                <div className="flex items-center gap-2 text-sm">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  <span>{formulario.empreendimento.name}</span>
                </div>
              )}
            </div>

            {(formulario.lead_property_type || formulario.lead_price_range) && (
              <div className="flex flex-wrap gap-2">
                {formulario.lead_property_type && (
                  <Badge variant="secondary">{formulario.lead_property_type}</Badge>
                )}
                {formulario.lead_price_range && (
                  <Badge variant="outline">{formulario.lead_price_range}</Badge>
                )}
              </div>
            )}

            {formulario.lead_interest && (
              <p className="text-sm text-muted-foreground bg-muted p-2 rounded">
                {formulario.lead_interest}
              </p>
            )}
          </div>

          <Separator />

          {/* Status and Notes */}
          {canChangeStatus && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* PIS */}
              <div className="space-y-2">
                <Label>PIS</Label>
                <Input
                  value={pis}
                  onChange={(e) => setPis(e.target.value)}
                  placeholder="Número do PIS"
                />
              </div>

              {/* Empreendimento */}
              <div className="space-y-2">
                <Label>Empreendimento</Label>
                <Input
                  value={empreendimentoNome}
                  onChange={(e) => setEmpreendimentoNome(e.target.value)}
                  placeholder="Nome do empreendimento"
                />
              </div>

              {/* Unidade e Bloco */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Unidade</Label>
                  <Input
                    value={unidade}
                    onChange={(e) => setUnidade(e.target.value)}
                    placeholder="Ex: 101"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Bloco</Label>
                  <Input
                    value={bloco}
                    onChange={(e) => setBloco(e.target.value)}
                    placeholder="Ex: A"
                  />
                </div>
              </div>

              {/* Avaliação */}
              <div className="space-y-2">
                <Label>Avaliação</Label>
                <Select value={avaliacao || "none"} onValueChange={setAvaliacao}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nenhuma</SelectItem>
                    <SelectItem value="individual">Individual</SelectItem>
                    <SelectItem value="alocacao">Alocação</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Observações</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Adicione observações..."
                  rows={3}
                />
              </div>
            </div>
          )}

          <Separator />

          {/* Documents Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-sm text-muted-foreground">
                Documentos ({documents.length})
              </h4>
              {documents.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleDownloadAll}
                >
                  <Download className="h-4 w-4 mr-1" />
                  Baixar todos
                </Button>
              )}
            </div>

            <DocumentUpload
              formularioId={formulario.id}
              onUploadComplete={loadDocuments}
            />

            {loading ? (
              <div className="text-center py-4">
                <Loader2 className="h-6 w-6 animate-spin mx-auto" />
              </div>
            ) : (
              <DocumentList
                documents={documents}
                onDelete={handleDeleteDocument}
                canDelete={canDelete}
              />
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          {canChangeStatus && (
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Salvar
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
