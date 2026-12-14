import { ArrowRight, CalendarDays, Leaf, MapPin, MapPinned, Mountain, Pencil, Plus, Trash2 } from "lucide-react";
import { HeaderFoliage } from "../components/Illustrations";
import { EmptyState } from "../components/ui";
import { CROP_LABELS, STAGE_LABELS, formatDateTime, formatNumber, labelFrom, soilLabel } from "../lib/agro";

export default function ParcelsView({ parcels, selectedId, onOpen, onEdit, onDelete, onNew }) {
  return (
    <div className="workspace">
      <header className="page-header page-header-simple">
        <HeaderFoliage />
        <div className="page-header-main">
          <nav className="breadcrumb" aria-label="Ruta de navegación">
            <span>Panel</span>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Mis parcelas</span>
          </nav>
          <div className="title-row">
            <h1>Mis parcelas</h1>
          </div>
          <p className="page-lead">
            {parcels.length
              ? `${parcels.length} parcela${parcels.length > 1 ? "s" : ""} registrada${parcels.length > 1 ? "s" : ""}. Selecciona una para ver su estado hídrico.`
              : "Registra tu primera parcela para empezar a monitorear el agua de tu cultivo."}
          </p>
        </div>
        <div className="page-header-side">
          <button type="button" className="btn btn-primary" onClick={onNew}>
            <Plus size={16} />
            Nueva parcela
          </button>
        </div>
      </header>

      {!parcels.length ? (
        <section className="card">
          <EmptyState
            icon={MapPinned}
            title="Aún no hay parcelas registradas"
            action={
              <button type="button" className="btn btn-primary" onClick={onNew}>
                <Plus size={16} />
                Registrar parcela
              </button>
            }
          >
            Solo necesitas el nombre, la ubicación, el cultivo y el tipo de suelo.
          </EmptyState>
        </section>
      ) : (
        <div className="parcel-grid">
          {parcels.map((parcel) => (
            <article key={parcel.id} className={`parcel-card ${parcel.id === selectedId ? "is-active" : ""}`}>
              <div className="parcel-card-head">
                <span className="parcel-card-icon">
                  <Leaf size={20} />
                </span>
                {parcel.id === selectedId && <span className="active-tag">Activa</span>}
              </div>
              <h3>{parcel.name}</h3>
              <ul className="parcel-card-meta">
                <li>
                  <Leaf size={14} />
                  {labelFrom(CROP_LABELS, parcel.crop)} · {labelFrom(STAGE_LABELS, parcel.stage)}
                </li>
                <li>
                  <Mountain size={14} />
                  {soilLabel(parcel.texture)}
                </li>
                <li>
                  <MapPin size={14} />
                  {formatNumber(parcel.latitude, 4)}, {formatNumber(parcel.longitude, 4)}
                </li>
                <li>
                  <CalendarDays size={14} />
                  Registrada el {formatDateTime(parcel.created_at)}
                </li>
              </ul>
              <div className="parcel-card-actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpen(parcel.id)}>
                  Ver panel <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onEdit(parcel)}
                  aria-label={`Editar ${parcel.name}`}
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn-danger"
                  onClick={() => onDelete(parcel)}
                  aria-label={`Eliminar ${parcel.name}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))}
          <button type="button" className="parcel-card parcel-card-new" onClick={onNew}>
            <Plus size={22} />
            <strong>Agregar parcela</strong>
            <small>Registra otro lote de cultivo</small>
          </button>
        </div>
      )}
    </div>
  );
}
