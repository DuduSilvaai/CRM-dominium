import { useState, useMemo, useRef } from "react";
import * as XLSX from "xlsx";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { Upload, Download, FileSpreadsheet, Loader2, CheckCircle2, AlertCircle } from "lucide-react";

type AppRole = "admin" | "gerente" | "corretor" | "correspondente";
type Permission = "dashboard" | "leads" | "funil" | "imoveis" | "corretores" | "construtoras" | "api" | "usuarios" | "delete_leads" | "formularios";

const DEFAULT_PERMISSIONS_BY_ROLE: Record<AppRole, Permission[]> = {
  admin: ["dashboard", "leads", "funil", "formularios", "imoveis", "corretores", "construtoras", "api", "usuarios", "delete_leads"],
  gerente: ["dashboard", "leads", "funil", "formularios", "imoveis", "corretores", "construtoras", "delete_leads"],
  corretor: ["dashboard", "leads", "funil", "formularios", "imoveis"],
  correspondente: ["formularios"],
};

const VALID_ROLES: AppRole[] = ["admin", "gerente", "corretor", "correspondente"];

const ROLE_ALIASES: Record<string, AppRole> = {
  admin: "admin",
  administrador: "admin",
  administrator: "admin",
  adm: "admin",
  gerente: "gerente",
  manager: "gerente",
  corretor: "corretor",
  corretora: "corretor",
  realtor: "corretor",
  broker: "corretor",
  vendedor: "corretor",
  correspondente: "correspondente",
  correspondent: "correspondente",
};

function normalizeRole(input: string): AppRole | null {
  const key = String(input || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return ROLE_ALIASES[key] ?? null;
}

interface ParsedRow {
  rowIndex: number;
  nome: string;
  email: string;
  telefone: string;
  funcao: string;
  senha: string;
  valid: boolean;
  error?: string;
  status?: "pending" | "success" | "error";
  resultMessage?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenantId: string;
  maxUsers: number;
  currentUserCount: number;
  existingEmails: string[];
}

const TEMPLATE_CSV = `nome,email,telefone,funcao,senha
Ana Admin,ana.admin@example.com,(11) 90000-0000,admin,Senha@123
João Silva,joao@example.com,(11) 99999-9999,corretor,
Maria Souza,maria@example.com,,gerente,Senha@123
Carlos Lima,carlos@example.com,,correspondente,
`;

function normalizeHeader(h: string): string {
  return String(h || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function UserBulkImportDialog({
  open,
  onOpenChange,
  tenantId,
  maxUsers,
  currentUserCount,
  existingEmails,
}: Props) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);

  const validRows = useMemo(() => rows.filter((r) => r.valid), [rows]);
  const successCount = useMemo(
    () => rows.filter((r) => r.status === "success").length,
    [rows]
  );
  const errorCount = useMemo(
    () => rows.filter((r) => r.status === "error").length,
    [rows]
  );

  const exceedsLimit = currentUserCount + validRows.length > maxUsers;

  const reset = () => {
    setRows([]);
    setFileName("");
    setProgress(0);
    setDone(false);
    setIsImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = (next: boolean) => {
    if (!next && isImporting) return;
    if (!next) reset();
    onOpenChange(next);
  };

  const downloadTemplate = () => {
    const blob = new Blob([TEMPLATE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "modelo_usuarios.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = async (file: File) => {
    setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: "" });

      const seenEmails = new Set<string>();
      const existingSet = new Set(existingEmails.map((e) => e.toLowerCase().trim()));

      const parsed: ParsedRow[] = json.map((raw, idx) => {
        const obj: Record<string, any> = {};
        for (const k of Object.keys(raw)) {
          obj[normalizeHeader(k)] = raw[k];
        }

        const nome = String(obj.nome || obj.name || "").trim();
        const email = String(obj.email || "").trim().toLowerCase();
        const telefone = String(obj.telefone || obj.phone || "").trim();
        const funcaoRaw = String(obj.funcao || obj.role || "").trim();
        const normalizedRole = normalizeRole(funcaoRaw);
        const funcao = normalizedRole ?? funcaoRaw.toLowerCase();
        const senha = String(obj.senha || obj.password || "").trim();

        let error: string | undefined;
        if (!nome) error = "Nome obrigatório";
        else if (!email) error = "Email obrigatório";
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) error = "Email inválido";
        else if (seenEmails.has(email)) error = "Email duplicado na planilha";
        else if (existingSet.has(email)) error = "Email já cadastrado neste tenant";
        else if (!normalizedRole) error = "Função inválida (use admin, gerente, corretor ou correspondente)";
        else if (senha && senha.length < 6) error = "Senha precisa ter pelo menos 6 caracteres";

        if (!error) seenEmails.add(email);

        return {
          rowIndex: idx + 2, // +2 to account for header row + 1-index
          nome,
          email,
          telefone,
          funcao,
          senha,
          valid: !error,
          error,
          status: "pending",
        };
      });

      setRows(parsed);
    } catch (e: any) {
      toast.error("Erro ao ler arquivo: " + (e.message || "formato inválido"));
    }
  };

  const startImport = async () => {
    if (validRows.length === 0) return;
    if (exceedsLimit) {
      toast.error(`Limite de ${maxUsers} usuários seria excedido.`);
      return;
    }

    setIsImporting(true);
    setProgress(0);

    let processed = 0;
    const updated = [...rows];

    for (let i = 0; i < updated.length; i++) {
      const row = updated[i];
      if (!row.valid) continue;

      try {
        const role = row.funcao as AppRole;
        const { data, error } = await supabase.functions.invoke("create-user", {
          body: {
            email: row.email,
            fullName: row.nome,
            phone: row.telefone || undefined,
            role,
            permissions: DEFAULT_PERMISSIONS_BY_ROLE[role],
            password: row.senha || undefined,
            tenantId,
          },
        });

        if (error || data?.error) {
          let msg = data?.error || error?.message || "Erro";
          try {
            const body = await (error as any)?.context?.json?.();
            if (body?.error) msg = body.error;
          } catch {}
          updated[i] = { ...row, status: "error", resultMessage: msg };
        } else {
          updated[i] = { ...row, status: "success", resultMessage: "Criado" };
        }
      } catch (e: any) {
        updated[i] = { ...row, status: "error", resultMessage: e.message || "Erro" };
      }

      processed++;
      setProgress(Math.round((processed / validRows.length) * 100));
      setRows([...updated]);
    }

    setIsImporting(false);
    setDone(true);
    queryClient.invalidateQueries({ queryKey: ["users-management", tenantId] });
    toast.success(`Importação concluída: ${updated.filter(r => r.status === "success").length} criados`);
  };

  const downloadErrorReport = () => {
    const errors = rows.filter((r) => r.status === "error" || (!r.valid && r.error));
    const lines = ["linha,nome,email,funcao,erro"];
    for (const r of errors) {
      const msg = r.resultMessage || r.error || "";
      lines.push(`${r.rowIndex},"${r.nome}","${r.email}","${r.funcao}","${msg.replace(/"/g, '""')}"`);
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "erros_importacao.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5" />
            Importar Usuários por Planilha
          </DialogTitle>
          <DialogDescription>
            Envie um arquivo CSV ou XLSX com as colunas: nome, email, telefone, funcao, senha.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={downloadTemplate}>
              <Download className="h-4 w-4 mr-2" />
              Baixar modelo CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
            >
              <Upload className="h-4 w-4 mr-2" />
              Selecionar arquivo
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
            {fileName && (
              <span className="text-sm text-muted-foreground self-center">{fileName}</span>
            )}
          </div>

          {rows.length > 0 && (
            <>
              <div className="flex flex-wrap gap-2 text-sm">
                <Badge variant="outline">Total: {rows.length}</Badge>
                <Badge className="bg-green-500">Válidos: {validRows.length}</Badge>
                <Badge variant="destructive">Inválidos: {rows.length - validRows.length}</Badge>
                {done && (
                  <>
                    <Badge className="bg-green-600">Criados: {successCount}</Badge>
                    {errorCount > 0 && <Badge variant="destructive">Falhas: {errorCount}</Badge>}
                  </>
                )}
              </div>

              {exceedsLimit && (
                <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm flex gap-2">
                  <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                  <span>
                    Esta importação excede o limite de {maxUsers} usuários do plano
                    (atual: {currentUserCount}, novos: {validRows.length}).
                  </span>
                </div>
              )}

              {isImporting && (
                <div className="space-y-2">
                  <Progress value={progress} />
                  <p className="text-xs text-muted-foreground">Importando... {progress}%</p>
                </div>
              )}

              <div className="border rounded-md max-h-80 overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Nome</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Função</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-xs text-muted-foreground">{r.rowIndex}</TableCell>
                        <TableCell className="text-sm">{r.nome}</TableCell>
                        <TableCell className="text-sm">{r.email}</TableCell>
                        <TableCell className="text-sm">{r.funcao}</TableCell>
                        <TableCell>
                          {r.status === "success" ? (
                            <Badge className="bg-green-600 gap-1">
                              <CheckCircle2 className="h-3 w-3" /> Criado
                            </Badge>
                          ) : r.status === "error" ? (
                            <Badge variant="destructive" title={r.resultMessage}>
                              {r.resultMessage}
                            </Badge>
                          ) : !r.valid ? (
                            <Badge variant="destructive" title={r.error}>{r.error}</Badge>
                          ) : (
                            <Badge variant="outline">Pronto</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </div>

        <DialogFooter className="gap-2">
          {done && (errorCount > 0 || rows.some(r => !r.valid)) && (
            <Button variant="outline" onClick={downloadErrorReport}>
              <Download className="h-4 w-4 mr-2" />
              Baixar erros
            </Button>
          )}
          <Button variant="outline" onClick={() => handleClose(false)} disabled={isImporting}>
            {done ? "Fechar" : "Cancelar"}
          </Button>
          {!done && (
            <Button
              onClick={startImport}
              disabled={isImporting || validRows.length === 0 || exceedsLimit}
            >
              {isImporting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Importando...
                </>
              ) : (
                `Importar ${validRows.length} usuário${validRows.length !== 1 ? "s" : ""}`
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
