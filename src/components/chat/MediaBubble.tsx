import { useEffect, useState } from "react";
import { resolveMediaUrl, parseMediaUrl } from "@/lib/chatMedia";
import { AudioMessage } from "./AudioMessage";
import { Button } from "@/components/ui/button";
import { Download, FileText, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface MediaBubbleProps {
  media_url?: string | null;
  tipo: string;
  conteudo?: string | null;
  variant: "in" | "out";
}

export function MediaBubble({ media_url, tipo, conteudo, variant }: MediaBubbleProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [mime, setMime] = useState<string | undefined>();
  const [filename, setFilename] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    const parsed = parseMediaUrl(media_url);
    setMime(parsed.mime);
    setFilename(parsed.filename);
    resolveMediaUrl(media_url).then((r) => {
      if (cancel) return;
      setUrl(r?.url || null);
      setLoading(false);
    });
    return () => { cancel = true; };
  }, [media_url]);

  if (!media_url) {
    return <div className="text-sm italic opacity-70">{conteudo || "Mídia indisponível"}</div>;
  }
  if (loading) return <div className="flex items-center gap-2 text-xs opacity-70"><Loader2 className="h-3 w-3 animate-spin" /> Carregando…</div>;
  if (!url) return <div className="text-xs italic opacity-70">Não foi possível carregar a mídia.</div>;

  if (tipo === "audio") return <AudioMessage url={url} variant={variant} />;

  if (tipo === "image" || tipo === "sticker") {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="block">
        <img src={url} alt="" className={cn("rounded-lg max-w-[260px] max-h-[320px] object-cover", tipo === "sticker" && "max-w-[140px]")} />
        {conteudo && tipo === "image" && conteudo !== "📷 Imagem" && <div className="text-xs mt-1 whitespace-pre-wrap">{conteudo}</div>}
      </a>
    );
  }

  if (tipo === "video") {
    return (
      <div>
        <video controls src={url} className="rounded-lg max-w-[280px] max-h-[320px]" />
        {conteudo && conteudo !== "🎥 Vídeo" && <div className="text-xs mt-1 whitespace-pre-wrap">{conteudo}</div>}
      </div>
    );
  }

  // document
  return (
    <div className="flex items-center gap-2 min-w-[220px]">
      <FileText className="h-6 w-6 shrink-0 opacity-80" />
      <div className="flex-1 min-w-0">
        <div className="text-xs font-medium truncate">{filename || "Documento"}</div>
        {mime && <div className="text-[10px] opacity-70 truncate">{mime}</div>}
      </div>
      <Button size="icon" variant={variant === "out" ? "secondary" : "outline"} className="h-7 w-7" asChild>
        <a href={url} target="_blank" rel="noreferrer" download={filename}><Download className="h-3.5 w-3.5" /></a>
      </Button>
    </div>
  );
}
