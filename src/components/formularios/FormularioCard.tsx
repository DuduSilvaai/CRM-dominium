import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Phone, Mail, Building2, FileText, Download, Eye, Trash2, Clock } from "lucide-react";

interface Formulario {
  id: string;
  lead_id: string | null;
  lead_name: string;
  lead_phone: string;
  lead_email: string | null;
  lead_property_type: string | null;
  lead_price_range: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at?: string;
  pis?: string | null;
  unidade?: string | null;
  bloco?: string | null;
  avaliacao?: string | null;
  empreendimento_nome?: string | null;
  empreendimento?: {
    id: string;
    name: string;
  } | null;
  created_by_profile?: {
    full_name: string;
  } | null;
  document_count?: number;
}

interface FormularioCardProps {
  formulario: Formulario;
  onView: (formulario: Formulario) => void;
  onDownloadAll?: (formularioId: string) => void;
  onDelete?: (formularioId: string) => void;
  canDelete?: boolean;
}

const getStatusBadge = (status: string) => {
  switch (status) {
    case "formularios":
      return <Badge className="bg-yellow-500">Formulários</Badge>;
    case "enviado":
      return <Badge className="bg-blue-500">Enviado</Badge>;
    case "inconforme":
      return <Badge className="bg-orange-500">Inconforme</Badge>;
    case "assinados":
      return <Badge className="bg-green-500">Assinados</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};

const getInactivityInfo = (updatedAt: string | undefined, status: string) => {
  if (status === "assinados" || !updatedAt) return null;
  
  const lastUpdate = new Date(updatedAt);
  const now = new Date();
  const diffMs = now.getTime() - lastUpdate.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  
  let label: string;
  if (diffDays >= 1) {
    label = `${diffDays}d sem atualização`;
  } else {
    label = `${diffHours}h sem atualização`;
  }

  let colorClass = "text-muted-foreground";
  if (diffDays >= 4) colorClass = "text-red-500";
  else if (diffDays >= 2) colorClass = "text-yellow-500";

  return { label, colorClass };
};

export function FormularioCard({ formulario, onView, onDownloadAll, onDelete, canDelete }: FormularioCardProps) {
  const inactivity = getInactivityInfo(formulario.updated_at || formulario.created_at, formulario.status);

  return (
    <Card className="hover:shadow-md transition-shadow overflow-hidden min-w-0">
      <CardContent className="p-3 sm:p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-sm truncate">{formulario.lead_name}</h3>
            {formulario.created_by_profile && (
              <p className="text-xs text-muted-foreground">
                Criado por: {formulario.created_by_profile.full_name}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {getStatusBadge(formulario.status)}
          </div>
        </div>

        {inactivity && (
          <div className={`flex items-center gap-1.5 text-xs ${inactivity.colorClass}`}>
            <Clock className="h-3 w-3" />
            <span>{inactivity.label}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Phone className="h-3 w-3" />
            <span>{formulario.lead_phone}</span>
          </div>
          
          {formulario.lead_email && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground min-w-0">
              <Mail className="h-3 w-3 shrink-0" />
              <span className="truncate">{formulario.lead_email}</span>
            </div>
          )}

          {(formulario.empreendimento_nome || formulario.empreendimento) && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground min-w-0">
              <Building2 className="h-3 w-3 shrink-0" />
              <span className="truncate">{formulario.empreendimento_nome || formulario.empreendimento?.name}</span>
            </div>
          )}

          {formulario.pis && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <FileText className="h-3 w-3" />
              <span>PIS: {formulario.pis}</span>
            </div>
          )}

          {(formulario.unidade || formulario.bloco) && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Building2 className="h-3 w-3" />
              <span>
                {formulario.unidade && `Unid. ${formulario.unidade}`}
                {formulario.unidade && formulario.bloco && " • "}
                {formulario.bloco && `Bloco ${formulario.bloco}`}
              </span>
            </div>
          )}

          {formulario.avaliacao && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <FileText className="h-3 w-3" />
              <span>Avaliação: {formulario.avaliacao === "individual" ? "Individual" : "Alocação"}</span>
            </div>
          )}
        </div>

        {(formulario.lead_property_type || formulario.lead_price_range) && (
          <div className="flex flex-wrap gap-1">
            {formulario.lead_property_type && (
              <Badge variant="secondary" className="text-xs">
                {formulario.lead_property_type}
              </Badge>
            )}
            {formulario.lead_price_range && (
              <Badge variant="outline" className="text-xs">
                {formulario.lead_price_range}
              </Badge>
            )}
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t gap-2 flex-wrap">
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <FileText className="h-3 w-3 shrink-0" />
            <span>{formulario.document_count || 0} doc(s)</span>
          </div>

          <div className="flex gap-1 flex-wrap">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2"
              onClick={() => onView(formulario)}
            >
              <Eye className="h-3.5 w-3.5 mr-1" />
              Ver
            </Button>
            {onDownloadAll && (formulario.document_count || 0) > 0 && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2"
                onClick={() => onDownloadAll(formulario.id)}
              >
                <Download className="h-3.5 w-3.5" />
              </Button>
            )}
            {canDelete && onDelete && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-destructive hover:text-destructive"
                onClick={() => onDelete(formulario.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
