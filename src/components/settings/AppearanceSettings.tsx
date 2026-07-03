import { useTheme } from "@/contexts/ThemeContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Palette, Sun, Moon, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";

export function AppearanceSettings() {
  const { theme, setTheme, resolvedTheme } = useTheme();

  const themes = [
    {
      id: "light" as const,
      label: "Claro",
      description: "Tema claro com fundo branco",
      icon: Sun,
    },
    {
      id: "dark" as const,
      label: "Escuro",
      description: "Tema escuro para ambientes com pouca luz",
      icon: Moon,
    },
    {
      id: "system" as const,
      label: "Sistema",
      description: "Segue as configurações do seu dispositivo",
      icon: Monitor,
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-5 w-5" />
            Tema da Interface
          </CardTitle>
          <CardDescription>
            Escolha como a interface do Dominium será exibida
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RadioGroup
            value={theme}
            onValueChange={(value) => setTheme(value as "light" | "dark" | "system")}
            className="grid gap-4 sm:grid-cols-3"
          >
            {themes.map((item) => {
              const Icon = item.icon;
              const isSelected = theme === item.id;
              
              return (
                <div key={item.id}>
                  <RadioGroupItem
                    value={item.id}
                    id={item.id}
                    className="peer sr-only"
                  />
                  <Label
                    htmlFor={item.id}
                    className={cn(
                      "flex flex-col items-center justify-center gap-3 rounded-lg border-2 p-6 cursor-pointer transition-all",
                      "hover:bg-muted/50",
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-border"
                    )}
                  >
                    <div
                      className={cn(
                        "p-3 rounded-full",
                        isSelected ? "bg-primary text-primary-foreground" : "bg-muted"
                      )}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    <div className="text-center">
                      <p className="font-medium">{item.label}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {item.description}
                      </p>
                    </div>
                  </Label>
                </div>
              );
            })}
          </RadioGroup>

          <div className="mt-6 p-4 bg-muted rounded-lg">
            <p className="text-sm text-muted-foreground">
              <strong>Tema atual:</strong>{" "}
              {resolvedTheme === "dark" ? "Escuro" : "Claro"}
              {theme === "system" && " (baseado no sistema)"}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
