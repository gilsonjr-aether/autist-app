/** Campo do código de 6 números do aplicativo autenticador. */
export function CodeField({ id = "code", label = "Código de 6 números do aplicativo" }: { id?: string; label?: string }) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name="code"
        className="input num text-center text-xl font-semibold tracking-[0.35em]"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        maxLength={7}
        placeholder="000000"
        required
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="text-[0.78rem] text-muted mt-1 ml-0.5">
        O código muda a cada 30 segundos. Digite o que aparece agora.
      </p>
    </div>
  );
}
