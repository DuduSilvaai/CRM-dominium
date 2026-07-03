import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { 
  Copy, 
  Check, 
  ArrowLeft, 
  Code2, 
  Webhook, 
  Database,
  Users,
  Building2,
  Factory,
  Tag,
  Filter
} from "lucide-react";
import { Link } from "react-router-dom";

const API_BASE_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;

export default function ApiDocs() {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const copyCode = async (code: string, id: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const CodeBlock = ({ code, id, language = "json" }: { code: string; id: string; language?: string }) => (
    <div className="relative group">
      <pre className="bg-muted p-4 rounded-lg overflow-x-auto text-sm">
        <code className={`language-${language}`}>{code}</code>
      </pre>
      <Button
        size="icon"
        variant="ghost"
        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={() => copyCode(code, id)}
      >
        {copiedCode === id ? (
          <Check className="h-4 w-4 text-green-500" />
        ) : (
          <Copy className="h-4 w-4" />
        )}
      </Button>
    </div>
  );

  const MethodBadge = ({ method }: { method: string }) => {
    const colors: Record<string, string> = {
      GET: "bg-blue-500",
      POST: "bg-green-500",
      PUT: "bg-yellow-500",
      DELETE: "bg-red-500",
    };
    return (
      <Badge className={`${colors[method]} text-white font-mono`}>
        {method}
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/api-settings">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Documentação da API</h1>
          <p className="text-muted-foreground">
            Guia completo para integração com o Dominium
          </p>
        </div>
      </div>

      {/* Authentication Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Code2 className="h-5 w-5" />
            Autenticação
          </CardTitle>
          <CardDescription>
            Todas as requisições devem incluir o header de autorização
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-lg">
            <h4 className="font-medium text-amber-700 dark:text-amber-400 mb-1">🔒 Isolamento Multi-Tenant</h4>
            <p className="text-sm text-muted-foreground">
              Sua chave API é vinculada à sua empresa. Todos os dados retornados são automaticamente filtrados 
              pela empresa associada à chave. Você só pode acessar e manipular dados da sua própria empresa.
            </p>
          </div>

          <div>
            <p className="text-sm mb-3">
              Use o header <code className="bg-muted px-1.5 py-0.5 rounded">Authorization</code> com o prefixo <code className="bg-muted px-1.5 py-0.5 rounded">Bearer</code>:
            </p>
            <CodeBlock
              id="auth-header"
              code={`Authorization: Bearer sua_chave_api_aqui`}
              language="http"
            />
          </div>

          <div>
            <h4 className="font-medium mb-2">Base URL</h4>
            <CodeBlock
              id="base-url"
              code={API_BASE_URL}
              language="text"
            />
          </div>

          <div>
            <h4 className="font-medium mb-2">Resposta Padrão</h4>
            <CodeBlock
              id="response-format"
              code={`{
  "success": true,
  "data": { ... },
  "message": "Operação realizada com sucesso",
  "timestamp": "2024-01-15T10:30:00Z"
}`}
            />
          </div>
        </CardContent>
      </Card>

      {/* API Endpoints */}
      <Tabs defaultValue="leads" className="space-y-4">
        <TabsList className="grid w-full grid-cols-7">
          <TabsTrigger value="leads" className="gap-2">
            <Users className="h-4 w-4" />
            Leads
          </TabsTrigger>
          <TabsTrigger value="ids" className="gap-2">
            <Filter className="h-4 w-4" />
            IDs
          </TabsTrigger>
          <TabsTrigger value="tags" className="gap-2">
            <Tag className="h-4 w-4" />
            Tags
          </TabsTrigger>
          <TabsTrigger value="corretores" className="gap-2">
            <Users className="h-4 w-4" />
            Corretores
          </TabsTrigger>
          <TabsTrigger value="properties" className="gap-2">
            <Building2 className="h-4 w-4" />
            Imóveis
          </TabsTrigger>
          <TabsTrigger value="construtoras" className="gap-2">
            <Factory className="h-4 w-4" />
            Construtoras
          </TabsTrigger>
          <TabsTrigger value="webhooks" className="gap-2">
            <Webhook className="h-4 w-4" />
            Webhooks
          </TabsTrigger>
        </TabsList>

        {/* Leads Tab */}
        <TabsContent value="leads">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Endpoints de Leads
              </CardTitle>
              <CardDescription>
                Gerencie leads via API - requer permissão "leads"
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* List Leads */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="GET" />
                  <code className="text-sm">/api/leads</code>
                </div>
                <p className="text-sm text-muted-foreground">Lista todos os leads com filtros opcionais</p>
                <div className="text-sm">
                  <span className="font-medium">Query Parameters:</span>
                  <ul className="list-disc list-inside mt-1 text-muted-foreground">
                    <li><code>status</code> - Filtrar por status (active, won, lost)</li>
                    <li><code>stage</code> - Filtrar por etapa do funil</li>
                    <li><code>source</code> - Filtrar por origem</li>
                    <li><code>assigned_to</code> - Filtrar por corretor (UUID)</li>
                    <li><code>limit</code> - Limite de resultados (padrão: 50)</li>
                    <li><code>offset</code> - Offset para paginação (padrão: 0)</li>
                  </ul>
                </div>
              </div>

              <Separator />

              {/* Get Lead */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="GET" />
                  <code className="text-sm">/api/leads/:id</code>
                </div>
                <p className="text-sm text-muted-foreground">Busca um lead específico pelo ID</p>
              </div>

              <Separator />

              {/* Create Lead */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="POST" />
                  <code className="text-sm">/api/leads</code>
                </div>
                <p className="text-sm text-muted-foreground">Cria um novo lead</p>
                <div className="text-sm mb-2">
                  <span className="font-medium">Campos obrigatórios:</span>
                  <span className="text-muted-foreground ml-2">name, phone</span>
                </div>
                <CodeBlock
                  id="create-lead"
                  code={`{
  "name": "João Silva",
  "phone": "11999998888",
  "email": "joao@email.com",
  "source": "website",
  "stage": "novo",
  "assigned_to": "uuid-do-corretor",
  "interest": "Apartamento 2 quartos",
  "property_type": "Apartamento",
  "price_range": "R$ 300.000 - R$ 500.000"
}`}
                />
                <p className="text-xs text-muted-foreground mt-2">
                  💡 Use <code className="bg-muted px-1 rounded">GET /api/corretores</code> para obter o UUID do corretor
                </p>
              </div>

              <Separator />

              {/* Update Lead */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="PUT" />
                  <code className="text-sm">/api/leads/:id</code>
                </div>
                <p className="text-sm text-muted-foreground">Atualiza um lead existente</p>
                <CodeBlock
                  id="update-lead"
                  code={`{
  "stage": "qualificado",
  "status": "active",
  "assigned_to": "uuid-do-corretor"
}`}
                />
              </div>

              <Separator />

              {/* Delete Lead */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="DELETE" />
                  <code className="text-sm">/api/leads/:id</code>
                </div>
                <p className="text-sm text-muted-foreground">Remove um lead</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* IDs Tab - Consultando pipelines, etapas e etiquetas */}
        <TabsContent value="ids">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" />
                Consultando IDs (pipelines, etapas e etiquetas)
              </CardTitle>
              <CardDescription>
                Para mover um lead entre etapas ou aplicar etiquetas via API, você precisa
                primeiro descobrir os UUIDs dos seus funis, etapas e etiquetas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-medium mb-2">
                  <MethodBadge method="GET" /> /api/pipelines
                </h4>
                <p className="text-sm text-muted-foreground mb-2">
                  Lista todos os funis do tenant com suas etapas embutidas.
                </p>
                <CodeBlock
                  id="get-pipelines-curl"
                  code={`curl -X GET '${API_BASE_URL}/api/pipelines' \\
  -H 'Authorization: Bearer SUA_API_KEY'`}
                />
                <CodeBlock
                  id="get-pipelines-resp"
                  code={`{
  "success": true,
  "data": [
    {
      "id": "11111111-1111-1111-1111-111111111111",
      "name": "Funil principal",
      "is_main": true,
      "stages": [
        {
          "id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
          "name": "Novo",
          "color": "#3b82f6",
          "sort_order": 0,
          "is_won": false,
          "is_lost": false
        },
        {
          "id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
          "name": "Qualificado",
          "color": "#10b981",
          "sort_order": 1
        }
      ]
    }
  ]
}`}
                />
              </div>

              <Separator />

              <div>
                <h4 className="font-medium mb-2">
                  <MethodBadge method="GET" /> /api/pipelines/:id
                </h4>
                <p className="text-sm text-muted-foreground mb-2">
                  Retorna um funil específico com suas etapas.
                </p>
                <CodeBlock
                  id="get-pipeline-id"
                  code={`curl -X GET '${API_BASE_URL}/api/pipelines/PIPELINE_ID' \\
  -H 'Authorization: Bearer SUA_API_KEY'`}
                />
              </div>

              <Separator />

              <div>
                <h4 className="font-medium mb-2">Movendo lead para outra etapa</h4>
                <p className="text-sm text-muted-foreground mb-2">
                  Use os IDs obtidos acima em <code>PATCH /api/leads/:id</code>. Você pode
                  enviar apenas <code>stage_id</code> (o <code>pipeline_id</code> é
                  inferido da etapa) ou enviar ambos para mover de funil também.
                </p>
                <CodeBlock
                  id="patch-lead-stage"
                  code={`curl -X PATCH '${API_BASE_URL}/api/leads/LEAD_ID' \\
  -H 'Authorization: Bearer SUA_API_KEY' \\
  -H 'Content-Type: application/json' \\
  -d '{
    "pipeline_id": "11111111-1111-1111-1111-111111111111",
    "stage_id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
  }'`}
                />
                <p className="text-xs text-muted-foreground mt-2">
                  Validações: <code>stage_id</code> precisa pertencer ao tenant; se
                  <code> pipeline_id</code> também for enviado, a etapa precisa pertencer
                  àquele funil — caso contrário retorna <code>400 STAGE_PIPELINE_MISMATCH</code>.
                </p>
              </div>

              <Separator />

              <div>
                <h4 className="font-medium mb-2">Criando lead já em uma etapa</h4>
                <CodeBlock
                  id="post-lead-stage"
                  code={`curl -X POST '${API_BASE_URL}/api/leads' \\
  -H 'Authorization: Bearer SUA_API_KEY' \\
  -H 'Content-Type: application/json' \\
  -d '{
    "name": "Maria Silva",
    "phone": "5511999998888",
    "pipeline_id": "11111111-1111-1111-1111-111111111111",
    "stage_id": "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
  }'`}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tags Tab */}
        <TabsContent value="tags">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tag className="h-5 w-5" />
                Etiquetas (Tags)
              </CardTitle>
              <CardDescription>
                Liste, crie e aplique etiquetas em leads. Requer permissão{" "}
                <code>leads</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h4 className="font-medium mb-2">
                  <MethodBadge method="GET" /> /api/tags
                </h4>
                <p className="text-sm text-muted-foreground mb-2">
                  Lista todas as etiquetas do tenant.
                </p>
                <CodeBlock
                  id="get-tags"
                  code={`curl -X GET '${API_BASE_URL}/api/tags' \\
  -H 'Authorization: Bearer SUA_API_KEY'`}
                />
                <CodeBlock
                  id="get-tags-resp"
                  code={`{
  "success": true,
  "data": [
    { "id": "ccccccc...", "name": "Quente",      "color": "#ef4444" },
    { "id": "ddddddd...", "name": "Investidor",  "color": "#3b82f6" }
  ]
}`}
                />
              </div>

              <Separator />

              <div>
                <h4 className="font-medium mb-2">
                  <MethodBadge method="POST" /> /api/tags
                </h4>
                <p className="text-sm text-muted-foreground mb-2">Cria uma etiqueta.</p>
                <CodeBlock
                  id="post-tags"
                  code={`curl -X POST '${API_BASE_URL}/api/tags' \\
  -H 'Authorization: Bearer SUA_API_KEY' \\
  -H 'Content-Type: application/json' \\
  -d '{ "name": "VIP", "color": "#f59e0b" }'`}
                />
              </div>

              <Separator />

              <div>
                <h4 className="font-medium mb-2">
                  <MethodBadge method="GET" /> /api/leads/:lead_id/tags
                </h4>
                <p className="text-sm text-muted-foreground mb-2">
                  Lista as etiquetas aplicadas em um lead.
                </p>
                <CodeBlock
                  id="get-lead-tags"
                  code={`curl -X GET '${API_BASE_URL}/api/leads/LEAD_ID/tags' \\
  -H 'Authorization: Bearer SUA_API_KEY'`}
                />
              </div>

              <Separator />

              <div>
                <h4 className="font-medium mb-2">
                  <MethodBadge method="POST" /> /api/leads/:lead_id/tags
                </h4>
                <p className="text-sm text-muted-foreground mb-2">
                  Aplica uma etiqueta em um lead.
                </p>
                <CodeBlock
                  id="post-lead-tag"
                  code={`curl -X POST '${API_BASE_URL}/api/leads/LEAD_ID/tags' \\
  -H 'Authorization: Bearer SUA_API_KEY' \\
  -H 'Content-Type: application/json' \\
  -d '{ "tag_id": "ccccccc..." }'`}
                />
              </div>

              <Separator />

              <div>
                <h4 className="font-medium mb-2">
                  <MethodBadge method="DELETE" /> /api/leads/:lead_id/tags/:tag_id
                </h4>
                <p className="text-sm text-muted-foreground mb-2">
                  Remove uma etiqueta de um lead.
                </p>
                <CodeBlock
                  id="del-lead-tag"
                  code={`curl -X DELETE '${API_BASE_URL}/api/leads/LEAD_ID/tags/TAG_ID' \\
  -H 'Authorization: Bearer SUA_API_KEY'`}
                />
              </div>

              <div className="rounded-md border bg-muted/30 p-3 text-sm">
                💡 <strong>Dica:</strong> em <em>Configurações → Funis</em>, ao editar
                uma etapa, você pode configurar etiquetas que serão{" "}
                <strong>adicionadas ou removidas automaticamente</strong> sempre que um
                lead for movido para aquela etapa — inclusive via API.
              </div>
            </CardContent>
          </Card>
        </TabsContent>


        {/* Corretores Tab */}
        <TabsContent value="corretores">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Endpoints de Corretores
              </CardTitle>
              <CardDescription>
                Consulte corretores e seus UUIDs via API - requer permissão "leads"
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* List Corretores */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="GET" />
                  <code className="text-sm">/api/corretores</code>
                </div>
                <p className="text-sm text-muted-foreground">Lista todos os membros ativos da empresa com seus UUIDs e cargos</p>
                <div className="text-sm">
                  <span className="font-medium">Query Parameters:</span>
                  <ul className="list-disc list-inside mt-1 text-muted-foreground">
                    <li><code>limit</code> - Limite de resultados (padrão: 50)</li>
                    <li><code>offset</code> - Offset para paginação (padrão: 0)</li>
                    <li><code>role</code> - Filtrar por cargo na empresa (admin, gerente, corretor, correspondente)</li>
                  </ul>
                </div>
                <h4 className="font-medium text-sm mt-3">Exemplo de resposta:</h4>
                <CodeBlock
                  id="list-corretores-response"
                  code={`{
  "success": true,
  "data": [
    {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "name": "Carlos Mendes",
      "email": "carlos@empresa.com",
      "phone": "11999998888",
      "avatar_url": null,
      "role": "corretor"
    },
    {
      "id": "223e4567-e89b-12d3-a456-426614174001",
      "name": "Ana Beatriz",
      "email": "ana@empresa.com",
      "phone": "11988887777",
      "avatar_url": null,
      "role": "gerente"
    }
  ],
  "message": "Found 2 corretores"
}`}
                />
              </div>

              <Separator />

              {/* Get Corretor */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="GET" />
                  <code className="text-sm">/api/corretores/:id</code>
                </div>
                <p className="text-sm text-muted-foreground">Busca um corretor específico pelo UUID</p>
                <CodeBlock
                  id="get-corretor-response"
                  code={`{
  "success": true,
  "data": {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "name": "Carlos Mendes",
    "email": "carlos@empresa.com",
    "phone": "11999998888",
    "avatar_url": null,
    "role": "corretor"
  }
}`}
                />
              </div>

              <Separator />

              {/* Usage Example */}
              <div className="bg-muted/50 p-4 rounded-lg space-y-3">
                <h4 className="font-medium">Fluxo para criar lead com corretor</h4>
                <ol className="text-sm text-muted-foreground list-decimal list-inside space-y-2">
                  <li>Busque os corretores: <code className="bg-background px-1 rounded">GET /api/corretores</code></li>
                  <li>Copie o <code className="bg-background px-1 rounded">id</code> (UUID) do corretor desejado</li>
                  <li>Crie o lead passando o UUID no campo <code className="bg-background px-1 rounded">assigned_to</code></li>
                </ol>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Properties Tab */}
        <TabsContent value="properties">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Endpoints de Imóveis
              </CardTitle>
              <CardDescription>
                Gerencie imóveis via API - requer permissão "properties"
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* List Properties */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="GET" />
                  <code className="text-sm">/api/properties</code>
                </div>
                <p className="text-sm text-muted-foreground">Lista todos os imóveis com filtros opcionais</p>
                <div className="text-sm">
                  <span className="font-medium">Query Parameters:</span>
                  <ul className="list-disc list-inside mt-1 text-muted-foreground">
                    <li><code>type</code> - Filtrar por tipo (Apartamento, Casa, etc.)</li>
                    <li><code>city</code> - Filtrar por cidade (busca parcial)</li>
                    <li><code>status</code> - Filtrar por status (disponivel, vendido, etc.)</li>
                    <li><code>limit</code> - Limite de resultados (padrão: 50)</li>
                    <li><code>offset</code> - Offset para paginação (padrão: 0)</li>
                  </ul>
                </div>
              </div>

              <Separator />

              {/* Get Property */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="GET" />
                  <code className="text-sm">/api/properties/:id</code>
                </div>
                <p className="text-sm text-muted-foreground">Busca um imóvel pelo ID</p>
              </div>

              <Separator />

              {/* Create Property */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="POST" />
                  <code className="text-sm">/api/properties</code>
                </div>
                <p className="text-sm text-muted-foreground">Cria um novo imóvel</p>
                <CodeBlock
                  id="create-property"
                  code={`{
  "name": "Residencial Aurora",
  "type": "Apartamento",
  "title": "Apartamento 3 quartos com suíte",
  "description": "Excelente localização...",
  "price": 450000,
  "bedrooms": 3,
  "bathrooms": 2,
  "area": 85,
  "parking_spaces": 2,
  "city": "São Paulo",
  "neighborhood": "Vila Madalena",
  "state": "SP",
  "status": "Disponível"
}`}
                />
              </div>

              <Separator />

              {/* Update Property */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="PUT" />
                  <code className="text-sm">/api/properties/:id</code>
                </div>
                <p className="text-sm text-muted-foreground">Atualiza um imóvel</p>
              </div>

              <Separator />

              {/* Delete Property */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="DELETE" />
                  <code className="text-sm">/api/properties/:id</code>
                </div>
                <p className="text-sm text-muted-foreground">Remove um imóvel</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Construtoras Tab */}
        <TabsContent value="construtoras">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Factory className="h-5 w-5" />
                Endpoints de Construtoras
              </CardTitle>
              <CardDescription>
                Gerencie construtoras via API - requer permissão "construtoras"
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* List Construtoras */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="GET" />
                  <code className="text-sm">/api/construtoras</code>
                </div>
                <p className="text-sm text-muted-foreground">Lista todas as construtoras</p>
                <div className="text-sm">
                  <span className="font-medium">Query Parameters:</span>
                  <ul className="list-disc list-inside mt-1 text-muted-foreground">
                    <li><code>limit</code> - Limite de resultados (padrão: 50)</li>
                    <li><code>offset</code> - Offset para paginação (padrão: 0)</li>
                  </ul>
                </div>
              </div>

              <Separator />

              {/* Create Construtora */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="POST" />
                  <code className="text-sm">/api/construtoras</code>
                </div>
                <p className="text-sm text-muted-foreground">Cria uma nova construtora</p>
                <CodeBlock
                  id="create-construtora"
                  code={`{
  "nome": "Construtora ABC",
  "cnpj": "12.345.678/0001-99",
  "telefone": "11988887777",
  "email": "contato@abc.com.br",
  "website": "https://abc.com.br",
  "endereco": "Rua Exemplo, 123",
  "bairro": "Centro",
  "cidade": "São Paulo",
  "estado": "SP",
  "responsavel_nome": "Roberto Lima",
  "responsavel_telefone": "11977776666"
}`}
                />
              </div>

              <Separator />

              {/* Update/Delete */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="PUT" />
                  <MethodBadge method="DELETE" />
                  <code className="text-sm">/api/construtoras/:id</code>
                </div>
                <p className="text-sm text-muted-foreground">Atualiza ou remove uma construtora</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Webhooks Tab */}
        <TabsContent value="webhooks">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Webhook className="h-5 w-5" />
                Webhooks
              </CardTitle>
              <CardDescription>
                Receba notificações do n8n ou sistemas externos - requer permissão "webhooks"
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-muted/50 p-4 rounded-lg">
                <h4 className="font-medium mb-2">URL Base dos Webhooks</h4>
                <CodeBlock
                  id="webhook-url"
                  code={`${API_BASE_URL}/webhook`}
                  language="text"
                />
              </div>

              <Separator />

              {/* Lead Processed */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="POST" />
                  <code className="text-sm">/webhook/lead-processed</code>
                </div>
                <p className="text-sm text-muted-foreground">Lead foi processado externamente</p>
                <CodeBlock
                  id="webhook-processed"
                  code={`{
  "event": "lead-processed",
  "lead_id": "uuid-do-lead",
  "data": {
    "processed_by": "n8n-workflow-123",
    "result": "qualified",
    "notes": "Lead qualificado via automação",
    "next_stage": "qualificado"
  }
}`}
                />
              </div>

              <Separator />

              {/* Lead Qualified */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="POST" />
                  <code className="text-sm">/webhook/lead-qualified</code>
                </div>
                <p className="text-sm text-muted-foreground">Move lead para próxima etapa do funil</p>
                <CodeBlock
                  id="webhook-qualified"
                  code={`{
  "event": "lead-qualified",
  "lead_id": "uuid-do-lead",
  "data": {
    "new_stage": "proposta",
    "qualification_score": 85,
    "notes": "Score alto, interesse confirmado"
  }
}`}
                />
              </div>

              <Separator />

              {/* Lead Contacted */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="POST" />
                  <code className="text-sm">/webhook/lead-contacted</code>
                </div>
                <p className="text-sm text-muted-foreground">Registra contato realizado</p>
                <CodeBlock
                  id="webhook-contacted"
                  code={`{
  "event": "lead-contacted",
  "lead_id": "uuid-do-lead",
  "data": {
    "contact_type": "whatsapp",
    "contact_result": "success",
    "message_sent": "Olá! Vi que você tem interesse...",
    "notes": "Primeiro contato realizado"
  }
}`}
                />
              </div>

              <Separator />

              {/* Lead Status */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="POST" />
                  <code className="text-sm">/webhook/lead-status</code>
                </div>
                <p className="text-sm text-muted-foreground">Atualiza status (ganho/perdido)</p>
                <CodeBlock
                  id="webhook-status"
                  code={`{
  "event": "lead-status",
  "lead_id": "uuid-do-lead",
  "data": {
    "status": "won",
    "deal_value": 450000,
    "notes": "Fechou negócio - Apto 203"
  }
}`}
                />
              </div>

              <Separator />

              {/* Conversation */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MethodBadge method="POST" />
                  <code className="text-sm">/webhook/conversation</code>
                </div>
                <p className="text-sm text-muted-foreground">Adiciona mensagem à conversa</p>
                <CodeBlock
                  id="webhook-conversation"
                  code={`{
  "event": "conversation",
  "lead_id": "uuid-do-lead",
  "data": {
    "message": "Mensagem do cliente",
    "sender_type": "lead",
    "media_url": null,
    "external_message_id": "wamid.xxx"
  }
}`}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* n8n Example */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Exemplo com n8n
          </CardTitle>
          <CardDescription>
            Configure o node HTTP Request no n8n para integrar com o CRM
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h4 className="font-medium mb-2">Configuração do Node</h4>
              <ul className="text-sm space-y-2 text-muted-foreground">
                <li><span className="font-medium text-foreground">Method:</span> POST</li>
                <li><span className="font-medium text-foreground">URL:</span> {API_BASE_URL}/api/leads</li>
                <li><span className="font-medium text-foreground">Authentication:</span> Header Auth</li>
                <li><span className="font-medium text-foreground">Name:</span> Authorization</li>
                <li><span className="font-medium text-foreground">Value:</span> Bearer SUA_CHAVE_API</li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium mb-2">Body (JSON)</h4>
              <CodeBlock
                id="n8n-example"
                code={`{
  "name": "{{ $json.nome }}",
  "phone": "{{ $json.telefone }}",
  "email": "{{ $json.email }}",
  "source": "n8n",
  "stage": "novo",
  "assigned_to": "uuid-do-corretor"
}`}
              />
              <p className="text-xs text-muted-foreground mt-2">
                💡 O campo <code className="bg-muted px-1 rounded">assigned_to</code> é opcional. Use o UUID do corretor obtido via <code className="bg-muted px-1 rounded">GET /api/corretores</code>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
