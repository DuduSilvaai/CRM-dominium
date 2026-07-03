import { useNavigate } from "react-router-dom";
import { useTenant } from "@/contexts/TenantContext";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Building2, LogOut, Plus } from "lucide-react";

export default function SelectTenant() {
  const navigate = useNavigate();
  const { tenants, setCurrentTenant } = useTenant();
  const { signOut } = useAuth();

  const handleSelect = (member: typeof tenants[0]) => {
    setCurrentTenant(member.tenant, member.role);
    navigate("/dashboard");
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/20 via-background to-accent/20 p-4">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-2">
          <img src="/favicon.png" alt="Dominium" className="w-16 h-16 rounded-2xl bg-white p-1 mx-auto" />
          <h1 className="text-2xl font-bold">Selecionar Empresa</h1>
          <p className="text-muted-foreground">Escolha a empresa que deseja acessar</p>
        </div>

        <div className="space-y-3">
          {tenants.map((member) => (
            <Card
              key={member.tenant.id}
              className="cursor-pointer hover:border-primary transition-colors"
              onClick={() => handleSelect(member)}
            >
              <CardContent className="flex items-center gap-4 p-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  {member.tenant.logo_url ? (
                    <img src={member.tenant.logo_url} alt={member.tenant.name} className="w-10 h-10 rounded-lg object-cover" />
                  ) : (
                    <Building2 className="w-6 h-6 text-primary" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold truncate">{member.tenant.name}</h3>
                  <p className="text-sm text-muted-foreground capitalize">{member.role}</p>
                </div>
                <span className="text-xs bg-secondary px-2 py-1 rounded capitalize">{member.tenant.plan}</span>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={() => navigate("/create-tenant")}>
            <Plus className="mr-2 h-4 w-4" />
            Nova Empresa
          </Button>
          <Button variant="ghost" onClick={handleSignOut}>
            <LogOut className="mr-2 h-4 w-4" />
            Sair
          </Button>
        </div>
      </div>
    </div>
  );
}
