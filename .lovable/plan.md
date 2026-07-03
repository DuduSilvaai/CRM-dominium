## Diagnóstico do problema

No vídeo dá pra ver que:
- O card é arrastado (o "fantasma" aparece corretamente ao lado do cursor).
- Ao soltar sobre outra coluna (ex.: **Novo → Contato**), o card volta para a coluna original e o contador da coluna destino continua `0`.

Investigando o código do `src/pages/Funil.tsx` (funções `handleDragStart`, `handleDragOver`, `handleDragEnd`), identifiquei três causas prováveis que se combinam:

1. **Detecção de coluna instável.** Estamos usando `closestCorners` do dnd-kit. Quando a coluna destino está vazia (mostra "Solte um lead aqui"), a área de drop é o próprio `stage.id`; mas quando existe cartão ali, o `over.id` retorna o id do lead — se a busca por `stage` pelo slug do lead falhar (por qualquer inconsistência entre `lead.stage` e `stage.slug`), o `handleDragEnd` faz `return` sem persistir nada, e o cartão volta para a origem.
2. **Falha silenciosa no update.** Se o `UPDATE` na tabela `leads` retornar erro (bloqueio de RLS, trigger, coluna nula), caímos no `catch` que chama `loadData()`. Isso recarrega tudo do banco e o cartão "volta" para a etapa antiga — sem toast de erro visível se o erro estiver sendo engolido.
3. **Perda de sincronia em modo pipeline vs legacy.** No modo legacy só gravamos `stage` (texto) e no modo pipeline só gravamos `stage_id`. Se o lead tiver dados nos dois lugares (comum após migração), a UI mostra a etapa antiga porque a query de recarga usa o outro campo.

## Correções propostas

**Arquivo:** `src/pages/Funil.tsx`

- **A. Detecção de destino mais robusta**
  - Trocar `closestCorners` por `pointerWithin` com fallback para `rectIntersection` (padrão recomendado do dnd-kit para colunas Kanban).
  - Em `handleDragEnd`, quando `over.id` for um lead, resolver a coluna procurando **primeiro pelo `stage_id` do lead** e, se não achar, pelo `slug`, e por último pelo nome — nessa ordem — evitando falhar quando o slug diverge.

- **B. Persistência confiável no banco**
  - Sempre gravar **os dois campos** (`stage` = slug **e** `stage_id` = uuid da etapa) no `UPDATE`, independente do modo. Assim, ao recarregar, tanto queries legacy quanto pipeline enxergam o lead na nova coluna.
  - Verificar o `error` do `UPDATE`, logar no console com detalhes (`console.error("stage update failed", error)`) e mostrar toast com a mensagem real.
  - Em vez de chamar `loadData()` no catch (que recarrega tudo e piora a UX), **reverter apenas o lead afetado** para a etapa anterior no estado local.

- **C. Atualização otimista consistente**
  - No `setLeads` otimista, atualizar tanto `lead.stage` quanto `lead.stage_id` para o alvo, garantindo que o filtro `getLeadsByStage` reconheça o lead na nova coluna imediatamente.
  - Ajustar `stageCounts` usando a mesma chave que `loadStageCounts` produz (para não zerar/duplicar o badge).

- **D. Sensores mais responsivos**
  - Manter `PointerSensor` com `distance: 5` (já bom) e `TouchSensor` com `delay: 200, tolerance: 8` (leve ajuste para reduzir cliques acidentais no mobile sem prejudicar o arrasto).
  - Adicionar `KeyboardSensor` para acessibilidade (opcional, mas recomendado pelo dnd-kit).

- **E. Logs de diagnóstico temporários**
  - Adicionar `console.debug` em `handleDragEnd` mostrando `activeId`, `overId`, `targetStage` e o `updatePayload` — para conseguirmos confirmar o fluxo se algo ainda falhar após o fix.

## Como vou validar

1. Rodar o app, abrir `/funil` no funil clássico e arrastar um card de **Novo → Contato**; conferir se:
   - O card fica na nova coluna após soltar.
   - O badge de contagem das duas colunas atualiza.
   - Ao dar F5, o card continua em **Contato**.
2. Repetir num pipeline customizado (modo pipeline) para garantir que `stage_id` também persiste.
3. Testar em viewport mobile (`375px`) — segurar por ~200ms e arrastar.
4. Provocar erro (ex.: cortar a rede) para confirmar que aparece toast e o card reverte suavemente.

Nenhuma mudança de schema, RLS, layout ou regra de negócio — só a lógica de drag-and-drop e persistência da etapa.