import { X, Download, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { useNavigate, useLocation } from 'react-router-dom';

export const InstallBanner = () => {
  const { showBanner, isIOS, promptInstall, dismissBanner } = usePWAInstall();
  const navigate = useNavigate();
  const location = useLocation();

  // Don't show banner on public property pages
  const isPublicRoute = location.pathname.startsWith('/imovel/');
  
  if (!showBanner || isPublicRoute) return null;

  const handleInstall = () => {
    if (isIOS) {
      navigate('/install');
    } else {
      promptInstall();
    }
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-4 animate-in slide-in-from-bottom-4 duration-300">
      <div className="mx-auto max-w-md rounded-xl bg-card border border-border shadow-lg p-4">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <Smartphone className="h-6 w-6 text-primary" />
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold text-foreground text-sm">
                  Instale o Dominium
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Acesse direto da sua tela inicial
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 -mt-1 -mr-1"
                onClick={dismissBanner}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            
            <Button
              size="sm"
              className="mt-3 w-full gap-2"
              onClick={handleInstall}
            >
              <Download className="h-4 w-4" />
              {isIOS ? 'Ver Instruções' : 'Instalar Agora'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
