import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser, hasDatabase } from "@/lib/auth";
import { sha256 } from "@/lib/crypto";
import { RELATIONS, labelOf } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { INVITE_PROBLEM_TEXT, ROLE_DETAILS, inviteRoleOf, inviteStatus, isPlausibleInviteToken, roleAs, roleLabel } from "@/lib/invites";
import { AuthShell } from "@/components/auth-shell";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { acceptInvite, signOutForInvite } from "@/actions/familia";

/*
 * Convite para a família (público, liberado no middleware). O token nunca é
 * gravado: buscamos pelo SHA-256 dele. Sem sessão, mostra o convite e leva
 * para criar conta/entrar voltando para cá; com sessão, aceita com um toque.
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Convite",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  // Não vaza o endereço secreto para outros sites.
  referrer: "no-referrer",
};

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

function Problem({ kind }: { kind: keyof typeof INVITE_PROBLEM_TEXT }) {
  const t = INVITE_PROBLEM_TEXT[kind];
  return (
    <AuthShell
      title={t.title}
      footer={
        <p>
          <Link href="/" className="link">
            Ir para o Caminho Azul
          </Link>
        </p>
      }
    >
      <div className="card p-5 text-center space-y-3">
        <div className="text-4xl" aria-hidden="true">
          ✉️
        </div>
        <p className="text-[0.95rem] text-muted">{t.text}</p>
      </div>
    </AuthShell>
  );
}

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  if (!hasDatabase()) redirect("/configurar");
  const { token } = await params;
  if (!isPlausibleInviteToken(token)) return <Problem kind="INVALIDO" />;

  const invite = await prisma.invite.findUnique({
    where: { tokenHash: sha256(token) },
    select: {
      role: true,
      relation: true,
      expiresAt: true,
      usedAt: true,
      revokedAt: true,
      family: { select: { id: true, name: true } },
      createdBy: { select: { name: true } },
    },
  });
  if (!invite) return <Problem kind="INVALIDO" />;

  const user = await getCurrentUser();
  const inviter = firstName(invite.createdBy.name);
  const family = invite.family;

  // Quem já participa (inclusive quem convidou, testando o link) não gasta o convite.
  if (user) {
    const membership = await prisma.membership.findUnique({
      where: { userId_familyId: { userId: user.id, familyId: family.id } },
      select: { role: true },
    });
    if (membership) {
      const isActive = user.activeFamilyId === family.id;
      return (
        <AuthShell title="Você já faz parte desta família" subtitle={`${family.name} · ${roleLabel(membership.role)}`}>
          <div className="card p-5 space-y-3">
            <p className="text-[0.95rem] text-muted">
              Este convite continua valendo para a pessoa que foi convidada. Você não precisa aceitar.
            </p>
            {isActive ? (
              <Link href="/" className="btn btn-lg w-full">
                Abrir o Caminho Azul
              </Link>
            ) : (
              <ActionForm action={acceptInvite} className="space-y-2">
                <input type="hidden" name="token" value={token} />
                <SubmitButton className="btn btn-lg w-full" pendingLabel="Abrindo…">
                  Abrir {family.name}
                </SubmitButton>
              </ActionForm>
            )}
            {!isActive && (
              <Link href="/" className="btn btn-ghost w-full">
                Continuar na família atual
              </Link>
            )}
          </div>
        </AuthShell>
      );
    }
  }

  const status = inviteStatus(invite, new Date());
  if (status !== "VALIDO") return <Problem kind={status} />;

  const role = inviteRoleOf(invite.role);
  const relation = invite.relation ? labelOf(RELATIONS, invite.relation, "") : "";
  const next = `/convite/${token}`;

  return (
    <AuthShell title={`${inviter} convidou você`} subtitle="para acompanhar o cuidado no Caminho Azul.">
      <div className="space-y-4">
        <div className="card p-5 space-y-4">
          <p className="text-[1.02rem] leading-relaxed">
            <strong>{inviter}</strong> convidou você para acompanhar a <strong>{family.name}</strong> como {roleAs(role)}.
          </p>
          <div className="rounded-2xl px-3.5 py-3 space-y-1" style={{ background: "var(--fill)" }}>
            <p className="font-semibold text-[0.92rem]">
              <span aria-hidden="true">{role === "EDITOR" ? "✏️ " : "👀 "}</span>
              {roleLabel(role)}
            </p>
            <p className="text-[0.85rem] text-muted">{ROLE_DETAILS[role]}</p>
            {relation && <p className="text-[0.85rem] text-muted">Você entra como: {relation}.</p>}
          </div>
          <p className="text-[0.8rem] text-muted">Este convite funciona até {formatDate(invite.expiresAt)}.</p>

          {user ? (
            <ActionForm action={acceptInvite} className="space-y-2">
              <input type="hidden" name="token" value={token} />
              <SubmitButton className="btn btn-lg w-full" pendingLabel="Entrando na família…">
                Aceitar convite
              </SubmitButton>
            </ActionForm>
          ) : (
            <div className="space-y-2">
              <Link href={`/registro?next=${encodeURIComponent(next)}`} className="btn btn-lg w-full">
                Criar conta
              </Link>
              <Link href={`/login?next=${encodeURIComponent(next)}`} className="btn btn-secondary btn-lg w-full">
                Já tenho conta
              </Link>
            </div>
          )}
        </div>

        {user ? (
          <div className="text-center text-[0.85rem] text-muted space-y-1">
            <p>
              Você vai entrar como <strong className="text-[var(--text)]">{user.name}</strong> ({user.email}).
            </p>
            <form action={signOutForInvite}>
              <input type="hidden" name="token" value={token} />
              <button type="submit" className="link min-h-[44px] px-2">
                Não é você? Entrar com outra conta
              </button>
            </form>
          </div>
        ) : (
          <p className="text-center text-[0.8rem] text-muted">
            Leva um minuto. Depois de entrar, você pode sair da família quando quiser.
          </p>
        )}
      </div>
    </AuthShell>
  );
}
