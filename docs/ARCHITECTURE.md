# Caminho Azul — Arquitetura e convenções

App para famílias de crianças autistas organizarem o cuidado. V1 de teste,
mas construída para produção: dados de criança e de saúde são **sensíveis**
(LGPD art. 11 e 14).

## Stack (mesmo padrão da Carteira-mo)

| Camada | Tecnologia |
|---|---|
| Web | Next.js 15 (App Router, Server Components, Server Actions), React 19, TypeScript estrito |
| Estilo | Tailwind 4 + classes do design system em `src/app/globals.css` |
| Banco | Prisma 6 + PostgreSQL (Neon via integração da Vercel → `DATABASE_URL`) |
| Auth | Sessão própria: cookie httpOnly com JWT (jose) + bcrypt, 2FA TOTP, código de recuperação |
| Validação | Zod em toda server action (`src/lib/forms.ts`) |
| Testes | Vitest para regras puras (`src/lib/*.test.ts`) |
| IA (opcional) | `@anthropic-ai/sdk`, modelo `claude-opus-5-5`, só com consentimento |

## Conceito central: família

Todo dado de cuidado pertence a uma **Family**. Pessoas entram com um papel
(`Membership.role`): `OWNER` (responsável principal), `EDITOR` (registra e
edita), `VIEWER` (só lê: terapeuta, professora). Uma família pode ter várias
crianças; a criança ativa fica no cookie `ca_child` e aparece no topo do app.

Exceção: `SelfCareCheckin` (Cuidar de mim) é **pessoal** do usuário e nunca
aparece para a família.

## Regras de segurança (obrigatórias)

1. **Toda leitura/escrita de dados passa por `src/lib/access.ts`:**
   - páginas: `const ctx = await requireFamily()` ou
     `const { ctx, child } = await requireActiveChild()`
   - ids vindos de formulário/URL: `await requireChild(childId, "EDITOR")`
     e, para outros registros, buscar com `where: { id, childId: child.id }`
     ou `where: { id, familyId: ctx.family.id }` (**nunca** só por `id`).
   - mutações exigem `"EDITOR"` (ou `"OWNER"` para gestão da família).
2. **Campos marcados `(cifrado)` no `schema.prisma`** são gravados com
   `encryptOpt()` e lidos com `decryptOpt()` (`src/lib/crypto.ts`).
3. Server actions validam com Zod (`parseForm`) e devolvem `ActionState`
   (`{ error }` ou `{ ok }`). Erros inesperados: `return actionError(e)`.
4. Nunca coloque conteúdo sensível em `audit(..., summary)`, em logs
   (`console.log`) ou em URLs.
5. Links públicos (convite, relatório compartilhado, calendário) usam token
   aleatório (`randomToken()`), guardando só `sha256(token)` no banco quando
   o modelo tiver `tokenHash`, com expiração e revogação.
6. Módulos `server-only` (`lib/access`, `lib/auth`, `lib/db`, `lib/crypto`,
   `lib/audit`, `lib/security`) **nunca** são importados em componentes
   `"use client"` (tipos com `import type` podem).
7. O app **não diagnostica, não indica medicação e não promete resultado**.
   Use `<HealthDisclaimer/>` em telas de saúde, padrões, relatórios e sinais.

## Fuso horário

O servidor roda em UTC; a família vive em Brasília (UTC−3 fixo). Use **sempre**
`src/lib/dates.ts`: `parseLocalDateTime(date, time)` para gravar,
`toLocalDateInput`/`toLocalTimeInput` para preencher inputs,
`formatDate`/`formatTime`/`formatWeekdayShort`/`relativeDayLabel` para mostrar.
Nunca use `new Date("2026-10-06")` nem `getHours()` direto.

## Padrões de código

**Página (Server Component):**

```tsx
import { requireActiveChild } from "@/lib/access";
import { PageHeader, Card, EmptyState } from "@/components/ui";

export const metadata = { title: "Agenda" };

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const { ctx, child } = await requireActiveChild();
  const { dias } = await searchParams; // Next 15: params/searchParams são Promises
  …
}
```

**Server action com formulário (`src/actions/<módulo>.ts`):**

```ts
"use server";
export async function createThing(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const p = parseForm(schema, fd);
    if (!p.ok) return { error: p.error };
    const { ctx, child } = await requireChild(p.data.childId, "EDITOR");
    const row = await prisma.thing.create({ data: { childId: child.id, note: encryptOpt(p.data.note) } });
    await audit(ctx, "CREATE", "Thing", row.id, "Descrição curta sem dado sensível");
    revalidatePath("/coisa");
  } catch (e) {
    return actionError(e); // re-lança redirect do Next; AccessError vira mensagem
  }
  redirect("/coisa"); // ou: return { ok: "Salvo!" }
}
```

**Formulário no cliente:** `<ActionForm action={createThing} resetOnSuccess>` +
`<SubmitButton>` (não apaga o que foi digitado quando há erro).
Para botões simples (excluir, marcar como feito) use
`<form action={acaoQueRecebeSoFormData}>` com `ConfirmSubmit` quando destrutivo.

**Checkbox múltiplo:** `<ChoiceGroup type="checkbox" name="triggers" …/>` gera
`triggers[]`; no Zod use `listOf(TRIGGERS)`.

## Design system

`src/components/ui.tsx`: `Card`, `List`, `LinkRow`, `PageHeader`, `EmptyState`,
`Notice`, `HealthDisclaimer`, `Field`, `ChoiceGroup`, `Chip`, `ProgressBar`, `Stat`.
`src/components/icons.tsx`: `<Icon name="calendar"/>` (home, calendar, book,
puzzle, grid, heart, shield, lock, key, user, people, pill, file, scale, bulb,
share, phone, alert, info, star, moon, play, leaf, printer, link, eye, smile,
search, plus, plusCircle, clock, gear, chevronRight/Left/Down, check, close,
trash, pencil, download, logout, chart, repeat, sparkle…).

Classes CSS: `card`, `list`, `row`, `section-title`, `page-title`, `btn`
(`btn-lg`, `btn-sm`, `btn-secondary`, `btn-ghost`, `btn-tinted`, `btn-danger`),
`input`, `segmented`, `chip`, `choice`/`choice-lg`, `tile`, `notice`
(`notice-warn|danger|pos`), `bar-track`/`bar-fill`, `prose-ca`, `kid-mode`,
`kid-card`, `no-print`, `print-only`, `text-muted|pos|neg|warn|accent`.

Tom de voz: português do Brasil, acolhedor, frases curtas, sem jargão médico,
sem culpa. Toques grandes (44px+), uma mão, pouca carga sensorial.

## Mapa de rotas

| Área | Rotas | Dono |
|---|---|---|
| Entrada | `/login`, `/login/verificar`, `/registro`, `/recuperar`, `/boas-vindas`, `/boas-vindas/codigo`, `/privacidade`, `/termos`, `/configurar` | fundação |
| Início | `/` (painel do dia), `/mais` (todas as áreas) | home |
| Agenda | `/agenda`, `/agenda/novo`, `/agenda/[id]`, `/agenda/[id]/editar`, `/agenda/assinar`, `/api/calendario/[token]` (feed .ics) | agenda |
| Diário | `/diario`, `/diario/novo?tipo=CRISE`, `/diario/[id]`, `/diario/alimentos`, `/diario/conquistas`, `/padroes` | diário |
| Rotinas | `/rotinas`, `/rotinas/nova`, `/rotinas/[id]`, `/rotinas/[id]/imprimir`, `/rotina/[id]` (modo criança, sem menu) | rotinas |
| Criança | `/crianca`, `/crianca/editar`, `/crianca/nova`, `/crianca/cartao` | criança/saúde |
| Saúde | `/saude`, `/saude/medicacoes`, `/saude/documentos`, `/saude/equipe`, `/saude/perguntas` | criança/saúde |
| Relatórios | `/relatorios`, `/relatorios/ver`, `/relatorios/compartilhar`, `/r/[token]` (público) | relatórios |
| Direitos | `/direitos`, `/direitos/[key]`, `/direitos/modelos`, `/direitos/modelos/[key]` | conteúdo |
| Aprender | `/aprender`, `/aprender/[slug]`, `/sinais` | conteúdo |
| Cuidar de mim | `/cuidar`, `/cuidar/respirar` | cuidar/família |
| Família | `/familia`, `/convite/[token]` (público) | cuidar/família |
| Segurança | `/seguranca`, `/api/exportar` | segurança |

Rotas públicas (sem login) são liberadas em `src/middleware.ts`.

## Bibliotecas compartilhadas

- `src/lib/agenda.ts` — `expandOccurrences(events, from, to)`, `groupByDay`, `attendanceCounts`
- `src/lib/patterns.ts` — `computePatterns(logs, from, to)` (números + frases), `lastDaysRange(n)`
- `src/lib/constants.ts` — opções e rótulos (`EVENT_TYPES`, `LOG_TYPES`, `TRIGGERS`…)
- `src/lib/dates.ts`, `src/lib/forms.ts`, `src/lib/crypto.ts`, `src/lib/access.ts`, `src/lib/audit.ts`

## Rodar localmente

```bash
cp .env.example .env     # DATABASE_URL, AUTH_SECRET, DATA_ENCRYPTION_KEY
npm install
npx prisma db push
npm run dev
npm test                 # regras puras
```
