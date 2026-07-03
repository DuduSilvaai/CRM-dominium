import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Users } from "lucide-react";
import CorretorCard from "@/components/corretores/CorretorCard";
import CorretorForm from "@/components/corretores/CorretorForm";
import { TempoRespostaCard } from "@/components/corretores/TempoRespostaCard";
import { RelatorioAceiteCard } from "@/components/corretores/RelatorioAceiteCard";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Loading } from "@/components/ui/loading";
import { useNavigate } from "react-router-dom";

export default function Corretores() {
  const [searchTerm, setSearchTerm] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedCorretor, setSelectedCorretor] = useState<any>(null);
  const navigate = useNavigate();
  const { currentTenant } = useTenant();

  const { data: corretores, isLoading, refetch } = useQuery({
    queryKey: ["corretores", currentTenant?.id],
    enabled: !!currentTenant,
    queryFn: async () => {
      // Get corretor members directly from tenant_members (role is stored here)
      const { data: members, error: membersError } = await supabase
        .from("tenant_members")
        .select("user_id")
        .eq("tenant_id", currentTenant!.id)
        .eq("is_active", true)
        .eq("role", "corretor");

      if (membersError) throw membersError;

      const corretorIds = members?.map(m => m.user_id) || [];
      if (corretorIds.length === 0) return [];

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .in("id", corretorIds)
        .eq("is_approved", true)
        .order("full_name", { ascending: true });

      if (error) throw error;
      return data;
    },
  });

  const filteredCorretores = corretores?.filter((corretor) =>
    corretor.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    corretor.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleEdit = (corretor: any) => {
    setSelectedCorretor(corretor);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setSelectedCorretor(null);
    refetch();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Equipe</h1>
          <p className="text-muted-foreground">
            Visualize os membros da sua equipe
          </p>
        </div>
        <Button 
          variant="outline" 
          onClick={() => navigate("/settings?tab=users")} 
          className="gap-2"
        >
          <Users className="h-4 w-4" />
          Gerenciar Usuários
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar corretores..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loading text="Carregando corretores..." />
        </div>
      ) : filteredCorretores && filteredCorretores.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCorretores.map((corretor) => (
            <CorretorCard
              key={corretor.id}
              corretor={corretor}
              onEdit={() => handleEdit(corretor)}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <p className="text-muted-foreground">Nenhum corretor encontrado</p>
          <p className="text-sm text-muted-foreground mt-2">
            Para adicionar corretores, vá em Gerenciar Usuários e crie um usuário com a função "Corretor"
          </p>
        </div>
      )}

      {/* Relatório aceite/rejeição (Ponto 6) */}
      <RelatorioAceiteCard />

      {/* Métrica de tempo de primeiro contato (Pontos 3+4) */}
      <TempoRespostaCard />

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-w-md">
          <CorretorForm
            corretor={selectedCorretor}
            onClose={handleCloseForm}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
