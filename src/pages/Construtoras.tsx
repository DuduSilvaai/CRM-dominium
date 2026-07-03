import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, X } from "lucide-react";
import { ConstrutorCard } from "@/components/construtoras/ConstrutorCard";
import { ConstrutorForm } from "@/components/construtoras/ConstrutorForm";
import { Loading } from "@/components/ui/loading";

interface Construtora {
  id: string;
  nome: string;
  cnpj?: string;
  telefone?: string;
  email?: string;
  website?: string;
  endereco?: string;
  cidade?: string;
  estado?: string;
  bairro?: string;
  logo_url?: string;
  observacoes?: string;
  created_at: string;
  updated_at: string;
}

export default function Construtoras() {
  const [searchTerm, setSearchTerm] = useState("");
  const [bairroFilter, setBairroFilter] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedConstrutora, setSelectedConstrutora] = useState<Construtora | null>(null);

  const { currentTenant } = useTenant();

  const { data: construtoras, isLoading, refetch } = useQuery({
    queryKey: ["construtoras", currentTenant?.id],
    enabled: !!currentTenant,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("construtoras")
        .select("*")
        .eq("tenant_id", currentTenant!.id)
        .order("nome");

      if (error) throw error;
      return data as Construtora[];
    },
  });

  // Get unique bairros for filter
  const uniqueBairros = [...new Set(construtoras?.map(c => c.bairro).filter(Boolean) || [])].sort();

  const filteredConstrutoras = construtoras?.filter((c) => {
    const search = searchTerm.toLowerCase();
    const matchesSearch = 
      c.nome.toLowerCase().includes(search) ||
      c.cnpj?.toLowerCase().includes(search) ||
      c.cidade?.toLowerCase().includes(search) ||
      c.bairro?.toLowerCase().includes(search);
    
    const matchesBairro = !bairroFilter || c.bairro === bairroFilter;
    
    return matchesSearch && matchesBairro;
  });

  const handleEdit = (construtora: Construtora) => {
    setSelectedConstrutora(construtora);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setSelectedConstrutora(null);
    refetch();
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h1 className="text-3xl font-bold">Parceiros</h1>
          <Button onClick={() => setIsFormOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4 mr-2" />
            Nova Construtora
          </Button>
        </div>

        <Card className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar construtoras..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              <Select value={bairroFilter} onValueChange={setBairroFilter}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="Filtrar por bairro" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os bairros</SelectItem>
                  {uniqueBairros.map((bairro) => (
                    <SelectItem key={bairro} value={bairro!}>
                      {bairro}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {bairroFilter && (
                <Button variant="outline" size="icon" onClick={() => setBairroFilter("")}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {isLoading ? (
            <div className="col-span-full flex items-center justify-center py-12">
              <Loading text="Carregando construtoras..." />
            </div>
          ) : filteredConstrutoras && filteredConstrutoras.length > 0 ? (
            filteredConstrutoras.map((construtora) => (
              <ConstrutorCard
                key={construtora.id}
                construtora={construtora}
                onEdit={handleEdit}
                onRefetch={refetch}
              />
            ))
          ) : (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              Nenhuma construtora encontrada
            </div>
          )}
        </div>
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <ConstrutorForm
            construtora={selectedConstrutora}
            onClose={handleCloseForm}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
