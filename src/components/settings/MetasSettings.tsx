import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Target, Save } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface Corretor {
  id: string;
  full_name: string;
  email: string;
}

interface Meta {
  id?: string;
  user_id: string;
  meta_semanal: number;
  meta_mensal: number;
  meta_anual: number;
}

export function MetasSettings() {
  const { currentTenant } = useTenant();
  const [corretores, setCorretores] = useState<Corretor[]>([]);
  const [metas, setMetas] = useState<Record<string, Meta>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [globalMeta, setGlobalMeta] = useState({
    meta_semanal: 0,
    meta_mensal: 0,
    meta_anual: 0,
  });

  const applyToAll = (onlyEmpty: boolean) => {
    setMetas((prev) => {
      const updated = { ...prev };
      Object.keys(updated).forEach((userId) => {
        if (onlyEmpty) {
          // Only apply if all values are 0
          if (
            updated[userId].meta_semanal === 0 &&
            updated[userId].meta_mensal === 0 &&
            updated[userId].meta_anual === 0
          ) {
            updated[userId] = {
              ...updated[userId],
              meta_semanal: globalMeta.meta_semanal,
              meta_mensal: globalMeta.meta_mensal,
              meta_anual: globalMeta.meta_anual,
            };
          }
        } else {
          // Apply to all
          updated[userId] = {
            ...updated[userId],
            meta_semanal: globalMeta.meta_semanal,
            meta_mensal: globalMeta.meta_mensal,
            meta_anual: globalMeta.meta_anual,
          };
        }
      });
      return updated;
    });

    toast.success(
      onlyEmpty
        ? "Metas aplicadas aos corretores sem meta definida"
        : "Metas aplicadas a todos os corretores"
    );
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);

      if (!currentTenant) { setCorretores([]); setLoading(false); return; }

      // Get tenant member IDs
      const { data: members } = await supabase
        .from("tenant_members")
        .select("user_id")
        .eq("tenant_id", currentTenant.id)
        .eq("is_active", true);
      const memberIds = members?.map(m => m.user_id) || [];

      // Load corretores filtered by tenant members
      let corretoresData: Corretor[] = [];
      if (memberIds.length > 0) {
        const { data } = await supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", memberIds)
          .order("full_name");
        corretoresData = data || [];
      }
      setCorretores(corretoresData);

      // Load metas filtered by tenant
      const { data: metasData } = await supabase
        .from("corretor_metas")
        .select("*")
        .eq("tenant_id", currentTenant.id);

      const metasMap: Record<string, Meta> = {};
      (metasData || []).forEach((m) => {
        metasMap[m.user_id] = {
          id: m.id,
          user_id: m.user_id,
          meta_semanal: m.meta_semanal || 0,
          meta_mensal: m.meta_mensal || 0,
          meta_anual: m.meta_anual || 0,
        };
      });

      // Initialize empty metas for corretores without metas
      (corretoresData || []).forEach((c) => {
        if (!metasMap[c.id]) {
          metasMap[c.id] = {
            user_id: c.id,
            meta_semanal: 0,
            meta_mensal: 0,
            meta_anual: 0,
          };
        }
      });

      setMetas(metasMap);
    } catch (error) {
      console.error("Error loading data:", error);
      toast.error("Erro ao carregar dados");
    } finally {
      setLoading(false);
    }
  };

  const handleMetaChange = (userId: string, field: keyof Meta, value: string) => {
    const numValue = parseInt(value) || 0;
    setMetas((prev) => ({
      ...prev,
      [userId]: {
        ...prev[userId],
        [field]: numValue,
      },
    }));
  };

  const saveMetas = async () => {
    try {
      setSaving(true);

      const updates = Object.values(metas).map(async (meta) => {
        if (meta.id) {
          // Update existing
          const { error } = await supabase
            .from("corretor_metas")
            .update({
              meta_semanal: meta.meta_semanal,
              meta_mensal: meta.meta_mensal,
              meta_anual: meta.meta_anual,
            })
            .eq("id", meta.id);

          if (error) throw error;
        } else {
          // Insert new
          const { error } = await supabase
            .from("corretor_metas")
            .insert({
              user_id: meta.user_id,
              meta_semanal: meta.meta_semanal,
              meta_mensal: meta.meta_mensal,
              meta_anual: meta.meta_anual,
              tenant_id: currentTenant!.id,
            });

          if (error) throw error;
        }
      });

      await Promise.all(updates);
      toast.success("Metas salvas com sucesso!");
      loadData(); // Reload to get IDs for new entries
    } catch (error) {
      console.error("Error saving metas:", error);
      toast.error("Erro ao salvar metas");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="h-5 w-5" />
          Metas de Captação de Imóveis
        </CardTitle>
        <CardDescription>
          Configure as metas de captação de imóveis para cada corretor
        </CardDescription>
      </CardHeader>
      <CardContent>
        {corretores.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            Nenhum corretor cadastrado
          </div>
        ) : (
          <div className="space-y-6">
            {/* Apply to All Section */}
            <div className="p-4 border rounded-lg bg-muted/50 space-y-4">
              <Label className="text-sm font-medium">Aplicar Meta para Todos</Label>
              <div className="flex flex-wrap gap-4 items-end">
                <div>
                  <Label className="text-xs text-muted-foreground">Semanal</Label>
                  <Input
                    type="number"
                    min="0"
                    value={globalMeta.meta_semanal || ""}
                    onChange={(e) =>
                      setGlobalMeta((prev) => ({
                        ...prev,
                        meta_semanal: parseInt(e.target.value) || 0,
                      }))
                    }
                    className="w-20"
                    placeholder="0"
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Mensal</Label>
                  <Input
                    type="number"
                    min="0"
                    value={globalMeta.meta_mensal || ""}
                    onChange={(e) =>
                      setGlobalMeta((prev) => ({
                        ...prev,
                        meta_mensal: parseInt(e.target.value) || 0,
                      }))
                    }
                    className="w-20"
                    placeholder="0"
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Anual</Label>
                  <Input
                    type="number"
                    min="0"
                    value={globalMeta.meta_anual || ""}
                    onChange={(e) =>
                      setGlobalMeta((prev) => ({
                        ...prev,
                        meta_anual: parseInt(e.target.value) || 0,
                      }))
                    }
                    className="w-20"
                    placeholder="0"
                  />
                </div>
                <Button variant="secondary" onClick={() => applyToAll(false)}>
                  Aplicar para Todos
                </Button>
                <Button variant="outline" onClick={() => applyToAll(true)}>
                  Aplicar só vazios
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[250px]">Corretor</TableHead>
                    <TableHead className="text-center">Meta Semanal</TableHead>
                    <TableHead className="text-center">Meta Mensal</TableHead>
                    <TableHead className="text-center">Meta Anual</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {corretores.map((corretor) => {
                    const meta = metas[corretor.id] || { meta_semanal: 0, meta_mensal: 0, meta_anual: 0 };
                    return (
                      <TableRow key={corretor.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                              <AvatarFallback className="text-xs">
                                {corretor.full_name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="font-medium text-sm truncate">{corretor.full_name}</p>
                              <p className="text-xs text-muted-foreground truncate">{corretor.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0"
                            value={meta.meta_semanal || ""}
                            onChange={(e) => handleMetaChange(corretor.id, "meta_semanal", e.target.value)}
                            className="w-20 text-center mx-auto"
                            placeholder="0"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0"
                            value={meta.meta_mensal || ""}
                            onChange={(e) => handleMetaChange(corretor.id, "meta_mensal", e.target.value)}
                            className="w-20 text-center mx-auto"
                            placeholder="0"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0"
                            value={meta.meta_anual || ""}
                            onChange={(e) => handleMetaChange(corretor.id, "meta_anual", e.target.value)}
                            className="w-20 text-center mx-auto"
                            placeholder="0"
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="flex justify-end">
              <Button onClick={saveMetas} disabled={saving}>
                <Save className="h-4 w-4 mr-2" />
                {saving ? "Salvando..." : "Salvar Metas"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
