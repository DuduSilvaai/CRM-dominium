import { usePWAInstall } from '@/hooks/usePWAInstall';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  Download, 
  Share, 
  Plus, 
  MoreVertical, 
  CheckCircle2,
  Smartphone,
  Monitor,
  ArrowLeft
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Install() {
  const { isInstalled, isInstallable, platform, promptInstall } = usePWAInstall();
  const navigate = useNavigate();

  if (isInstalled) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full text-center">
          <CardHeader>
            <div className="mx-auto w-16 h-16 rounded-full bg-accent/10 flex items-center justify-center mb-4">
              <CheckCircle2 className="h-8 w-8 text-accent" />
            </div>
            <CardTitle>App Instalado!</CardTitle>
            <CardDescription>
              O Dominium já está instalado no seu dispositivo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => navigate('/dashboard')} className="w-full">
              Ir para o Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-lg font-semibold">Instalar Aplicativo</h1>
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-4 space-y-6">
        {/* Hero */}
        <div className="text-center py-8">
          <img src="/favicon.png" alt="Dominium" className="mx-auto w-20 h-20 rounded-2xl mb-4 bg-white p-1" />
          <h2 className="text-2xl font-bold text-foreground">Dominium</h2>
          <p className="text-muted-foreground mt-2">
            Instale o app para acesso rápido e experiência otimizada
          </p>
        </div>

        {/* Benefits */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Vantagens do App</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              'Acesso rápido pela tela inicial',
              'Funciona mesmo offline',
              'Carregamento instantâneo',
              'Experiência em tela cheia',
              'Notificações (em breve)',
            ].map((benefit, i) => (
              <div key={i} className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 text-accent flex-shrink-0" />
                <span className="text-sm text-foreground">{benefit}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Quick Install Button (Android/Desktop) */}
        {isInstallable && (
          <Button size="lg" className="w-full gap-2" onClick={promptInstall}>
            <Download className="h-5 w-5" />
            Instalar Agora
          </Button>
        )}

        {/* Platform-specific Instructions */}
        {platform === 'ios' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Smartphone className="h-5 w-5" />
                Instruções para iPhone/iPad
              </CardTitle>
              <CardDescription>
                Siga os passos abaixo no Safari
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <Step 
                number={1}
                icon={<Share className="h-5 w-5" />}
                title="Toque no botão Compartilhar"
                description="Na barra inferior do Safari, toque no ícone de compartilhamento (quadrado com seta para cima)"
              />
              <Step 
                number={2}
                icon={<Plus className="h-5 w-5" />}
                title="Adicionar à Tela de Início"
                description="Role para baixo e toque em 'Adicionar à Tela de Início'"
              />
              <Step 
                number={3}
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="Confirme a instalação"
                description="Toque em 'Adicionar' no canto superior direito"
              />
            </CardContent>
          </Card>
        )}

        {platform === 'android' && !isInstallable && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Smartphone className="h-5 w-5" />
                Instruções para Android
              </CardTitle>
              <CardDescription>
                Siga os passos abaixo no Chrome
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <Step 
                number={1}
                icon={<MoreVertical className="h-5 w-5" />}
                title="Toque no menu"
                description="Toque nos três pontos no canto superior direito do Chrome"
              />
              <Step 
                number={2}
                icon={<Download className="h-5 w-5" />}
                title="Instalar aplicativo"
                description="Toque em 'Instalar aplicativo' ou 'Adicionar à tela inicial'"
              />
              <Step 
                number={3}
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="Confirme a instalação"
                description="Toque em 'Instalar' para confirmar"
              />
            </CardContent>
          </Card>
        )}

        {platform === 'desktop' && !isInstallable && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Monitor className="h-5 w-5" />
                Instruções para Desktop
              </CardTitle>
              <CardDescription>
                Siga os passos abaixo no Chrome, Edge ou Safari
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <Step 
                number={1}
                icon={<Download className="h-5 w-5" />}
                title="Procure o ícone de instalação"
                description="Na barra de endereços, procure pelo ícone de instalação (⊕) ou menu do navegador"
              />
              <Step 
                number={2}
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="Confirme a instalação"
                description="Clique em 'Instalar' para adicionar o app ao seu computador"
              />
            </CardContent>
          </Card>
        )}

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground pb-8">
          O app funciona como um atalho otimizado para esta aplicação web.
          <br />
          Não ocupa muito espaço e não requer download de lojas de apps.
        </p>
      </div>
    </div>
  );
}

function Step({ 
  number, 
  icon, 
  title, 
  description 
}: { 
  number: number; 
  icon: React.ReactNode; 
  title: string; 
  description: string;
}) {
  return (
    <div className="flex gap-4">
      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold">
        {number}
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2 text-foreground font-medium">
          {icon}
          {title}
        </div>
        <p className="text-sm text-muted-foreground mt-1">{description}</p>
      </div>
    </div>
  );
}
