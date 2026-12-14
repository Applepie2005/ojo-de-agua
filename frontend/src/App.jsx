import { Menu, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { request } from "./api";
import AuthPanel from "./components/AuthPanel";
import { HeaderFoliage, LogoMark } from "./components/Illustrations";
import ParcelForm from "./components/ParcelForm";
import Sidebar from "./components/Sidebar";
import { ConfirmDialog, RiskBadge, Sheet, Skeleton, Toasts } from "./components/ui";
import { useParcelData, useToasts } from "./hooks/useParcelData";
import ParcelsView from "./views/ParcelsView";
import Workspace from "./views/Workspace";

function PageSkeleton() {
  return (
    <div className="workspace" aria-busy="true" aria-label="Cargando panel">
      <div className="page-skeleton">
        <Skeleton height={12} width={140} />
        <Skeleton height={40} width="40%" />
        <Skeleton height={14} width="30%" />
      </div>
      <div className="metric-grid">
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} height={150} radius={18} />
        ))}
      </div>
      <Skeleton height={220} radius={22} />
    </div>
  );
}

function Onboarding({ catalog, token, onSaved }) {
  return (
    <div className="workspace">
      <header className="page-header page-header-simple">
        <HeaderFoliage />
        <div className="page-header-main">
          <p className="eyebrow">Primeros pasos</p>
          <div className="title-row">
            <h1>Registra tu primera parcela</h1>
          </div>
          <p className="page-lead">
            Con la ubicación, el cultivo y el tipo de suelo calcularemos el balance hídrico y te daremos recomendaciones
            de riego.
          </p>
        </div>
      </header>
      <section className="card onboarding-card">
        <ParcelForm catalog={catalog} token={token} onSaved={onSaved} />
      </section>
    </div>
  );
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("agro-token"));
  const [user, setUser] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [parcels, setParcels] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [appLoading, setAppLoading] = useState(Boolean(token));
  const [view, setView] = useState("resumen");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [formTarget, setFormTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const { toasts, notify, dismiss } = useToasts();

  const selectedParcel = useMemo(
    () => parcels.find((parcel) => parcel.id === selectedId) || parcels[0],
    [parcels, selectedId],
  );
  const data = useParcelData(token, selectedParcel, notify);
  const pendingAlerts = data.alerts.filter((alert) => !alert.seen).length;
  const latestRisk = data.balance[data.balance.length - 1]?.risk_level;

  async function loadApp() {
    if (!token) return;
    const [me, catalogData, parcelData] = await Promise.all([
      request("/auth/me", { token }),
      request("/catalogo"),
      request("/parcelas", { token }),
    ]);
    setUser(me);
    setCatalog(catalogData);
    setParcels(parcelData);
    if (parcelData.length && !selectedId) setSelectedId(parcelData[0].id);
  }

  useEffect(() => {
    if (!token) return;
    setAppLoading(true);
    loadApp()
      .catch((err) => {
        notify("error", err.message);
        if (err.message.includes("Credenciales")) {
          localStorage.removeItem("agro-token");
          setToken(null);
        }
      })
      .finally(() => setAppLoading(false));
  }, [token]);

  function logout() {
    localStorage.removeItem("agro-token");
    setToken(null);
    setUser(null);
    setParcels([]);
    setSelectedId(null);
    setView("resumen");
  }

  function navigate(nextView) {
    setView(nextView);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function selectParcel(id) {
    setSelectedId(id);
    if (view === "parcelas") setView("resumen");
    setDrawerOpen(false);
  }

  async function handleSaved(saved, editing) {
    setFormTarget(null);
    try {
      await loadApp();
    } catch (err) {
      notify("error", err.message);
    }
    if (saved?.id) setSelectedId(saved.id);
    if (!editing) setView("resumen");
    notify("success", editing ? "Parcela actualizada correctamente." : `Parcela "${saved.name}" registrada. Ahora actualiza el pronóstico.`);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await request(`/parcelas/${deleteTarget.id}`, { token, method: "DELETE" });
      if (deleteTarget.id === selectedParcel?.id) setSelectedId(null);
      await loadApp();
      notify("success", `Parcela "${deleteTarget.name}" eliminada.`);
      setDeleteTarget(null);
    } catch (err) {
      notify("error", err.message);
    } finally {
      setDeleting(false);
    }
  }

  if (!token) return <AuthPanel onToken={setToken} />;

  const editingParcel = formTarget?.parcel || null;

  let content;
  if (appLoading) content = <PageSkeleton />;
  else if (view === "parcelas")
    content = (
      <ParcelsView
        parcels={parcels}
        selectedId={selectedParcel?.id}
        onOpen={(id) => {
          setSelectedId(id);
          setView("resumen");
        }}
        onEdit={(parcel) => setFormTarget({ parcel })}
        onDelete={setDeleteTarget}
        onNew={() => setFormTarget({})}
      />
    );
  else if (!selectedParcel) content = <Onboarding catalog={catalog} token={token} onSaved={(saved) => handleSaved(saved, false)} />;
  else
    content = (
      <Workspace
        parcel={selectedParcel}
        view={view}
        data={data}
        catalog={catalog}
        onNavigate={navigate}
        onEdit={() => setFormTarget({ parcel: selectedParcel })}
      />
    );

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Saltar al contenido
      </a>
      <Sidebar
        view={view}
        onNavigate={navigate}
        parcels={parcels}
        selectedParcel={selectedParcel}
        onSelectParcel={selectParcel}
        onNewParcel={() => {
          setDrawerOpen(false);
          setFormTarget({});
        }}
        user={user}
        onLogout={logout}
        pendingAlerts={pendingAlerts}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
      <div className="main-col">
        <header className="topbar">
          <button type="button" className="icon-btn" onClick={() => setDrawerOpen(true)} aria-label="Abrir menú">
            <Menu size={20} />
          </button>
          <span className="topbar-brand">
            <LogoMark size={22} />
            AgroInteligente
          </span>
          {selectedParcel && latestRisk ? <RiskBadge level={latestRisk} size="sm" prefix={false} /> : <span />}
        </header>
        <main id="main" className="main">
          {content}
        </main>
      </div>

      <Sheet
        open={Boolean(formTarget)}
        onClose={() => setFormTarget(null)}
        title={editingParcel ? "Editar parcela" : "Nueva parcela"}
        description={
          editingParcel
            ? "Actualiza la etapa del cultivo u otros datos. Luego actualiza el pronóstico para recalcular el balance."
            : "Completa los datos básicos para empezar a monitorear tu cultivo."
        }
      >
        {formTarget && (
          <ParcelForm
            key={editingParcel?.id || "new"}
            catalog={catalog}
            token={token}
            parcel={editingParcel}
            onSaved={(saved) => handleSaved(saved, Boolean(editingParcel))}
            onCancel={() => setFormTarget(null)}
          />
        )}
        {editingParcel && (
          <div className="danger-zone">
            <div>
              <strong>Eliminar parcela</strong>
              <small>Borra la parcela y todo su historial de clima y análisis.</small>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm danger-text"
              onClick={() => {
                setFormTarget(null);
                setDeleteTarget(editingParcel);
              }}
            >
              <Trash2 size={15} />
              Eliminar
            </button>
          </div>
        )}
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar parcela"
        confirmLabel="Eliminar parcela"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
        busy={deleting}
      >
        Se eliminarán <strong>{deleteTarget?.name}</strong> y todos sus datos de clima, balance, recomendaciones y alertas.
        Esta acción no se puede deshacer.
      </ConfirmDialog>

      <Toasts toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
