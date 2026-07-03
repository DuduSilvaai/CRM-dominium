import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Filter, X, Check } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useTenantTags, type LeadTag } from "@/hooks/useLeadTags";
import { useTenant } from "@/contexts/TenantContext";

interface Stage {
  id: string;
  name: string;
  slug?: string;
}

interface Profile {
  id: string;
  full_name: string;
}

export interface LeadFiltersState {
  stage: string;
  status: string;
  source: string;
  assignedTo: string;
  propertyType: string;
  priceRange: string;
  dateFrom: Date | undefined;
  dateTo: Date | undefined;
  tagIds: string[];
}

interface LeadFiltersProps {
  filters: LeadFiltersState;
  onFiltersChange: (filters: LeadFiltersState) => void;
  stages: Stage[];
  profiles: Profile[];
}

const SOURCES = [
  { value: "all", label: "Todas" },
  { value: "manual", label: "Manual" },
  { value: "api", label: "API" },
  { value: "site", label: "Site" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "planilha", label: "Planilha" },
];

const PROPERTY_TYPES = [
  { value: "all", label: "Todos" },
  { value: "apartamento", label: "Apartamento" },
  { value: "casa", label: "Casa" },
  { value: "terreno", label: "Terreno" },
  { value: "comercial", label: "Comercial" },
  { value: "rural", label: "Rural" },
];

const PRICE_RANGES = [
  { value: "all", label: "Todas" },
  { value: "0-300000", label: "Até R$ 300 mil" },
  { value: "300000-500000", label: "R$ 300 mil - R$ 500 mil" },
  { value: "500000-800000", label: "R$ 500 mil - R$ 800 mil" },
  { value: "800000-1500000", label: "R$ 800 mil - R$ 1,5 mi" },
  { value: "1500000+", label: "Acima de R$ 1,5 mi" },
];

export function LeadFilters({ filters, onFiltersChange, stages, profiles }: LeadFiltersProps) {
  const { currentTenant } = useTenant();
  const { tags: allTags } = useTenantTags(currentTenant?.id);

  const activeFiltersCount = [
    filters.stage !== "all",
    filters.status !== "all",
    filters.source !== "all",
    filters.assignedTo !== "all",
    filters.propertyType !== "all",
    filters.priceRange !== "all",
    filters.dateFrom !== undefined,
    filters.dateTo !== undefined,
    (filters.tagIds?.length || 0) > 0,
  ].filter(Boolean).length;

  const clearFilters = () => {
    onFiltersChange({
      stage: "all",
      status: "all",
      source: "all",
      assignedTo: "all",
      propertyType: "all",
      priceRange: "all",
      dateFrom: undefined,
      dateTo: undefined,
      tagIds: [],
    });
  };

  const updateFilter = (key: keyof LeadFiltersState, value: any) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  const toggleTag = (tagId: string) => {
    const current = filters.tagIds || [];
    const next = current.includes(tagId)
      ? current.filter((id) => id !== tagId)
      : [...current, tagId];
    updateFilter("tagIds", next);
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" className="relative">
          <Filter className="mr-2 h-4 w-4" />
          Filtros
          {activeFiltersCount > 0 && (
            <Badge variant="destructive" className="ml-2 h-5 w-5 p-0 flex items-center justify-center text-xs">
              {activeFiltersCount}
            </Badge>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-[320px] sm:w-[400px]">
        <SheetHeader>
          <SheetTitle className="flex items-center justify-between">
            Filtros Avançados
            {activeFiltersCount > 0 && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="mr-1 h-4 w-4" />
                Limpar
              </Button>
            )}
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-6 mt-6">
          {/* Stage */}
          <div className="space-y-2">
            <Label>Etapa do Funil</Label>
            <Select value={filters.stage} onValueChange={(v) => updateFilter("stage", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Todas as etapas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as etapas</SelectItem>
                {stages.map((stage) => (
                  <SelectItem key={stage.id} value={stage.slug || stage.name}>
                    {stage.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Status */}
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={filters.status} onValueChange={(v) => updateFilter("status", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Todos os status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="active">Ativos</SelectItem>
                <SelectItem value="won">Ganhos</SelectItem>
                <SelectItem value="lost">Perdidos</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <Label>Etiquetas</Label>
            {allTags.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Nenhuma etiqueta criada. Crie em Configurações → Etiquetas.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-1 rounded-md border">
                {allTags.map((tag) => {
                  const active = (filters.tagIds || []).includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium transition-all"
                      style={{
                        backgroundColor: active ? `${tag.color}33` : "transparent",
                        color: tag.color,
                        border: `1px solid ${active ? tag.color : `${tag.color}55`}`,
                      }}
                    >
                      {active && <Check className="h-3 w-3" />}
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: tag.color }}
                      />
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>


          {/* Source */}
          <div className="space-y-2">
            <Label>Origem</Label>
            <Select value={filters.source} onValueChange={(v) => updateFilter("source", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Todas as origens" />
              </SelectTrigger>
              <SelectContent>
                {SOURCES.map((source) => (
                  <SelectItem key={source.value} value={source.value}>
                    {source.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Assigned To */}
          <div className="space-y-2">
            <Label>Corretor</Label>
            <Select value={filters.assignedTo} onValueChange={(v) => updateFilter("assignedTo", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Todos os corretores" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os corretores</SelectItem>
                {profiles.map((profile) => (
                  <SelectItem key={profile.id} value={profile.id}>
                    {profile.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Property Type */}
          <div className="space-y-2">
            <Label>Tipo de Imóvel</Label>
            <Select value={filters.propertyType} onValueChange={(v) => updateFilter("propertyType", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Todos os tipos" />
              </SelectTrigger>
              <SelectContent>
                {PROPERTY_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Price Range */}
          <div className="space-y-2">
            <Label>Faixa de Preço</Label>
            <Select value={filters.priceRange} onValueChange={(v) => updateFilter("priceRange", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Todas as faixas" />
              </SelectTrigger>
              <SelectContent>
                {PRICE_RANGES.map((range) => (
                  <SelectItem key={range.value} value={range.value}>
                    {range.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date Range */}
          <div className="space-y-2">
            <Label>Período de Criação</Label>
            <div className="flex gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "flex-1 justify-start text-left font-normal",
                      !filters.dateFrom && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {filters.dateFrom ? format(filters.dateFrom, "dd/MM/yy", { locale: ptBR }) : "De"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={filters.dateFrom}
                    onSelect={(d) => updateFilter("dateFrom", d)}
                    initialFocus
                    className="pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>

              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "flex-1 justify-start text-left font-normal",
                      !filters.dateTo && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {filters.dateTo ? format(filters.dateTo, "dd/MM/yy", { locale: ptBR }) : "Até"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={filters.dateTo}
                    onSelect={(d) => updateFilter("dateTo", d)}
                    initialFocus
                    className="pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
