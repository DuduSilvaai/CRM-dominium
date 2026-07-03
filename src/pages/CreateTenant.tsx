import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTenant } from "@/contexts/TenantContext";
import { useAuth } from "@/contexts/AuthContext";
import { useSuperAdmin } from "@/hooks/useSuperAdmin";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { ArrowLeft, Building2, Copy, Loader2, ShieldAlert } from "lucide-react";

export default function CreateTenant() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isSuperAdmin } = useSuperAdmin();
  const { refetchTenants } = useTenant();
  const [loading, setLoading] = useState(false);
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    cnpj: "",
    phone: "",
    email: "",
    adminName: "",
  });

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error("Nome da empresa é obrigatório");
      return;
    }
    if (!formData.email.trim()) {
      toast.error("E-mail do administrador é obrigatório");
      return;
    }
    if (!formData.adminName.trim()) {
      toast.error("Nome do administrador é obrigatório");
      return;
    }
    if (!user) {
      toast.error("Usuário não autenticado");
      return;
    }
    if (!isSuperAdmin) {
      toast.error("Apenas administradores da plataforma podem criar empresas por aqui");
      return;
    }

    setLoading(true);

    try {
      const tenantId = crypto.randomUUID();
      const slug = generateSlug(formData.name) + "-" + Date.now().toString(36);

      // 1. Create tenant (auto-active for superadmin)
      const { error: tenantError } = await supabase
        .from("tenants")
        .insert({
          id: tenantId,
          name: formData.name.trim(),
          slug,
          cnpj: formData.cnpj || null,
          phone: formData.phone || null,
          email: formData.email || null,
          is_active: true,
        });

      if (tenantError) throw tenantError;

      // 2. Default funnel stages
      const defaultStages = [
        { name: "Novo", slug: "novo", color: "#3b82f6", order_index: 0, tenant_id: tenantId },
        { name: "Contato", slug: "contato", color: "#f59e0b", order_index: 1, tenant_id: tenantId },
        { name: "Visita", slug: "visita", color: "#8b5cf6", order_index: 2, tenant_id: tenantId },
        { name: "Proposta", slug: "proposta", color: "#10b981", order_index: 3, tenant_id: tenantId },
        { name: "Negociação", slug: "negociacao", color: "#ef4444", order_index: 4, tenant_id: tenantId },
      ];
      await supabase.from("funil_etapas").insert(defaultStages);

      // 3. Create the admin user via edge function (auto-generated password + must change)
      const { data: createRes, error: createErr } = await supabase.functions.invoke("create-user", {
        body: {
          email: formData.email.trim(),
          fullName: formData.adminName.trim(),
          phone: formData.phone || undefined,
          role: "admin",
          permissions: [],
          tenantId,
          generatePassword: true,
          mustChangePassword: true,
        },
      });

      if (createErr || (createRes as any)?.error) {
        throw new Error((createRes as any)?.error || createErr?.message || "Erro ao criar admin");
      }

      const generatedPassword = (createRes as any)?.generatedPassword;

      await refetchTenants();

      if (generatedPassword) {
        setCredentials({ email: formData.email.trim(), password: generatedPassword });
      } else {
        toast.success("Empresa criada!");
        navigate("/super-admin");
      }
    } catch (err: any) {
      console.error("Error creating tenant:", err);
      toast.error("Erro ao criar empresa", { description: err.message });
    } finally {
      setLoading(false);
    }
  };

  const copyCredentials = () => {
    if (!credentials) return;
    const text = `E-mail: ${credentials.email}\nSenha temporária: ${credentials.password}`;
    navigator.clipboard.writeText(text);
    toast.success("Credenciais copiadas!");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/20 via-background to-accent/20 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 text-center">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Building2 className="w-8 h-8 text-primary" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold">Criar Empresa</CardTitle>
          <CardDescription>
            Configure uma nova imobiliária. O e-mail informado será o administrador principal.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome da Empresa *</Label>
              <Input
                id="name"
                placeholder="Imobiliária XYZ"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                disabled={loading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cnpj">CNPJ</Label>
              <Input
                id="cnpj"
                placeholder="00.000.000/0001-00"
                value={formData.cnpj}
                onChange={(e) => setFormData({ ...formData, cnpj: e.target.value })}
                disabled={loading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Telefone</Label>
              <Input
                id="phone"
                placeholder="(11) 99999-9999"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                disabled={loading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adminName">Nome do Administrador *</Label>
              <Input
                id="adminName"
                placeholder="João Silva"
                value={formData.adminName}
                onChange={(e) => setFormData({ ...formData, adminName: e.target.value })}
                required
                disabled={loading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">E-mail do Administrador *</Label>
              <Input
                id="email"
                type="email"
                placeholder="admin@imobiliaria.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
                disabled={loading}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Criar Empresa
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => navigate(-1)}
              disabled={loading}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Voltar
            </Button>
          </form>
        </CardContent>
      </Card>

      <Dialog
        open={!!credentials}
        onOpenChange={(open) => {
          if (!open) {
            setCredentials(null);
            navigate("/super-admin");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-primary" />
              Empresa criada com sucesso
            </DialogTitle>
            <DialogDescription>
              Estas credenciais só serão exibidas uma vez. Copie e envie para o administrador.
              Ele será obrigado a trocar a senha no primeiro acesso.
            </DialogDescription>
          </DialogHeader>
          {credentials && (
            <div className="space-y-3 rounded-md border bg-muted/40 p-4 text-sm">
              <div>
                <div className="text-xs uppercase text-muted-foreground">E-mail</div>
                <div className="font-mono break-all">{credentials.email}</div>
              </div>
              <div>
                <div className="text-xs uppercase text-muted-foreground">Senha temporária</div>
                <div className="font-mono break-all">{credentials.password}</div>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={copyCredentials}>
              <Copy className="mr-2 h-4 w-4" />
              Copiar credenciais
            </Button>
            <Button
              onClick={() => {
                setCredentials(null);
                navigate("/super-admin");
              }}
            >
              Concluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
