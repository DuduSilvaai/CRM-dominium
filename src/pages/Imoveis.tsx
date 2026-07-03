import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Filter, Download, X } from "lucide-react";
import PropertyCard from "@/components/imoveis/PropertyCard";
import PropertyForm from "@/components/imoveis/PropertyForm";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Loading } from "@/components/ui/loading";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export default function Imoveis() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState<any>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  
  // Open form if ?new=true is in URL
  useEffect(() => {
    if (searchParams.get("new") === "true") {
      setIsFormOpen(true);
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);
  
  // Filter states
  const [filterNeighborhood, setFilterNeighborhood] = useState("");
  const [filterCity, setFilterCity] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterMinPrice, setFilterMinPrice] = useState("");
  const [filterMaxPrice, setFilterMaxPrice] = useState("");
  const [filterMinArea, setFilterMinArea] = useState("");
  const [filterMaxArea, setFilterMaxArea] = useState("");

  const { currentTenant } = useTenant();

  const { data: properties, isLoading, refetch } = useQuery({
    queryKey: ["properties", currentTenant?.id],
    enabled: !!currentTenant,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("empreendimentos")
        .select("*, profiles:responsible_agent(full_name, phone), construtoras:construtora_id(id, nome, responsavel_nome, responsavel_telefone)")
        .eq("tenant_id", currentTenant!.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
  });

  const filteredProperties = properties?.filter((property) => {
    // Normalize function for case-insensitive and accent-insensitive comparison
    const normalize = (str: string | null | undefined) => 
      str?.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") || "";
    
    // Search term filter (case-insensitive)
    const matchesSearch = !searchTerm || 
      normalize(property.title).includes(normalize(searchTerm)) ||
      normalize(property.type).includes(normalize(searchTerm)) ||
      normalize(property.city).includes(normalize(searchTerm)) ||
      normalize(property.neighborhood).includes(normalize(searchTerm));
    
    // Neighborhood filter (case-insensitive)
    const matchesNeighborhood = !filterNeighborhood || 
      normalize(property.neighborhood).includes(normalize(filterNeighborhood));
    
    // City filter (case-insensitive)
    const matchesCity = !filterCity || 
      normalize(property.city).includes(normalize(filterCity));
    
    // Status filter
    const matchesStatus = !filterStatus || property.status === filterStatus;
    
    // Price filter
    const matchesMinPrice = !filterMinPrice || (property.price && property.price >= parseFloat(filterMinPrice));
    const matchesMaxPrice = !filterMaxPrice || (property.price && property.price <= parseFloat(filterMaxPrice));
    
    // Area filter
    const matchesMinArea = !filterMinArea || (property.area && property.area >= parseFloat(filterMinArea));
    const matchesMaxArea = !filterMaxArea || (property.area && property.area <= parseFloat(filterMaxArea));
    
    return matchesSearch && matchesNeighborhood && matchesCity && matchesStatus && 
           matchesMinPrice && matchesMaxPrice && matchesMinArea && matchesMaxArea;
  });

  const handleEdit = (property: any) => {
    setSelectedProperty(property);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setSelectedProperty(null);
    refetch();
  };

  const exportToCSV = () => {
    if (!filteredProperties || filteredProperties.length === 0) {
      toast.error("Nenhum imóvel para exportar");
      return;
    }

    const headers = [
      "Título",
      "Tipo",
      "Status",
      "Preço",
      "Área (m²)",
      "Quartos",
      "Banheiros",
      "Vagas",
      "Endereço",
      "Bairro",
      "Cidade",
      "Estado",
      "Corretor Responsável",
    ];

    const rows = filteredProperties.map((p) => [
      p.title || p.name || "",
      p.type || "",
      p.status || "",
      p.price ? `R$ ${p.price.toLocaleString("pt-BR")}` : "",
      p.area || "",
      p.bedrooms || "",
      p.bathrooms || "",
      p.parking_spaces || "",
      p.address || "",
      p.neighborhood || "",
      p.city || "",
      p.state || "",
      p.profiles?.full_name || "",
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")),
    ].join("\n");

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `imoveis_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    toast.success(`${filteredProperties.length} imóveis exportados com sucesso`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Empreendimentos</h1>
          <p className="text-muted-foreground">
            Gerencie todos os seus empreendimentos
          </p>
        </div>
        <Button onClick={() => setIsFormOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Novo Imóvel
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar imóveis..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Sheet open={isFilterOpen} onOpenChange={setIsFilterOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Filter className="h-4 w-4" />
                Filtros
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Filtros Avançados</SheetTitle>
              </SheetHeader>
              <div className="space-y-4 mt-6">
                <div className="space-y-2">
                  <Label htmlFor="filter-neighborhood">Bairro</Label>
                  <Input
                    id="filter-neighborhood"
                    placeholder="Ex: Centro"
                    value={filterNeighborhood}
                    onChange={(e) => setFilterNeighborhood(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="filter-city">Cidade</Label>
                  <Input
                    id="filter-city"
                    placeholder="Ex: São Paulo"
                    value={filterCity}
                    onChange={(e) => setFilterCity(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="filter-status">Situação</Label>
                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger id="filter-status">
                      <SelectValue placeholder="Selecione a situação" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="disponivel">Disponível</SelectItem>
                      <SelectItem value="vendido">Vendido</SelectItem>
                      <SelectItem value="reservado">Reservado</SelectItem>
                      <SelectItem value="em_construcao">Em Construção</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Faixa de Preço</Label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      placeholder="Mínimo"
                      value={filterMinPrice}
                      onChange={(e) => setFilterMinPrice(e.target.value)}
                    />
                    <Input
                      type="number"
                      placeholder="Máximo"
                      value={filterMaxPrice}
                      onChange={(e) => setFilterMaxPrice(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Área Construída (m²)</Label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      placeholder="Mínimo"
                      value={filterMinArea}
                      onChange={(e) => setFilterMinArea(e.target.value)}
                    />
                    <Input
                      type="number"
                      placeholder="Máximo"
                      value={filterMaxArea}
                      onChange={(e) => setFilterMaxArea(e.target.value)}
                    />
                  </div>
                </div>

                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => {
                    setFilterNeighborhood("");
                    setFilterCity("");
                    setFilterStatus("");
                    setFilterMinPrice("");
                    setFilterMaxPrice("");
                    setFilterMinArea("");
                    setFilterMaxArea("");
                  }}
                >
                  <X className="h-4 w-4 mr-2" />
                  Limpar Filtros
                </Button>
              </div>
            </SheetContent>
          </Sheet>
          <Button variant="outline" className="gap-2" onClick={exportToCSV}>
            <Download className="h-4 w-4" />
            Relatório
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loading text="Carregando imóveis..." />
        </div>
      ) : filteredProperties && filteredProperties.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProperties.map((property) => (
            <PropertyCard
              key={property.id}
              property={property}
              onEdit={() => handleEdit(property)}
              onDelete={() => refetch()}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <p className="text-muted-foreground">Nenhum imóvel encontrado</p>
        </div>
      )}

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent
          className="p-0 gap-0 w-screen h-[100dvh] max-w-none rounded-none border-0 sm:w-full sm:max-w-4xl sm:h-auto sm:max-h-[90vh] sm:rounded-lg sm:border flex flex-col overflow-hidden"
        >
          <PropertyForm
            property={selectedProperty}
            onClose={handleCloseForm}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
