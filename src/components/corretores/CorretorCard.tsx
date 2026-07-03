import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Edit, Mail, Calendar, Building2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface CorretorCardProps {
  corretor: any;
  onEdit: () => void;
}

export default function CorretorCard({ corretor, onEdit }: CorretorCardProps) {
  const { data: propertyCount } = useQuery({
    queryKey: ["corretor-properties", corretor.id],
    queryFn: async () => {
      const { count } = await supabase
        .from("empreendimentos")
        .select("*", { count: "exact", head: true })
        .eq("responsible_agent", corretor.id);
      return count || 0;
    },
  });

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <CardContent className="p-6 space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
              <span className="text-primary-foreground font-semibold text-lg">
                {corretor.full_name?.charAt(0).toUpperCase() || "C"}
              </span>
            </div>
            <div>
              <h3 className="font-semibold text-lg">{corretor.full_name}</h3>
              <Badge variant="secondary" className="mt-1">
                Corretor
              </Badge>
            </div>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={onEdit}
          >
            <Edit className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Mail className="h-4 w-4" />
            <span className="truncate">{corretor.email}</span>
          </div>

          <div className="flex items-center gap-2 text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>
              Cadastrado em{" "}
              {format(new Date(corretor.created_at), "dd/MM/yyyy", {
                locale: ptBR,
              })}
            </span>
          </div>

          <div className="flex items-center gap-2 text-muted-foreground">
            <Building2 className="h-4 w-4" />
            <span className="font-medium">
              {propertyCount || 0} {propertyCount === 1 ? "imóvel captado" : "imóveis captados"}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
