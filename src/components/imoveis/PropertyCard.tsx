import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Edit, ExternalLink, MapPin, Share2, User, Phone, Trash2, Video, Navigation, MoreVertical } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { isVideo } from "@/lib/mediaUtils";

interface PropertyCardProps {
  property: any;
  onEdit: () => void;
  onDelete?: () => void;
}

export default function PropertyCard({ property, onEdit, onDelete }: PropertyCardProps) {
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const { error } = await supabase
        .from("empreendimentos")
        .delete()
        .eq("id", property.id);

      if (error) throw error;

      toast.success("Imóvel excluído com sucesso!");
      onDelete?.();
    } catch (error) {
      console.error("Error deleting property:", error);
      toast.error("Erro ao excluir imóvel");
    } finally {
      setIsDeleting(false);
      setIsDeleteDialogOpen(false);
    }
  };
  const getStatusColor = (status: string) => {
    switch (status) {
      case "disponivel":
        return "bg-emerald-500 hover:bg-emerald-600";
      case "vendido":
        return "bg-red-500 hover:bg-red-600";
      case "alugado":
        return "bg-amber-500 hover:bg-amber-600";
      default:
        return "bg-primary hover:bg-primary/90";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "disponivel":
        return "Disponível";
      case "vendido":
        return "Vendido";
      case "alugado":
        return "Alugado";
      default:
        return status;
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 0,
    }).format(price);
  };

  const firstImage = property.media_urls?.[0];

  const handleOpenProperty = () => {
    const url = `${window.location.origin}/imovel/${property.id}`;
    window.open(url, "_blank");
  };

  const handleShareProperty = () => {
    const url = `${window.location.origin}/imovel/${property.id}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copiado para a área de transferência!");
  };

  const handleOpenRoute = () => {
    let destination = "";
    
    if (property.latitude && property.longitude) {
      destination = `${property.latitude},${property.longitude}`;
    } else if (property.address || property.city) {
      const addressParts = [
        property.address,
        property.neighborhood,
        property.city,
        property.state
      ].filter(Boolean);
      destination = encodeURIComponent(addressParts.join(", "));
    }
    
    if (destination) {
      window.open(`https://www.google.com/maps/dir/?api=1&destination=${destination}`, "_blank");
    } else {
      toast.error("Endereço do imóvel não disponível");
    }
  };

  const handleWhatsAppConstrutora = () => {
    const phone = property.construtoras?.responsavel_telefone;
    if (!phone) {
      toast.error("Telefone da construtora não disponível");
      return;
    }
    const cleanPhone = phone.replace(/\D/g, "");
    const formattedPhone = cleanPhone.startsWith("55") ? cleanPhone : `55${cleanPhone}`;
    window.open(`https://wa.me/${formattedPhone}`, "_blank");
  };

  return (
    <>
      <Card
        className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer"
        onClick={handleOpenProperty}
      >
        <div className="relative h-48 bg-muted">
          {firstImage ? (
            isVideo(firstImage) ? (
              <video
                src={firstImage}
                className="w-full h-full object-cover"
                muted
                playsInline
              />
            ) : (
              <img
                src={firstImage}
                alt={property.title}
                className="w-full h-full object-cover"
              />
            )
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
              Sem imagem
            </div>
          )}
          <div className="absolute top-3 left-3 flex gap-2 flex-wrap max-w-[60%]">
            <Badge className={getStatusColor(property.status)}>
              {getStatusLabel(property.status)}
            </Badge>
            <Badge variant="secondary">{property.type}</Badge>
            {property.media_urls?.some((url: string) => isVideo(url)) && (
              <Badge className="bg-black/70 text-white">
                <Video className="h-3 w-3 mr-1" />
                Vídeo
              </Badge>
            )}
          </div>
          <div className="absolute top-3 right-3" onClick={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="secondary" className="h-8 w-8" onClick={(e) => e.stopPropagation()}>
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="bg-popover">
                <DropdownMenuItem onClick={onEdit}>
                  <Edit className="h-4 w-4 mr-2" />
                  Editar
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleOpenProperty}>
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Abrir
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleShareProperty}>
                  <Share2 className="h-4 w-4 mr-2" />
                  Compartilhar
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleOpenRoute}>
                  <Navigation className="h-4 w-4 mr-2" />
                  Rota
                </DropdownMenuItem>
                {property.construtoras?.responsavel_telefone && (
                  <DropdownMenuItem onClick={handleWhatsAppConstrutora}>
                    <FaWhatsapp className="h-4 w-4 mr-2 text-green-500" />
                    WhatsApp Construtora
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={() => setIsDeleteDialogOpen(true)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Excluir
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <CardContent className="p-4 space-y-3">
          <h3 className="font-semibold text-lg line-clamp-1">{property.title || property.name}</h3>
          
          {(property.neighborhood || property.city) && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4" />
              <span className="line-clamp-1">
                {property.neighborhood && property.city
                  ? `${property.neighborhood}, ${property.city}`
                  : property.neighborhood || property.city}
              </span>
            </div>
          )}

          {property.price && (
            <p className="text-2xl font-bold text-primary">
              {formatPrice(property.price)}
            </p>
          )}

          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            {property.bedrooms && (
              <span>{property.bedrooms} quartos</span>
            )}
            {property.bathrooms && (
              <span>{property.bathrooms} banheiros</span>
            )}
            {property.area && (
              <span>{property.area}m²</span>
            )}
          </div>

          {property.profiles && (
            <div className="pt-3 border-t border-border space-y-1">
              <div className="flex items-center gap-2 text-sm">
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{property.profiles.full_name}</span>
              </div>
              {property.profiles.phone && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Phone className="h-4 w-4" />
                  <span>{property.profiles.phone}</span>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir o imóvel "{property.title || property.name}"? 
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDelete} 
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
