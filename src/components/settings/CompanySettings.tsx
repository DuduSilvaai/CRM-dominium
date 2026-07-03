import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { usePermissions } from "@/hooks/usePermissions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Building2, Save, Globe, Phone, Mail, MapPin, Camera, Loader2 } from "lucide-react";

interface CompanySettings {
  id: string;
  name: string | null;
  cnpj: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  logo_url: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
}

export function CompanySettings() {
  const { isAdmin } = usePermissions();
  const { currentTenant, refetchTenants } = useTenant();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [companyName, setCompanyName] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data: companyData, isLoading } = useQuery({
    queryKey: ["company-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_settings")
        .select("*")
        .maybeSingle();

      if (error) throw error;
      return data as CompanySettings | null;
    },
  });

  // Fetch tenant details as fallback when no company_settings exist
  const { data: tenantDetails } = useQuery({
    queryKey: ["tenant-details", currentTenant?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("tenants")
        .select("cnpj, phone, email, website, address, city, state")
        .eq("id", currentTenant!.id)
        .single();
      return data;
    },
    enabled: !!currentTenant?.id && !companyData,
  });

  useEffect(() => {
    if (companyData) {
      setCompanyName(companyData.name || "");
      setCnpj(companyData.cnpj || "");
      setPhone(companyData.phone || "");
      setEmail(companyData.email || "");
      setWebsite(companyData.website || "");
      setAddress(companyData.address || "");
      setCity(companyData.city || "");
      setState(companyData.state || "");
      setLogoUrl(companyData.logo_url);
    } else if (currentTenant) {
      setCompanyName(currentTenant.name || "");
      setLogoUrl(currentTenant.logo_url);
      if (tenantDetails) {
        setCnpj(tenantDetails.cnpj || "");
        setPhone(tenantDetails.phone || "");
        setEmail(tenantDetails.email || "");
        setWebsite(tenantDetails.website || "");
        setAddress(tenantDetails.address || "");
        setCity(tenantDetails.city || "");
        setState(tenantDetails.state || "");
      }
    }
  }, [companyData, currentTenant, tenantDetails]);

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!isAdmin) {
      toast.error("Apenas administradores podem alterar a logo.");
      return;
    }

    // Validate file type
    const validTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      toast.error("Formato inválido. Use JPG, PNG ou WebP.");
      return;
    }

    // Validate file size (2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error("A imagem deve ter no máximo 2MB.");
      return;
    }

    setUploading(true);

    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `company/logo.${fileExt}`;

      // Upload to storage
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      const newLogoUrl = `${publicUrl}?t=${Date.now()}`;
      setLogoUrl(newLogoUrl);

      // Update company settings with new logo URL
      await saveMutation.mutateAsync({ logoUrl: newLogoUrl });

      // Also update tenant logo_url for header
      if (currentTenant) {
        await supabase.from("tenants").update({ logo_url: newLogoUrl }).eq("id", currentTenant.id);
        await refetchTenants();
      }
      
      toast.success("Logo atualizada com sucesso!");
    } catch (error: any) {
      toast.error("Erro ao fazer upload: " + error.message);
    } finally {
      setUploading(false);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async ({ logoUrl: newLogoUrl }: { logoUrl?: string } = {}) => {
      const settings = {
        name: companyName || null,
        cnpj: cnpj || null,
        phone: phone || null,
        email: email || null,
        website: website || null,
        address: address || null,
        city: city || null,
        state: state || null,
        logo_url: newLogoUrl !== undefined ? newLogoUrl : logoUrl,
      };

      if (companyData?.id) {
        // Update existing
        const { error } = await supabase
          .from("company_settings")
          .update(settings)
          .eq("id", companyData.id);

        if (error) throw error;
      } else {
        // Insert new
        const { error } = await supabase
          .from("company_settings")
          .insert({ ...settings, tenant_id: currentTenant!.id });

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company-settings"] });
    },
    onError: (error: any) => {
      toast.error("Erro ao salvar: " + error.message);
    },
  });

  const handleSave = async () => {
    await saveMutation.mutateAsync({});
    toast.success("Configurações da empresa salvas!");
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Dados da Empresa
          </CardTitle>
          <CardDescription>
            Configure as informações da sua imobiliária
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Logo Section */}
          <div className="flex items-center gap-4 mb-6">
            <div className="relative group">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleLogoUpload}
                className="hidden"
                disabled={!isAdmin}
              />
              <div 
                className={`w-20 h-20 rounded-lg bg-muted flex items-center justify-center overflow-hidden border-2 border-dashed border-muted-foreground/30 ${isAdmin ? 'cursor-pointer' : ''}`}
                onClick={() => isAdmin && fileInputRef.current?.click()}
              >
                {uploading ? (
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                ) : logoUrl ? (
                  <img 
                    src={logoUrl} 
                    alt="Logo da empresa" 
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Building2 className="h-8 w-8 text-muted-foreground" />
                )}
              </div>
              {isAdmin && (
                <div 
                  className="absolute inset-0 rounded-lg bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera className="h-6 w-6 text-white" />
                </div>
              )}
            </div>
            <div>
              <p className="font-medium">{companyName || "Nome da Empresa"}</p>
              <p className="text-sm text-muted-foreground">Logo da imobiliária</p>
              {isAdmin && (
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs text-primary hover:underline mt-1"
                  disabled={uploading}
                >
                  Alterar logo
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="companyName">Nome da Empresa</Label>
              <Input
                id="companyName"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Nome da sua imobiliária"
                disabled={!isAdmin}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="cnpj">CNPJ</Label>
              <Input
                id="cnpj"
                value={cnpj}
                onChange={(e) => setCnpj(e.target.value)}
                placeholder="00.000.000/0000-00"
                disabled={!isAdmin}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="companyPhone" className="flex items-center gap-1">
                <Phone className="h-3 w-3" />
                Telefone Principal
              </Label>
              <Input
                id="companyPhone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(XX) XXXX-XXXX"
                disabled={!isAdmin}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="companyEmail" className="flex items-center gap-1">
                <Mail className="h-3 w-3" />
                Email de Contato
              </Label>
              <Input
                id="companyEmail"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contato@empresa.com"
                disabled={!isAdmin}
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="website" className="flex items-center gap-1">
                <Globe className="h-3 w-3" />
                Website
              </Label>
              <Input
                id="website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://www.suaempresa.com.br"
                disabled={!isAdmin}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Endereço
          </CardTitle>
          <CardDescription>
            Endereço da sede da empresa
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="address">Endereço</Label>
              <Input
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Rua, número, complemento"
                disabled={!isAdmin}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="city">Cidade</Label>
              <Input
                id="city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Cidade"
                disabled={!isAdmin}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="state">Estado</Label>
              <Input
                id="state"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="UF"
                disabled={!isAdmin}
              />
            </div>
          </div>

          {isAdmin && (
            <Button 
              onClick={handleSave} 
              className="gap-2"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Salvar Alterações
            </Button>
          )}

          {!isAdmin && (
            <p className="text-sm text-muted-foreground">
              Apenas administradores podem editar as configurações da empresa.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
