import {
  ChevronsUpDown,
  CloudSun,
  Droplets,
  History,
  House,
  Lightbulb,
  LogOut,
  MapPinned,
  Plus,
  Settings,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CROP_LABELS, labelFrom, soilLabel } from "../lib/agro";
import { LogoMark, SidebarField } from "./Illustrations";

export const NAV_ITEMS = [
  { key: "resumen", label: "Resumen", icon: House },
  { key: "parcelas", label: "Mis parcelas", icon: MapPinned },
  { key: "clima", label: "Clima", icon: CloudSun },
  { key: "balance", label: "Balance hídrico", icon: Droplets },
  { key: "recomendaciones", label: "Recomendaciones", icon: Lightbulb },
  { key: "historial", label: "Historial", icon: History },
];

function useOutsideClose(open, setOpen) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    function onPointer(event) {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    }
    function onKey(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return ref;
}

function ParcelSwitcher({ parcels, selectedParcel, onSelect }) {
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, setOpen);
  if (!selectedParcel) return null;

  return (
    <div className="parcel-switcher" ref={ref}>
      <button
        type="button"
        className="parcel-switcher-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="parcel-switcher-text">
          <small>Parcela activa</small>
          <strong>{selectedParcel.name}</strong>
        </span>
        <ChevronsUpDown size={16} />
      </button>
      {open && (
        <ul className="parcel-switcher-menu" role="listbox" aria-label="Cambiar de parcela">
          {parcels.map((parcel) => (
            <li key={parcel.id} role="option" aria-selected={parcel.id === selectedParcel.id}>
              <button
                type="button"
                className={parcel.id === selectedParcel.id ? "active" : ""}
                onClick={() => {
                  onSelect(parcel.id);
                  setOpen(false);
                }}
              >
                <strong>{parcel.name}</strong>
                <small>
                  {labelFrom(CROP_LABELS, parcel.crop)} · {soilLabel(parcel.texture)}
                </small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ProfileMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, setOpen);
  const email = user?.email || "";
  const initials = email ? email.slice(0, 2).toUpperCase() : "AG";

  return (
    <div className="profile" ref={ref}>
      <span className="avatar" aria-hidden="true">
        {initials}
      </span>
      <span className="profile-text">
        <strong>Agricultor</strong>
        <small title={email}>{email || "Cargando..."}</small>
      </span>
      <button
        type="button"
        className="icon-btn icon-btn-dark"
        aria-label="Configuración de la cuenta"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <Settings size={17} />
      </button>
      {open && (
        <div className="profile-menu" role="menu">
          <p>
            Sesión iniciada como
            <strong>{email}</strong>
          </p>
          <button type="button" role="menuitem" onClick={onLogout}>
            <LogOut size={16} />
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}

export default function Sidebar({
  view,
  onNavigate,
  parcels,
  selectedParcel,
  onSelectParcel,
  onNewParcel,
  user,
  onLogout,
  pendingAlerts,
  open,
  onClose,
}) {
  return (
    <>
      <div className={`drawer-backdrop ${open ? "is-open" : ""}`} onClick={onClose} aria-hidden="true" />
      <aside className={`sidebar ${open ? "is-open" : ""}`} aria-label="Navegación principal">
        <div className="sidebar-top">
          <div className="brand">
            <span className="brand-icon">
              <LogoMark size={28} />
            </span>
            <span className="brand-text">
              <strong>AgroInteligente</strong>
              <small>Panel de agricultura</small>
            </span>
            <button type="button" className="icon-btn icon-btn-dark sidebar-close" onClick={onClose} aria-label="Cerrar menú">
              <X size={18} />
            </button>
          </div>

          <ParcelSwitcher parcels={parcels} selectedParcel={selectedParcel} onSelect={onSelectParcel} />

          <nav className="nav">
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                className={`nav-item ${view === key ? "active" : ""}`}
                aria-current={view === key ? "page" : undefined}
                onClick={() => onNavigate(key)}
              >
                <Icon size={18} />
                <span>{label}</span>
                {key === "recomendaciones" && pendingAlerts > 0 && (
                  <span className="nav-badge" aria-label={`${pendingAlerts} alertas pendientes`}>
                    {pendingAlerts}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <div className="sidebar-divider" />

          <button type="button" className="btn btn-primary btn-block" onClick={onNewParcel}>
            <Plus size={18} />
            Nueva parcela
          </button>
        </div>

        <SidebarField />

        <ProfileMenu user={user} onLogout={onLogout} />
      </aside>
    </>
  );
}
