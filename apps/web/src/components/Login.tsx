import { type FormEvent, useState } from "react";

interface LoginProps {
  expired?: boolean;
  onLogin: (password: string) => Promise<void>;
}

export function Login({ expired = false, onLogin }: LoginProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password) {
      setError("Enter the operator password.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await onLogin(password);
    } catch {
      setError("Unable to sign in. The password was not accepted. Check it and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-shell">
      <section className="login-card" aria-labelledby="login-title">
        <div className="brand-mark" aria-hidden="true">
          HH
        </div>
        <p className="eyebrow">HostHunter Visualizer</p>
        <h1 id="login-title">Operator access</h1>
        <p className="muted">
          Sign in to inspect the active collection run. This console does not initiate collection.
        </p>
        {expired && (
          <div className="notice notice-warning" role="status">
            Your operator session expired. Sign in again to continue.
          </div>
        )}
        <form onSubmit={submit} noValidate>
          <label htmlFor="operator-password">Password</label>
          <input
            autoComplete="current-password"
            id="operator-password"
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            value={password}
          />
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <button className="button button-primary button-full" disabled={submitting} type="submit">
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}
