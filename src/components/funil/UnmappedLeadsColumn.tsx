import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, ArrowRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  stage: string;
}

interface Stage {
  id: string;
  name: string;
  slug: string | null;
}

interface UnmappedLeadsColumnProps {
  leads: Lead[];
  stages: Stage[];
  onLeadsUpdated: () => void;
}

export function UnmappedLeadsColumn({ leads, stages, onLeadsUpdated }: UnmappedLeadsColumnProps) {
  const [moveDialogOpen, setMoveDialogOpen] = useState(false);
  const [targetStageId, setTargetStageId] = useState("");
  const [moving, setMoving] = useState(false);

  if (leads.length === 0) return null;

  const handleMoveAll = async () => {
    if (!targetStageId) {
      toast.error("Selecione uma etapa de destino");
      return;
    }

    const targetStage = stages.find(s => s.id === targetStageId);
    if (!targetStage) return;

    const targetSlug = targetStage.slug || targetStage.name.toLowerCase();

    setMoving(true);
    try {
      const leadIds = leads.map(l => l.id);
      
      const { error } = await supabase
        .from("leads")
        .update({ stage: targetSlug })
        .in("id", leadIds);

      if (error) throw error;

      toast.success(`${leads.length} leads movidos para "${targetStage.name}"`);
      setMoveDialogOpen(false);
      setTargetStageId("");
      onLeadsUpdated();
    } catch (error) {
      console.error("Error moving leads:", error);
      toast.error("Erro ao mover leads");
    } finally {
      setMoving(false);
    }
  };

  return (
    <>
      <Card className="min-w-[300px] flex-shrink-0 border-amber-500/50 bg-amber-50/50 dark:bg-amber-900/10">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span className="text-amber-700 dark:text-amber-400">Sem Etapa</span>
            </div>
            <Badge variant="secondary" className="ml-2 bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-400">
              {leads.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Leads com etapa inválida ou removida
          </p>
          
          <div className="space-y-2 max-h-[200px] overflow-y-auto">
            {leads.slice(0, 5).map((lead) => (
              <div 
                key={lead.id} 
                className="p-2 bg-background rounded-md border text-sm"
              >
                <p className="font-medium truncate">{lead.name}</p>
                <p className="text-xs text-muted-foreground truncate">{lead.phone}</p>
              </div>
            ))}
            {leads.length > 5 && (
              <p className="text-xs text-muted-foreground text-center">
                +{leads.length - 5} outros
              </p>
            )}
          </div>

          <Button 
            onClick={() => setMoveDialogOpen(true)} 
            className="w-full"
            size="sm"
          >
            <ArrowRight className="mr-2 h-4 w-4" />
            Mover todos para...
          </Button>
        </CardContent>
      </Card>

      <Dialog open={moveDialogOpen} onOpenChange={setMoveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mover leads não mapeados</DialogTitle>
            <DialogDescription>
              Selecione a etapa de destino para mover {leads.length} lead(s)
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Select value={targetStageId} onValueChange={setTargetStageId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a etapa" />
              </SelectTrigger>
              <SelectContent>
                {stages.map((stage) => (
                  <SelectItem key={stage.id} value={stage.id}>
                    {stage.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMoveDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleMoveAll} disabled={!targetStageId || moving}>
              {moving ? "Movendo..." : "Mover leads"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
