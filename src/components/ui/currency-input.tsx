import * as React from "react";
import { cn } from "@/lib/utils";

interface CurrencyInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
  value: string | number | undefined;
  onChange: (value: string) => void;
  prefix?: string;
}

/**
 * Formats a number with Brazilian thousands separator (dots)
 */
function formatToBrazilianNumber(value: string): string {
  // Remove everything except digits
  const digits = value.replace(/\D/g, "");
  
  if (!digits) return "";
  
  // Parse as number and format with dots as thousands separator
  const number = parseInt(digits, 10);
  return number.toLocaleString("pt-BR");
}

/**
 * Parses a formatted Brazilian number back to raw digits
 */
function parseFromBrazilianNumber(value: string): string {
  return value.replace(/\D/g, "");
}

const CurrencyInput = React.forwardRef<HTMLInputElement, CurrencyInputProps>(
  ({ className, value, onChange, prefix = "R$", placeholder, ...props }, ref) => {
    // Format the value for display
    const displayValue = React.useMemo(() => {
      if (value === undefined || value === null || value === "") return "";
      const stringValue = typeof value === "number" ? value.toString() : value;
      return formatToBrazilianNumber(stringValue);
    }, [value]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const inputValue = e.target.value;
      // Extract only digits and pass to parent
      const rawValue = parseFromBrazilianNumber(inputValue);
      onChange(rawValue);
    };

    return (
      <div className="relative">
        {prefix && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
            {prefix}
          </span>
        )}
        <input
          type="text"
          inputMode="numeric"
          className={cn(
            "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
            prefix && "pl-10",
            className
          )}
          ref={ref}
          value={displayValue}
          onChange={handleChange}
          placeholder={placeholder || "0"}
          {...props}
        />
      </div>
    );
  }
);

CurrencyInput.displayName = "CurrencyInput";

export { CurrencyInput, formatToBrazilianNumber, parseFromBrazilianNumber };
