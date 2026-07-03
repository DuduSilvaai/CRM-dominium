import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { 
  MapPin, 
  Bed, 
  Bath, 
  Square, 
  Car, 
  Calendar,
  DollarSign,
  Building2,
  Loader2,
  Video,
  ArrowLeft
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { toast } from "sonner";
import { z } from "zod";
import { isVideo } from "@/lib/mediaUtils";

const leadSchema = z.object({
  name: z.string().trim().min(2, "Nome deve ter pelo menos 2 caracteres").max(100, "Nome muito longo"),
  phone: z.string().trim().min(10, "Telefone inválido").max(20, "Telefone inválido"),
});

export default function PropertyPublic() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setIsAuthenticated(!!data.session);
    });
  }, []);

  const handleBack = () => {
    navigate(isAuthenticated ? "/dashboard" : "/auth");
  };

  const { data: property, isLoading } = useQuery({
    queryKey: ["property-public", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("empreendimentos")
        .select(`
          *,
          construtoras:construtora_id(nome, telefone)
        `)
        .eq("id", id)
        .maybeSingle();

      if (error) throw error;

      // Fetch agent info via secure RPC (exposes only safe fields, no email)
      let agent: { id: string; full_name: string | null; avatar_url: string | null; phone: string | null } | null = null;
      if (data?.responsible_agent) {
        const { data: agentRows } = await (supabase.rpc as any)("get_public_agent_info", {
          _agent_id: data.responsible_agent,
        });
        if (agentRows && agentRows.length > 0) agent = agentRows[0];
      }

      return data ? { ...data, profiles: agent } : data;
    },
  });


  const handleOpenDialog = () => {
    setDialogOpen(true);
    setErrors({});
  };

  // Honeypot state for bot detection
  const [honeypot, setHoneypot] = useState("");

  const handleSubmit = async () => {
    // Validate inputs
    const result = leadSchema.safeParse({ name, phone });
    
    if (!result.success) {
      const fieldErrors: { name?: string; phone?: string } = {};
      result.error.errors.forEach((err) => {
        if (err.path[0] === "name") fieldErrors.name = err.message;
        if (err.path[0] === "phone") fieldErrors.phone = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    try {
      // Call rate-limited edge function instead of direct database insert
      const { data, error } = await supabase.functions.invoke('public-lead', {
        body: {
          name: result.data.name,
          phone: result.data.phone,
          property_id: id,
          honeypot: honeypot, // Hidden field for bot detection
        },
      });

      if (error) {
        throw error;
      }

      if (!data.success) {
        toast.error(data.error || "Erro ao enviar. Tente novamente.");
        return;
      }

      toast.success(data.isExisting 
        ? "Obrigado! Redirecionando para o WhatsApp..." 
        : "Obrigado pelo seu interesse! Redirecionando para o WhatsApp..."
      );

      // Close dialog
      setDialogOpen(false);
      setName("");
      setPhone("");
      setHoneypot("");

      // Redirect to WhatsApp - use agent's phone number
      setTimeout(() => {
        const message = `Olá! Meu nome é ${result.data.name}. Tenho interesse no imóvel: ${property?.title || property?.name}`;
        const agentPhone = (property as any)?.profiles?.phone || "";
        if (agentPhone) {
          // Remove non-digits and add country code if not present
          let cleanPhone = agentPhone.replace(/\D/g, "");
          // If phone doesn't start with country code (55 for Brazil), add it
          if (!cleanPhone.startsWith("55") && cleanPhone.length <= 11) {
            cleanPhone = "55" + cleanPhone;
          }
          const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
          window.open(whatsappUrl, "_blank");
        } else {
          toast.error("O corretor não possui telefone cadastrado.");
        }
      }, 500);
    } catch (error: any) {
      console.error("Error creating lead:", error);
      // Check for rate limit error
      if (error.message?.includes("429") || error.context?.status === 429) {
        toast.error("Muitas solicitações. Tente novamente em 1 minuto.");
      } else {
        toast.error("Erro ao enviar. Tente novamente.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatPhone = (value: string) => {
    // Remove non-digits
    const digits = value.replace(/\D/g, "");
    // Format as (XX) XXXXX-XXXX
    if (digits.length <= 2) return digits;
    if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    if (digits.length <= 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhone(formatPhone(e.target.value));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-5xl mx-auto px-4 py-8">
          <Skeleton className="h-96 w-full mb-6" />
          <Skeleton className="h-8 w-3/4 mb-4" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="p-8 text-center">
          <h1 className="text-2xl font-bold mb-2">Imóvel não encontrado</h1>
          <p className="text-muted-foreground">
            O imóvel que você está procurando não existe ou foi removido.
          </p>
        </Card>
      </div>
    );
  }

  const statusColors = {
    disponivel: "bg-green-500",
    vendido: "bg-red-500",
    alugado: "bg-yellow-500",
  };

  const statusLabels = {
    disponivel: "Disponível",
    vendido: "Vendido",
    alugado: "Alugado",
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Back button */}
      <Button
        onClick={handleBack}
        variant="secondary"
        size="sm"
        className="fixed top-4 left-4 z-50 shadow-md"
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Voltar ao app
      </Button>

      {/* Hero Image Section */}
      <div className="relative w-full h-[500px] bg-muted">
        {property.media_urls && property.media_urls.length > 0 ? (
          <Carousel className="w-full h-full">
            <CarouselContent>
              {property.media_urls.map((url: string, index: number) => (
                <CarouselItem key={index}>
                  {isVideo(url) ? (
                    <div className="relative w-full h-[500px]">
                      <video
                        src={url}
                        className="w-full h-full object-cover"
                        controls
                        playsInline
                      />
                      <Badge className="absolute top-4 left-4 bg-black/70 text-white">
                        <Video className="h-3 w-3 mr-1" />
                        Vídeo
                      </Badge>
                    </div>
                  ) : (
                    <img
                      src={url}
                      alt={`${property.title} - Foto ${index + 1}`}
                      className="w-full h-[500px] object-cover"
                    />
                  )}
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious className="left-4" />
            <CarouselNext className="right-4" />
          </Carousel>
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-muted">
            <Building2 className="h-24 w-24 text-muted-foreground" />
          </div>
        )}
      </div>

      {/* Content Section */}
      <div className="container max-w-4xl mx-auto px-4 py-8">
        <div className="space-y-8">
          {/* Header */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Badge className={statusColors[property.status as keyof typeof statusColors]}>
                {statusLabels[property.status as keyof typeof statusLabels]}
              </Badge>
              <Badge variant="outline">{property.type}</Badge>
            </div>

            <h1 className="text-4xl font-bold">{property.title}</h1>

            {property.price && (
              <div className="flex flex-col">
                <span className="text-sm text-muted-foreground">A partir de</span>
                <span className="text-4xl font-bold text-primary">
                  R$ {property.price.toLocaleString("pt-BR")}
                </span>
              </div>
            )}
          </div>

          {/* Features Grid */}
          <Card className="p-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {property.bedrooms && (
                <div className="flex flex-col items-center text-center">
                  <div className="p-3 rounded-full bg-primary/10 mb-2">
                    <Bed className="h-6 w-6 text-primary" />
                  </div>
                  <span className="text-2xl font-bold">{property.bedrooms}</span>
                  <span className="text-sm text-muted-foreground">Quartos</span>
                </div>
              )}
              {property.bathrooms && (
                <div className="flex flex-col items-center text-center">
                  <div className="p-3 rounded-full bg-primary/10 mb-2">
                    <Bath className="h-6 w-6 text-primary" />
                  </div>
                  <span className="text-2xl font-bold">{property.bathrooms}</span>
                  <span className="text-sm text-muted-foreground">Banheiros</span>
                </div>
              )}
              {property.area && (
                <div className="flex flex-col items-center text-center">
                  <div className="p-3 rounded-full bg-primary/10 mb-2">
                    <Square className="h-6 w-6 text-primary" />
                  </div>
                  <span className="text-2xl font-bold">{property.area}</span>
                  <span className="text-sm text-muted-foreground">m²</span>
                </div>
              )}
              {property.parking_spaces && (
                <div className="flex flex-col items-center text-center">
                  <div className="p-3 rounded-full bg-primary/10 mb-2">
                    <Car className="h-6 w-6 text-primary" />
                  </div>
                  <span className="text-2xl font-bold">{property.parking_spaces}</span>
                  <span className="text-sm text-muted-foreground">Vagas</span>
                </div>
              )}
            </div>
          </Card>

          {/* Description */}
          {property.description && (
            <Card className="p-6">
              <h2 className="text-2xl font-bold mb-4">Sobre o imóvel</h2>
              <p className="text-muted-foreground whitespace-pre-wrap">
                {property.description}
              </p>
            </Card>
          )}

          {/* Additional Info */}
          <Card className="p-6">
            <h2 className="text-2xl font-bold mb-4">Informações adicionais</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {property.construction_year && (
                <div className="flex items-center gap-3">
                  <Calendar className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <span className="text-sm text-muted-foreground">Ano de construção</span>
                    <p className="font-semibold">{property.construction_year}</p>
                  </div>
                </div>
              )}
              {property.condo_fee && (
                <div className="flex items-center gap-3">
                  <DollarSign className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <span className="text-sm text-muted-foreground">Condomínio</span>
                    <p className="font-semibold">
                      R$ {property.condo_fee.toLocaleString("pt-BR")}
                    </p>
                  </div>
                </div>
              )}
              {property.iptu && (
                <div className="flex items-center gap-3">
                  <DollarSign className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <span className="text-sm text-muted-foreground">IPTU</span>
                    <p className="font-semibold">
                      R$ {property.iptu.toLocaleString("pt-BR")}
                    </p>
                  </div>
                </div>
              )}
              {property.construtoras && (
                <div className="flex items-center gap-3">
                  <Building2 className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <span className="text-sm text-muted-foreground">Construtora</span>
                    <p className="font-semibold">{property.construtoras.nome}</p>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Location - Only show city and state for public page */}
          {(property.city || property.state) && (
            <Card className="p-6">
              <h2 className="text-2xl font-bold mb-4">Localização</h2>
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-primary mt-1" />
                <div>
                  {property.neighborhood && (
                    <p className="font-semibold">{property.neighborhood}</p>
                  )}
                  <p className="text-muted-foreground">
                    {property.city}{property.state ? `, ${property.state}` : ""}
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* CTA Section */}
          <Card className="p-8 bg-primary/5 border-primary/20">
            <div className="text-center space-y-4">
              <h2 className="text-2xl font-bold">Interessado neste imóvel?</h2>
              <p className="text-muted-foreground">
                Entre em contato agora mesmo pelo WhatsApp
              </p>
              <Button
                size="lg"
                onClick={handleOpenDialog}
                className="gap-2 bg-green-600 hover:bg-green-700"
              >
                <FaWhatsapp className="h-5 w-5" />
                Falar no WhatsApp
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Lead Capture Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Deixe seus dados</DialogTitle>
            <DialogDescription>
              Preencha seus dados para que o corretor entre em contato
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome *</Label>
              <Input
                id="name"
                placeholder="Seu nome completo"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isSubmitting}
              />
              {errors.name && (
                <p className="text-sm text-red-500">{errors.name}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Telefone *</Label>
              <Input
                id="phone"
                placeholder="(XX) XXXXX-XXXX"
                value={phone}
                onChange={handlePhoneChange}
                disabled={isSubmitting}
              />
              {errors.phone && (
                <p className="text-sm text-red-500">{errors.phone}</p>
              )}
            </div>
            {/* Honeypot field - hidden from users, bots will fill it */}
            <input
              type="text"
              name="website"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              style={{ 
                position: 'absolute', 
                left: '-9999px', 
                opacity: 0, 
                height: 0, 
                width: 0,
                pointerEvents: 'none'
              }}
              aria-hidden="true"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="gap-2 bg-green-600 hover:bg-green-700"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Enviando...
                </>
              ) : (
                <>
                  <FaWhatsapp className="h-4 w-4" />
                  Enviar e ir ao WhatsApp
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
