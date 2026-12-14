import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { riskMeta } from "../lib/agro";

export function InfoTip({ text, label = "Más información" }) {
  const id = useId();
  return (
    <span className="infotip">
      <button type="button" className="infotip-trigger" aria-label={label} aria-describedby={id}>
        <Info size={14} />
      </button>
      <span role="tooltip" id={id} className="infotip-bubble">
        {text}
      </span>
    </span>
  );
}

export function RiskBadge({ level, size = "md", prefix = true }) {
  const meta = riskMeta(level);
  return (
    <span className={`badge badge-${meta.tone} badge-${size}`}>
      <span className="badge-dot" aria-hidden="true" />
      {prefix ? meta.label : meta.short}
    </span>
  );
}

export function Skeleton({ height = 16, width = "100%", radius, className = "" }) {
  return <span className={`skeleton ${className}`} style={{ height, width, borderRadius: radius }} aria-hidden="true" />;
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="empty-state">
      {Icon && (
        <span className="empty-icon">
          <Icon size={26} />
        </span>
      )}
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Segmented({ value, onChange, options, label }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          className={value === option.value ? "active" : ""}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Toasts({ toasts, onDismiss }) {
  return (
    <div className="toast-region" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.type}`} role={toast.type === "error" ? "alert" : "status"}>
          {toast.type === "error" ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          <p>{toast.text}</p>
          <button type="button" className="icon-btn" onClick={() => onDismiss(toast.id)} aria-label="Cerrar mensaje">
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Sheet({ open, onClose, title, description, children, size = "md" }) {
  const panelRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const focusable = panelRef.current?.querySelector("input, select, button:not(.sheet-close), textarea");
    (focusable || panelRef.current)?.focus();
    function onKey(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    document.body.classList.add("no-scroll");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("no-scroll");
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="sheet-layer">
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <section
        ref={panelRef}
        className={`sheet sheet-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className="sheet-header">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button type="button" className="icon-btn sheet-close" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </section>
    </div>
  );
}

export function ConfirmDialog({ open, title, children, confirmLabel, onConfirm, onCancel, busy }) {
  return (
    <Sheet open={open} onClose={onCancel} title={title} size="sm">
      <p className="confirm-text">{children}</p>
      <div className="sheet-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
          {busy ? "Eliminando..." : confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
