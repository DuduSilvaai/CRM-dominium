import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Upload, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { toast } from "sonner";

interface DocumentUploadProps {
  formularioId: string;
  onUploadComplete: () => void;
}

export function DocumentUpload({ formularioId, onUploadComplete }: DocumentUploadProps) {
  const { currentTenant } = useTenant();
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const handleUpload = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Usuário não autenticado");

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileExt = file.name.split(".").pop();
        const fileName = `${formularioId}/${Date.now()}_${file.name}`;

        // Upload to storage
        const { error: uploadError } = await supabase.storage
          .from("formulario-docs")
          .upload(fileName, file);

        if (uploadError) throw uploadError;

        // Get public URL
        const { data: urlData } = supabase.storage
          .from("formulario-docs")
          .getPublicUrl(fileName);

        // Save to database
        const { error: dbError } = await supabase
          .from("formulario_documentos")
          .insert({
            formulario_id: formularioId,
            file_name: file.name,
            file_url: urlData.publicUrl,
            file_type: file.type,
            file_size: file.size,
            uploaded_by: user.id,
            tenant_id: currentTenant!.id,
          });

        if (dbError) throw dbError;
      }

      toast.success(`${files.length} arquivo(s) enviado(s) com sucesso!`);
      onUploadComplete();
    } catch (error: any) {
      console.error("Upload error:", error);
      toast.error(error.message || "Erro ao enviar arquivo");
    } finally {
      setUploading(false);
    }
  }, [formularioId, onUploadComplete]);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    handleUpload(e.dataTransfer.files);
  }, [handleUpload]);

  return (
    <div
      className={`
        relative border-2 border-dashed rounded-lg p-6 text-center transition-colors
        ${dragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25"}
        ${uploading ? "opacity-50 pointer-events-none" : ""}
      `}
      onDragEnter={handleDrag}
      onDragLeave={handleDrag}
      onDragOver={handleDrag}
      onDrop={handleDrop}
    >
      <input
        type="file"
        multiple
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        onChange={(e) => handleUpload(e.target.files)}
        disabled={uploading}
        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
      />
      
      <div className="space-y-2">
        {uploading ? (
          <Loader2 className="h-8 w-8 mx-auto animate-spin text-primary" />
        ) : (
          <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
        )}
        <p className="text-sm text-muted-foreground">
          {uploading ? "Enviando..." : "Arraste arquivos ou clique para selecionar"}
        </p>
        <p className="text-xs text-muted-foreground">
          PDF, imagens, Word, Excel
        </p>
      </div>
    </div>
  );
}
