import * as React from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface Property {
  id: string;
  name: string;
  type?: string;
  price?: number | null;
}

interface PropertyComboboxProps {
  properties: Property[];
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
}

export function PropertyCombobox({
  properties,
  value,
  onChange,
  placeholder = "Selecionar imóvel...",
}: PropertyComboboxProps) {
  const [open, setOpen] = React.useState(false);

  const selectedProperty = properties.find((p) => p.id === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          <span className="truncate">
            {selectedProperty ? selectedProperty.name : "Nenhum"}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar imóvel..." />
          <CommandList>
            <CommandEmpty>Nenhum imóvel encontrado.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="none"
                onSelect={() => {
                  onChange(null);
                  setOpen(false);
                }}
              >
                <Check
                  className={cn(
                    "mr-2 h-4 w-4",
                    value === null ? "opacity-100" : "opacity-0"
                  )}
                />
                Nenhum
              </CommandItem>
              {properties.map((property) => (
                <CommandItem
                  key={property.id}
                  value={property.name}
                  onSelect={() => {
                    onChange(property.id);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === property.id ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <span className="truncate">{property.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
