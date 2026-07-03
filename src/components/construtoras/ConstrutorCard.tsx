import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Building2, Mail, Phone, Globe, MapPin, Pencil, Trash2, User } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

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
  responsavel_nome?: string;
  responsavel_telefone?: string;
}

const openWhatsApp = (phone: string) => {
  const normalized = phone.replace(/\D/g, "");
  const phoneWithCountry = normalized.startsWith("55") ? normalized : `55${normalized}`;
  window.open(`https://wa.me/${phoneWithCountry}`, "_blank");
};

interface ConstrutorCardProps {
  construtora: Construtora;
  onEdit: (construtora: Construtora) => void;
  onRefetch: () => void;
}

export function ConstrutorCard({ construtora, onEdit, onRefetch }: ConstrutorCardProps) {
  const handleDelete = async () => {
    try {
      const { error } = await supabase
        .from("construtoras")
        .delete()
        .eq("id", construtora.id);

      if (error) throw error;

      toast.success("Construtora excluída com sucesso");
      onRefetch();
    } catch (error) {
      console.error("Erro ao excluir construtora:", error);
      toast.error("Erro ao excluir construtora");
    }
  };

  return (
    <Card className="p-6 hover:shadow-lg transition-shadow">
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Building2 className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-lg">{construtora.nome}</h3>
              {construtora.cnpj && (
                <Badge variant="secondary" className="text-xs mt-1">
                  {construtora.cnpj}
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-2 text-sm">
          {construtora.telefone && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Phone className="h-4 w-4" />
              <span>{construtora.telefone}</span>
            </div>
          )}
          {construtora.email && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Mail className="h-4 w-4" />
              <span>{construtora.email}</span>
            </div>
          )}
          {construtora.website && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Globe className="h-4 w-4" />
              <a
                href={construtora.website}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                {construtora.website}
              </a>
            </div>
          )}
          {(construtora.bairro || construtora.cidade || construtora.estado) && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <MapPin className="h-4 w-4 flex-shrink-0" />
              <span className="truncate">
                {[construtora.bairro, construtora.cidade, construtora.estado].filter(Boolean).join(", ")}
              </span>
            </div>
          )}
        </div>

        {(construtora.responsavel_nome || construtora.responsavel_telefone) && (
          <div className="pt-2 border-t space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Responsável</p>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm">
                <User className="h-4 w-4 text-muted-foreground" />
                <span>{construtora.responsavel_nome || "Sem nome"}</span>
              </div>
              {construtora.responsavel_telefone && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 px-2 bg-green-500 hover:bg-green-600 text-white"
                  onClick={() => openWhatsApp(construtora.responsavel_telefone!)}
                >
                  <FaWhatsapp className="h-4 w-4 mr-1" />
                  WhatsApp
                </Button>
              )}
            </div>
          </div>
        )}

        <div className="flex gap-2 pt-2 border-t">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onEdit(construtora)}
            className="flex-1"
          >
            <Pencil className="h-4 w-4 mr-2" />
            Editar
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
                <AlertDialogDescription>
                  Tem certeza que deseja excluir a construtora {construtora.nome}?
                  Esta ação não pode ser desfeita.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete}>
                  Excluir
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </Card>
  );
}
