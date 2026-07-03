import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DraggableFormularioCard } from "./DraggableFormularioCard";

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

interface Stage {
  id: string;
  name: string;
  order_index: number;
  color: string;
  slug?: string | null;
}

interface FormularioStageColumnProps {
  stage: Stage;
  formularios: Formulario[];
  onFormularioClick?: (formulario: Formulario) => void;
  onFormularioDelete?: (formulario: Formulario) => void;
  isActiveDropTarget?: boolean;
}

export function FormularioStageColumn({ stage, formularios, onFormularioClick, onFormularioDelete, isActiveDropTarget }: FormularioStageColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  const highlight = isOver || isActiveDropTarget;

  return (
    <Card
      ref={setNodeRef}
      className={`min-w-[300px] max-w-[300px] flex-shrink-0 flex flex-col transition-all duration-200 min-h-[500px] ${highlight ? "ring-2 ring-primary bg-primary/5 scale-[1.01] shadow-lg" : ""}`}
      style={{ minHeight: 500 }}
    >
      <CardHeader className="pb-3 flex-shrink-0">
        <CardTitle className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: stage.color }} />
            <span>{stage.name}</span>
          </div>
          <Badge variant="secondary">{formularios.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col overflow-y-auto px-4 pb-4">
        <SortableContext items={formularios.map(f => f.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2 flex-1">
            {formularios.map(formulario => (
              <DraggableFormularioCard key={formulario.id} formulario={formulario} onView={onFormularioClick} onDelete={onFormularioDelete} />
            ))}
            {formularios.length === 0 && (
              <div className="flex items-center justify-center py-8 text-muted-foreground text-sm flex-1 min-h-[200px] border-2 border-dashed border-muted rounded-lg">
                Solte um documento aqui
              </div>
            )}
          </div>
        </SortableContext>
      </CardContent>
    </Card>
  );
}
