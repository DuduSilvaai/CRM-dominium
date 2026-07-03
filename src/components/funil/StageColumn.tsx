import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ArrowUpDown, Check } from "lucide-react";
import { DraggableLeadCard } from "./LeadCard";
import { SORT_OPTIONS } from "@/pages/Funil";
import type { LeadTag } from "@/hooks/useLeadTags";

interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  stage: string;
  assigned_to: string | null;
  property_type: string | null;
  price_range: string | null;
  last_interaction: string | null;
  status?: string;
  deal_value?: number | null;
}

interface Stage {
  id: string;
  name: string;
  order_index: number;
  color: string;
  slug?: string | null;
}

interface StageColumnProps {
  stage: Stage;
  leads: Lead[];
  color: string;
  onLeadClick?: (lead: Lead) => void;
  sortOption: string;
  onSortChange: (value: string) => void;
  isActiveDropTarget?: boolean;
  totalCount?: number;
  onLoadMore?: () => void;
  loadingMore?: boolean;
  tagsByLead?: Record<string, LeadTag[]>;
}

export function StageColumn({ stage, leads, color, onLeadClick, sortOption, onSortChange, isActiveDropTarget, totalCount, onLoadMore, loadingMore, tagsByLead }: StageColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: stage.id,
  });

  const highlight = isOver || isActiveDropTarget;

  return (
    <Card
      ref={setNodeRef}
      className={`
        min-w-[300px] max-w-[300px] flex-shrink-0 flex flex-col transition-all duration-200
        min-h-[500px]
        ${highlight ? "ring-2 ring-primary bg-primary/5 scale-[1.01] shadow-lg" : ""}
      `}
      style={{ minHeight: 500 }}
    >
      <CardHeader className="pb-3 flex-shrink-0">
        <CardTitle className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span>{stage.name}</span>
          </div>
          <div className="flex items-center gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-6 w-6">
                  <ArrowUpDown className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {SORT_OPTIONS.map((option) => (
                  <DropdownMenuItem
                    key={option.value}
                    onClick={() => onSortChange(option.value)}
                  >
                    {sortOption === option.value && <Check className="h-3 w-3 mr-2" />}
                    <span className={sortOption === option.value ? "" : "ml-5"}>{option.label}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Badge variant="secondary">
              {typeof totalCount === "number" ? totalCount.toLocaleString("pt-BR") : leads.length}
            </Badge>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col overflow-y-auto px-4 pb-4">
        <SortableContext
          items={leads.map((l) => l.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-2 flex-1">
            {leads.map((lead) => (
              <DraggableLeadCard
                key={lead.id}
                lead={lead}
                onEdit={onLeadClick}
                tags={tagsByLead?.[lead.id]}
              />
            ))}

            {leads.length === 0 && (
              <div className="flex items-center justify-center py-8 text-muted-foreground text-sm flex-1 min-h-[200px] border-2 border-dashed border-muted rounded-lg">
                Solte um lead aqui
              </div>
            )}

            {typeof totalCount === "number" && leads.length < totalCount && onLoadMore && (
              <Button
                variant="outline"
                size="sm"
                className="w-full mt-2"
                onClick={onLoadMore}
                disabled={loadingMore}
              >
                {loadingMore
                  ? "Carregando..."
                  : `Ver mais (${(totalCount - leads.length).toLocaleString("pt-BR")} restantes)`}
              </Button>
            )}
          </div>
        </SortableContext>
      </CardContent>
    </Card>
  );
}
