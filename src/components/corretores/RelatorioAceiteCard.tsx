import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { BarChart2, CheckCircle2, XCircle, Clock, RefreshCw } from "lucide-react";

interface RelatorioRow {
  user_id: string;
  full_name: string;
  recebidos: number;
  aceitos: number;
  recusados: number;
  pendentes: number;
  taxa_aceite: number | null;
}

type Periodo = "7d" | "30d" | "90d";

const PERIODOS: { label: string; value: Periodo; days: number }[] = [
  { label: "7 dias", value: "7d", days: 7 },
  { label: "30 dias", value: "30d", days: 30 },
  { label: "90 dias", value: "90d", days: 90 },
];

function getTaxaBadge(taxa: number | null) {
  if (taxa === null) return <Badge variant="outline">—</Badge>;
  if (taxa >= 80) return <Badge className="bg-green-500 text-white">{taxa}%</Badge>;
  if (taxa >= 50) return <Badge className="bg-yellow-500 text-white">{taxa}%</Badge>;
  return <Badge className="bg-red-500 text-white">{taxa}%</Badge>;
}

export function RelatorioAceiteCard() {
  const { currentTenant } = useTenant();
  const [data, setData] = useState<RelatorioRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodo, setPeriodo] = useState<Periodo>("30d");

  const load = async () => {
    if (!currentTenant) return;
    setLoading(true);
    try {
      const days = PERIODOS.find((p) => p.value === periodo)?.days ?? 30;
      const dateFrom = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
      const { data: rows, error } = await (supabase.rpc as any)("get_relatorio_aceite", {
        p_tenant_id: currentTenant.id,
        p_date_from: dateFrom,
        p_date_to: new Date().toISOString(),
      });
      if (error) throw error;
      setData(((rows as unknown) as RelatorioRow[]) || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [currentTenant?.id, periodo]);

  const totals = data.reduce(
    (acc, r) => ({
      recebidos: acc.recebidos + r.recebidos,
      aceitos: acc.aceitos + r.aceitos,
      recusados: acc.recusados + r.recusados,
      pendentes: acc.pendentes + r.pendentes,
    }),
    { recebidos: 0, aceitos: 0, recusados: 0, pendentes: 0 }
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart2 className="h-4 w-4" />
              Leads Recebidos × Aceitos × Recusados
            </CardTitle>
            <CardDescription>
              Acompanhe a taxa de aceite de leads por corretor
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-md border overflow-hidden text-xs">
              {PERIODOS.map((p) => (
                <button
                  key={p.value}
                  className={`px-2 py-1 ${periodo === p.value ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                  onClick={() => setPeriodo(p.value)}
                >
                  {p.label}
                </button>
              ))}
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
            <Loading text="Carregando relatório..." />
          </div>
        ) : data.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            Nenhuma atribuição registrada no período selecionado.
          </p>
        ) : (
          <div className="space-y-4">
            {/* Totais */}
            <div className="grid grid-cols-4 gap-3">
              {[
                { label: "Recebidos", value: totals.recebidos, icon: <BarChart2 className="h-4 w-4 text-blue-500" />, color: "text-blue-600" },
                { label: "Aceitos", value: totals.aceitos, icon: <CheckCircle2 className="h-4 w-4 text-green-500" />, color: "text-green-600" },
                { label: "Recusados", value: totals.recusados, icon: <XCircle className="h-4 w-4 text-red-500" />, color: "text-red-600" },
                { label: "Pendentes", value: totals.pendentes, icon: <Clock className="h-4 w-4 text-yellow-500" />, color: "text-yellow-600" },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border p-3 text-center">
                  <div className="flex justify-center mb-1">{item.icon}</div>
                  <div className={`text-xl font-bold ${item.color}`}>{item.value}</div>
                  <div className="text-xs text-muted-foreground">{item.label}</div>
                </div>
              ))}
            </div>

            {/* Tabela por corretor */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="text-left py-2 font-medium">Corretor</th>
                    <th className="text-center py-2 font-medium">Recebidos</th>
                    <th className="text-center py-2 font-medium">Aceitos</th>
                    <th className="text-center py-2 font-medium">Recusados</th>
                    <th className="text-center py-2 font-medium">Pendentes</th>
                    <th className="text-center py-2 font-medium">Taxa aceite</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((row) => (
                    <tr key={row.user_id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="py-2 font-medium">{row.full_name}</td>
                      <td className="text-center py-2">{row.recebidos}</td>
                      <td className="text-center py-2 text-green-600 font-medium">{row.aceitos}</td>
                      <td className="text-center py-2 text-red-500">{row.recusados}</td>
                      <td className="text-center py-2 text-yellow-600">{row.pendentes}</td>
                      <td className="text-center py-2">{getTaxaBadge(row.taxa_aceite)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
