import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { MapPin, Upload, X, Loader2, Video, Image as ImageIcon, Plus, ArrowLeft } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isVideo, isImage, validateMediaFiles, processMediaFile, formatFileSize } from "@/lib/mediaUtils";
import { toast } from "sonner";
import { usePermissions } from "@/hooks/usePermissions";
import { useFormDraft } from "@/hooks/useFormDraft";

const propertySchema = z.object({
  title: z.string().min(1, "Título é obrigatório"),
  type: z.string().min(1, "Tipo é obrigatório"),
  responsible_agent: z.string().optional(),
  construtora_id: z.string().optional(),
  construction_company: z.string().optional(),
  description: z.string().optional(),
  price: z.string().optional(),
  status: z.string().default("disponivel"),
  area: z.string().optional(),
  bedrooms: z.string().optional(),
  bathrooms: z.string().optional(),
  parking_spaces: z.string().optional(),
  construction_year: z.string().optional(),
  condo_fee: z.string().optional(),
  iptu: z.string().optional(),
  address: z.string().min(1, "Endereço é obrigatório"),
  neighborhood: z.string().optional(),
  city: z.string().min(1, "Cidade é obrigatória"),
  state: z.string().min(1, "Estado é obrigatório"),
  postal_code: z.string().optional(),
});

interface PropertyFormProps {
  property?: any;
  onClose: () => void;
}

export default function PropertyForm({ property, onClose }: PropertyFormProps) {
  const { toast: toastHook } = useToast();
  const { currentTenant } = useTenant();
  const { isAdmin, isManager } = usePermissions();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [existingMedia, setExistingMedia] = useState<string[]>(property?.media_urls || []);
  const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0 });
  
  // New construtora dialog state
  const [isNewConstrutora, setIsNewConstrutora] = useState(false);
  const [newConstrutoraTipo, setNewConstrutoraTipo] = useState<"construtora" | "proprietario">("construtora");
  const [newConstrutoraNome, setNewConstrutoraNome] = useState("");
  const [newConstrutoraTelefone, setNewConstrutoraTelefone] = useState("");
  const [newConstrutoraBairro, setNewConstrutoraBairro] = useState("");
  const [newConstrutoraCidade, setNewConstrutoraCidade] = useState("");
  const [newResponsavelNome, setNewResponsavelNome] = useState("");
  const [newResponsavelTelefone, setNewResponsavelTelefone] = useState("");
  const [isCreatingConstrutora, setIsCreatingConstrutora] = useState(false);

  const { data: agents } = useQuery({
    queryKey: ["agents", currentTenant?.id],
    queryFn: async () => {
      if (!currentTenant) return [];
      const { data: members } = await supabase
        .from("tenant_members")
        .select("user_id")
        .eq("tenant_id", currentTenant.id)
        .eq("is_active", true);
      const memberIds = members?.map(m => m.user_id) || [];
      if (memberIds.length === 0) return [];
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", memberIds);
      if (error) throw error;
      return data;
    },
    enabled: !!currentTenant,
  });

  const { data: construtoras } = useQuery({
    queryKey: ["construtoras", currentTenant?.id],
    queryFn: async () => {
      if (!currentTenant) return [];
      const { data, error } = await supabase
        .from("construtoras")
        .select("id, nome, tipo")
        .eq("tenant_id", currentTenant.id)
        .order("nome");
      if (error) throw error;
      return data;
    },
    enabled: !!currentTenant,
  });

  const form = useForm({
    resolver: zodResolver(propertySchema),
    defaultValues: {
      title: property?.title || "",
      type: property?.type || "",
      responsible_agent: property?.responsible_agent || "",
      construtora_id: property?.construtora_id || "",
      construction_company: property?.construction_company || "",
      description: property?.description || "",
      price: property?.price?.toString() || "",
      status: property?.status || "disponivel",
      area: property?.area?.toString() || "",
      bedrooms: property?.bedrooms?.toString() || "",
      bathrooms: property?.bathrooms?.toString() || "",
      parking_spaces: property?.parking_spaces?.toString() || "",
      construction_year: property?.construction_year?.toString() || "",
      condo_fee: property?.condo_fee?.toString() || "",
      iptu: property?.iptu?.toString() || "",
      address: property?.address || "",
      neighborhood: property?.neighborhood || "",
      city: property?.city || "",
      state: property?.state || "",
      postal_code: property?.postal_code || "",
    },
  });
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = form;

  // Persist draft so iOS Safari/PWA doesn't lose data on background switch
  const draftKey = property?.id ? `property:${property.id}` : "property:new";
  const { clearDraft } = useFormDraft(draftKey, form, { enabled: true });

  const useCurrentLocation = async () => {
    setIsLocating(true);
    try {
      if (!navigator.geolocation) {
        throw new Error("Geolocalização não suportada");
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const data = await response.json();

          if (data.address) {
            setValue("address", data.address.road || data.display_name);
            setValue("neighborhood", data.address.suburb || data.address.neighbourhood || "");
            setValue("city", data.address.city || data.address.town || data.address.village || "");
            setValue("state", data.address.state || "");
            setValue("postal_code", data.address.postcode || "");
          }

          setIsLocating(false);
          toastHook({
            title: "Localização obtida",
            description: "Endereço preenchido automaticamente",
          });
        },
        (error) => {
          setIsLocating(false);
          toastHook({
            title: "Erro",
            description: "Não foi possível obter sua localização",
            variant: "destructive",
          });
        }
      );
    } catch (error) {
      setIsLocating(false);
      toastHook({
        title: "Erro",
        description: "Geolocalização não disponível",
        variant: "destructive",
      });
    }
  };

  const handleMediaChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    
    const newFiles = Array.from(e.target.files);
    const { validFiles, errors: validationErrors } = validateMediaFiles(
      newFiles, 
      existingMedia.length + mediaFiles.length
    );
    
    if (validationErrors.length > 0) {
      toastHook({
        title: "Atenção",
        description: validationErrors.join("\n"),
        variant: "destructive",
      });
    }
    
    if (validFiles.length > 0) {
      setMediaFiles([...mediaFiles, ...validFiles]);
    }
    
    // Reset input
    e.target.value = '';
  };

  const removeMedia = (index: number) => {
    setMediaFiles(mediaFiles.filter((_, i) => i !== index));
  };

  const removeExistingMedia = (url: string) => {
    setExistingMedia(existingMedia.filter((u) => u !== url));
  };

  const uploadMedia = async (): Promise<string[]> => {
    if (mediaFiles.length === 0) return [];
    
    const total = mediaFiles.length;
    setUploadProgress({ current: 0, total });
    
    const uploadPromises = mediaFiles.map(async (file, index) => {
      try {
        // Process file (compress if image)
        const processedFile = await processMediaFile(file);
        
        const fileExt = file.name.split(".").pop();
        const fileName = `${crypto.randomUUID()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("property-media")
          .upload(fileName, processedFile, {
            cacheControl: '3600',
            upsert: false
          });

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from("property-media")
          .getPublicUrl(fileName);

        setUploadProgress(prev => ({ ...prev, current: prev.current + 1 }));
        return publicUrl;
      } catch (error) {
        console.error(`Error uploading ${file.name}:`, error);
        setUploadProgress(prev => ({ ...prev, current: prev.current + 1 }));
        return null;
      }
    });

    const results = await Promise.all(uploadPromises);
    return results.filter((url): url is string => url !== null);
  };

  const onSubmit = async (data: any) => {
    setIsLoading(true);
    try {
      // Upload new media
      const newMediaUrls = await uploadMedia();
      const allMediaUrls = [...existingMedia, ...newMediaUrls];

      const baseData = {
        title: data.title,
        name: data.title,
        type: data.type,
        responsible_agent: data.responsible_agent || null,
        construtora_id: data.construtora_id || null,
        construction_company: data.construction_company || null,
        description: data.description || null,
        price: data.price ? parseFloat(data.price) : null,
        status: data.status,
        area: data.area ? parseFloat(data.area) : null,
        bedrooms: data.bedrooms ? parseInt(data.bedrooms) : null,
        bathrooms: data.bathrooms ? parseInt(data.bathrooms) : null,
        parking_spaces: data.parking_spaces ? parseInt(data.parking_spaces) : null,
        construction_year: data.construction_year ? parseInt(data.construction_year) : null,
        condo_fee: data.condo_fee ? parseFloat(data.condo_fee) : null,
        iptu: data.iptu ? parseFloat(data.iptu) : null,
        address: data.address,
        neighborhood: data.neighborhood || null,
        city: data.city,
        state: data.state,
        postal_code: data.postal_code || null,
        media_urls: allMediaUrls,
      };

      if (property) {
        const { error } = await supabase
          .from("empreendimentos")
          .update(baseData)
          .eq("id", property.id);

        if (error) throw error;

        toastHook({
          title: "Sucesso",
          description: "Imóvel atualizado com sucesso",
        });
      } else {
        const { error } = await supabase
          .from("empreendimentos")
          .insert([{ ...baseData, tenant_id: currentTenant!.id }]);

        if (error) throw error;

        toastHook({
          title: "Sucesso",
          description: "Imóvel cadastrado com sucesso",
        });
      }

      clearDraft();
      onClose();
    } catch (error: any) {
      toastHook({
        title: "Erro",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setUploadProgress({ current: 0, total: 0 });
    }
  };

  const renderMediaPreview = (url: string, index: number, isExisting: boolean) => {
    const isVideoFile = isVideo(url);
    
    return (
      <div key={`${isExisting ? 'existing' : 'new'}-${index}`} className="relative group">
        {isVideoFile ? (
          <>
            <video
              src={url}
              className="w-full h-32 object-cover rounded-lg bg-muted"
              muted
              playsInline
            />
            <Badge className="absolute bottom-2 left-2 bg-black/70 text-white">
              <Video className="h-3 w-3 mr-1" />
              Vídeo
            </Badge>
          </>
        ) : (
          <img
            src={url}
            alt={`Media ${index + 1}`}
            className="w-full h-32 object-cover rounded-lg"
          />
        )}
        <Button
          type="button"
          variant="destructive"
          size="icon"
          className="absolute top-2 right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={() => isExisting ? removeExistingMedia(url) : removeMedia(index)}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    );
  };

  const renderNewMediaPreview = (file: File, index: number) => {
    const isVideoFile = isVideo(file);
    const objectUrl = URL.createObjectURL(file);
    
    return (
      <div key={`new-${index}`} className="relative group">
        {isVideoFile ? (
          <>
            <video
              src={objectUrl}
              className="w-full h-32 object-cover rounded-lg bg-muted"
              muted
              playsInline
            />
            <Badge className="absolute bottom-2 left-2 bg-black/70 text-white">
              <Video className="h-3 w-3 mr-1" />
              Vídeo
            </Badge>
          </>
        ) : (
          <img
            src={objectUrl}
            alt={file.name}
            className="w-full h-32 object-cover rounded-lg"
          />
        )}
        <div className="absolute bottom-2 right-2">
          <Badge variant="secondary" className="text-xs">
            {formatFileSize(file.size)}
          </Badge>
        </div>
        <Button
          type="button"
          variant="destructive"
          size="icon"
          className="absolute top-2 right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={() => removeMedia(index)}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col h-full sm:h-auto sm:max-h-[90vh] min-h-0">
      {/* Sticky header with Back / title (helps iOS safe-area) */}
      <div
        className="sticky top-0 z-10 flex items-center gap-2 border-b bg-background px-4 py-3 sm:px-6"
        style={{ paddingTop: "max(env(safe-area-inset-top), 0.75rem)" }}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Voltar"
          className="shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold sm:text-xl">
            {property ? "Editar Imóvel" : "Novo Imóvel"}
          </h2>
          <p className="hidden truncate text-xs text-muted-foreground sm:block">
            {property ? "Atualize as informações do imóvel" : "Cadastre um novo imóvel"}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 space-y-6">

      <div className="space-y-4">
        <h3 className="font-semibold">Informações do Imóvel</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="title">Título *</Label>
            <Input id="title" {...register("title")} />
            {errors.title && (
              <p className="text-sm text-destructive">{String(errors.title.message)}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">Tipo *</Label>
            <Select onValueChange={(value) => setValue("type", value)} defaultValue={watch("type")}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o tipo" />
              </SelectTrigger>
              <SelectContent position="popper" sideOffset={4} className="z-[60] max-h-[50vh]">
                <SelectItem value="Casa">Casa</SelectItem>
                <SelectItem value="Apartamento">Apartamento</SelectItem>
                <SelectItem value="Cobertura">Cobertura</SelectItem>
                <SelectItem value="Terreno">Terreno</SelectItem>
                <SelectItem value="Comercial">Comercial</SelectItem>
              </SelectContent>
            </Select>
            {errors.type && (
              <p className="text-sm text-destructive">{String(errors.type.message)}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="responsible_agent">Corretor Responsável</Label>
            <Select
              onValueChange={(value) => setValue("responsible_agent", value)}
              value={watch("responsible_agent") || undefined}
              disabled={!isAdmin && !isManager}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione um corretor" />
              </SelectTrigger>
              <SelectContent position="popper" sideOffset={4} className="z-[60] max-h-[50vh]">
                {agents?.map((agent) => (
                  <SelectItem key={agent.id} value={agent.id}>
                    {agent.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!isAdmin && !isManager && (
              <p className="text-xs text-muted-foreground">Apenas administradores podem alterar o responsável</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="construtora_id">Construtora / Proprietário</Label>
            <div className="flex gap-2">
              <Select
                onValueChange={(value) => setValue("construtora_id", value)}
                value={watch("construtora_id") || undefined}
              >
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Selecione construtora ou proprietário" />
                </SelectTrigger>
                <SelectContent position="popper" sideOffset={4} className="z-[60] max-h-[50vh]">
                  {construtoras?.map((construtora: any) => (
                    <SelectItem key={construtora.id} value={construtora.id}>
                      {construtora.nome}
                      {construtora.tipo === "proprietario" ? " (Proprietário)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setIsNewConstrutora(true)}
                title="Cadastrar nova construtora ou proprietário"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Descrição</Label>
          <Textarea id="description" {...register("description")} rows={3} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="price">Preço (R$)</Label>
            <CurrencyInput
              id="price"
              placeholder="0"
              value={watch("price") || ""}
              onChange={(value) => setValue("price", value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <Select onValueChange={(value) => setValue("status", value)} defaultValue={watch("status")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" sideOffset={4} className="z-[60] max-h-[50vh]">
                <SelectItem value="disponivel">Disponível</SelectItem>
                <SelectItem value="reservado">Reservado</SelectItem>
                <SelectItem value="em_construcao">Em Construção</SelectItem>
                <SelectItem value="vendido">Vendido</SelectItem>
                <SelectItem value="alugado">Alugado</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="area">Área (m²)</Label>
            <Input id="area" type="number" step="0.01" {...register("area")} />
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label htmlFor="bedrooms">Quartos</Label>
            <Input id="bedrooms" type="number" {...register("bedrooms")} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="bathrooms">Banheiros</Label>
            <Input id="bathrooms" type="number" {...register("bathrooms")} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="parking_spaces">Vagas</Label>
            <Input id="parking_spaces" type="number" {...register("parking_spaces")} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="construction_year">Ano de Construção</Label>
            <Input id="construction_year" type="number" {...register("construction_year")} />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="condo_fee">Condomínio (R$)</Label>
            <Input id="condo_fee" type="number" step="0.01" {...register("condo_fee")} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="iptu">IPTU (R$)</Label>
            <Input id="iptu" type="number" step="0.01" {...register("iptu")} />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Endereço</h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={useCurrentLocation}
            disabled={isLocating}
            className="gap-2"
          >
            {isLocating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MapPin className="h-4 w-4" />
            )}
            Usar Localização Atual
          </Button>
        </div>

        <div className="space-y-2">
          <Label htmlFor="address">Endereço *</Label>
          <Input id="address" {...register("address")} />
          {errors.address && (
            <p className="text-sm text-destructive">{String(errors.address.message)}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="neighborhood">Bairro</Label>
          <Input id="neighborhood" {...register("neighborhood")} placeholder="Ex: Centro" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="city">Cidade *</Label>
            <Input id="city" {...register("city")} />
            {errors.city && (
              <p className="text-sm text-destructive">{String(errors.city.message)}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="state">Estado *</Label>
            <Input id="state" {...register("state")} />
            {errors.state && (
              <p className="text-sm text-destructive">{String(errors.state.message)}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="postal_code">CEP</Label>
            <Input id="postal_code" {...register("postal_code")} />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="font-semibold">Fotos e Vídeos</h3>
        <p className="text-sm text-muted-foreground">
          Imagens: máx 10MB cada (serão comprimidas) | Vídeos: máx 100MB cada | Total: máx 20 arquivos
        </p>
        
        <div className="space-y-2">
          <Label htmlFor="media">Adicionar Mídia</Label>
          <div className="flex items-center gap-2">
            <Input
              id="media"
              type="file"
              accept="image/*,video/*"
              multiple
              onChange={handleMediaChange}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => document.getElementById("media")?.click()}
              className="gap-2"
            >
              <Upload className="h-4 w-4" />
              Adicionar Fotos/Vídeos
            </Button>
            <span className="text-sm text-muted-foreground">
              {existingMedia.length + mediaFiles.length} arquivo(s) selecionado(s)
            </span>
          </div>
        </div>

        {(existingMedia.length > 0 || mediaFiles.length > 0) && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {existingMedia.map((url, index) => renderMediaPreview(url, index, true))}
            {mediaFiles.map((file, index) => renderNewMediaPreview(file, index))}
          </div>
        )}
      </div>

      {/* Upload Progress */}
      {isLoading && uploadProgress.total > 0 && (
        <div className="space-y-2 p-4 bg-muted rounded-lg">
          <div className="flex items-center justify-between text-sm">
            <span>Enviando arquivos...</span>
            <span>{uploadProgress.current} de {uploadProgress.total}</span>
          </div>
          <Progress value={(uploadProgress.current / uploadProgress.total) * 100} />
        </div>
      )}

      </div>
      {/* /scrollable body */}

      {/* Sticky footer with safe-area for iOS */}
      <div
        className="sticky bottom-0 z-10 flex justify-end gap-2 border-t bg-background px-4 py-3 sm:px-6"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 0.75rem)" }}
      >
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {uploadProgress.total > 0 ? "Enviando..." : "Salvando..."}
            </>
          ) : property ? (
            "Atualizar"
          ) : (
            "Cadastrar"
          )}
        </Button>
      </div>

      {/* Dialog para cadastrar nova construtora */}
      <Dialog open={isNewConstrutora} onOpenChange={setIsNewConstrutora}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {newConstrutoraTipo === "proprietario" ? "Novo Proprietário" : "Nova Construtora"}
            </DialogTitle>
            <DialogDescription>
              Cadastre rapidamente uma construtora ou um proprietário particular
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Tipo *</Label>
              <Select
                value={newConstrutoraTipo}
                onValueChange={(v) => setNewConstrutoraTipo(v as "construtora" | "proprietario")}
                disabled={isCreatingConstrutora}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" sideOffset={4} className="z-[70]">
                  <SelectItem value="construtora">Construtora</SelectItem>
                  <SelectItem value="proprietario">Proprietário</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-construtora-nome">
                {newConstrutoraTipo === "proprietario" ? "Nome do Proprietário *" : "Nome *"}
              </Label>
              <Input
                id="new-construtora-nome"
                placeholder={newConstrutoraTipo === "proprietario" ? "Nome do proprietário" : "Nome da construtora"}
                value={newConstrutoraNome}
                onChange={(e) => setNewConstrutoraNome(e.target.value)}
                disabled={isCreatingConstrutora}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-construtora-telefone">
                {newConstrutoraTipo === "proprietario" ? "Telefone / WhatsApp" : "Telefone Comercial"}
              </Label>
              <Input
                id="new-construtora-telefone"
                placeholder="(00) 00000-0000"
                value={newConstrutoraTelefone}
                onChange={(e) => setNewConstrutoraTelefone(e.target.value)}
                disabled={isCreatingConstrutora}
              />
            </div>
            {newConstrutoraTipo === "construtora" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="new-responsavel-nome">Nome do Responsável</Label>
                  <Input
                    id="new-responsavel-nome"
                    placeholder="Nome do responsável"
                    value={newResponsavelNome}
                    onChange={(e) => setNewResponsavelNome(e.target.value)}
                    disabled={isCreatingConstrutora}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-responsavel-telefone">WhatsApp do Responsável</Label>
                  <Input
                    id="new-responsavel-telefone"
                    placeholder="(00) 00000-0000"
                    value={newResponsavelTelefone}
                    onChange={(e) => setNewResponsavelTelefone(e.target.value)}
                    disabled={isCreatingConstrutora}
                  />
                </div>
              </>
            )}
            <div className="space-y-2">
              <Label htmlFor="new-construtora-bairro">Bairro</Label>
              <Input
                id="new-construtora-bairro"
                placeholder="Bairro"
                value={newConstrutoraBairro}
                onChange={(e) => setNewConstrutoraBairro(e.target.value)}
                disabled={isCreatingConstrutora}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-construtora-cidade">Cidade</Label>
              <Input
                id="new-construtora-cidade"
                placeholder="Cidade"
                value={newConstrutoraCidade}
                onChange={(e) => setNewConstrutoraCidade(e.target.value)}
                disabled={isCreatingConstrutora}
              />
            </div>
          </div>
          <div className="flex gap-3 justify-end mt-4">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setIsNewConstrutora(false)}
              disabled={isCreatingConstrutora}
            >
              Cancelar
            </Button>
            <Button 
              type="button" 
              onClick={async () => {
                if (!newConstrutoraNome.trim()) {
                  toast.error("Nome da construtora é obrigatório");
                  return;
                }
                
                setIsCreatingConstrutora(true);
                try {
                  const isProp = newConstrutoraTipo === "proprietario";
                  const { data, error } = await supabase
                    .from("construtoras")
                    .insert({
                      nome: newConstrutoraNome.trim(),
                      tipo: newConstrutoraTipo,
                      telefone: newConstrutoraTelefone.trim() || null,
                      responsavel_nome: isProp ? null : (newResponsavelNome.trim() || null),
                      responsavel_telefone: isProp ? null : (newResponsavelTelefone.trim() || null),
                      bairro: newConstrutoraBairro.trim() || null,
                      cidade: newConstrutoraCidade.trim() || null,
                      tenant_id: currentTenant!.id,
                    } as any)
                    .select("id")
                    .single();
                  
                  if (error) throw error;
                  
                  // Refresh construtoras list
                  await queryClient.invalidateQueries({ queryKey: ["construtoras"] });
                  
                  // Set the new construtora as selected
                  setValue("construtora_id", data.id);
                  
                  toast.success(
                    newConstrutoraTipo === "proprietario"
                      ? "Proprietário cadastrado com sucesso!"
                      : "Construtora cadastrada com sucesso!"
                  );
                  setIsNewConstrutora(false);
                  setNewConstrutoraTipo("construtora");
                  setNewConstrutoraNome("");
                  setNewConstrutoraTelefone("");
                  setNewResponsavelNome("");
                  setNewResponsavelTelefone("");
                  setNewConstrutoraBairro("");
                  setNewConstrutoraCidade("");
                } catch (error: any) {
                  toast.error(error.message || "Erro ao cadastrar construtora");
                } finally {
                  setIsCreatingConstrutora(false);
                }
              }}
              disabled={isCreatingConstrutora}
            >
              {isCreatingConstrutora ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                "Salvar"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </form>
  );
}
