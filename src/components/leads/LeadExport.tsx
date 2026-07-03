import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, Loader2 } from "lucide-react";
import { generateCSV, downloadCSV } from "@/lib/csvUtils";
import { toast } from "sonner";

interface LeadExportProps {
  leadsLoader: () => Promise<any[]>;
  profiles: any[];
}

export function LeadExport({ leadsLoader, profiles }: LeadExportProps) {
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    setLoading(true);
    try {
      const leads = await leadsLoader();
      if (!leads || leads.length === 0) {
        toast.error("Nenhum lead para exportar");
        return;
      }
      const csv = generateCSV(leads, profiles);
      const filename = `leads_${new Date().toISOString().split("T")[0]}.csv`;
      downloadCSV(csv, filename);
      toast.success(`${leads.length} leads exportados com sucesso!`);
    } catch (err) {
      console.error("Export error:", err);
      toast.error("Erro ao exportar leads");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button variant="outline" onClick={handleExport} disabled={loading}>
      {loading ? (
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        <Download className="mr-2 h-4 w-4" />
      )}
      Exportar
    </Button>
  );
}
