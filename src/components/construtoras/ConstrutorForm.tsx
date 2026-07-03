import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const formSchema = z.object({
  tipo: z.enum(["construtora", "proprietario"]).default("construtora"),
  nome: z.string().min(1, "Nome é obrigatório"),
  telefone: z.string().optional(),
  email: z.string().email("Email inválido").optional().or(z.literal("")),
  endereco: z.string().optional(),
  bairro: z.string().optional(),
  cidade: z.string().optional(),
  estado: z.string().optional(),
  observacoes: z.string().optional(),
  responsavel_nome: z.string().optional(),
  responsavel_telefone: z.string().optional(),
});

interface ConstrutorFormProps {
  construtora?: any;
  onClose: () => void;
}

export function ConstrutorForm({ construtora, onClose }: ConstrutorFormProps) {
  const { currentTenant } = useTenant();
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      tipo: (construtora?.tipo as "construtora" | "proprietario") || "construtora",
      nome: construtora?.nome || "",
      telefone: construtora?.telefone || "",
      email: construtora?.email || "",
      endereco: construtora?.endereco || "",
      bairro: construtora?.bairro || "",
      cidade: construtora?.cidade || "",
      estado: construtora?.estado || "",
      observacoes: construtora?.observacoes || "",
      responsavel_nome: construtora?.responsavel_nome || "",
      responsavel_telefone: construtora?.responsavel_telefone || "",
    },
  });
  const tipo = form.watch("tipo");

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    try {
      const submitData: any = {
        tipo: values.tipo,
        nome: values.nome,
        telefone: values.telefone || null,
        email: values.email || null,
        endereco: values.endereco || null,
        bairro: values.bairro || null,
        cidade: values.cidade || null,
        estado: values.estado || null,
        observacoes: values.observacoes || null,
        responsavel_nome: values.tipo === "proprietario" ? null : (values.responsavel_nome || null),
        responsavel_telefone: values.tipo === "proprietario" ? null : (values.responsavel_telefone || null),
      };

      if (construtora) {
        const { error } = await supabase
          .from("construtoras")
          .update(submitData)
          .eq("id", construtora.id);

        if (error) throw error;
        toast.success(values.tipo === "proprietario" ? "Proprietário atualizado com sucesso" : "Construtora atualizada com sucesso");
      } else {
        const { error } = await supabase.from("construtoras").insert([{ ...submitData, tenant_id: currentTenant!.id }]);

        if (error) throw error;
        toast.success(values.tipo === "proprietario" ? "Proprietário cadastrado com sucesso" : "Construtora cadastrada com sucesso");
      }

      onClose();
    } catch (error) {
      console.error("Erro ao salvar construtora:", error);
      toast.error("Erro ao salvar construtora");
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <h2 className="text-2xl font-bold">
          {construtora
            ? (tipo === "proprietario" ? "Editar Proprietário" : "Editar Construtora")
            : (tipo === "proprietario" ? "Novo Proprietário" : "Nova Construtora")}
        </h2>

        <FormField
          control={form.control}
          name="tipo"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tipo *</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent position="popper" sideOffset={4} className="z-[60]">
                  <SelectItem value="construtora">Construtora</SelectItem>
                  <SelectItem value="proprietario">Proprietário</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="nome"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tipo === "proprietario" ? "Nome do Proprietário *" : "Nome *"}</FormLabel>
              <FormControl>
                <Input placeholder={tipo === "proprietario" ? "Nome do proprietário" : "Nome da construtora"} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="p-4 border rounded-lg bg-muted/30 space-y-4">
          <h3 className="font-medium text-sm">Responsável</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="responsavel_nome"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome do Responsável</FormLabel>
                  <FormControl>
                    <Input placeholder="Nome do responsável" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="responsavel_telefone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Telefone do Responsável</FormLabel>
                  <FormControl>
                    <Input placeholder="(00) 00000-0000" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="telefone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Telefone</FormLabel>
                <FormControl>
                  <Input placeholder="(00) 00000-0000" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="contato@construtora.com"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="endereco"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Endereço</FormLabel>
              <FormControl>
                <Input placeholder="Rua, número" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField
            control={form.control}
            name="bairro"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Bairro</FormLabel>
                <FormControl>
                  <Input placeholder="Bairro" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="cidade"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Cidade</FormLabel>
                <FormControl>
                  <Input placeholder="Cidade" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="estado"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Estado</FormLabel>
                <FormControl>
                  <Input placeholder="UF" maxLength={2} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="observacoes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Observações</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Observações adicionais"
                  className="min-h-[100px]"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex gap-3 justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit">Salvar</Button>
        </div>
      </form>
    </Form>
  );
}
