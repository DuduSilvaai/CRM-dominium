import { useState, useRef } from "react";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Upload, FileSpreadsheet, CheckCircle2, Download, UserCheck, Check, ChevronsUpDown } from "lucide-react";
import { parseCSV, generateTemplateCSV, downloadCSV, type LeadCSVRow } from "@/lib/csvUtils";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { usePipelines } from "@/hooks/usePipelines";
import { cn } from "@/lib/utils";

const normName = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp: number[] = new Array(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[n];
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

interface Member {
  id: string;
  full_name: string | null;
  email: string | null;
  isAdmin: boolean;
}

const ADMIN_FALLBACK = "__admin__";

interface CorretorComboboxProps {
  members: Member[];
  value: string;
  onChange: (id: string) => void;
}

function CorretorCombobox({ members, value, onChange }: CorretorComboboxProps) {
  const [open, setOpen] = useState(false);
  const selected = members.find((m) => m.id === value);
  const label =
    value === ADMIN_FALLBACK
      ? "Vincular ao administrador"
      : selected
      ? `${selected.full_name || "(sem nome)"}${selected.email ? ` (${selected.email})` : ""}`
      : "Selecionar corretor...";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          <span className="truncate">{label}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command
          filter={(value, search) => {
            return value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0;
          }}
        >
          <CommandInput placeholder="Buscar corretor..." />
          <CommandList>
            <CommandEmpty>Nenhum corretor encontrado.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="administrador admin fallback"
                onSelect={() => {
                  onChange(ADMIN_FALLBACK);
                  setOpen(false);
                }}
              >
                <Check className={cn("mr-2 h-4 w-4", value === ADMIN_FALLBACK ? "opacity-100" : "opacity-0")} />
                Vincular ao administrador
              </CommandItem>
              {members.map((m) => (
                <CommandItem
                  key={m.id}
                  value={`${m.full_name || ""} ${m.email || ""}`}
                  onSelect={() => {
                    onChange(m.id);
                    setOpen(false);
                  }}
                >
                  <Check className={cn("mr-2 h-4 w-4", value === m.id ? "opacity-100" : "opacity-0")} />
                  <span className="truncate">
                    {m.full_name || "(sem nome)"}
                    {m.email ? ` (${m.email})` : ""}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}


interface LeadImportProps {
  onImportComplete: () => void;
}

export function LeadImport({ onImportComplete }: LeadImportProps) {
  const { currentTenant } = useTenant();
  const [open, setOpen] = useState(false);
  const [parsedData, setParsedData] = useState<LeadCSVRow[]>([]);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string>("");
  const [preparing, setPreparing] = useState(false);

  // Pipeline selection (stage comes from the CSV `etapa` column per row)
  const { data: pipelines = [] } = usePipelines(currentTenant?.id);
  const [pipelineId, setPipelineId] = useState<string>("");
  const effectivePipelineId =
    pipelineId || pipelines.find((p) => p.is_main)?.id || pipelines[0]?.id || "";

  // Corretor resolution
  const [members, setMembers] = useState<Member[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  // Map: normalized CSV name -> user id (or ADMIN_FALLBACK)
  const [resolutions, setResolutions] = useState<Record<string, string>>({});
  // Map: normalized CSV name -> first original display name seen
  const [unresolvedDisplay, setUnresolvedDisplay] = useState<Record<string, string>>({});

  const loadMembersAndResolve = async (rows: LeadCSVRow[]) => {
    if (!currentTenant) return;
    setLoadingMembers(true);
    try {
      const { data: tm } = await supabase
        .from("tenant_members")
        .select("user_id, role, created_at")
        .eq("tenant_id", currentTenant.id)
        .eq("is_active", true)
        .order("created_at", { ascending: true });
      const ids = (tm ?? []).map((m: any) => m.user_id);
      const adminIds = new Set((tm ?? []).filter((m: any) => m.role === "admin").map((m: any) => m.user_id));
      let profs: any[] = [];
      if (ids.length > 0) {
        const { data } = await supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", ids);
        profs = data ?? [];
      }
      const memberList: Member[] = profs.map((p) => ({
        id: p.id,
        full_name: p.full_name,
        email: p.email,
        isAdmin: adminIds.has(p.id),
      }));
      memberList.sort((a, b) => (a.full_name || "").localeCompare(b.full_name || ""));
      setMembers(memberList);

      // Build matching map
      const exactMap = new Map<string, string>();
      memberList.forEach((m) => {
        if (m.full_name) exactMap.set(normName(m.full_name), m.id);
        if (m.email) exactMap.set(normName(m.email), m.id);
      });

      // Collect unique CSV corretor names that need resolution (not empty, no exact match)
      const uniqueOriginal: Record<string, string> = {};
      const needResolve = new Set<string>();
      rows.forEach((r) => {
        const raw = r.corretor?.trim();
        if (!raw) return;
        const key = normName(raw);
        if (!key) return;
        if (!(key in uniqueOriginal)) uniqueOriginal[key] = raw;
        if (!exactMap.has(key)) needResolve.add(key);
      });

      // Compute best suggestion per unresolved key
      const newResolutions: Record<string, string> = {};
      needResolve.forEach((key) => {
        let bestId = ADMIN_FALLBACK;
        let bestScore = 0;
        memberList.forEach((m) => {
          const candidates = [m.full_name, m.email].filter(Boolean) as string[];
          candidates.forEach((c) => {
            const score = similarity(key, normName(c));
            if (score > bestScore) {
              bestScore = score;
              bestId = m.id;
            }
          });
        });
        // Only pre-select if reasonably close; otherwise fallback to admin
        newResolutions[key] = bestScore >= 0.5 ? bestId : ADMIN_FALLBACK;
      });

      setUnresolvedDisplay(
        Object.fromEntries(Array.from(needResolve).map((k) => [k, uniqueOriginal[k]]))
      );
      setResolutions(newResolutions);
    } catch (err) {
      console.error("Erro carregando corretores:", err);
      toast.error("Erro ao carregar corretores");
    } finally {
      setLoadingMembers(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const data = parseCSV(text);
      setParsedData(data);
      setResolutions({});
      setUnresolvedDisplay({});
      loadMembersAndResolve(data);
    };
    reader.readAsText(file, 'UTF-8');
  };


  const normalizeStatus = (raw?: string): string | undefined => {
    if (!raw) return undefined;
    const v = raw.trim().toLowerCase();
    if (["ativo", "active", "1", "yes", "sim", "true"].includes(v)) return "active";
    if (["inativo", "inactive", "0", "no", "nao", "não", "false"].includes(v)) return "inactive";
    if (["ganho", "won", "ganha", "ganhou", "vendido"].includes(v)) return "won";
    if (["perdido", "lost", "perdeu"].includes(v)) return "lost";
    return v;
  };

  const startImport = async () => {
    if (parsedData.length === 0 || !currentTenant) return;
    setPreparing(true);
    setImporting(true);
    try {
      const { data: authData } = await supabase.auth.getUser();

      // Resolve fallback admin (oldest admin; otherwise oldest member; otherwise current user)
      const { data: tm } = await supabase
        .from("tenant_members")
        .select("user_id, role, created_at")
        .eq("tenant_id", currentTenant.id)
        .eq("is_active", true)
        .order("created_at", { ascending: true });
      const adminRow = (tm ?? []).find((m: any) => m.role === "admin");
      const fallback_user_id: string | null =
        adminRow?.user_id ?? (tm?.[0] as any)?.user_id ?? authData.user?.id ?? null;

      // Create batch row
      const { data: batchData, error: batchErr } = await supabase
        .from("lead_import_batches")
        .insert({
          tenant_id: currentTenant.id,
          created_by: authData.user?.id ?? null,
          file_name: fileName || "upload.csv",
          total_rows: parsedData.length,
          status: "processing",
        })
        .select("id")
        .single();
      if (batchErr || !batchData) throw batchErr ?? new Error("Falha ao criar lote");
      const batchId = batchData.id as string;

      // Upload JSON payload to storage
      const payload = JSON.stringify({
        rows: parsedData,
        resolutions,
        fallback_user_id,
        default_pipeline_id: effectivePipelineId || null,
        default_stage_id: null,
      });
      const path = `${currentTenant.id}/${batchId}.json`;
      const { error: upErr } = await supabase.storage
        .from("lead-imports")
        .upload(path, new Blob([payload], { type: "application/json" }), {
          contentType: "application/json",
          upsert: true,
        });
      if (upErr) throw upErr;

      // Kick off background processing
      const { error: invErr } = await supabase.functions.invoke(
        "import-leads-background",
        { body: { batch_id: batchId, tenant_id: currentTenant.id } },
      );
      if (invErr) {
        // Mark the batch as failed so it doesn't get stuck in "processing"
        await supabase
          .from("lead_import_batches")
          .update({ status: "failed" })
          .eq("id", batchId);
        throw invErr;
      }

      toast.success(
        `Importação iniciada em segundo plano. Acompanhe o progresso em "Importações".`,
      );
      onImportComplete();
      handleClose();
    } catch (error: any) {
      console.error("Import error:", error);
      toast.error(`Erro ao iniciar importação: ${error?.message || error}`);
    } finally {
      setImporting(false);
      setPreparing(false);
    }
  };


  const handleDownloadTemplate = () => {
    const csv = generateTemplateCSV();
    downloadCSV(csv, "template_leads.csv");
    toast.success("Template baixado!");
  };

  const handleClose = () => {
    setOpen(false);
    setParsedData([]);
    setResolutions({});
    setUnresolvedDisplay({});

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const unresolvedKeys = Object.keys(unresolvedDisplay);


  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Upload className="mr-2 h-4 w-4" />
        Importar
      </Button>

      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" />
              Importar Leads
            </DialogTitle>
            <DialogDescription>
              Faça upload de um arquivo CSV com os dados dos leads.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-3 pb-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Funil de destino</Label>
              <Select
                value={effectivePipelineId}
                onValueChange={(v) => setPipelineId(v)}
                disabled={importing || pipelines.length === 0}
              >
                <SelectTrigger><SelectValue placeholder="Selecione o funil" /></SelectTrigger>
                <SelectContent>
                  {pipelines.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}{p.is_main ? " (principal)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">
              Os leads serão importados para este funil. A <strong>etapa</strong> de cada lead vem da coluna <code>etapa</code> da planilha (comparada pelo nome com as etapas do funil). Se a etapa não for encontrada ou estiver vazia, o lead é colocado na primeira etapa do funil.
            </p>
          </div>


          {!parsedData.length && (
            <div className="space-y-4">
              <div className="border-2 border-dashed rounded-lg p-8 text-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleFileSelect}
                  className="hidden"
                  id="csv-upload"
                />
                <label
                  htmlFor="csv-upload"
                  className="cursor-pointer flex flex-col items-center gap-2"
                >
                  <Upload className="h-10 w-10 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    Clique para selecionar ou arraste um arquivo CSV
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>Não tem um template?</span>
                <Button variant="link" size="sm" onClick={handleDownloadTemplate}>
                  <Download className="mr-1 h-3 w-3" />
                  Baixar template
                </Button>
              </div>

              <div className="bg-muted/50 rounded-lg p-4 text-sm space-y-2">
                <p className="font-medium">Colunas aceitas:</p>
                <ul className="list-disc list-inside text-muted-foreground space-y-1">
                  <li><strong>nome</strong> (obrigatório)</li>
                  <li><strong>telefone</strong> (obrigatório)</li>
                  <li>email</li>
                  <li>origem</li>
                  <li>tipo_imovel</li>
                  <li>faixa_preco</li>
                  <li>interesse</li>
                  <li><strong>corretor</strong> — nome do corretor (compara com os cadastrados, ignorando acentos e maiúsculas/minúsculas). Se não encontrar, vincula automaticamente ao administrador.</li>
                  <li><strong>status</strong> — ativo, inativo, ganho ou perdido</li>
                  <li><strong>etapa</strong> — nome da etapa dentro do funil selecionado (compara ignorando acentos e maiúsculas/minúsculas). Se vazia ou não encontrada, o lead vai para a primeira etapa do funil.</li>

                </ul>
                <p className="text-xs text-muted-foreground pt-2 border-t">
                  💡 Se o telefone já existir, o lead será <strong>atualizado</strong> em vez de criar um novo.
                </p>
              </div>
            </div>
          )}


          {parsedData.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge variant="secondary">
                  {parsedData.length} leads encontrados
                </Badge>
                <Button variant="ghost" size="sm" onClick={() => setParsedData([])}>
                  Escolher outro arquivo
                </Button>
              </div>

              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>Telefone</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Origem</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {parsedData.slice(0, 5).map((row, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-medium">{row.nome}</TableCell>
                        <TableCell>{row.telefone}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {row.email || "-"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{row.origem || "planilha"}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {parsedData.length > 5 && (
                <p className="text-sm text-muted-foreground text-center">
                  ... e mais {parsedData.length - 5} leads
                </p>
              )}
            </div>
          )}

          {parsedData.length > 0 && !importing && (
            <div className="space-y-3">
              {loadingMembers ? (
                <p className="text-sm text-muted-foreground">Carregando corretores...</p>
              ) : unresolvedKeys.length === 0 ? (
                <div className="rounded-lg border border-green-600/30 bg-green-50 dark:bg-green-900/20 p-3 text-sm text-green-700 dark:text-green-300 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  Todos os corretores da planilha foram identificados.
                </div>
              ) : (
                <div className="rounded-lg border border-yellow-600/30 bg-yellow-50 dark:bg-yellow-900/20 p-3 space-y-3">
                  <div className="flex items-start gap-2">
                    <UserCheck className="h-4 w-4 mt-0.5 text-yellow-700 dark:text-yellow-300" />
                    <div>
                      <p className="text-sm font-medium text-yellow-900 dark:text-yellow-200">
                        {unresolvedKeys.length} nome{unresolvedKeys.length > 1 ? "s" : ""} de corretor não encontrado{unresolvedKeys.length > 1 ? "s" : ""}
                      </p>
                      <p className="text-xs text-yellow-800/80 dark:text-yellow-300/80">
                        Já pré-selecionamos o corretor mais parecido. Você pode buscar e ajustar antes de importar.
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {unresolvedKeys.map((key) => (
                      <div key={key} className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                        <div className="text-sm">
                          <p className="text-xs text-muted-foreground">Da planilha</p>
                          <p className="font-medium truncate">{unresolvedDisplay[key]}</p>
                        </div>
                        <CorretorCombobox
                          members={members}
                          value={resolutions[key] ?? ADMIN_FALLBACK}
                          onChange={(id) => setResolutions((prev) => ({ ...prev, [key]: id }))}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}





          {importing && (
            <div className="rounded-lg border bg-muted/40 p-4 text-sm space-y-1">
              <p className="font-medium">Enviando arquivo e iniciando processamento...</p>
              <p className="text-xs text-muted-foreground">
                Assim que iniciar, você pode fechar esta janela. O progresso fica disponível em <strong>Importações</strong>.
              </p>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={handleClose} disabled={importing}>
              Cancelar
            </Button>
            {parsedData.length > 0 && (
              <Button onClick={startImport} disabled={importing || preparing || loadingMembers || !effectivePipelineId}>
                {importing
                  ? "Iniciando..."
                  : `Importar ${parsedData.length.toLocaleString("pt-BR")} leads em segundo plano`}
              </Button>
            )}
          </DialogFooter>

        </DialogContent>
      </Dialog>
    </>
  );
}
