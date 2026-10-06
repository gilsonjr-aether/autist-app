/** Moldura das telas públicas (login, cadastro, recuperação). */
export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <span
            className="mx-auto mb-5 w-16 h-16 rounded-[18px] flex items-center justify-center text-[2rem]"
            style={{ background: "var(--accent)", color: "var(--on-accent)" }}
            aria-hidden="true"
          >
            💙
          </span>
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="text-muted mt-1.5">{subtitle}</p>}
        </div>
        {children}
        {footer && <div className="text-center text-muted mt-5 space-y-2">{footer}</div>}
      </div>
    </div>
  );
}
