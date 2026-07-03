import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Phone, Mail, Pencil, FileText, Trash2 } from "lucide-react";

interface Formulario {
  id: string;
  lead_name: string;
  lead_phone: string;
  lead_email: string | null;
  status: string;
  empreendimento_nome?: string | null;
  empreendimento?: { id: string; name: string } | null;
  created_by_profile?: { full_name: string } | null;
  document_count?: number;
  updated_at: string;
}

interface DraggableFormularioCardProps {
  formulario: Formulario;
  onView?: (formulario: Formulario) => void;
  onDelete?: (formulario: Formulario) => void;
}

export function DraggableFormularioCard({ formulario, onView, onDelete }: DraggableFormularioCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: formulario.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 50 : undefined,
  };

  const stopPropagation = (e: React.TouchEvent | React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
  };

  const propertyName = formulario.empreendimento?.name || formulario.empreendimento_nome;

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} className="touch-none select-none">
      <Card className={`cursor-grab active:cursor-grabbing hover:shadow-md transition-all duration-150 ${isDragging ? "shadow-2xl scale-105 rotate-1 ring-2 ring-primary" : ""}`}>
        <CardContent className="p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-sm truncate flex-1">{formulario.lead_name}</h3>
            <div className="flex gap-1 flex-shrink-0">
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 hover:bg-primary/10"
                onClick={(e) => { e.stopPropagation(); onView?.(formulario); }}
                onPointerDown={stopPropagation}
                onMouseDown={stopPropagation}
                onTouchStart={stopPropagation}
                title="Ver detalhes"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              {onDelete && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 hover:bg-destructive/10 text-destructive"
                  onClick={(e) => { e.stopPropagation(); onDelete(formulario); }}
                  onPointerDown={stopPropagation}
                  onMouseDown={stopPropagation}
                  onTouchStart={stopPropagation}
                  title="Excluir"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Phone className="h-3 w-3 flex-shrink-0" />
              <span className="truncate">{formulario.lead_phone}</span>
            </div>
            {formulario.lead_email && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Mail className="h-3 w-3 flex-shrink-0" />
                <span className="truncate">{formulario.lead_email}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1">
            {propertyName && (
              <Badge variant="secondary" className="text-xs truncate max-w-[180px]">{propertyName}</Badge>
            )}
            {(formulario.document_count ?? 0) > 0 && (
              <Badge variant="outline" className="text-xs">
                <FileText className="h-3 w-3 mr-1" />
                {formulario.document_count}
              </Badge>
            )}
          </div>

          {formulario.created_by_profile?.full_name && (
            <p className="text-xs text-muted-foreground truncate">
              Por: {formulario.created_by_profile.full_name}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
