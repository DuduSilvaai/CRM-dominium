import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

const corretorSchema = z.object({
  full_name: z.string().min(3, "Nome deve ter no mínimo 3 caracteres"),
  phone: z.string().min(10, "Telefone deve ter no mínimo 10 dígitos").optional().or(z.literal("")),
});

interface CorretorFormProps {
  corretor: any;
  onClose: () => void;
}

export default function CorretorForm({ corretor, onClose }: CorretorFormProps) {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(corretorSchema),
    defaultValues: {
      full_name: corretor?.full_name || "",
      phone: corretor?.phone || "",
    },
  });

  const onSubmit = async (data: any) => {
    if (!corretor) return;
    
    setIsLoading(true);
    try {
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: data.full_name,
          phone: data.phone || null,
        })
        .eq("id", corretor.id);

      if (updateError) throw updateError;

      toast({
        title: "Sucesso",
        description: "Dados do corretor atualizados",
      });

      onClose();
    } catch (error: any) {
      console.error("Erro ao salvar corretor:", error);
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar dados",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Editar Corretor</h2>
        <p className="text-muted-foreground">
          Atualize os dados do corretor. Para alterar permissões ou senha, use a tela de Usuários.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="full_name">Nome Completo *</Label>
          <Input
            id="full_name"
            {...register("full_name")}
            placeholder="Ex: João Silva"
          />
          {errors.full_name && (
            <p className="text-sm text-destructive">
              {String(errors.full_name.message)}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label>Email</Label>
          <Input
            value={corretor?.email || ""}
            disabled
            className="bg-muted"
          />
          <p className="text-xs text-muted-foreground">
            O email não pode ser alterado
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">Telefone (WhatsApp)</Label>
          <Input
            id="phone"
            type="tel"
            {...register("phone")}
            placeholder="(XX) XXXXX-XXXX"
          />
          {errors.phone && (
            <p className="text-sm text-destructive">
              {String(errors.phone.message)}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Este telefone será usado para contato via WhatsApp nos imóveis
          </p>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Salvando...
            </>
          ) : (
            "Salvar"
          )}
        </Button>
      </div>
    </form>
  );
}
