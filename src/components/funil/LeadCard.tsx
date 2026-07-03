import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Phone, Mail, Trophy, XCircle, Pencil } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { LeadTagBadges } from "@/components/leads/LeadTagBadges";
import type { LeadTag } from "@/hooks/useLeadTags";

const openWhatsApp = (phone: string, e: React.MouseEvent, leadId?: string) => {
  e.stopPropagation();
  if (leadId) {
    window.location.assign(`/chat?lead=${leadId}`);
    return;
  }
  const normalized = phone.replace(/\D/g, "");
  const phoneWithCountry = normalized.startsWith("55") ? normalized : `55${normalized}`;
  window.open(`https://wa.me/${phoneWithCountry}`, "_blank");
};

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
  updated_at?: string;
}

const getDaysWithoutUpdate = (updatedAt: string | undefined): number => {
  if (!updatedAt) return 0;
  const lastUpdate = new Date(updatedAt);
  const now = new Date();
  const diffTime = now.getTime() - lastUpdate.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
};

const getUpdateIndicator = (days: number) => {
  if (days >= 4) return { bgColor: "bg-red-500", textColor: "text-red-600 dark:text-red-400" };
  if (days >= 2) return { bgColor: "bg-yellow-500", textColor: "text-yellow-600 dark:text-yellow-400" };
  return null;
};

interface LeadCardProps {
  lead: Lead;
  isDragging?: boolean;
  tags?: LeadTag[];
}

export function LeadCard({ lead, isDragging, tags }: LeadCardProps) {
  const daysWithoutUpdate = getDaysWithoutUpdate(lead.updated_at);
  const indicator = getUpdateIndicator(daysWithoutUpdate);

  return (
    <Card
      className={`
        transition-all duration-200
        ${isDragging ? "opacity-80 rotate-2 scale-105 shadow-2xl ring-2 ring-primary" : ""}
        ${lead.status === "won" ? "border-green-300 dark:border-green-700 bg-green-50/50 dark:bg-green-900/10" : ""}
        ${lead.status === "lost" ? "border-red-300 dark:border-red-700 bg-red-50/50 dark:bg-red-900/10" : ""}
      `}
    >
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            {lead.status === "won" && (
              <Trophy className="h-4 w-4 text-green-600 dark:text-green-400 flex-shrink-0" />
            )}
            {lead.status === "lost" && (
              <XCircle className="h-4 w-4 text-red-600 dark:text-red-400 flex-shrink-0" />
            )}
            <h3 className="font-semibold text-sm truncate">{lead.name}</h3>
          </div>
        </div>

        {indicator && (
          <div className="flex items-center gap-1.5">
            <div className={`w-2 h-2 rounded-full ${indicator.bgColor}`} />
            <span className={`text-xs ${indicator.textColor}`}>
              {daysWithoutUpdate} {daysWithoutUpdate === 1 ? 'dia' : 'dias'} sem atualização
            </span>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Phone className="h-3 w-3" />
            <span className="truncate">{lead.phone}</span>
          </div>
          
          {lead.email && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Mail className="h-3 w-3" />
              <span className="truncate">{lead.email}</span>
            </div>
          )}
        </div>

        {(lead.property_type || lead.price_range) && (
          <div className="flex flex-wrap gap-1">
            {lead.property_type && (
              <Badge variant="secondary" className="text-xs">
                {lead.property_type}
              </Badge>
            )}
            {lead.price_range && (
              <Badge variant="outline" className="text-xs">
                {lead.price_range}
              </Badge>
            )}
          </div>
        )}

        {tags && tags.length > 0 && <LeadTagBadges tags={tags} max={4} />}
      </CardContent>
    </Card>
  );
}

export function DraggableLeadCard({
  lead,
  onEdit,
  tags,
}: {
  lead: Lead;
  onEdit?: (lead: Lead) => void;
  tags?: LeadTag[];
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: lead.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 50 : undefined,
  };

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (onEdit) {
      onEdit(lead);
    }
  };

  const stopPropagation = (e: React.TouchEvent | React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
  };

  const daysWithoutUpdate = getDaysWithoutUpdate(lead.updated_at);
  const indicator = getUpdateIndicator(daysWithoutUpdate);

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      {...attributes}
      {...listeners}
      className="touch-none select-none"
    >
      <Card
        className={`
          cursor-grab active:cursor-grabbing hover:shadow-md transition-all duration-150
          ${isDragging ? "shadow-2xl scale-105 rotate-1 ring-2 ring-primary" : ""}
          ${lead.status === "won" ? "border-green-300 dark:border-green-700 bg-green-50/50 dark:bg-green-900/10" : ""}
          ${lead.status === "lost" ? "border-red-300 dark:border-red-700 bg-red-50/50 dark:bg-red-900/10" : ""}
        `}
      >
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              {lead.status === "won" && (
                <Trophy className="h-4 w-4 text-green-600 dark:text-green-400 flex-shrink-0" />
              )}
              {lead.status === "lost" && (
                <XCircle className="h-4 w-4 text-red-600 dark:text-red-400 flex-shrink-0" />
              )}
              <h3 className="font-semibold text-sm truncate">{lead.name}</h3>
            </div>
          </div>

          {indicator && (
            <div className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${indicator.bgColor}`} />
              <span className={`text-xs ${indicator.textColor}`}>
                {daysWithoutUpdate} {daysWithoutUpdate === 1 ? 'dia' : 'dias'} sem atualização
              </span>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground flex-1 min-w-0">
                <Phone className="h-3 w-3 flex-shrink-0" />
                <span className="truncate">{lead.phone}</span>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 hover:bg-primary/10"
                  onClick={handleEditClick}
                  onPointerDown={stopPropagation}
                  onMouseDown={stopPropagation}
                  onTouchStart={stopPropagation}
                  title="Editar"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 bg-green-500 hover:bg-green-600 text-white"
                  onClick={(e) => openWhatsApp(lead.phone, e, lead.id)}
                  onPointerDown={stopPropagation}
                  onMouseDown={stopPropagation}
                  onTouchStart={stopPropagation}
                  title="WhatsApp"
                >
                  <FaWhatsapp className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            
            {lead.email && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Mail className="h-3 w-3" />
                <span className="truncate">{lead.email}</span>
              </div>
            )}
          </div>

          {(lead.property_type || lead.price_range) && (
            <div className="flex flex-wrap gap-1">
              {lead.property_type && (
                <Badge variant="secondary" className="text-xs">
                  {lead.property_type}
                </Badge>
              )}
              {lead.price_range && (
                <Badge variant="outline" className="text-xs">
                  {lead.price_range}
                </Badge>
              )}
            </div>
          )}

          {tags && tags.length > 0 && <LeadTagBadges tags={tags} max={4} />}
        </CardContent>
      </Card>
    </div>
  );
}
