import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { Clock, TrendingDown, TrendingUp, RefreshCw, CheckCircle2, XCircle } from "lucide-react";

interface TempoRespostaRow {
  user_id: string;
  full_name: string;
  total_atribuidos: number;
  respondidos: number;
  sem_resposta: number;
  media_minutos: number | null;
  min_minutos: number | null;
  max_minutos: number | null;
  dentro_sla_5min: number;
  dentro_sla_3min: number;
}

function formatMinutes(min: number | null): string {
  if (min === null) return "—";
  if (min < 1) return "< 1 min";
  if (min < 60) return `${Math.round(min)} min`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

function getSlaColor(mediaMin: number | null): string {
  if (mediaMin === null) return "text-muted-foreground";
  if (mediaMin <= 3) return "text-green-600";
  if (mediaMin <= 5) return "text-yellow-600";
  if (mediaMin <= 15) return "text-orange-500";
  return "text-red-600";
}

export function TempoRespostaCard() {
  const { currentTenant } = useTenant();
  const [data, setData] = useState<TempoRespostaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [slaLimit, setSlaLimit] = useState<3 | 5>(5);

  const load = async () => {
    if (!currentTenant) return;
    setLoading(true);
    try {
      const { data: rows, error } = await (supabase.rpc as any)("get_tempo_primeiro_contato", {
        p_tenant_id: currentTenant.id,
      });
      if (error) throw error;
      setData(((rows as unknown) as TempoRespostaRow[]) || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [currentTenant?.id]);

  const slaField = slaLimit === 3 ? "dentro_sla_3min" : "dentro_sla_5min";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4" />
              Tempo de Primeiro Contato
            </CardTitle>
            <CardDescription>
              Quanto tempo o corretor demora para responder após receber o lead
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-md border overflow-hidden text-xs">
              <button
                className={`px-2 py-1 ${slaLimit === 3 ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                onClick={() => setSlaLimit(3)}
              >
                SLA 3min
              </button>
              <button
                className={`px-2 py-1 ${slaLimit === 5 ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                onClick={() => setSlaLimit(5)}
              >
                SLA 5min
              </button>
            </div>
            <Button variant="ghost" size="icon" onClick={load} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loading text="Carregando métricas..." />
          </div>
        ) : data.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            Nenhum dado disponível. Os corretores precisam ter leads atribuídos com <code>assigned_at</code> registrado.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="text-left py-2 font-medium">Corretor</th>
                  <th className="text-center py-2 font-medium">Recebidos</th>
                  <th className="text-center py-2 font-medium">Respondidos</th>
                  <th className="text-center py-2 font-medium">Sem resposta</th>
                  <th className="text-center py-2 font-medium">Média</th>
                  <th className="text-center py-2 font-medium">Melhor</th>
                  <th className="text-center py-2 font-medium">Pior</th>
                  <th className="text-center py-2 font-medium">Dentro SLA</th>
                </tr>
              </thead>
              <tbody>
                {data.map((row) => {
                  const slaCount = row[slaField as keyof TempoRespostaRow] as number;
                  const slaPercent = row.respondidos > 0 ? Math.round((slaCount / row.respondidos) * 100) : 0;
                  return (
                    <tr key={row.user_id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="py-2 font-medium">{row.full_name}</td>
                      <td className="text-center py-2">{row.total_atribuidos}</td>
                      <td className="text-center py-2">
                        <span className="flex items-center justify-center gap-1 text-green-600">
                          <CheckCircle2 className="h-3 w-3" />
                          {row.respondidos}
                        </span>
                      </td>
                      <td className="text-center py-2">
                        <span className="flex items-center justify-center gap-1 text-red-500">
                          <XCircle className="h-3 w-3" />
                          {row.sem_resposta}
                        </span>
                      </td>
                      <td className={`text-center py-2 font-semibold ${getSlaColor(row.media_minutos)}`}>
                        {formatMinutes(row.media_minutos)}
                      </td>
                      <td className="text-center py-2 text-green-600">
                        <span className="flex items-center justify-center gap-1">
                          <TrendingDown className="h-3 w-3" />
                          {formatMinutes(row.min_minutos)}
                        </span>
                      </td>
                      <td className="text-center py-2 text-red-500">
                        <span className="flex items-center justify-center gap-1">
                          <TrendingUp className="h-3 w-3" />
                          {formatMinutes(row.max_minutos)}
                        </span>
                      </td>
                      <td className="text-center py-2">
                        <Badge
                          className={slaPercent >= 80 ? "bg-green-500 text-white" : slaPercent >= 50 ? "bg-yellow-500 text-white" : "bg-red-500 text-white"}
                        >
                          {slaPercent}% ({slaCount})
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
