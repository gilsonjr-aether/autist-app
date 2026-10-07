import Link from "next/link";
import { Icon } from "@/components/icons";
import { ATTENDANCE, EVENT_TYPES, labelOf, optionOf } from "@/lib/constants";
import { formatTime } from "@/lib/dates";

export type RowEvent = {
  id: string;
  title: string;
  type: string;
  allDay: boolean;
  location: string | null;
  contact: { name: string } | null;
  child: { name: string; nickname: string | null; emoji: string; color: string } | null;
};

/** Emoji do tipo num círculo com a cor do tipo. */
export function TypeAvatar({ type, size = 36 }: { type: string; size?: number }) {
  const opt = optionOf(EVENT_TYPES, type);
  const color = opt?.color ?? "#75736b";
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: `${color}22`, boxShadow: `inset 0 0 0 1.5px ${color}55` }}
      aria-hidden="true"
    >
      {opt?.emoji ?? "📌"}
    </span>
  );
}

/** Etiqueta de quem é o compromisso: a criança ou a família toda. */
export function ChildTag({ child }: { child: RowEvent["child"] }) {
  if (!child) return <span className="chip">👨‍👩‍👧 Família</span>;
  return (
    <span className="chip" style={{ background: `${child.color}1f`, color: "var(--text)" }}>
      <span aria-hidden="true">{child.emoji}</span> {child.nickname || child.name.split(" ")[0]}
    </span>
  );
}

/** Etiqueta do que aconteceu (presença) numa data. */
export function AttendanceTag({ status }: { status: string }) {
  const opt = optionOf(ATTENDANCE, status);
  if (!opt) return null;
  const tone = status === "REALIZADA" ? "chip-pos" : status === "FALTA" ? "chip-warn" : "";
  return (
    <span className={`chip ${tone}`}>
      <span aria-hidden="true">{opt.emoji}</span> {opt.label}
    </span>
  );
}

/** Uma ocorrência na lista da agenda: hora, tipo, título, local, profissional e criança. */
export function OccurrenceRow({
  event,
  start,
  end,
  status,
  past,
  askHowItWent,
}: {
  event: RowEvent;
  start: Date;
  end: Date;
  status?: string;
  past?: boolean;
  askHowItWent?: boolean;
}) {
  const skipped = status === "CANCELADA" || status === "REMARCADA";
  const details = [labelOf(EVENT_TYPES, event.type, "Compromisso"), event.location, event.contact?.name].filter(Boolean).join(" · ");
  const when = event.allDay ? "dia todo" : `das ${formatTime(start)} às ${formatTime(end)}`;
  const who = event.child ? `para ${event.child.nickname || event.child.name.split(" ")[0]}` : "para toda a família";
  const spoken = [event.title, when, details, who, status ? labelOf(ATTENDANCE, status) : askHowItWent ? "falta anotar como foi" : ""]
    .filter(Boolean)
    .join(", ");
  return (
    <Link href={`/agenda/${event.id}`} className={`row !items-start ${past ? "opacity-75" : ""}`} aria-label={spoken}>
      <span className="w-12 shrink-0 pt-1.5 num leading-tight" aria-hidden="true">
        {event.allDay ? (
          <span className="text-[0.8rem] font-semibold">Dia todo</span>
        ) : (
          <>
            <span className="block text-[0.95rem] font-semibold">{formatTime(start)}</span>
            <span className="block text-[0.75rem] text-muted">{formatTime(end)}</span>
          </>
        )}
      </span>
      <TypeAvatar type={event.type} />
      <span className="flex-1 min-w-0" aria-hidden="true">
        <span className={`block font-medium truncate ${skipped ? "line-through text-muted" : ""}`}>{event.title}</span>
        {details && <span className="block text-[0.8rem] text-muted truncate">{details}</span>}
        <span className="flex flex-wrap gap-1 mt-1.5">
          <ChildTag child={event.child} />
          {status && <AttendanceTag status={status} />}
          {!status && askHowItWent && <span className="chip chip-warn">Como foi?</span>}
        </span>
      </span>
      <Icon name="chevronRight" size={16} stroke={2.2} className="chev self-center" />
    </Link>
  );
}
