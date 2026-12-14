import { Loader2 } from "lucide-react";
import { useState } from "react";
import { request } from "../api";
import { LogoMark } from "./Illustrations";

export default function AuthPanel({ onToken }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("agricultor@demo.com");
  const [password, setPassword] = useState("AgroDemo123");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "register") {
        await request("/auth/registro", { method: "POST", body: JSON.stringify({ email, password }) });
      }
      const token = await request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      localStorage.setItem("agro-token", token.access_token);
      onToken(token.access_token);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-logo">
            <span className="auth-logo-icon">
              <LogoMark size={28} />
            </span>
            <strong>AgroInteligente</strong>
          </div>
          <h1>{mode === "login" ? "Inicia sesión" : "Crea tu cuenta"}</h1>
          <p className="auth-sub">
            {mode === "login" ? "Accede al panel de tus parcelas." : "Solo necesitas un correo y una contraseña."}
          </p>
          <form onSubmit={submit} className="auth-form">
            <div className="field">
              <label htmlFor="auth-email">Correo</label>
              <input
                id="auth-email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                type="email"
                autoComplete="email"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="auth-password">Contraseña</label>
              <input
                id="auth-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                minLength={8}
                aria-describedby="auth-password-help"
                required
              />
              <p className="field-help" id="auth-password-help">
                Mínimo 8 caracteres.
              </p>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
              {busy && <Loader2 size={16} className="spin" />}
              {busy ? "Procesando..." : mode === "login" ? "Entrar" : "Crear cuenta y entrar"}
            </button>
          </form>
          <div className="auth-switch">
            <span>{mode === "login" ? "¿Aún no tienes cuenta?" : "¿Ya estás registrado?"}</span>
            <button
              type="button"
              className="btn btn-link"
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError("");
              }}
            >
              {mode === "login" ? "Crear cuenta nueva" : "Ya tengo cuenta"}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
