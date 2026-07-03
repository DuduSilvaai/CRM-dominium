import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { Send, Search, MessageCircle, ArrowLeft, Phone, RefreshCw, Wifi, WifiOff, UserPlus, EllipsisVertical, FileText, Users, Inbox, Paperclip, Plus, Building2, Link as LinkIcon, Trash2, CheckCheck } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format, isToday, isYesterday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";
import { formatPhone, normalizePhone } from "@/lib/phoneUtils";
import { useFunnelStages } from "@/hooks/useFunnelStages";
import { LeadChatPanel } from "@/components/chat/LeadChatPanel";
import { MediaBubble } from "@/components/chat/MediaBubble";
import { AudioRecorder } from "@/components/chat/AudioRecorder";

export default function Chat() {
  const { currentTenant } = useTenant();
  const { user } = useAuth();
  const { isAdmin, isManager } = usePermissions();
  const tenantId = currentTenant?.id;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const leadParam = sp.get("lead");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [text, setText] = useState("");
  const [connFilter, setConnFilter] = useState<string>("all");
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "contacts" | "groups">("all");
  const [sending, setSending] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [leadPanelOpen, setLeadPanelOpen] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [propertyPickerOpen, setPropertyPickerOpen] = useState(false);
  const [propertySearch, setPropertySearch] = useState("");
  const [pendingMedia, setPendingMedia] = useState<
    { blob: Blob; mime: string; filename: string; kind: "audio" | "image" | "video" | "document"; previewUrl: string } | null
  >(null);
  const [leadForm, setLeadForm] = useState({
    name: "",
    phone: "",
    email: "",
    stage: "",
    assigned_to: "",
    interest: "",
  });
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const { stages, loading: stagesLoading, getStageValue } = useFunnelStages(tenantId);

  const canSeeAll = isAdmin || isManager;

  const { data: connections = [] } = useQuery({
    queryKey: ["wa-conexoes", tenantId, user?.id, canSeeAll],
    enabled: !!tenantId,
    queryFn: async () => {
      let q: any = (supabase as any).from("whatsapp_conexoes").select("*").eq("tenant_id", tenantId);
      if (!canSeeAll) q = q.eq("user_id", user!.id);
      const { data } = await q;
      return data || [];
    },
  });

  const { data: members = [] } = useQuery({
    queryKey: ["chat-tenant-members", tenantId],
    enabled: !!tenantId,
    queryFn: async () => {
      const { data: tenantMembers } = await supabase
        .from("tenant_members")
        .select("user_id")
        .eq("tenant_id", tenantId)
        .eq("is_active", true);

      const memberIds = (tenantMembers || []).map((item) => item.user_id).filter(Boolean);
      if (!memberIds.length) return [];

      const { data } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", memberIds)
        .eq("is_approved", true)
        .order("full_name", { ascending: true });

      return data || [];
    },
  });

  const { data: conversas = [], refetch: refetchConvs } = useQuery({
    queryKey: ["chat-conversas", tenantId, connFilter],
    enabled: !!tenantId,
    queryFn: async () => {
      let q: any = (supabase as any).from("chat_conversas")
        .select("*, leads(id, name, assigned_to)")
        .eq("tenant_id", tenantId)
        .eq("is_group", false)
        .order("ultima_mensagem_em", { ascending: false, nullsFirst: false }).limit(200);
      if (connFilter !== "all") q = q.eq("conexao_id", connFilter);
      const { data } = await q;
      // Extra safety: exclude any conversation that looks like a group by wa_chat_id shape
      return (data || []).filter((c: any) =>
        !c?.is_group && !c?.wa_chat_id?.includes("@g.us") && !/^[0-9]+-[0-9]+/.test(c?.wa_chat_id || "")
      );
    },
  });

  // realtime
  useEffect(() => {
    if (!tenantId) return;
    const ch = supabase.channel("chat-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_mensagens" }, () => {
        qc.invalidateQueries({ queryKey: ["chat-mensagens"] });
        refetchConvs();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_conversas" }, () => refetchConvs())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [tenantId]);

  // open by ?lead=
  useEffect(() => {
    if (!leadParam || !conversas.length) return;
    const found = conversas.find((c: any) => c.lead_id === leadParam);
    if (found) setSelectedId(found.id);
    else {
      // create conversation for lead
      (async () => {
        const { data: lead } = await supabase.from("leads")
          .select("id, name, phone, phone_normalized, assigned_to, tenant_id").eq("id", leadParam).maybeSingle();
        if (!lead) return;
        let conn = connections.find((c: any) => c.user_id === lead.assigned_to && c.status === "connected")
          || connections.find((c: any) => c.status === "connected") || connections[0];
        if (!conn) {
          toast({ title: "Nenhuma conexão WhatsApp configurada", variant: "destructive" });
          return;
        }
        const phone = lead.phone_normalized || (lead.phone || "").replace(/\D/g, "");
        const canonical = `${phone}@s.whatsapp.net`;
        // Try to reuse an existing conversation (canonical, legacy digits-only, or by telefone)
        const { data: existingConv } = await (supabase as any).from("chat_conversas")
          .select("*").eq("conexao_id", conn.id)
          .or(`wa_chat_id.eq.${canonical},wa_chat_id.eq.${phone},telefone.eq.${phone}`)
          .limit(1).maybeSingle();
        if (existingConv) {
          if (existingConv.wa_chat_id !== canonical) {
            await (supabase as any).from("chat_conversas").update({ wa_chat_id: canonical, lead_id: existingConv.lead_id || lead.id }).eq("id", existingConv.id);
          } else if (!existingConv.lead_id) {
            await (supabase as any).from("chat_conversas").update({ lead_id: lead.id }).eq("id", existingConv.id);
          }
          refetchConvs();
          setSelectedId(existingConv.id);
          return;
        }
        const { data: created } = await (supabase as any).from("chat_conversas").insert({
          tenant_id: tenantId, conexao_id: conn.id, wa_chat_id: canonical,
          telefone: phone, lead_id: lead.id, nome_contato: lead.name, is_group: false,
        }).select().single();
        if (created) { refetchConvs(); setSelectedId(created.id); }
      })();
    }
  }, [leadParam, conversas.length, connections.length]);

  const isGroupConv = (c: any) =>
    !!c?.is_group || !!c?.wa_chat_id?.includes("@g.us") || /^[0-9]+-[0-9]+/.test(c?.wa_chat_id || "");
  const ownerName = (user?.user_metadata as any)?.full_name?.toString().trim().toLowerCase();
  const cleanName = (n?: string | null) => {
    if (!n) return "";
    const trimmed = String(n).trim();
    if (!trimmed) return "";
    if (ownerName && trimmed.toLowerCase() === ownerName) return "";
    return trimmed;
  };
  const displayName = (c: any) => {
    if (isGroupConv(c)) {
      const groupName = cleanName(c?.nome_contato);
      return groupName || "Grupo";
    }
    const name = c?.leads?.name || cleanName(c?.nome_contato);
    if (name) return name;
    return c?.telefone ? formatPhone(c.telefone) : "Contato";
  };

  const groupsCount = conversas.filter((c: any) => isGroupConv(c)).length;
  const contactsCount = conversas.length - groupsCount;

  const filtered = conversas.filter((c: any) => {
    const isGroup = isGroupConv(c);
    if (typeFilter === "contacts" && isGroup) return false;
    if (typeFilter === "groups" && !isGroup) return false;
    if (readFilter === "unread" && (c.nao_lidas || 0) === 0) return false;
    if (readFilter === "read" && (c.nao_lidas || 0) > 0) return false;
    if (!search) return true;
    const s = search.toLowerCase();
    return displayName(c).toLowerCase().includes(s) || (c.telefone || "").includes(s);
  });

  const selected = conversas.find((c: any) => c.id === selectedId);
  const connectedCount = connections.filter((c: any) => c.status === "connected").length;
  const totalUnread = conversas.filter((c: any) => (c.nao_lidas || 0) > 0).length;
  const canRegisterLead = !!selected && !selected.lead_id;
  const defaultStageValue = stages[0] ? getStageValue(stages[0]) : "";

  const messagePreview = useMemo(() => {
    if (!selected?.ultima_mensagem_preview) return "";
    return selected.ultima_mensagem_preview === "[text]" ? "Mensagem recebida" : selected.ultima_mensagem_preview;
  }, [selected?.ultima_mensagem_preview]);

  const { data: mensagens = [] } = useQuery({
    queryKey: ["chat-mensagens", selectedId],
    enabled: !!selectedId,
    queryFn: async () => {
      const { data } = await (supabase as any).from("chat_mensagens")
        .select("*").eq("conversa_id", selectedId).order("criado_em");
      return data || [];
    },
  });

  const scrollToBottom = () => {
    setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 50);
  };

  useEffect(() => {
    scrollToBottom();
  }, [mensagens.length, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    // Mark messages as read on the provider AND zero the local counter.
    supabase.functions.invoke("whatsapp-mark-read", { body: { conversa_id: selectedId } })
      .then(() => refetchConvs())
      .catch(() => {
        (supabase as any).from("chat_conversas").update({ nao_lidas: 0 }).eq("id", selectedId).then(() => refetchConvs());
      });
  }, [selectedId]);

  // Tick so "digitando..." expires visually
  const [nowTick, setNowTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setNowTick((n) => n + 1), 3000);
    return () => clearInterval(t);
  }, []);
  const isTyping = (c: any): false | "texto" | "audio" => {
    if (!c?.digitando_ate) return false;
    if (new Date(c.digitando_ate).getTime() <= Date.now()) return false;
    return (c.digitando_tipo === "audio" ? "audio" : "texto");
  };
  void nowTick; // referenced to force re-renders

  // Outgoing typing presence (debounced)
  const presenceTimerRef = useRef<{ last: number; pauseTimer: any } | null>(null);
  const sendPresence = (presence: "composing" | "recording" | "paused") => {
    if (!selectedId) return;
    supabase.functions.invoke("whatsapp-presence", { body: { conversa_id: selectedId, presence } }).catch(() => {});
  };
  const handleTyping = (newText: string) => {
    setText(newText);
    if (!selectedId) return;
    const now = Date.now();
    if (!presenceTimerRef.current) presenceTimerRef.current = { last: 0, pauseTimer: null };
    if (now - presenceTimerRef.current.last > 5000 && newText.length > 0) {
      presenceTimerRef.current.last = now;
      sendPresence("composing");
    }
    if (presenceTimerRef.current.pauseTimer) clearTimeout(presenceTimerRef.current.pauseTimer);
    presenceTimerRef.current.pauseTimer = setTimeout(() => {
      sendPresence("paused");
      if (presenceTimerRef.current) presenceTimerRef.current.last = 0;
    }, 3000);
  };
  useEffect(() => {
    // reset when changing conversation
    if (presenceTimerRef.current?.pauseTimer) clearTimeout(presenceTimerRef.current.pauseTimer);
    presenceTimerRef.current = null;
  }, [selectedId]);

  const { data: properties = [] } = useQuery({
    queryKey: ["chat-properties", tenantId],
    enabled: !!tenantId && propertyPickerOpen,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("empreendimentos")
        .select("id, name, title, location, city, price, price_range, type, photos")
        .eq("tenant_id", tenantId)
        .order("name", { ascending: true })
        .limit(200);
      if (error) throw error;
      return data || [];
    },
  });

  const filteredProperties = useMemo(() => {
    const q = propertySearch.trim().toLowerCase();
    if (!q) return properties;
    return properties.filter((p: any) =>
      [p.name, p.title, p.location, p.city].filter(Boolean).some((v: string) => v.toLowerCase().includes(q))
    );
  }, [properties, propertySearch]);

  const formatBRL = (n?: number | null) =>
    typeof n === "number"
      ? n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })
      : "";

  const sendText = async (body: string) => {
    if (!body.trim() || !selected) return;
    setSending(true);
    const tempId = `tmp-${Date.now()}`;
    qc.setQueryData<any[]>(["chat-mensagens", selectedId], (prev = []) => [
      ...prev,
      { id: tempId, conteudo: body, direcao: "out", criado_em: new Date().toISOString(), status: "enviando", tipo: "text" },
    ]);
    scrollToBottom();
    try {
      const { error } = await supabase.functions.invoke("whatsapp-send", {
        body: { conversa_id: selected.id, texto: body },
      });
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["chat-mensagens", selectedId] });
      refetchConvs();
      scrollToBottom();
    } catch (e: any) {
      qc.setQueryData<any[]>(["chat-mensagens", selectedId], (prev = []) =>
        prev.map((m) => (m.id === tempId ? { ...m, status: "erro" } : m))
      );
      toast({ title: "Erro ao enviar", description: e.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  const handleSendProperty = async (p: any) => {
    const url = `${window.location.origin}/imovel/${p.id}`;
    const title = p.title || p.name;
    const priceStr = p.price ? formatBRL(Number(p.price)) : p.price_range || "";
    const lines = [
      `🏠 *${title}*`,
      p.location || p.city ? `📍 ${p.location || p.city}` : "",
      priceStr ? `💰 ${priceStr}` : "",
      "",
      `🔗 ${url}`,
    ].filter(Boolean);
    setPropertyPickerOpen(false);
    await sendText(lines.join("\n"));
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const result = r.result as string;
        resolve(result.split(",")[1] || "");
      };
      r.onerror = reject;
      r.readAsDataURL(blob);
    });

  const kindFromMime = (mime: string): "audio" | "image" | "video" | "document" => {
    if (mime.startsWith("audio/")) return "audio";
    if (mime.startsWith("image/")) return "image";
    if (mime.startsWith("video/")) return "video";
    return "document";
  };

  const clearPendingMedia = () => {
    setPendingMedia((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  };

  const sendMedia = async (blob: Blob, mime: string, filename: string, caption?: string) => {
    if (!selected) return;
    const kind = kindFromMime(mime);
    const tempId = `tmp-${Date.now()}`;
    const localUrl = URL.createObjectURL(blob);
    const labels: Record<string, string> = { audio: "🎵 Áudio", image: "📷 Imagem", video: "🎥 Vídeo", document: "📄 Documento" };
    qc.setQueryData<any[]>(["chat-mensagens", selectedId], (prev = []) => [
      ...prev,
      { id: tempId, conteudo: caption || labels[kind], direcao: "out", criado_em: new Date().toISOString(), status: "enviando", tipo: kind, media_url: localUrl },
    ]);
    scrollToBottom();
    setSending(true);
    try {
      const base64 = await blobToBase64(blob);
      const { error } = await supabase.functions.invoke("whatsapp-send", {
        body: {
          conversa_id: selected.id,
          media: { base64, mime, filename, kind, caption },
        },
      });
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["chat-mensagens", selectedId] });
      refetchConvs();
      scrollToBottom();
    } catch (e: any) {
      qc.setQueryData<any[]>(["chat-mensagens", selectedId], (prev = []) =>
        prev.map((m) => (m.id === tempId ? { ...m, status: "erro" } : m))
      );
      toast({ title: "Erro ao enviar mídia", description: e.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  const handleSend = async () => {
    if (!selected) return;
    if (pendingMedia) {
      const { blob, mime, filename } = pendingMedia;
      const caption = text.trim() || undefined;
      setText("");
      clearPendingMedia();
      await sendMedia(blob, mime, filename, caption);
      return;
    }
    if (!text.trim()) return;
    const body = text;
    setText("");
    await sendText(body);
  };

  const queueMedia = (blob: Blob, mime: string, filename: string) => {
    if (blob.size > 16 * 1024 * 1024) {
      toast({ title: "Arquivo muito grande", description: "Limite de 16 MB.", variant: "destructive" });
      return;
    }
    setPendingMedia((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return { blob, mime, filename, kind: kindFromMime(mime), previewUrl: URL.createObjectURL(blob) };
    });
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    queueMedia(f, f.type || "application/octet-stream", f.name);
  };




  const formatDay = (d: string) => {
    const dt = new Date(d);
    if (isToday(dt)) return "Hoje";
    if (isYesterday(dt)) return "Ontem";
    return format(dt, "dd/MM/yyyy", { locale: ptBR });
  };

  const formatConversationTime = (d?: string | null) => {
    if (!d) return "";
    const dt = new Date(d);
    if (isToday(dt)) return format(dt, "HH:mm");
    if (isYesterday(dt)) return "Ontem";
    return format(dt, "dd/MM", { locale: ptBR });
  };

  const handleRefresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["chat-conversas"] }),
      selectedId ? qc.invalidateQueries({ queryKey: ["chat-mensagens", selectedId] }) : Promise.resolve(),
    ]);
    refetchConvs();
  };

  const openRegisterDialog = () => {
    if (!selected) return;
    setLeadForm({
      name: selected.nome_contato || "",
      phone: formatPhone(selected.telefone || ""),
      email: "",
      stage: defaultStageValue,
      assigned_to: "",
      interest: messagePreview === "Mensagem recebida" ? "" : messagePreview,
    });
    setRegisterOpen(true);
  };

  const handleRegisterLead = async () => {
    if (!selected || !tenantId) return;
    if (!leadForm.name.trim()) {
      toast({ title: "Nome obrigatório", variant: "destructive" });
      return;
    }

    const normalizedPhone = normalizePhone(leadForm.phone || selected.telefone || "");
    if (!normalizedPhone) {
      toast({ title: "Telefone obrigatório", variant: "destructive" });
      return;
    }

    setRegistering(true);
    try {
      const { data: existingLead } = await supabase
        .from("leads")
        .select("id")
        .eq("tenant_id", tenantId)
        .eq("phone_normalized", normalizedPhone)
        .maybeSingle();

      if (existingLead?.id) {
        await (supabase as any).from("chat_conversas").update({ lead_id: existingLead.id }).eq("id", selected.id);
        await refetchConvs();
        setRegisterOpen(false);
        toast({ title: "Lead já existia", description: "A conversa foi vinculada ao lead existente." });
        navigate(`/leads/${existingLead.id}`);
        return;
      }

      const stageValue = leadForm.stage || defaultStageValue;
      const selectedStage = stages.find((stage) => getStageValue(stage) === stageValue) || stages[0];

      const { data: createdLead, error } = await (supabase as any).from("leads").insert({
        tenant_id: tenantId,
        name: leadForm.name.trim(),
        phone: leadForm.phone || selected.telefone,
        email: leadForm.email.trim() || null,
        source: "whatsapp",
        stage: stageValue || selectedStage?.name || "novo",
        interest: leadForm.interest.trim() || null,
        assigned_to: leadForm.assigned_to || null,
      }).select("id").single();

      if (error || !createdLead) throw error || new Error("Erro ao criar lead");

      await (supabase as any).from("chat_conversas").update({ lead_id: createdLead.id }).eq("id", selected.id);
      await Promise.all([
        refetchConvs(),
        qc.invalidateQueries({ queryKey: ["chat-conversas"] }),
      ]);
      setRegisterOpen(false);
      toast({ title: "Lead registrado", description: "A conversa foi vinculada ao novo lead." });
      navigate(`/leads/${createdLead.id}`);
    } catch (e: any) {
      toast({ title: "Erro ao registrar lead", description: e.message || "Tente novamente.", variant: "destructive" });
    } finally {
      setRegistering(false);
    }
  };

  return (
    <div className="-mx-4 -my-6 h-[calc(100vh-3.5rem)] md:h-[calc(100vh-3.5rem)] flex bg-background">
      {/* Sidebar */}
      <div className={cn("w-full md:w-72 lg:w-80 border-r flex flex-col bg-card/70", selectedId && "hidden md:flex")}>
        <div className="px-3 py-2 border-b space-y-2">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 shrink-0" />
            <h2 className="text-sm font-semibold">Chat</h2>
            <Badge variant="secondary" className="h-5 px-1.5 text-[10px] gap-1">
              {connectedCount > 0 ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {connectedCount}/{connections.length || 0}
            </Badge>
            {totalUnread > 0 && (
              <Badge className="h-5 px-1.5 text-[10px]">{totalUnread} novas</Badge>
            )}
            <div className="ml-auto flex items-center gap-1">
              {totalUnread > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  title="Marcar todas como lidas"
                  onClick={async () => {
                    const unreadIds = conversas.filter((c: any) => (c.nao_lidas || 0) > 0).map((c: any) => c.id);
                    if (!unreadIds.length) return;
                    await (supabase as any).from("chat_conversas").update({ nao_lidas: 0 }).in("id", unreadIds);
                    Promise.all(unreadIds.map((id: string) =>
                      supabase.functions.invoke("whatsapp-mark-read", { body: { conversa_id: id } }).catch(() => {})
                    ));
                    refetchConvs();
                  }}
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                </Button>
              )}
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleRefresh}>
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="relative">
            <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
            <Input className="pl-7 h-8 text-xs" placeholder="Buscar..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>

          <Tabs value={readFilter} onValueChange={(v) => setReadFilter(v as any)} className="w-full">
            <TabsList className="w-full grid grid-cols-3 h-7 p-0.5">
              <TabsTrigger value="all" className="text-[11px] h-6 px-1 gap-1">Todas</TabsTrigger>
              <TabsTrigger value="unread" className="text-[11px] h-6 px-1 gap-1">
                <span className="truncate">Não lidas</span>
                {totalUnread > 0 && (
                  <span className="shrink-0 rounded-full bg-primary/15 text-primary px-1.5 leading-4 text-[10px] font-medium">
                    {totalUnread}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="read" className="text-[11px] h-6 px-1">Lidas</TabsTrigger>
            </TabsList>
          </Tabs>
          {/* Filtro de grupos removido — apenas conversas individuais */}
          {canSeeAll && connections.length > 1 && (
            <Select value={connFilter} onValueChange={setConnFilter}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas conexões</SelectItem>
                {connections.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.display_name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>
        <ScrollArea className="flex-1">
          {filtered.length === 0 && (
            <div className="p-8 text-sm text-muted-foreground text-center space-y-2">
              <MessageCircle className="h-8 w-8 mx-auto opacity-50" />
              <div>Nenhuma conversa encontrada</div>
              <div className="text-xs">Se novas mensagens já foram enviadas, reconecte o WhatsApp para reativar o recebimento.</div>
            </div>
          )}
          {filtered.map((c: any) => {
            const name = displayName(c);
            const isGroup = isGroupConv(c);
            return (
              <button key={c.id} onClick={() => setSelectedId(c.id)}
                className={cn(
                  "w-full text-left px-3 py-2 border-b hover:bg-muted/40 transition-colors",
                  selectedId === c.id && "bg-muted"
                )}>
                <div className="flex items-start gap-2 w-full min-w-0">
                  <div className="h-9 w-9 shrink-0 rounded-full border bg-background flex items-center justify-center text-[10px] font-semibold">
                    {isGroup ? <Users className="h-4 w-4" /> : name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1 flex items-center gap-1">
                        <span className="text-sm font-medium truncate">{name}</span>
                        {isGroup && <Badge variant="outline" className="h-3.5 px-1 text-[9px] leading-none shrink-0">grupo</Badge>}
                      </div>
                      <span className="text-[10px] text-muted-foreground shrink-0">{formatConversationTime(c.ultima_mensagem_em)}</span>
                    </div>
                    <div className="flex items-end justify-between gap-2 mt-0.5 min-w-0">
                      <p className={cn(
                        "text-[11px] leading-snug min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap",
                        isTyping(c) ? "text-primary italic" : "text-muted-foreground"
                      )}>
                        {isTyping(c)
                          ? (isTyping(c) === "audio" ? "gravando áudio..." : "digitando...")
                          : (c.ultima_mensagem_preview === "[text]" ? "Mensagem recebida" : (c.ultima_mensagem_preview || (isGroup ? "Grupo do WhatsApp" : "Sem mensagens")))}
                      </p>
                      {c.nao_lidas > 0 && <span className="h-2 w-2 rounded-full bg-primary shrink-0" aria-label="Não lida" />}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </ScrollArea>
      </div>

      {/* Thread */}
      <div className={cn("flex-1 flex flex-col bg-background", !selectedId && "hidden md:flex")}>
        {!selected ? (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <div className="text-center space-y-3">
              <MessageCircle className="h-10 w-10 mx-auto opacity-50" />
              <div className="font-medium text-foreground">Selecione uma conversa</div>
              <div className="text-sm">As novas mensagens aparecerão aqui assim que o webhook estiver recebendo eventos.</div>
            </div>
          </div>
        ) : (
          <>
            <div className="p-4 border-b bg-card flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSelectedId(null)}>
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <div className="h-10 w-10 rounded-full border bg-background flex items-center justify-center text-sm font-semibold shrink-0">
                  {isGroupConv(selected) ? <Users className="h-4 w-4" /> : displayName(selected).slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="font-medium truncate flex items-center gap-2">
                    {displayName(selected)}
                    {isGroupConv(selected) && <Badge variant="outline" className="h-4 px-1 text-[9px]">grupo</Badge>}
                    {selected.lead_id && <Badge variant="secondary" className="h-4 px-1 text-[9px]">lead</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground truncate flex items-center gap-1">
                    {isTyping(selected) ? (
                      <span className="text-primary italic">{isTyping(selected) === "audio" ? "gravando áudio..." : "digitando..."}</span>
                    ) : isGroupConv(selected) ? (
                      <>
                        <Users className="h-3 w-3" /> Grupo do WhatsApp
                      </>
                    ) : (
                      <>
                        <Phone className="h-3 w-3" /> {selected.telefone ? formatPhone(selected.telefone) : "—"}
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {canRegisterLead && (
                  <Button size="sm" onClick={openRegisterDialog}>
                    <UserPlus className="h-3 w-3 mr-1" /> Registrar
                  </Button>
                )}
                {selected.lead_id && (
                  <Button size="sm" variant="outline" onClick={() => setLeadPanelOpen(true)}>
                    <FileText className="h-3 w-3 mr-1" /> Cartão
                  </Button>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon" variant="outline">
                      <EllipsisVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {selected.lead_id ? (
                      <>
                        <DropdownMenuItem onClick={() => setLeadPanelOpen(true)}>
                          <FileText className="h-4 w-4 mr-2" /> Abrir cartão do lead
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate(`/funil?lead=${selected.lead_id}`)}>
                          <Inbox className="h-4 w-4 mr-2" /> Ver no funil
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate(`/leads/${selected.lead_id}`)}>
                          <FileText className="h-4 w-4 mr-2" /> Página completa do lead
                        </DropdownMenuItem>
                      </>
                    ) : (
                      <DropdownMenuItem onClick={openRegisterDialog}>
                        <UserPlus className="h-4 w-4 mr-2" /> Registrar lead
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>


            <ScrollArea className="flex-1 p-4" ref={scrollRef as any}>
              <div className="space-y-3 max-w-3xl mx-auto">
                {mensagens.length === 0 && (
                  <div className="h-full min-h-[320px] flex items-center justify-center text-center text-sm text-muted-foreground">
                    <div className="space-y-2">
                      <MessageCircle className="h-8 w-8 mx-auto opacity-50" />
                      <div>Ainda não há mensagens nesta conversa.</div>
                    </div>
                  </div>
                )}
                {mensagens.map((m: any, idx: number) => {
                  const prev = mensagens[idx - 1];
                  const showDay = !prev || formatDay(prev.criado_em) !== formatDay(m.criado_em);
                  return (
                    <div key={m.id}>
                      {showDay && (
                        <div className="text-center my-3">
                          <span className="text-xs bg-muted px-2 py-1 rounded-full text-muted-foreground">{formatDay(m.criado_em)}</span>
                        </div>
                      )}
                      <div className={cn("flex", m.direcao === "out" ? "justify-end" : "justify-start")}>
                        <div className={cn(
                          "max-w-[78%] rounded-2xl px-3 py-2 text-sm shadow-sm",
                          m.direcao === "out" ? "bg-primary text-primary-foreground rounded-br-sm" : "bg-card border rounded-bl-sm"
                        )}>
                          {m.tipo && m.tipo !== "text" ? (
                            <MediaBubble
                              media_url={m.media_url}
                              tipo={m.tipo}
                              conteudo={m.conteudo}
                              variant={m.direcao === "out" ? "out" : "in"}
                            />
                          ) : (
                            <div className="whitespace-pre-wrap break-words">
                              {!m.conteudo || m.conteudo === "[text]" ? "Mensagem" : m.conteudo}
                            </div>
                          )}
                          <div className={cn("text-[10px] mt-1 opacity-70 text-right")}>
                            {format(new Date(m.criado_em), "HH:mm")}
                            {m.direcao === "out" && ` · ${m.status}`}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
            </ScrollArea>

            <div className="p-3 border-t bg-card">
              <div className="max-w-3xl mx-auto space-y-2">
                {pendingMedia && (
                  <div className="flex items-center gap-3 p-2 rounded-md border bg-muted/40">
                    <div className="h-14 w-14 rounded bg-background border flex items-center justify-center overflow-hidden shrink-0">
                      {pendingMedia.kind === "image" ? (
                        <img src={pendingMedia.previewUrl} alt="" className="h-full w-full object-cover" />
                      ) : pendingMedia.kind === "video" ? (
                        <video src={pendingMedia.previewUrl} className="h-full w-full object-cover" muted />
                      ) : pendingMedia.kind === "audio" ? (
                        <audio src={pendingMedia.previewUrl} controls className="h-10 w-10" style={{ width: 56 }} />
                      ) : (
                        <FileText className="h-6 w-6 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{pendingMedia.filename}</div>
                      <div className="text-xs text-muted-foreground">
                        {pendingMedia.kind === "audio" ? "Áudio gravado" : pendingMedia.mime} · {(pendingMedia.blob.size / 1024).toFixed(0)} KB
                      </div>
                      {pendingMedia.kind === "audio" && (
                        <audio src={pendingMedia.previewUrl} controls className="mt-1 h-8 w-full max-w-xs" />
                      )}
                    </div>
                    <Button type="button" size="icon" variant="ghost" onClick={clearPendingMedia} disabled={sending} title="Remover">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
                <div className="flex gap-2 items-center">
                  <input ref={fileInputRef} type="file" hidden onChange={handleFilePick}
                    accept="image/*,video/*,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip" />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" size="icon" variant="ghost" disabled={sending || !!pendingMedia} title="Anexar">
                        <Paperclip className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" side="top">
                      <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
                        <Paperclip className="h-4 w-4 mr-2" /> Arquivo / Imagem / Vídeo
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => { setPropertySearch(""); setPropertyPickerOpen(true); }}>
                        <Building2 className="h-4 w-4 mr-2" /> Link de imóvel
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  {!pendingMedia && (
                    <AudioRecorder
                      disabled={sending}
                      onRecorded={async (blob, mime) => {
                        queueMedia(blob, mime, `audio-${Date.now()}.webm`);
                      }}
                    />
                  )}
                  <Input value={text} onChange={(e) => handleTyping(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendPresence("paused"); handleSend(); } }}
                    placeholder={pendingMedia ? "Adicione uma legenda (opcional)..." : "Digite uma mensagem..."}
                    disabled={sending} />
                  <Button onClick={() => { sendPresence("paused"); handleSend(); }} disabled={sending || (!pendingMedia && !text.trim())}>
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>


      <Dialog open={registerOpen} onOpenChange={setRegisterOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Registrar lead da conversa</DialogTitle>
            <DialogDescription>
              Cadastre este contato no funil e vincule a conversa automaticamente.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nome</Label>
                <Input value={leadForm.name} onChange={(e) => setLeadForm((prev) => ({ ...prev, name: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Telefone</Label>
                <Input value={leadForm.phone} onChange={(e) => setLeadForm((prev) => ({ ...prev, phone: formatPhone(e.target.value) }))} />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={leadForm.email} onChange={(e) => setLeadForm((prev) => ({ ...prev, email: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Etapa</Label>
                <Select value={leadForm.stage} onValueChange={(value) => setLeadForm((prev) => ({ ...prev, stage: value }))} disabled={stagesLoading}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a etapa" />
                  </SelectTrigger>
                  <SelectContent>
                    {stages.map((stage) => (
                      <SelectItem key={stage.id} value={getStageValue(stage)}>
                        {stage.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Responsável</Label>
              <Select value={leadForm.assigned_to || "none"} onValueChange={(value) => setLeadForm((prev) => ({ ...prev, assigned_to: value === "none" ? "" : value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um responsável" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum</SelectItem>
                  {members.map((member: any) => (
                    <SelectItem key={member.id} value={member.id}>{member.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Interesse / observação</Label>
              <Textarea value={leadForm.interest} onChange={(e) => setLeadForm((prev) => ({ ...prev, interest: e.target.value }))} rows={4} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRegisterOpen(false)}>Cancelar</Button>
            <Button onClick={handleRegisterLead} disabled={registering}>
              {registering ? "Registrando..." : "Registrar lead"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={propertyPickerOpen} onOpenChange={setPropertyPickerOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Enviar link de imóvel</DialogTitle>
            <DialogDescription>Escolha o imóvel para enviar no chat.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={propertySearch}
                onChange={(e) => setPropertySearch(e.target.value)}
                placeholder="Buscar por nome, cidade..."
                className="pl-8"
              />
            </div>
            <ScrollArea className="h-80 border rounded-md">
              <div className="p-2 space-y-1">
                {filteredProperties.length === 0 ? (
                  <div className="text-sm text-muted-foreground text-center py-8">
                    Nenhum imóvel encontrado.
                  </div>
                ) : (
                  filteredProperties.map((p: any) => (
                    <button
                      key={p.id}
                      onClick={() => handleSendProperty(p)}
                      disabled={sending}
                      className="w-full text-left p-2 rounded-md hover:bg-accent flex items-center gap-3 disabled:opacity-50"
                    >
                      <div className="h-10 w-10 rounded bg-muted flex items-center justify-center overflow-hidden shrink-0">
                        {p.photos?.[0] ? (
                          <img src={p.photos[0]} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Building2 className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{p.title || p.name}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {[p.location || p.city, p.price ? formatBRL(Number(p.price)) : p.price_range]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      </div>
                      <LinkIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                    </button>
                  ))
                )}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>

      {selected?.lead_id && (
        <LeadChatPanel
          open={leadPanelOpen}
          onOpenChange={setLeadPanelOpen}
          leadId={selected.lead_id}
          tenantId={tenantId}
        />
      )}
    </div>
  );
}
