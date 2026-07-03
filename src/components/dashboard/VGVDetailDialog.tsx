import { useMemo, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { DollarSign, TrendingUp, ShoppingCart, ExternalLink, AlertTriangle, Users } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";

export interface VGVLead {
  id: string;
  name: string;
  deal_value: number;
  closed_at: string;
}

export interface VGVRanking {
  id: string;
  full_name: string;
  email: string;
  total_vgv: number;
  won_count: number;
  leads: VGVLead[];
}

interface VGVDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  corretor: VGVRanking | null;
  // Consolidated mode props
  showAllMode?: boolean;
  allCorretores?: VGVRanking[];
  unassignedVGV?: number;
  unassignedLeads?: VGVLead[];
}

interface MonthlyVGV {
  month: string;
  vgv: number;
}

export function VGVDetailDialog({ 
  open, 
  onOpenChange, 
  corretor,
  showAllMode = false,
  allCorretores = [],
  unassignedVGV = 0,
  unassignedLeads = [],
}: VGVDetailDialogProps) {
  const navigate = useNavigate();
  const [monthlyData, setMonthlyData] = useState<MonthlyVGV[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Calculate totals for consolidated mode
  const consolidatedStats = useMemo(() => {
    if (!showAllMode) return null;
    
    const totalVGV = allCorretores.reduce((sum, c) => sum + c.total_vgv, 0) + unassignedVGV;
    const totalWonCount = allCorretores.reduce((sum, c) => sum + c.won_count, 0) + unassignedLeads.length;
    const ticketMedio = totalWonCount > 0 ? totalVGV / totalWonCount : 0;
    
    // Collect all leads
    const allLeads: (VGVLead & { corretor_name?: string })[] = [];
    allCorretores.forEach(c => {
      c.leads.forEach(lead => {
        allLeads.push({ ...lead, corretor_name: c.full_name });
      });
    });
    unassignedLeads.forEach(lead => {
      allLeads.push({ ...lead, corretor_name: undefined });
    });
    
    // Sort by deal_value descending
    allLeads.sort((a, b) => b.deal_value - a.deal_value);
    
    return { totalVGV, totalWonCount, ticketMedio, allLeads };
  }, [showAllMode, allCorretores, unassignedVGV, unassignedLeads]);

  const ticketMedio = useMemo(() => {
    if (!corretor || corretor.won_count === 0) return 0;
    return corretor.total_vgv / corretor.won_count;
  }, [corretor]);

  useEffect(() => {
    if (open && corretor && !showAllMode) {
      loadMonthlyHistory(corretor.id);
    }
  }, [open, corretor, showAllMode]);

  const loadMonthlyHistory = async (corretorId: string) => {
    try {
      setLoadingHistory(true);
      const now = new Date();
      const months: MonthlyVGV[] = [];

      // Get data for last 6 months
      for (let i = 5; i >= 0; i--) {
        const monthDate = subMonths(now, i);
        const start = startOfMonth(monthDate);
        const end = endOfMonth(monthDate);

        const { data } = await supabase
          .from("leads")
          .select("deal_value, closed_at, updated_at")
          .eq("assigned_to", corretorId)
          .eq("status", "won")
          .gte("closed_at", start.toISOString())
          .lte("closed_at", end.toISOString());

        // Also check updated_at for leads without closed_at
        const { data: dataFallback } = await supabase
          .from("leads")
          .select("deal_value, closed_at, updated_at")
          .eq("assigned_to", corretorId)
          .eq("status", "won")
          .is("closed_at", null)
          .gte("updated_at", start.toISOString())
          .lte("updated_at", end.toISOString());

        const allLeads = [...(data || []), ...(dataFallback || [])];
        const totalVGV = allLeads.reduce((sum, l) => sum + (l.deal_value || 0), 0);

        months.push({
          month: format(monthDate, "MMM/yy", { locale: ptBR }),
          vgv: totalVGV,
        });
      }

      setMonthlyData(months);
    } catch (error) {
      console.error("Error loading monthly history:", error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "-";
    return format(new Date(dateStr), "dd/MM/yyyy", { locale: ptBR });
  };

  // Consolidated Mode View
  if (showAllMode) {
    if (!consolidatedStats) return null;
    
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="w-[95vw] max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-green-500" />
              Detalhes VGV Total
            </DialogTitle>
          </DialogHeader>

          {/* Summary Cards */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <Card>
              <CardContent className="pt-3 pb-2 px-2 sm:px-3 text-center">
                <DollarSign className="h-5 w-5 mx-auto mb-1 text-green-500" />
                <p className="text-xs text-muted-foreground">VGV Total</p>
                <p className="font-bold text-sm sm:text-base text-green-500">
                  {formatCurrency(consolidatedStats.totalVGV)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-3 pb-2 px-2 sm:px-3 text-center">
                <ShoppingCart className="h-5 w-5 mx-auto mb-1 text-blue-500" />
                <p className="text-xs text-muted-foreground">Total Vendas</p>
                <p className="font-bold text-sm sm:text-base">{consolidatedStats.totalWonCount}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-3 pb-2 px-2 sm:px-3 text-center">
                <TrendingUp className="h-5 w-5 mx-auto mb-1 text-orange-500" />
                <p className="text-xs text-muted-foreground">Ticket Médio</p>
                <p className="font-bold text-sm sm:text-base text-orange-500">
                  {formatCurrency(consolidatedStats.ticketMedio)}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Unassigned VGV Warning */}
          {unassignedVGV > 0 && (
            <div className="p-2 sm:p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
              <p className="text-xs sm:text-sm text-yellow-600 dark:text-yellow-400 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <span>{formatCurrency(unassignedVGV)} em vendas não atribuídas a corretores</span>
              </p>
            </div>
          )}

          {/* VGV by Corretor Table */}
          <div className="space-y-2">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Users className="h-4 w-4" />
              VGV por Corretor
            </h3>
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-0">Corretor</TableHead>
                    <TableHead className="text-right whitespace-nowrap">VGV</TableHead>
                    <TableHead className="hidden sm:table-cell text-right">Vendas</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {unassignedVGV > 0 && (
                    <TableRow className="bg-yellow-500/5">
                      <TableCell className="font-medium text-yellow-600 dark:text-yellow-400 truncate max-w-[120px] sm:max-w-none">
                        👤 Não atribuído
                      </TableCell>
                      <TableCell className="text-right text-yellow-600 dark:text-yellow-400 font-medium whitespace-nowrap">
                        {formatCurrency(unassignedVGV)}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-right">{unassignedLeads.length}</TableCell>
                    </TableRow>
                  )}
                  {allCorretores
                    .filter(c => c.total_vgv > 0)
                    .map((corretor) => (
                      <TableRow key={corretor.id}>
                        <TableCell className="font-medium truncate max-w-[120px] sm:max-w-none">{corretor.full_name}</TableCell>
                        <TableCell className="text-right text-green-500 font-medium whitespace-nowrap">
                          {formatCurrency(corretor.total_vgv)}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-right">{corretor.won_count}</TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* All Sales Table */}
          {consolidatedStats.allLeads.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                📋 Todas as Vendas
              </h3>
              <div className="border rounded-lg overflow-hidden max-h-[300px] overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Lead</TableHead>
                      <TableHead className="text-right">Valor</TableHead>
                      <TableHead className="hidden sm:table-cell">Corretor</TableHead>
                      <TableHead className="hidden md:table-cell text-right">Data</TableHead>
                      <TableHead className="w-8"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {consolidatedStats.allLeads.map((lead) => (
                      <TableRow key={lead.id}>
                        <TableCell className="font-medium truncate max-w-[100px] sm:max-w-none">
                          {lead.name}
                        </TableCell>
                        <TableCell className="text-right text-green-500 font-medium whitespace-nowrap">
                          {formatCurrency(lead.deal_value)}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-muted-foreground truncate max-w-[80px]">
                          {lead.corretor_name || "-"}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-right text-muted-foreground">
                          {formatDate(lead.closed_at)}
                        </TableCell>
                        <TableCell className="p-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => {
                              onOpenChange(false);
                              navigate(`/leads/${lead.id}`);
                            }}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    );
  }

  // Single Corretor Mode View
  if (!corretor) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-green-500" />
            Detalhes VGV - {corretor.full_name}
          </DialogTitle>
        </DialogHeader>

        {/* Summary Cards */}
        <div className="grid grid-cols-3 gap-3">
          <Card>
            <CardContent className="pt-4 pb-3 px-3 text-center">
              <DollarSign className="h-5 w-5 mx-auto mb-1 text-green-500" />
              <p className="text-xs text-muted-foreground">Total VGV</p>
              <p className="font-bold text-sm sm:text-base text-green-500">
                {formatCurrency(corretor.total_vgv)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 px-3 text-center">
              <ShoppingCart className="h-5 w-5 mx-auto mb-1 text-blue-500" />
              <p className="text-xs text-muted-foreground">Vendas</p>
              <p className="font-bold text-sm sm:text-base">{corretor.won_count}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 px-3 text-center">
              <TrendingUp className="h-5 w-5 mx-auto mb-1 text-orange-500" />
              <p className="text-xs text-muted-foreground">Ticket Médio</p>
              <p className="font-bold text-sm sm:text-base text-orange-500">
                {formatCurrency(ticketMedio)}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Sales Table */}
        {corretor.leads.length > 0 && (
          <div className="space-y-2">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              📋 Vendas Realizadas
            </h3>
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Lead</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead className="text-right">Data</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {corretor.leads.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell className="font-medium">{lead.name}</TableCell>
                      <TableCell className="text-right text-green-500 font-medium">
                        {formatCurrency(lead.deal_value)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatDate(lead.closed_at)}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => {
                            onOpenChange(false);
                            navigate(`/leads/${lead.id}`);
                          }}
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {/* Monthly Evolution Chart */}
        <div className="space-y-2">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            📈 Evolução (últimos 6 meses)
          </h3>
          <div className="h-[200px]">
            {loadingHistory ? (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Carregando...
              </div>
            ) : monthlyData.some(d => d.vgv > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis 
                    dataKey="month" 
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                  />
                  <YAxis 
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                    tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
                  />
                  <Tooltip 
                    formatter={(value: number) => [formatCurrency(value), "VGV"]}
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                  />
                  <Bar dataKey="vgv" fill="#22c55e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Sem histórico no período
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
