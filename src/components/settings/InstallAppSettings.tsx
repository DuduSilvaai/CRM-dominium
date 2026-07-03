import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { usePWAInstall } from "@/hooks/usePWAInstall";
import { Download, Smartphone, ExternalLink, CheckCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

export const InstallAppSettings = () => {
  const { isInstallable, isIOS, promptInstall } = usePWAInstall();
  const navigate = useNavigate();

  const handleInstall = () => {
    if (isIOS || !isInstallable) {
      navigate('/install');
    } else {
      promptInstall();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Smartphone className="h-5 w-5" />
          Instalar Aplicativo
        </CardTitle>
        <CardDescription>
          Instale o Dominium no seu dispositivo para acesso rápido
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3">
          {[
            'Acesso rápido pela tela inicial',
            'Funciona mesmo offline',
            'Carregamento instantâneo',
            'Experiência em tela cheia',
          ].map((benefit, i) => (
            <div key={i} className="flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-accent flex-shrink-0" />
              <span className="text-sm text-foreground">{benefit}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Button onClick={handleInstall} className="gap-2">
            <Download className="h-4 w-4" />
            {isInstallable ? 'Instalar Agora' : 'Ver Instruções'}
          </Button>
          <Button variant="outline" onClick={() => navigate('/install')} className="gap-2">
            <ExternalLink className="h-4 w-4" />
            Página de Instalação
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          O app funciona como um atalho otimizado. Não ocupa muito espaço e não requer download de lojas.
        </p>
      </CardContent>
    </Card>
  );
};
