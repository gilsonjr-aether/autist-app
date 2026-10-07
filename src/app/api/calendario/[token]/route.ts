import { prisma } from "@/lib/db";
import { buildIcs, normalizeFeedToken, type IcsEvent } from "@/lib/ics";
import { SKIPPED_STATUSES, buildOrigin, childShortName } from "@/lib/agenda-view";

/*
 * Feed público (.ics) da agenda da família, para assinar no celular.
 * Sem login: a proteção é o token secreto (randomToken, 192 bits), que a
 * responsável principal pode trocar em /agenda/assinar. Nunca inclui as
 * observações cifradas — só título, tipo, horário, local e profissional.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_EVENTS = 3000;

function notFound(): Response {
  return new Response("Calendário não encontrado.", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token: raw } = await params;
  const token = normalizeFeedToken(raw);
  if (!token) return notFound();

  try {
    const family = await prisma.family.findUnique({ where: { calendarToken: token }, select: { id: true } });
    if (!family) return notFound();

    const events = await prisma.event.findMany({
      where: {
        familyId: family.id,
        deletedAt: null,
        OR: [{ childId: null }, { child: { archivedAt: null } }],
      },
      select: {
        id: true,
        title: true,
        type: true,
        startsAt: true,
        durationMin: true,
        allDay: true,
        location: true,
        recurrence: true,
        recurrenceUntil: true,
        remindMin: true,
        updatedAt: true,
        child: { select: { name: true, nickname: true } },
        contact: { select: { name: true, kind: true } },
        attendance: { where: { status: { in: [...SKIPPED_STATUSES] } }, select: { occurrenceAt: true } },
      },
      orderBy: { startsAt: "asc" },
      take: MAX_EVENTS,
    });

    const items: IcsEvent[] = events.map((e) => ({
      id: e.id,
      title: e.title,
      type: e.type,
      startsAt: e.startsAt,
      durationMin: e.durationMin,
      allDay: e.allDay,
      location: e.location,
      recurrence: e.recurrence,
      recurrenceUntil: e.recurrenceUntil,
      remindMin: e.remindMin,
      updatedAt: e.updatedAt,
      childName: e.child ? childShortName(e.child) : null,
      contactName: e.contact?.name ?? null,
      contactKind: e.contact?.kind ?? null,
      skipped: e.attendance.map((a) => a.occurrenceAt),
    }));

    const origin = buildOrigin(req.headers.get("x-forwarded-proto"), req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
    const body = buildIcs(items, { now: new Date(), baseUrl: origin });

    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="caminho-azul.ics"',
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (e) {
    // Sem o token nem dados no log.
    console.error("Feed de calendário falhou:", e instanceof Error ? e.name : "erro");
    return new Response("Não foi possível gerar o calendário agora.", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
