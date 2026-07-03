import { cn } from "@/lib/utils";

interface LoadingProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showLogo?: boolean;
  text?: string;
}

export function Loading({ 
  className, 
  size = "md", 
  showLogo = true,
  text = "Carregando..." 
}: LoadingProps) {
  const sizeClasses = {
    sm: "w-8 h-8",
    md: "w-12 h-12",
    lg: "w-20 h-20",
  };

  const logoSizes = {
    sm: "w-6 h-6",
    md: "w-10 h-10",
    lg: "w-16 h-16",
  };

  return (
    <div className={cn("flex flex-col items-center justify-center gap-4", className)}>
      <div className="relative">
        {/* Spinning ring */}
        <div 
          className={cn(
            "rounded-full border-4 border-primary/20 border-t-primary animate-spin",
            sizeClasses[size]
          )}
        />
        
        {/* Logo in center */}
        {showLogo && (
          <div className="absolute inset-0 flex items-center justify-center">
            <img 
              src="/favicon.png" 
              alt="Dominium" 
              className={cn("rounded-lg animate-pulse bg-white p-0.5", logoSizes[size])}
            />
          </div>
        )}
      </div>
      
      {text && (
        <p className="text-sm text-muted-foreground animate-pulse">
          {text}
        </p>
      )}
    </div>
  );
}

export function LoadingPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Loading size="lg" text="Carregando Dominium..." />
    </div>
  );
}

export function LoadingSpinner({ className }: { className?: string }) {
  return (
    <div 
      className={cn(
        "w-5 h-5 rounded-full border-2 border-current border-t-transparent animate-spin",
        className
      )} 
    />
  );
}
