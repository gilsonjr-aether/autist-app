import "server-only";
import { prisma } from "./db";
import { decryptOpt } from "./crypto";
import {
  ATTENDANCE,
  COMMUNICATION,
  CONTACT_KINDS,
  DIAGNOSIS_STATUS,
  DOC_KINDS,
  DOSE_STATUS,
  EVENT_TYPES,
  FOOD_ITEM_STATUS,
  FOOD_STATUS,
  HEALTH_TAGS,
  HELPED,
  INTENSITY,
  LOCATIONS,
  LOG_TYPES,
  MILESTONE_AREAS,
  MOODS,
  RECURRENCE,
  RELATIONS,
  RIGHT_STATUS,
  ROLES,
  ROUTINE_KINDS,
  ROUTINE_PERIODS,
  SLEEP_QUALITY,
  SUPPORT_LEVELS,
  TRIGGERS,
  optionOf,
  type Option,
} from "./constants";
import { getRight } from "./content/rights";
import { THEMES, canExportFamily, describeDevice, loginReasonLabel, securityChangeLabel } from "./account";
import { activityPhrase } from "./familia-activity";
import { inviteStatus, type InviteStatus } from "./invites";

/*
 * "Baixar meus dados" (LGPD art. 18: acesso e portabilidade).
 *
 * O que entra: a conta (sem hashes nem segredos), os check-ins pessoais do
 * Cuidar de mim, o histórico de acessos (tudo o que ainda está guardado: a
 * retenção é de 6 meses), o registro de atividade da pessoa (AuditLog), os
 * convites que ela criou (sem o token) e, para cada família em que a pessoa
 * é OWNER ou EDITOR, todos os dados de cuidado com os campos cifrados já
 * abertos. Famílias em que a pessoa só visualiza aparecem só como
 * participação (nome e papel), sem os dados.
 *
 * Toda consulta usa `select` explícito: passwordHash, totpSecret,
 * recoveryCodeHash, tokenHash e calendarToken nunca são lidos daqui. A rota
 * ainda confere o resultado com forbiddenExportKeys() antes de entregar.
 */

export const EXPORT_FORMAT_VERSION = 1;

const INVITE_STATUS_TEXT: Record<InviteStatus, string> = {
  VALIDO: "Esperando resposta",
  USADO: "Aceito",
  CANCELADO: "Cancelado",
  EXPIRADO: "Expirado",
};

export type ExportUser = {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
  consentAt: Date;
  aiConsent: boolean;
  theme: string;
  totpEnabled: boolean;
  recoveryCodeHash: string | null;
};

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);

/** Rótulo em português (ou o valor como está, se for desconhecido). */
function label(list: readonly Option[], value: string | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;
  return optionOf(list, value)?.label ?? value;
}

function labels(list: readonly Option[], values: readonly string[]): string[] {
  return values.map((v) => label(list, v) ?? v);
}

/** Escala numérica com o texto ("4 · Bom"). */
function scale(list: readonly Option[], value: number | null | undefined): JsonObject | null {
  if (value === null || value === undefined) return null;
  return { valor: value, texto: label(list, String(value)) };
}

/** Tira campos vazios (registros do diário têm muitos campos por tipo). */
function compact(obj: Record<string, Json | undefined>): JsonObject {
  const out: JsonObject = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || v === undefined) continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k] = v;
  }
  return out;
}

// ───────────────────────── Família ─────────────────────────

async function exportFamily(family: { id: string; name: string; createdAt: Date }, role: string): Promise<JsonObject> {
  const familyId = family.id;
  const [members, contacts, events, children] = await Promise.all([
    prisma.membership.findMany({
      where: { familyId },
      select: { userId: true, role: true, relation: true, createdAt: true, user: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.contact.findMany({
      where: { familyId },
      select: {
        childId: true,
        name: true,
        kind: true,
        phone: true,
        email: true,
        address: true,
        notes: true,
        isEmergency: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.event.findMany({
      where: { familyId },
      select: {
        childId: true,
        title: true,
        type: true,
        startsAt: true,
        durationMin: true,
        allDay: true,
        location: true,
        notes: true,
        recurrence: true,
        recurrenceUntil: true,
        remindMin: true,
        createdAt: true,
        updatedAt: true,
        deletedAt: true,
        contact: { select: { name: true } },
        attendance: {
          select: { occurrenceAt: true, status: true, note: true, createdAt: true },
          orderBy: { occurrenceAt: "asc" },
        },
      },
      orderBy: { startsAt: "asc" },
    }),
    prisma.child.findMany({
      where: { familyId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        nickname: true,
        birthDate: true,
        emoji: true,
        diagnosisStatus: true,
        diagnosisDate: true,
        supportLevel: true,
        communication: true,
        school: true,
        schoolGrade: true,
        likes: true,
        dislikes: true,
        sensory: true,
        calming: true,
        communicationTips: true,
        allergies: true,
        healthNotes: true,
        healthPlan: true,
        createdAt: true,
        updatedAt: true,
        archivedAt: true,
        logs: {
          orderBy: { occurredAt: "asc" },
          select: {
            authorId: true,
            type: true,
            occurredAt: true,
            mood: true,
            intensity: true,
            durationMin: true,
            triggers: true,
            helped: true,
            location: true,
            antecedent: true,
            behavior: true,
            consequence: true,
            sleepStart: true,
            sleepEnd: true,
            wakings: true,
            sleepQuality: true,
            foodStatus: true,
            foods: true,
            healthTags: true,
            note: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        foods: {
          orderBy: { name: "asc" },
          select: { name: true, status: true, tries: true, notes: true, createdAt: true, updatedAt: true },
        },
        milestones: {
          orderBy: { achievedAt: "asc" },
          select: { title: true, area: true, achievedAt: true, note: true, createdAt: true },
        },
        medications: {
          orderBy: { createdAt: "asc" },
          select: {
            name: true,
            dosage: true,
            times: true,
            prescriber: true,
            startDate: true,
            endDate: true,
            notes: true,
            active: true,
            createdAt: true,
            updatedAt: true,
            doses: {
              orderBy: { scheduledAt: "asc" },
              select: { scheduledAt: true, status: true, givenAt: true, authorId: true, note: true, createdAt: true },
            },
          },
        },
        documents: {
          orderBy: { createdAt: "asc" },
          select: {
            kind: true,
            title: true,
            issuer: true,
            issuedAt: true,
            expiresAt: true,
            location: true,
            notes: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        questions: {
          orderBy: { createdAt: "asc" },
          select: { text: true, forKind: true, answer: true, answeredAt: true, createdAt: true },
        },
        routines: {
          orderBy: { createdAt: "asc" },
          select: {
            title: true,
            kind: true,
            emoji: true,
            period: true,
            createdAt: true,
            updatedAt: true,
            steps: { orderBy: { position: "asc" }, select: { position: true, emoji: true, text: true, minutes: true } },
            runs: { orderBy: { completedAt: "asc" }, select: { completedAt: true, stepsDone: true, stepsTotal: true } },
          },
        },
        rights: {
          orderBy: { createdAt: "asc" },
          select: { rightKey: true, status: true, protocol: true, notes: true, createdAt: true, updatedAt: true },
        },
        shareLinks: {
          orderBy: { createdAt: "asc" },
          select: {
            label: true,
            periodDays: true,
            expiresAt: true,
            revokedAt: true,
            viewCount: true,
            lastViewedAt: true,
            createdAt: true,
          },
        },
      },
    }),
  ]);

  const childName = new Map(children.map((c) => [c.id, c.name]));
  // Nome de quem registrou: só de quem está na família (nunca busca outros usuários).
  const people = new Map(members.map((m) => [m.userId, m.user.name]));
  const author = (id: string | null) => (id ? (people.get(id) ?? "Pessoa que não está mais na família") : null);

  return {
    nome: family.name,
    criadaEm: iso(family.createdAt),
    seuPapel: label(ROLES, role),
    pessoas: members.map((m) => ({
      nome: m.user.name,
      papel: label(ROLES, m.role),
      relacao: label(RELATIONS, m.relation),
      desde: iso(m.createdAt),
    })),
    equipeEContatos: contacts.map((c) => ({
      nome: c.name,
      tipo: label(CONTACT_KINDS, c.kind),
      crianca: c.childId ? (childName.get(c.childId) ?? null) : null,
      telefone: c.phone,
      email: c.email,
      endereco: c.address,
      observacoes: decryptOpt(c.notes),
      contatoDeEmergencia: c.isEmergency,
      criadoEm: iso(c.createdAt),
      atualizadoEm: iso(c.updatedAt),
    })),
    agenda: events.map((e) => ({
      titulo: e.title,
      tipo: label(EVENT_TYPES, e.type),
      crianca: e.childId ? (childName.get(e.childId) ?? null) : "Família toda",
      inicio: iso(e.startsAt),
      diaInteiro: e.allDay,
      duracaoMinutos: e.durationMin,
      local: e.location,
      profissional: e.contact?.name ?? null,
      observacoes: decryptOpt(e.notes),
      repeticao: label(RECURRENCE, e.recurrence),
      repeteAte: iso(e.recurrenceUntil),
      lembreteMinutosAntes: e.remindMin,
      criadoEm: iso(e.createdAt),
      atualizadoEm: iso(e.updatedAt),
      excluidoEm: iso(e.deletedAt),
      presenca: e.attendance.map((a) => ({
        data: iso(a.occurrenceAt),
        situacao: label(ATTENDANCE, a.status),
        observacao: a.note,
        anotadoEm: iso(a.createdAt),
      })),
    })),
    criancas: children.map((c) => ({
      nome: c.name,
      apelido: c.nickname,
      nascimento: iso(c.birthDate),
      simbolo: c.emoji,
      situacao: label(DIAGNOSIS_STATUS, c.diagnosisStatus),
      dataDoDiagnostico: iso(c.diagnosisDate),
      nivelDeSuporte: label(SUPPORT_LEVELS, c.supportLevel),
      comunicacao: label(COMMUNICATION, c.communication),
      escola: c.school,
      serie: c.schoolGrade,
      ficha: {
        doQueGosta: decryptOpt(c.likes),
        oQueIncomoda: decryptOpt(c.dislikes),
        perfilSensorial: decryptOpt(c.sensory),
        oQueAcalma: decryptOpt(c.calming),
        comoSeComunicar: decryptOpt(c.communicationTips),
        alergias: decryptOpt(c.allergies),
        saude: decryptOpt(c.healthNotes),
        planoDeSaude: decryptOpt(c.healthPlan),
      },
      criadaEm: iso(c.createdAt),
      atualizadaEm: iso(c.updatedAt),
      arquivadaEm: iso(c.archivedAt),
      diario: c.logs.map((l) =>
        compact({
          tipo: label(LOG_TYPES, l.type),
          quando: iso(l.occurredAt),
          quemRegistrou: author(l.authorId),
          humor: scale(MOODS, l.mood),
          intensidade: scale(INTENSITY, l.intensity),
          duracaoMinutos: l.durationMin,
          gatilhos: labels(TRIGGERS, l.triggers),
          oQueAjudou: labels(HELPED, l.helped),
          local: label(LOCATIONS, l.location),
          antes: decryptOpt(l.antecedent),
          oQueAconteceu: decryptOpt(l.behavior),
          comoTerminou: decryptOpt(l.consequence),
          dormiu: iso(l.sleepStart),
          acordou: iso(l.sleepEnd),
          despertares: l.wakings,
          qualidadeDoSono: scale(SLEEP_QUALITY, l.sleepQuality),
          alimentacao: label(FOOD_STATUS, l.foodStatus),
          alimentos: l.foods,
          saude: labels(HEALTH_TAGS, l.healthTags),
          anotacao: decryptOpt(l.note),
          criadoEm: iso(l.createdAt),
          atualizadoEm: iso(l.updatedAt),
        })
      ),
      alimentos: c.foods.map((f) => ({
        nome: f.name,
        situacao: label(FOOD_ITEM_STATUS, f.status),
        tentativas: f.tries,
        observacoes: f.notes,
        criadoEm: iso(f.createdAt),
        atualizadoEm: iso(f.updatedAt),
      })),
      conquistas: c.milestones.map((m) => ({
        titulo: m.title,
        area: label(MILESTONE_AREAS, m.area),
        quando: iso(m.achievedAt),
        anotacao: decryptOpt(m.note),
        criadoEm: iso(m.createdAt),
      })),
      medicacoes: c.medications.map((m) => ({
        nome: m.name,
        dose: m.dosage,
        horarios: m.times,
        quemPrescreveu: m.prescriber,
        inicio: iso(m.startDate),
        fim: iso(m.endDate),
        observacoes: decryptOpt(m.notes),
        emUso: m.active,
        criadoEm: iso(m.createdAt),
        atualizadoEm: iso(m.updatedAt),
        doses: m.doses.map((d) => ({
          horarioPrevisto: iso(d.scheduledAt),
          situacao: label(DOSE_STATUS, d.status),
          dadaEm: iso(d.givenAt),
          quemAnotou: author(d.authorId),
          observacao: d.note,
          anotadoEm: iso(d.createdAt),
        })),
      })),
      documentos: c.documents.map((d) => ({
        tipo: label(DOC_KINDS, d.kind),
        titulo: d.title,
        emitidoPor: d.issuer,
        emitidoEm: iso(d.issuedAt),
        validoAte: iso(d.expiresAt),
        ondeEstaGuardado: d.location,
        observacoes: decryptOpt(d.notes),
        criadoEm: iso(d.createdAt),
        atualizadoEm: iso(d.updatedAt),
      })),
      perguntasParaConsulta: c.questions.map((q) => ({
        pergunta: decryptOpt(q.text),
        paraQuem: label(CONTACT_KINDS, q.forKind),
        resposta: decryptOpt(q.answer),
        respondidaEm: iso(q.answeredAt),
        criadaEm: iso(q.createdAt),
      })),
      rotinas: c.routines.map((r) => ({
        titulo: r.title,
        tipo: label(ROUTINE_KINDS, r.kind),
        simbolo: r.emoji,
        periodo: label(ROUTINE_PERIODS, r.period),
        criadaEm: iso(r.createdAt),
        atualizadaEm: iso(r.updatedAt),
        passos: r.steps.map((s) => ({ ordem: s.position, simbolo: s.emoji, texto: s.text, minutos: s.minutes })),
        vezesConcluida: r.runs.map((run) => ({
          quando: iso(run.completedAt),
          passosFeitos: run.stepsDone,
          totalDePassos: run.stepsTotal,
        })),
      })),
      direitos: c.rights.map((r) => ({
        direito: getRight(r.rightKey)?.title ?? r.rightKey,
        situacao: label(RIGHT_STATUS, r.status),
        protocolo: r.protocol,
        anotacoes: decryptOpt(r.notes),
        criadoEm: iso(r.createdAt),
        atualizadoEm: iso(r.updatedAt),
      })),
      linksDeRelatorio: c.shareLinks.map((s) => ({
        paraQuem: s.label,
        diasDeRegistros: s.periodDays,
        validoAte: iso(s.expiresAt),
        canceladoEm: iso(s.revokedAt),
        visualizacoes: s.viewCount,
        ultimaVisualizacao: iso(s.lastViewedAt),
        criadoEm: iso(s.createdAt),
      })),
    })),
  };
}

// ───────────────────────── Documento completo ─────────────────────────

export async function buildAccountExport(user: ExportUser, now: Date = new Date()): Promise<JsonObject> {
  const [memberships, selfCare, logins, activity, invites] = await Promise.all([
    prisma.membership.findMany({
      where: { userId: user.id },
      select: { role: true, relation: true, createdAt: true, family: { select: { id: true, name: true, createdAt: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.selfCareCheckin.findMany({
      where: { userId: user.id },
      select: { createdAt: true, energy: true, stress: true, sleep: true, support: true, note: true },
      orderBy: { createdAt: "asc" },
    }),
    // Sem limite de quantidade: a retenção (6 meses) já apaga os antigos. Inclui os
    // bloqueios por "muitas tentativas" com o e-mail dela (gravados sem userId), como em Acessos.
    prisma.loginEvent.findMany({
      where: { OR: [{ userId: user.id }, { userId: null, email: user.email.toLowerCase(), reason: "RATE_LIMIT" }] },
      select: { createdAt: true, success: true, reason: true, ip: true, userAgent: true },
      orderBy: { createdAt: "desc" },
    }),
    // O que a própria pessoa fez (inclui consentimentos e exportações). O resumo nunca tem dado sensível.
    prisma.auditLog.findMany({
      where: { userId: user.id },
      select: { action: true, entity: true, summary: true, familyId: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
    // Convites que ela criou, sem tokenHash.
    prisma.invite.findMany({
      where: { createdById: user.id },
      select: {
        label: true,
        role: true,
        relation: true,
        createdAt: true,
        expiresAt: true,
        usedAt: true,
        revokedAt: true,
        family: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const familyNames = new Map(memberships.map((m) => [m.family.id, m.family.name]));

  const families: JsonObject[] = [];
  for (const m of memberships) {
    if (canExportFamily(m.role)) families.push(await exportFamily(m.family, m.role));
  }

  return {
    sobre: {
      app: "Caminho Azul",
      formato: EXPORT_FORMAT_VERSION,
      geradoEm: iso(now),
      observacoes: [
        "Cópia dos dados da sua conta e das famílias em que você registra ou edita.",
        "Famílias em que você só visualiza aparecem em conta.participacoes, sem os dados de cuidado.",
        "historicoDeAcessos traz todos os acessos ainda guardados (ficam no máximo 6 meses).",
        "atividade é o que você fez no app; convitesCriados não traz o link (ele só aparece uma vez, para quem convidou).",
        "Datas no padrão ISO 8601, em UTC. Horário de Brasília = UTC−3.",
        "Este arquivo tem dados sensíveis de saúde e não tem senha. Guarde em lugar seguro.",
      ],
    },
    conta: {
      nome: user.name,
      email: user.email,
      criadaEm: iso(user.createdAt),
      termosAceitosEm: iso(user.consentAt),
      resumoComIA: user.aiConsent ? "Ativado" : "Desativado",
      tema: label(THEMES, user.theme),
      verificacaoEmDuasEtapas: user.totpEnabled ? "Ativa" : "Desligada",
      codigoDeRecuperacao: user.recoveryCodeHash ? "Gerado" : "Não gerado",
      participacoes: memberships.map((m) => ({
        familia: m.family.name,
        papel: label(ROLES, m.role),
        relacao: label(RELATIONS, m.relation),
        desde: iso(m.createdAt),
        dadosIncluidos: canExportFamily(m.role),
      })),
    },
    cuidarDeMim: selfCare.map((s) => ({
      quando: iso(s.createdAt),
      energia: s.energy,
      estresse: s.stress,
      sono: s.sleep,
      apoio: s.support,
      anotacao: decryptOpt(s.note),
    })),
    historicoDeAcessos: logins.map((l) => ({
      quando: iso(l.createdAt),
      deuCerto: l.success,
      oQueAconteceu: loginReasonLabel(l.reason),
      ip: l.ip,
      aparelho: describeDevice(l.userAgent).label,
      navegadorCompleto: l.userAgent,
    })),
    atividade: activity.map((a) =>
      compact({
        quando: iso(a.createdAt),
        oQueFez: a.entity === "User" ? securityChangeLabel(a.action, a.summary) : activityPhrase({ action: a.action, entity: a.entity }),
        detalhe: a.summary,
        familia: a.familyId ? (familyNames.get(a.familyId) ?? "Família de que você não participa mais") : null,
        acao: a.action,
        area: a.entity,
      })
    ),
    convitesCriados: invites.map((i) => ({
      familia: i.family.name,
      paraQuem: i.label,
      relacao: label(RELATIONS, i.relation),
      papel: label(ROLES, i.role),
      situacao: INVITE_STATUS_TEXT[inviteStatus(i, now)],
      criadoEm: iso(i.createdAt),
      validoAte: iso(i.expiresAt),
      aceitoEm: iso(i.usedAt),
      canceladoEm: iso(i.revokedAt),
    })),
    familias: families,
  };
}
