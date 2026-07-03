// WhatsApp adapter for Evolution API and Z-API
// Unified interface for both providers

export type WaProvider = "evolution" | "zapi";

export interface WaConfig {
  // evolution
  host?: string;
  api_key?: string;
  instance?: string;
  // zapi
  instance_id?: string;
  token?: string;
  client_token?: string;
}

export interface WaConnectResult {
  status: "qr" | "connected" | "error";
  qr_code?: string;
  phone_number?: string;
  instance_name?: string;
  error?: string;
}

export interface WaSendResult {
  ok: boolean;
  wa_message_id?: string;
  error?: string;
}

export interface NormalizedIncoming {
  wa_chat_id: string;
  telefone: string;
  nome_contato?: string;
  conteudo: string;
  tipo: "text" | "image" | "audio" | "video" | "document" | "sticker";
  media_url?: string;
  media_mime?: string;
  media_filename?: string;
  wa_message_id?: string;
  from_me: boolean;
  is_group: boolean;
  raw?: any;
}

function onlyDigits(s: string): string {
  return (s || "").replace(/\D/g, "");
}

function jidToPhone(jid: string): string {
  return onlyDigits(jid.split("@")[0] || jid);
}

function readEvolutionMessages(data: any): string[] {
  const responseMessages = Array.isArray(data?.response?.message)
    ? data.response.message
    : data?.response?.message
      ? [data.response.message]
      : [];
  const rootMessages = Array.isArray(data?.message)
    ? data.message
    : data?.message
      ? [data.message]
      : [];
  const errorMessages = data?.error ? [data.error] : [];

  return [...responseMessages, ...rootMessages, ...errorMessages]
    .map((message) => {
      if (typeof message === "string") return message.trim();
      if (message == null) return "";
      try {
        return JSON.stringify(message).trim();
      } catch {
        return String(message).trim();
      }
    })
    .filter(Boolean);
}

function extractEvolutionError(data: any, status?: number): string | undefined {
  const message = readEvolutionMessages(data).join(" | ");
  if (message) return message;
  if (typeof data === "string" && data.trim()) return data.trim();
  if (data && Object.keys(data).length > 0) return JSON.stringify(data).slice(0, 240);
  if (status) return `HTTP ${status}`;
  return undefined;
}

function isEvolutionInstanceMissing(data: any, status?: number): boolean {
  const message = (extractEvolutionError(data, status) || "").toLowerCase();
  return status === 404 || message.includes("instance does not exist") || message.includes("does not exist");
}

function isEvolutionAlreadyExists(data: any): boolean {
  const message = (extractEvolutionError(data) || "").toLowerCase();
  return message.includes("already exists") || message.includes("already in use") || message.includes("duplicate");
}

function extractEvolutionQr(data: any): string | undefined {
  const qr = data?.base64 || data?.qrcode?.base64 || data?.qrCode?.base64;
  const code = data?.code || data?.qrcode?.code || data?.qrCode?.code || data?.pairingCode;

  if (qr) return qr;
  if (code) {
    return `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(code)}`;
  }

  return undefined;
}

function extractEvolutionState(data: any): string | undefined {
  return data?.instance?.state || data?.instance?.status || data?.state || data?.status;
}

async function evolutionRequest(url: string, init: RequestInit) {
  const response = await fetch(url, init);
  const text = await response.text();

  if (!text.trim()) {
    return { ok: response.ok, status: response.status, data: {} };
  }

  try {
    return { ok: response.ok, status: response.status, data: JSON.parse(text) };
  } catch {
    return { ok: response.ok, status: response.status, data: text };
  }
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getEvolutionHostCandidates(rawHost?: string): string[] {
  if (!rawHost) return [];

  const normalized = rawHost.trim().replace(/\/$/, "");
  if (!normalized) return [];

  const candidates = new Set<string>([normalized]);

  try {
    const url = new URL(normalized);
    const path = url.pathname.replace(/\/$/, "");

    if (path.toLowerCase().endsWith("/manager")) {
      const withoutManager = `${url.origin}${path.slice(0, -"/manager".length)}`.replace(/\/$/, "");
      if (withoutManager) candidates.add(withoutManager);
    }

    candidates.add(url.origin);
  } catch {
    if (normalized.toLowerCase().endsWith("/manager")) {
      candidates.add(normalized.slice(0, -"/manager".length).replace(/\/$/, ""));
    }
  }

  return [...candidates].filter(Boolean);
}

function isHtmlResponse(data: any): boolean {
  return typeof data === "string" && /<html|<!doctype html/i.test(data);
}

// ============ Evolution ============
async function evolutionConnect(cfg: WaConfig, instanceName: string): Promise<WaConnectResult> {
  if (!cfg.host || !cfg.api_key) return { status: "error", error: "host e api_key obrigatórios" };
  const resolvedInstanceName = cfg.instance?.trim() || instanceName;
  try {
    let lastError = "Sem resposta válida do provedor.";

    for (const host of getEvolutionHostCandidates(cfg.host)) {
      const headers = { "Content-Type": "application/json", apikey: cfg.api_key };
      const createResult = await evolutionRequest(`${host}/instance/create`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          instanceName: resolvedInstanceName,
          qrcode: true,
          integration: "WHATSAPP-BAILEYS",
        }),
      });

      console.log(`[evolution] create response (${host}):`, JSON.stringify(createResult.data).slice(0, 500));

      const createQr = extractEvolutionQr(createResult.data);
      if (createQr) return { status: "qr", qr_code: createQr, instance_name: resolvedInstanceName };

      const createState = extractEvolutionState(createResult.data);
      if (createState === "open") return { status: "connected", instance_name: resolvedInstanceName };

      let lastConnectError = extractEvolutionError(createResult.data, createResult.status);

      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) await wait(900 * attempt);

        const connectResult = await evolutionRequest(`${host}/instance/connect/${encodeURIComponent(resolvedInstanceName)}`, {
          headers: { apikey: cfg.api_key },
        });

        console.log(`[evolution] connect response (${host}) attempt ${attempt + 1}:`, JSON.stringify(connectResult.data).slice(0, 500));

        const qr = extractEvolutionQr(connectResult.data);
        if (qr) return { status: "qr", qr_code: qr, instance_name: resolvedInstanceName };

        const state = extractEvolutionState(connectResult.data);
        if (state === "open") return { status: "connected", instance_name: resolvedInstanceName };

        lastConnectError = extractEvolutionError(connectResult.data, connectResult.status) || lastConnectError;

        if (isHtmlResponse(connectResult.data)) {
          lastConnectError = "A URL informada aponta para o painel web do Evolution, não para a API.";
          break;
        }

        if (!isEvolutionInstanceMissing(connectResult.data, connectResult.status) && state !== "connecting") {
          break;
        }
      }

      const stateResult = await evolutionRequest(`${host}/instance/connectionState/${encodeURIComponent(resolvedInstanceName)}`, {
        headers: { apikey: cfg.api_key },
      });
      console.log(`[evolution] state response (${host}):`, JSON.stringify(stateResult.data).slice(0, 500));

      const finalState = extractEvolutionState(stateResult.data);
      if (finalState === "open") return { status: "connected", instance_name: resolvedInstanceName };

      const finalQr = extractEvolutionQr(stateResult.data);
      if (finalQr) return { status: "qr", qr_code: finalQr, instance_name: resolvedInstanceName };

      const createError = extractEvolutionError(createResult.data, createResult.status);
      const stateError = extractEvolutionError(stateResult.data, stateResult.status);
      lastError = lastConnectError || createError || stateError || lastError;

      const shouldTryNextHost =
        isHtmlResponse(createResult.data) ||
        isHtmlResponse(stateResult.data) ||
        createError?.includes("Cannot POST") ||
        stateError?.includes("Cannot GET") ||
        lastError.includes("painel web");

      if (!shouldTryNextHost) {
        if (!createResult.ok && !isEvolutionAlreadyExists(createResult.data)) {
          return {
            status: "error",
            error: `Falha ao criar instância no Evolution: ${createError || `HTTP ${createResult.status}`}`,
          };
        }

        return {
          status: "error",
          error: `QR não retornado. Instância: ${resolvedInstanceName}. ${lastError}`,
        };
      }
    }

    return {
      status: "error",
      error: `QR não retornado. Instância: ${resolvedInstanceName}. ${lastError}`,
    };
  } catch (e: any) {
    return { status: "error", error: e?.message || String(e) };
  }
}

async function evolutionSend(cfg: WaConfig, instanceName: string, to: string, text: string): Promise<WaSendResult> {
  if (!cfg.host || !cfg.api_key) return { ok: false, error: "config incompleta" };
  try {
    let lastError = "Sem resposta válida do provedor.";

    for (const host of getEvolutionHostCandidates(cfg.host)) {
      const result = await evolutionRequest(`${host}/message/sendText/${encodeURIComponent(instanceName)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: cfg.api_key },
        body: JSON.stringify({ number: onlyDigits(to), text }),
      });

      if (result.ok) return { ok: true, wa_message_id: result.data?.key?.id || result.data?.id };

      lastError = extractEvolutionError(result.data, result.status) || lastError;
      if (!isHtmlResponse(result.data) && !lastError.includes("Cannot POST")) {
        return { ok: false, error: lastError };
      }
    }

    return { ok: false, error: lastError };
  } catch (e: any) {
    return { ok: false, error: e?.message || String(e) };
  }
}

function unwrapEvolutionMessage(msg: any): any {
  if (!msg) return msg;
  if (msg.ephemeralMessage?.message) return unwrapEvolutionMessage(msg.ephemeralMessage.message);
  if (msg.viewOnceMessage?.message) return unwrapEvolutionMessage(msg.viewOnceMessage.message);
  if (msg.viewOnceMessageV2?.message) return unwrapEvolutionMessage(msg.viewOnceMessageV2.message);
  if (msg.viewOnceMessageV2Extension?.message) return unwrapEvolutionMessage(msg.viewOnceMessageV2Extension.message);
  if (msg.documentWithCaptionMessage?.message) return unwrapEvolutionMessage(msg.documentWithCaptionMessage.message);
  if (msg.editedMessage?.message?.protocolMessage?.editedMessage)
    return unwrapEvolutionMessage(msg.editedMessage.message.protocolMessage.editedMessage);
  return msg;
}

function extractEvolutionText(msg: any): string {
  if (!msg) return "";
  return (
    msg.conversation ||
    msg.extendedTextMessage?.text ||
    msg.extendedTextMessage?.caption ||
    msg.imageMessage?.caption ||
    msg.videoMessage?.caption ||
    msg.documentMessage?.caption ||
    msg.audioMessage?.caption ||
    msg.buttonsResponseMessage?.selectedDisplayText ||
    msg.listResponseMessage?.title ||
    msg.templateButtonReplyMessage?.selectedDisplayText ||
    msg.reactionMessage?.text ||
    ""
  );
}

function evolutionNormalize(payload: any): NormalizedIncoming | null {
  // Evolution sends messages.upsert event
  const ev = payload?.event || payload?.type;
  if (ev && !String(ev).includes("messages")) return null;
  const envelope = payload?.data || payload;
  const data = Array.isArray(envelope) ? envelope[0] : envelope;
  const key = data?.key || {};
  let remoteJid: string = key.remoteJid || data?.remoteJid || "";
  if (!remoteJid) return null;
  // Strip :N participant suffix (e.g. 12345:30@g.us -> 12345@g.us)
  remoteJid = remoteJid.replace(/:\d+(?=@|$)/, "");
  const fromMe = !!key?.fromMe;
  let participant: string | undefined = key?.participant || data?.participant;
  if (participant) participant = participant.replace(/:\d+(?=@|$)/, "");
  const messageType: string = data?.messageType || "";
  const isGroup =
    remoteJid.endsWith("@g.us") ||
    remoteJid.endsWith("@lid") ||
    /^[0-9]+-[0-9]+(?:@.*)?$/.test(remoteJid) ||
    (!!participant && participant !== remoteJid) ||
    messageType === "groupMessage";

  const msg = unwrapEvolutionMessage(data?.message || {});
  const text = extractEvolutionText(msg);

  let tipo: NormalizedIncoming["tipo"] = "text";
  let media_mime: string | undefined;
  let media_filename: string | undefined;
  if (msg?.imageMessage) { tipo = "image"; media_mime = msg.imageMessage.mimetype; }
  else if (msg?.audioMessage || msg?.pttMessage) { tipo = "audio"; media_mime = (msg.audioMessage || msg.pttMessage)?.mimetype; }
  else if (msg?.videoMessage) { tipo = "video"; media_mime = msg.videoMessage.mimetype; }
  else if (msg?.documentMessage) {
    tipo = "document";
    media_mime = msg.documentMessage.mimetype;
    media_filename = msg.documentMessage.fileName || msg.documentMessage.title;
  }
  else if (msg?.stickerMessage) { tipo = "sticker"; media_mime = msg.stickerMessage.mimetype; }

  const typeLabels: Record<string, string> = {
    text: "Mensagem",
    image: "📷 Imagem",
    audio: "🎵 Áudio",
    video: "🎥 Vídeo",
    document: "📄 Documento",
    sticker: "💟 Sticker",
  };

  // For groups, prefer group subject; never use participant pushName as contact name.
  // For from_me messages, never use pushName (it's the user's own name).
  let nome_contato: string | undefined;
  if (isGroup) {
    nome_contato = data?.subject || undefined;
  } else if (!fromMe) {
    nome_contato = data?.pushName || undefined;
  }

  // Telefone: for groups, prefer sender's participant phone for record purposes
  let telefone = jidToPhone(remoteJid);
  if (isGroup && participant) telefone = jidToPhone(participant);

  // Ensure wa_chat_id always has @g.us suffix for groups to keep detection consistent
  let wa_chat_id = remoteJid;
  if (isGroup && !wa_chat_id.endsWith("@g.us")) {
    wa_chat_id = `${wa_chat_id.split("@")[0]}@g.us`;
  }

  return {
    wa_chat_id,
    telefone,
    nome_contato,
    conteudo: text || typeLabels[tipo] || "Mensagem",
    tipo,
    media_mime,
    media_filename,
    wa_message_id: key?.id,
    from_me: fromMe,
    is_group: isGroup,
    raw: data,
  };
}

// ============ Z-API ============
async function zapiConnect(cfg: WaConfig): Promise<WaConnectResult> {
  if (!cfg.instance_id || !cfg.token) return { status: "error", error: "instance_id e token obrigatórios" };
  const base = `https://api.z-api.io/instances/${cfg.instance_id}/token/${cfg.token}`;
  const headers: Record<string, string> = {};
  if (cfg.client_token) headers["Client-Token"] = cfg.client_token;
  try {
    const stRes = await fetch(`${base}/status`, { headers });
    const st = await stRes.json().catch(() => ({}));
    if (st?.connected) return { status: "connected", phone_number: st?.phone || undefined };

    const qrRes = await fetch(`${base}/qr-code/image`, { headers });
    const qr = await qrRes.json().catch(() => ({}));
    if (qr?.value) return { status: "qr", qr_code: qr.value };
    return { status: "qr", qr_code: undefined };
  } catch (e: any) {
    return { status: "error", error: e?.message || String(e) };
  }
}

async function zapiSend(cfg: WaConfig, to: string, text: string): Promise<WaSendResult> {
  if (!cfg.instance_id || !cfg.token) return { ok: false, error: "config incompleta" };
  const base = `https://api.z-api.io/instances/${cfg.instance_id}/token/${cfg.token}`;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.client_token) headers["Client-Token"] = cfg.client_token;
  try {
    const res = await fetch(`${base}/send-text`, {
      method: "POST",
      headers,
      body: JSON.stringify({ phone: onlyDigits(to), message: text }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data?.error || `HTTP ${res.status}` };
    return { ok: true, wa_message_id: data?.messageId || data?.id };
  } catch (e: any) {
    return { ok: false, error: e?.message || String(e) };
  }
}

function zapiNormalize(payload: any): NormalizedIncoming | null {
  // Z-API webhook (ReceivedCallback / MessageStatusCallback)
  const phone: string = payload?.phone || payload?.from || "";
  if (!phone) return null;
  const fromMe = !!payload?.fromMe;
  const isGroup = !!payload?.isGroup || !!payload?.participantPhone || /-/.test(phone);
  const text =
    payload?.text?.message ||
    payload?.message ||
    payload?.image?.caption ||
    payload?.video?.caption ||
    "";
  let tipo: NormalizedIncoming["tipo"] = "text";
  let media_url: string | undefined;
  if (payload?.image) { tipo = "image"; media_url = payload.image.imageUrl; }
  else if (payload?.audio) { tipo = "audio"; media_url = payload.audio.audioUrl; }
  else if (payload?.video) { tipo = "video"; media_url = payload.video.videoUrl; }
  else if (payload?.document) { tipo = "document"; media_url = payload.document.documentUrl; }

  let wa_chat_id = onlyDigits(phone);
  if (isGroup && !String(phone).includes("@g.us")) {
    wa_chat_id = `${String(phone).split("@")[0]}@g.us`;
  } else if (isGroup && String(phone).includes("@g.us")) {
    wa_chat_id = String(phone);
  }

  return {
    wa_chat_id,
    telefone: onlyDigits(payload?.participantPhone || phone),
    nome_contato: isGroup ? (payload?.chatName || undefined) : (fromMe ? undefined : payload?.senderName || payload?.chatName),
    conteudo: text || `[${tipo}]`,
    tipo,
    media_url,
    wa_message_id: payload?.messageId,
    from_me: fromMe,
    is_group: isGroup,
  };
}

// ============ Media send ============
export interface WaMedia {
  base64: string;
  mime: string;
  filename?: string;
  kind: "audio" | "image" | "video" | "document";
  caption?: string;
}

async function evolutionSendMedia(cfg: WaConfig, instance: string, to: string, media: WaMedia): Promise<WaSendResult> {
  if (!cfg.host || !cfg.api_key) return { ok: false, error: "config incompleta" };
  let lastError = "Sem resposta válida do provedor.";
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    const headers = { "Content-Type": "application/json", apikey: cfg.api_key };
    let url: string;
    let body: any;
    if (media.kind === "audio") {
      url = `${host}/message/sendWhatsAppAudio/${encodeURIComponent(instance)}`;
      body = { number: onlyDigits(to), audio: media.base64 };
    } else {
      url = `${host}/message/sendMedia/${encodeURIComponent(instance)}`;
      const mediatype = media.kind === "image" ? "image" : media.kind === "video" ? "video" : "document";
      body = {
        number: onlyDigits(to),
        mediatype,
        mimetype: media.mime,
        media: media.base64,
        fileName: media.filename || `arquivo`,
        caption: media.caption || undefined,
      };
    }
    const result = await evolutionRequest(url, { method: "POST", headers, body: JSON.stringify(body) });
    if (result.ok) return { ok: true, wa_message_id: result.data?.key?.id || result.data?.id };
    lastError = extractEvolutionError(result.data, result.status) || lastError;
    if (!isHtmlResponse(result.data) && !lastError.includes("Cannot POST")) {
      return { ok: false, error: lastError };
    }
  }
  return { ok: false, error: lastError };
}

async function zapiSendMedia(cfg: WaConfig, to: string, media: WaMedia): Promise<WaSendResult> {
  if (!cfg.instance_id || !cfg.token) return { ok: false, error: "config incompleta" };
  const base = `https://api.z-api.io/instances/${cfg.instance_id}/token/${cfg.token}`;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.client_token) headers["Client-Token"] = cfg.client_token;
  const dataUrl = `data:${media.mime};base64,${media.base64}`;
  let url = "", body: any = {};
  if (media.kind === "audio") {
    url = `${base}/send-audio`;
    body = { phone: onlyDigits(to), audio: dataUrl };
  } else if (media.kind === "image") {
    url = `${base}/send-image`;
    body = { phone: onlyDigits(to), image: dataUrl, caption: media.caption };
  } else if (media.kind === "video") {
    url = `${base}/send-video`;
    body = { phone: onlyDigits(to), video: dataUrl, caption: media.caption };
  } else {
    url = `${base}/send-document/${(media.filename?.split(".").pop() || "pdf").toLowerCase()}`;
    body = { phone: onlyDigits(to), document: dataUrl, fileName: media.filename };
  }
  try {
    const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: d?.error || `HTTP ${res.status}` };
    return { ok: true, wa_message_id: d?.messageId || d?.id };
  } catch (e: any) {
    return { ok: false, error: e?.message || String(e) };
  }
}

// Fetch base64 of an incoming media message via Evolution API
export async function evolutionFetchMediaBase64(cfg: WaConfig, instance: string, payloadData: any): Promise<{ base64?: string; mime?: string; error?: string }> {
  if (!cfg.host || !cfg.api_key) return { error: "config incompleta" };
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    try {
      // Evolution accepts either the raw message envelope or { message: { key, message } }
      const wrapped = payloadData?.key && payloadData?.message
        ? { key: payloadData.key, message: payloadData.message }
        : payloadData;
      const res = await fetch(`${host}/chat/getBase64FromMediaMessage/${encodeURIComponent(instance)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: cfg.api_key },
        body: JSON.stringify({ message: wrapped, convertToMp4: false }),
      });
      const text = await res.text();
      let d: any = {};
      try { d = JSON.parse(text); } catch { /* html */ }
      if (res.ok && (d?.base64 || typeof d === "string")) {
        return { base64: d?.base64 || d, mime: d?.mimetype || d?.mediaType };
      }
    } catch { /* try next */ }
  }
  return { error: "não foi possível baixar a mídia" };
}

// ============ Group name lookup ============
export async function evolutionFetchGroupName(cfg: WaConfig, instance: string, groupJid: string): Promise<string | undefined> {
  if (!cfg.host || !cfg.api_key) return undefined;
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    try {
      const res = await fetch(`${host}/group/findGroupInfos/${encodeURIComponent(instance)}?groupJid=${encodeURIComponent(groupJid)}`, {
        headers: { apikey: cfg.api_key },
      });
      const d: any = await res.json().catch(() => ({}));
      const subject = d?.subject || d?.group?.subject || d?.data?.subject;
      if (subject) return String(subject);
    } catch { /* try next */ }
  }
  return undefined;
}

// ============ Read receipts ============
export async function evolutionMarkRead(cfg: WaConfig, instance: string, items: Array<{ remoteJid: string; id: string; fromMe?: boolean }>): Promise<boolean> {
  if (!cfg.host || !cfg.api_key || !items.length) return false;
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    try {
      const res = await fetch(`${host}/chat/markMessageAsRead/${encodeURIComponent(instance)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: cfg.api_key },
        body: JSON.stringify({ readMessages: items.map((i) => ({ remoteJid: i.remoteJid, id: i.id, fromMe: !!i.fromMe })) }),
      });
      if (res.ok) return true;
    } catch { /* try next */ }
  }
  return false;
}

export async function zapiMarkRead(cfg: WaConfig, phone: string, messageId: string): Promise<boolean> {
  if (!cfg.instance_id || !cfg.token) return false;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.client_token) headers["Client-Token"] = cfg.client_token;
  try {
    const res = await fetch(`https://api.z-api.io/instances/${cfg.instance_id}/token/${cfg.token}/read-message`, {
      method: "POST", headers, body: JSON.stringify({ phone: onlyDigits(phone), messageId }),
    });
    return res.ok;
  } catch { return false; }
}

// ============ Presence (typing/recording) ============
export type WaPresence = "composing" | "recording" | "paused" | "available";

export async function evolutionSendPresence(cfg: WaConfig, instance: string, to: string, presence: WaPresence, delayMs = 1500): Promise<boolean> {
  if (!cfg.host || !cfg.api_key) return false;
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    try {
      const res = await fetch(`${host}/chat/sendPresence/${encodeURIComponent(instance)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: cfg.api_key },
        body: JSON.stringify({ number: onlyDigits(to), presence, delay: delayMs }),
      });
      if (res.ok) return true;
    } catch { /* try next */ }
  }
  return false;
}

export async function zapiSendPresence(cfg: WaConfig, to: string, presence: WaPresence): Promise<boolean> {
  if (!cfg.instance_id || !cfg.token) return false;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (cfg.client_token) headers["Client-Token"] = cfg.client_token;
  const status = presence === "composing" ? "composing" : presence === "recording" ? "recording" : "paused";
  try {
    const res = await fetch(`https://api.z-api.io/instances/${cfg.instance_id}/token/${cfg.token}/send-chat-state`, {
      method: "POST", headers, body: JSON.stringify({ phone: onlyDigits(to), state: status }),
    });
    return res.ok;
  } catch { return false; }
}

// Normalize incoming presence webhook (Evolution presence.update)
export interface PresenceUpdate {
  wa_chat_id: string;
  presence: WaPresence;
}
export function normalizePresenceUpdate(provider: WaProvider, payload: any): PresenceUpdate | null {
  const ev = String(payload?.event || payload?.type || "").toLowerCase();
  if (provider === "evolution") {
    if (!ev.includes("presence")) return null;
    const data = payload?.data || payload;
    let jid: string = data?.id || data?.remoteJid || "";
    if (!jid) return null;
    jid = jid.replace(/:\d+(?=@|$)/, "");
    const presences = data?.presences || {};
    let state: string | undefined;
    for (const k of Object.keys(presences)) {
      state = presences[k]?.lastKnownPresence || presences[k]?.presence;
      if (state) break;
    }
    if (!state) state = data?.presence || data?.lastKnownPresence;
    const map: Record<string, WaPresence> = {
      composing: "composing", recording: "recording", paused: "paused", available: "available", unavailable: "available",
    };
    const presence = map[String(state || "").toLowerCase()];
    if (!presence) return null;
    // ensure @g.us for groups
    if (/^[0-9]+-[0-9]+/.test(jid) && !jid.includes("@")) jid = `${jid}@g.us`;
    return { wa_chat_id: jid, presence };
  }
  // Z-API: PresenceChatCallback
  const phone = payload?.phone || payload?.from;
  if (!phone) return null;
  const status = String(payload?.status || payload?.state || "").toLowerCase();
  if (!status) return null;
  const map: Record<string, WaPresence> = { composing: "composing", recording: "recording", paused: "paused", available: "available" };
  const presence = map[status];
  if (!presence) return null;
  return { wa_chat_id: onlyDigits(phone), presence };
}

// ============ Connection state ============
export interface WaConnectionInfo { state: "open" | "connecting" | "close" | "unknown"; phone?: string; profile_name?: string; }
export async function evolutionConnectionState(cfg: WaConfig, instance: string): Promise<WaConnectionInfo> {
  if (!cfg.host || !cfg.api_key) return { state: "unknown" };
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    try {
      const sres = await fetch(`${host}/instance/connectionState/${encodeURIComponent(instance)}`, { headers: { apikey: cfg.api_key } });
      const sd: any = await sres.json().catch(() => ({}));
      const raw = String(extractEvolutionState(sd) || "").toLowerCase();
      const state: WaConnectionInfo["state"] = raw === "open" ? "open" : raw === "connecting" ? "connecting" : raw === "close" ? "close" : "unknown";
      if (state === "open" || state === "connecting") {
        // Try to enrich with phone/name
        let phone: string | undefined; let profile_name: string | undefined;
        try {
          const fres = await fetch(`${host}/instance/fetchInstances?instanceName=${encodeURIComponent(instance)}`, { headers: { apikey: cfg.api_key } });
          const fd: any = await fres.json().catch(() => ([]));
          const inst = Array.isArray(fd) ? fd[0] : fd?.instance || fd;
          phone = inst?.ownerJid ? jidToPhone(inst.ownerJid) : inst?.number || inst?.profile?.number;
          profile_name = inst?.profileName || inst?.profile?.name;
        } catch { /* ignore */ }
        return { state, phone, profile_name };
      }
      return { state };
    } catch { /* try next */ }
  }
  return { state: "unknown" };
}

// ============ History sync ============
// Try several Evolution endpoints for chat/message history (varies by version)
export async function evolutionFetchChats(cfg: WaConfig, instance: string): Promise<any[]> {
  if (!cfg.host || !cfg.api_key) return [];
  const headers = { "Content-Type": "application/json", apikey: cfg.api_key };
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    for (const method of ["POST", "GET"] as const) {
      try {
        const url = `${host}/chat/findChats/${encodeURIComponent(instance)}`;
        const res = await fetch(url, method === "POST"
          ? { method, headers, body: JSON.stringify({}) }
          : { method, headers: { apikey: cfg.api_key } });
        if (!res.ok) continue;
        const d: any = await res.json().catch(() => null);
        if (Array.isArray(d)) return d;
        if (Array.isArray(d?.chats)) return d.chats;
        if (Array.isArray(d?.data)) return d.data;
      } catch { /* try next */ }
    }
  }
  return [];
}

export async function evolutionFetchMessages(cfg: WaConfig, instance: string, remoteJid: string, sinceTs: number): Promise<any[]> {
  if (!cfg.host || !cfg.api_key) return [];
  const headers = { "Content-Type": "application/json", apikey: cfg.api_key };
  const bodies: any[] = [
    { where: { key: { remoteJid } }, limit: 200 },
    { where: { key: { remoteJid }, messageTimestamp: { gte: sinceTs } }, limit: 200 },
    { remoteJid, limit: 200 },
  ];
  for (const host of getEvolutionHostCandidates(cfg.host)) {
    for (const body of bodies) {
      try {
        const res = await fetch(`${host}/chat/findMessages/${encodeURIComponent(instance)}`, {
          method: "POST", headers, body: JSON.stringify(body),
        });
        if (!res.ok) continue;
        const d: any = await res.json().catch(() => null);
        const list = Array.isArray(d) ? d
          : Array.isArray(d?.messages?.records) ? d.messages.records
          : Array.isArray(d?.messages) ? d.messages
          : Array.isArray(d?.data) ? d.data
          : Array.isArray(d?.records) ? d.records : [];
        if (list.length) return list;
      } catch { /* try next */ }
    }
  }
  return [];
}

// ============ Public API ============
export async function waConnect(provider: WaProvider, cfg: WaConfig, instanceName: string): Promise<WaConnectResult> {
  if (provider === "evolution") return evolutionConnect(cfg, instanceName);
  return zapiConnect(cfg);
}

export async function waSend(provider: WaProvider, cfg: WaConfig, instanceName: string, to: string, text: string): Promise<WaSendResult> {
  if (provider === "evolution") return evolutionSend(cfg, instanceName, to, text);
  return zapiSend(cfg, to, text);
}

export async function waSendMedia(provider: WaProvider, cfg: WaConfig, instanceName: string, to: string, media: WaMedia): Promise<WaSendResult> {
  if (provider === "evolution") return evolutionSendMedia(cfg, instanceName, to, media);
  return zapiSendMedia(cfg, to, media);
}

export function waNormalize(provider: WaProvider, payload: any): NormalizedIncoming | null {
  if (provider === "evolution") return evolutionNormalize(payload);
  return zapiNormalize(payload);
}

export { onlyDigits };


