import { Card, CardContent } from "@/components/ui/card";
import { Clock, Send, AlertTriangle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface FormStats {
  formularios: number;
  enviado: number;
  inconforme: number;
  assinados: number;
}

interface FormulariosMiniDashboardProps {
  stats: FormStats;
  loading?: boolean;
  activeFilter?: string | null;
  onFilterClick?: (status: string) => void;
}

export function FormulariosMiniDashboard({ stats, loading, activeFilter, onFilterClick }: FormulariosMiniDashboardProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-4 text-center">
              <div className="h-6 w-6 mx-auto bg-muted rounded mb-2" />
              <div className="h-8 w-12 mx-auto bg-muted rounded mb-1" />
              <div className="h-4 w-16 mx-auto bg-muted rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const items = [
    { key: "formularios", label: "Formulários", value: stats.formularios, icon: Clock, borderColor: "border-yellow-200 dark:border-yellow-800", bgColor: "bg-yellow-50/50 dark:bg-yellow-950/20", iconColor: "text-yellow-500", valueColor: "text-yellow-700 dark:text-yellow-400", activeRing: "ring-yellow-400" },
    { key: "enviado", label: "Enviado", value: stats.enviado, icon: Send, borderColor: "border-blue-200 dark:border-blue-800", bgColor: "bg-blue-50/50 dark:bg-blue-950/20", iconColor: "text-blue-500", valueColor: "text-blue-700 dark:text-blue-400", activeRing: "ring-blue-400" },
    { key: "inconforme", label: "Inconforme", value: stats.inconforme, icon: AlertTriangle, borderColor: "border-orange-200 dark:border-orange-800", bgColor: "bg-orange-50/50 dark:bg-orange-950/20", iconColor: "text-orange-500", valueColor: "text-orange-700 dark:text-orange-400", activeRing: "ring-orange-400" },
    { key: "assinados", label: "Assinados", value: stats.assinados, icon: CheckCircle2, borderColor: "border-green-200 dark:border-green-800", bgColor: "bg-green-50/50 dark:bg-green-950/20", iconColor: "text-green-500", valueColor: "text-green-700 dark:text-green-400", activeRing: "ring-green-400" },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeFilter === item.key;
        return (
          <Card
            key={item.key}
            className={cn(
              item.borderColor, item.bgColor,
              "cursor-pointer transition-all hover:shadow-md",
              isActive && `ring-2 ${item.activeRing}`
            )}
            onClick={() => onFilterClick?.(item.key)}
          >
            <CardContent className="p-4 text-center">
              <Icon className={cn("h-6 w-6 mx-auto mb-2", item.iconColor)} />
              <p className={cn("text-2xl font-bold", item.valueColor)}>{item.value}</p>
              <p className="text-sm text-muted-foreground">{item.label}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
