import { useTenant } from "@/contexts/TenantContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

interface PlanLimits {
  max_users: number;
  max_leads: number;
  max_properties: number;
  max_funnels: number;
  features: Record<string, boolean>;
}

export function usePlanLimits() {
  const { currentTenant } = useTenant();

  const { data: planData } = useQuery({
    queryKey: ["plan", currentTenant?.plan],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plans")
        .select("*")
        .eq("slug", currentTenant?.plan || "basic")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!currentTenant,
  });

  const limits: PlanLimits = {
    max_users: planData?.max_users ?? 3,
    max_leads: planData?.max_leads ?? 500,
    max_properties: planData?.max_properties ?? 50,
    max_funnels: planData?.max_funnels ?? 5,
    features: (planData?.features as Record<string, boolean>) ?? {},
  };

  const isUnlimited = (value: number) => value === -1;

  const checkLimit = (current: number, limitKey: keyof Omit<PlanLimits, "features">) => {
    const limit = limits[limitKey] as number;
    if (isUnlimited(limit)) return true;
    return current < limit;
  };

  const hasFeature = (feature: string) => {
    return limits.features[feature] === true;
  };

  return { limits, checkLimit, hasFeature, isUnlimited, planName: currentTenant?.plan || "basic" };
}
