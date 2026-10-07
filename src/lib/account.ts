/*
 * Segurança, privacidade e conta: regras puras (sem banco), testadas em
 * account.test.ts. As actions ficam em src/actions/seguranca.ts e a
 * exportação em src/lib/account-export.ts.
 */

import type { Option } from "./constants";
import { DAY_MS, formatDate, formatTime, formatWeekdayShort, relativeDayLabel, startOfLocalDay, todayKey } from "./dates";

/** "Hoje às 14:30", "Ontem às 09:10", "sáb., 3 de out. às 20:00", "12/08/2026 às 08:00" (Brasília). */
export function whenLabel(d: Date, now: Date = new Date()): string {
  const days = Math.round((startOfLocalDay(now).getTime() - startOfLocalDay(d).getTime()) / DAY_MS);
  const day = days >= -1 && days <= 1 ? relativeDayLabel(d, now) : days > 1 && days < 7 ? formatWeekdayShort(d) : formatDate(d);
  return `${day} às ${formatTime(d)}`;
}

// ───────────────────────── Histórico de acessos ─────────────────────────

/** Motivos gravados em LoginEvent.reason → frase curta para a tela. */
export const LOGIN_REASONS: Record<string, string> = {
  PASSWORD_OK: "Entrada com senha",
  BAD_PASSWORD: "Senha errada",
  LOCKED: "Bloqueado após tentativas",
  TOTP_OK: "Código de verificação correto",
  TOTP_FAIL: "Código de verificação errado",
  RECOVERY_OK: "Senha redefinida com o código de recuperação",
  RECOVERY_FAIL: "Código de recuperação errado",
  REGISTER: "Conta criada",
  RATE_LIMIT: "Muitas tentativas: entrada pausada",
  NO_USER: "Tentativa com e-mail sem cadastro",
  ACCOUNT_DELETED: "Conta excluída",
};

export function loginReasonLabel(reason: string | null | undefined): string {
  return (reason && LOGIN_REASONS[reason]) || "Acesso";
}

/**
 * IP sem os dois últimos blocos, para mostrar na tela sem expor o endereço
 * inteiro: "189.45.***.***". IPv6 mantém só os dois primeiros grupos.
 * Formato desconhecido nunca é mostrado como veio.
 */
export function maskIp(ip: string | null | undefined): string | null {
  let v = ip?.trim();
  if (!v) return null;
  if (/^::ffff:/i.test(v)) v = v.slice(7); // IPv4 dentro de IPv6
  const v4 = v.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) return `${v4[1]}.${v4[2]}.***.***`;
  if (/^[0-9a-f:]+$/i.test(v) && v.includes(":")) {
    const head = v.split(":").slice(0, 2);
    if (head.length === 2 && head.every((g) => g.length > 0)) return `${head[0].toLowerCase()}:${head[1].toLowerCase()}:****:****`;
  }
  return "***";
}

export type DeviceInfo = {
  kind: "phone" | "tablet" | "computer" | "unknown";
  /** iPhone, iPad, Android, Tablet Android, Windows, Mac, Chromebook, Linux */
  os: string | null;
  browser: string | null;
  /** "iPhone · Safari", "Windows · Edge" ou "Aparelho desconhecido" */
  label: string;
  emoji: string;
};

function detectBrowser(ua: string): string | null {
  if (/Instagram/i.test(ua)) return "Instagram";
  if (/FBAN|FBAV|FB_IAB/.test(ua)) return "Facebook";
  if (/SamsungBrowser\//.test(ua)) return "Samsung Internet";
  if (/Edg(e|A|iOS)?\//.test(ua)) return "Edge";
  if (/OPR\/|Opera|OPiOS\//.test(ua)) return "Opera";
  if (/Firefox\/|FxiOS\//.test(ua)) return "Firefox";
  if (/CriOS\/|Chrome\/|Chromium\//.test(ua)) return "Chrome";
  if (/Safari\//.test(ua) || (/(iPhone|iPad|iPod)/.test(ua) && /AppleWebKit/.test(ua))) return "Safari";
  return null;
}

/** Aparelho e navegador legíveis a partir do user-agent (sem bibliotecas). */
export function describeDevice(userAgent: string | null | undefined): DeviceInfo {
  const ua = userAgent?.trim() ?? "";
  let os: string | null = null;
  let kind: DeviceInfo["kind"] = "unknown";
  if (/iPhone|iPod/.test(ua)) {
    os = "iPhone";
    kind = "phone";
  } else if (/iPad/.test(ua)) {
    os = "iPad";
    kind = "tablet";
  } else if (/Android/.test(ua)) {
    const mobile = /Mobile/.test(ua);
    os = mobile ? "Android" : "Tablet Android";
    kind = mobile ? "phone" : "tablet";
  } else if (/Windows/.test(ua)) {
    os = "Windows";
    kind = "computer";
  } else if (/Macintosh|Mac OS X/.test(ua)) {
    os = "Mac";
    kind = "computer";
  } else if (/CrOS/.test(ua)) {
    os = "Chromebook";
    kind = "computer";
  } else if (/Linux/.test(ua)) {
    os = "Linux";
    kind = "computer";
  }
  const browser = ua ? detectBrowser(ua) : null;
  const parts = [os, browser].filter(Boolean);
  const emoji = kind === "phone" ? "📱" : kind === "tablet" ? "📱" : kind === "computer" ? "💻" : "🌐";
  return { kind, os, browser, label: parts.length ? parts.join(" · ") : "Aparelho desconhecido", emoji };
}

type LoginEventLike = { success: boolean; createdAt: Date };

export const FAILURE_WINDOW_DAYS = 7;

/**
 * Tentativas que deram errado nos últimos dias (para o alerta da tela).
 * Null quando não houve nenhuma.
 */
export function failureAlert(
  events: readonly LoginEventLike[],
  now: Date = new Date(),
  days: number = FAILURE_WINDOW_DAYS
): { count: number; last: Date } | null {
  const since = now.getTime() - days * 24 * 60 * 60 * 1000;
  const fails = events.filter((e) => !e.success && e.createdAt.getTime() >= since);
  if (fails.length === 0) return null;
  const last = fails.reduce((a, b) => (b.createdAt > a.createdAt ? b : a)).createdAt;
  return { count: fails.length, last };
}

/** Mudanças de segurança gravadas no AuditLog (entity "User") → frase para a tela. */
const SECURITY_CHANGES: Record<string, string> = {
  PASSWORD: "Senha trocada",
  RECOVERY: "Senha redefinida com o código de recuperação",
  TOTP_ON: "Verificação em duas etapas ativada",
  TOTP_OFF: "Verificação em duas etapas desativada",
  LOGOUT_ALL: "Saída de todos os outros aparelhos",
  EMAIL: "E-mail de acesso alterado",
  EXPORT: "Cópia dos dados baixada",
};

export function securityChangeLabel(action: string, summary?: string | null): string {
  return SECURITY_CHANGES[action] ?? (summary?.trim() || "Mudança na conta");
}

/** Frase do alerta: "3 tentativas que deram errado nos últimos 7 dias". */
export function failureAlertText(count: number, days: number = FAILURE_WINDOW_DAYS): string {
  const n = count === 1 ? "1 tentativa de entrada que deu errado" : `${count} tentativas de entrada que deram errado`;
  return `${n} nos últimos ${days} dias.`;
}

// ───────────────────────── Nível de proteção ─────────────────────────

export type ProtectionLevel = {
  score: number;
  total: number;
  label: string;
  tone: "pos" | "accent" | "warn";
  message: string;
  next: { href: string; label: string } | null;
};

/**
 * Senha forte é sempre exigida (cadastro, troca e recuperação validam);
 * código de recuperação e verificação em duas etapas somam proteção.
 */
export function protectionLevel(s: { hasRecoveryCode: boolean; totpEnabled: boolean }): ProtectionLevel {
  const score = 1 + Number(s.hasRecoveryCode) + Number(s.totpEnabled);
  const total = 3;
  const next = !s.hasRecoveryCode
    ? { href: "/seguranca/recuperacao", label: "Gerar código de recuperação" }
    : !s.totpEnabled
      ? { href: "/seguranca/duas-etapas", label: "Ativar verificação em duas etapas" }
      : null;
  if (score === total) {
    return { score, total, label: "Forte", tone: "pos", message: "Sua conta está bem protegida. Continue assim!", next };
  }
  if (score === 2) {
    return {
      score,
      total,
      label: "Boa",
      tone: "accent",
      message: s.totpEnabled
        ? "Falta o código de recuperação: sem ele, esquecer a senha pode deixar você sem acesso."
        : "Para proteger ainda mais a sua conta, ative a verificação em duas etapas.",
      next,
    };
  }
  return {
    score,
    total,
    label: "Básica",
    tone: "warn",
    message: "Dá para proteger mais: gere o código de recuperação e ative a verificação em duas etapas.",
    next,
  };
}

// ───────────────────────── Senha e verificação ─────────────────────────

/** Confere confirmação e se a nova senha é diferente da atual. */
export function newPasswordMismatch(current: string, next: string, confirm: string): string | null {
  if (next !== confirm) return "A confirmação não está igual à nova senha. Digite de novo.";
  if (next === current) return "A nova senha precisa ser diferente da atual.";
  return null;
}

/** Chave TOTP em blocos de 4 para digitar à mão: "ABCD EFGH IJKL". */
export function groupSecret(secret: string): string {
  const clean = secret.replace(/\s+/g, "").toUpperCase();
  return (clean.match(/.{1,4}/g) ?? []).join(" ");
}

/** "123 456" ou "123-456" → "123456". */
export function normalizeTotpCode(code: string | null | undefined): string {
  return (code ?? "").replace(/[\s.-]/g, "");
}

export function isTotpCodeFormat(code: string): boolean {
  return /^\d{6}$/.test(code);
}

// ───────────────────────── Conta ─────────────────────────

export const THEMES = [
  { value: "auto", label: "Automático", emoji: "📱", hint: "Segue o celular ou computador" },
  { value: "light", label: "Claro", emoji: "☀️" },
  { value: "dark", label: "Escuro", emoji: "🌙" },
] as const satisfies readonly Option[];

export type ThemeValue = (typeof THEMES)[number]["value"];

export function isTheme(v: unknown): v is ThemeValue {
  return typeof v === "string" && THEMES.some((t) => t.value === v);
}

// ───────────────────────── Exclusão da conta ─────────────────────────

export const DELETE_CONFIRMATION_WORD = "EXCLUIR";

/** Aceita "EXCLUIR" com espaços nas pontas e sem diferenciar maiúsculas (teclado do celular). */
export function isDeleteConfirmation(text: string | null | undefined): boolean {
  return (text ?? "").trim().toUpperCase() === DELETE_CONFIRMATION_WORD;
}

export type MembershipForDeletion = {
  familyId: string;
  familyName: string;
  role: string;
  members: readonly { userId: string; role: string }[];
};

export type DeletionPlan = {
  /** Famílias em que a pessoa é a ÚNICA responsável principal: são apagadas inteiras. */
  familiesToDelete: { id: string; name: string; otherMembers: number }[];
  /** Nas outras, só a participação é removida. */
  familiesToLeave: { id: string; name: string; role: string }[];
};

export function planAccountDeletion(userId: string, memberships: readonly MembershipForDeletion[]): DeletionPlan {
  const plan: DeletionPlan = { familiesToDelete: [], familiesToLeave: [] };
  for (const m of memberships) {
    const owners = m.members.filter((x) => x.role === "OWNER" && x.userId !== userId).length;
    if (m.role === "OWNER" && owners === 0) {
      plan.familiesToDelete.push({
        id: m.familyId,
        name: m.familyName,
        otherMembers: m.members.filter((x) => x.userId !== userId).length,
      });
    } else {
      plan.familiesToLeave.push({ id: m.familyId, name: m.familyName, role: m.role });
    }
  }
  return plan;
}

/** Lista de ids (campo oculto do formulário) → conjunto ordenado e sem repetição. */
export function parseIdList(raw: string | null | undefined): string[] {
  return Array.from(
    new Set(
      (raw ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter((s) => /^[A-Za-z0-9_-]{1,64}$/.test(s))
    )
  ).sort();
}

export function sameIdSet(a: readonly string[], b: readonly string[]): boolean {
  const sa = new Set(a);
  const sb = new Set(b);
  return sa.size === sb.size && [...sa].every((id) => sb.has(id));
}

// ───────────────────────── Exportação ─────────────────────────

/** Só exporta dados de famílias em que a pessoa registra/edita (não de quem só visualiza). */
export function canExportFamily(role: string): boolean {
  return role === "OWNER" || role === "EDITOR";
}

export function exportFilename(now: Date = new Date()): string {
  return `caminho-azul-dados-${todayKey(now)}.json`;
}

/** Campos que NUNCA podem sair na exportação. */
export const FORBIDDEN_EXPORT_KEYS = ["passwordHash", "totpSecret", "recoveryCodeHash", "tokenHash", "calendarToken"] as const;

/**
 * Última barreira antes de entregar o arquivo: procura chaves proibidas em
 * qualquer nível. Devolve os caminhos encontrados (vazio = tudo certo).
 */
export function forbiddenExportKeys(value: unknown, path = "$"): string[] {
  const banned = new Set(FORBIDDEN_EXPORT_KEYS.map((k) => k.toLowerCase()));
  const found: string[] = [];
  const walk = (v: unknown, p: string) => {
    if (Array.isArray(v)) {
      v.forEach((item, i) => walk(item, `${p}[${i}]`));
    } else if (v && typeof v === "object" && !(v instanceof Date)) {
      for (const [k, child] of Object.entries(v)) {
        if (banned.has(k.toLowerCase())) found.push(`${p}.${k}`);
        walk(child, `${p}.${k}`);
      }
    }
  };
  walk(value, path);
  return found;
}

/** Limite de exportações por hora (cada uma lê todos os dados da conta). */
export const EXPORTS_PER_HOUR = 10;
