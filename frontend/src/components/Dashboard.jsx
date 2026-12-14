import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  CloudRain,
  CloudSun,
  Droplets,
  Leaf,
  Loader2,
  MapPin,
  Minus,
  Mountain,
  Pencil,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Sun,
  XCircle,
} from "lucide-react";
import {
  CROP_LABELS,
  RUN_STATUS_LABELS,
  STAGE_LABELS,
  STEP_STATUS_LABELS,
  WORKFLOW_STEP_LABELS,
  cleanRecommendation,
  formatDateTime,
  formatDay,
  formatLong,
  formatNumber,
  labelFrom,
  nextReview,
  relativeDay,
  reserveTone,
  riskMeta,
  soilLabel,
  sortWorkflowSteps,
} from "../lib/agro";
import { FieldRows, HeaderFoliage, HeroSprout } from "./Illustrations";
import { EmptyState, InfoTip, RiskBadge, Skeleton } from "./ui";

export function ParcelHeader({ parcel, viewLabel, riskLevel, busy, hasBalance, onUpdate, onAnalyze, onEdit }) {
  return (
    <header className="page-header">
      <HeaderFoliage />
      <div className="page-header-main">
        <nav className="breadcrumb" aria-label="Ruta de navegación">
          <span>Panel</span>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{viewLabel}</span>
        </nav>
        <div className="title-row">
          <h1>{parcel.name}</h1>
          <button type="button" className="icon-btn title-edit" onClick={onEdit} aria-label="Editar parcela">
            <Pencil size={15} />
          </button>
        </div>
        <ul className="meta-chips" aria-label="Características de la parcela">
          <li>
            <Sprout size={14} />
            {labelFrom(CROP_LABELS, parcel.crop)}
          </li>
          <li>
            <Leaf size={14} />
            {labelFrom(STAGE_LABELS, parcel.stage)}
          </li>
          <li>
            <Mountain size={14} />
            {soilLabel(parcel.texture)}
          </li>
          <li className="meta-coords">
            <MapPin size={14} />
            {formatNumber(parcel.latitude, 4)}, {formatNumber(parcel.longitude, 4)}
          </li>
        </ul>
      </div>
      <div className="page-header-side">
        <div className="status-line">
          <span>Estado de la parcela</span>
          <RiskBadge level={riskLevel} />
        </div>
        <div className="page-header-actions">
          <button type="button" className="btn btn-secondary" onClick={onUpdate} disabled={Boolean(busy)}>
            {busy === "climate" ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
            Actualizar pronóstico
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onAnalyze}
            disabled={Boolean(busy) || !hasBalance}
            title={hasBalance ? undefined : "Primero actualiza el pronóstico"}
          >
            {busy === "analysis" ? <Loader2 size={16} className="spin" /> : <ScanSearch size={16} />}
            Analizar parcela
          </button>
        </div>
      </div>
    </header>
  );
}

function MetricHead({ icon: Icon, label, tip }) {
  return (
    <div className="metric-head">
      <span className="metric-icon">
        <Icon size={20} />
      </span>
      <span className="metric-label">
        {label}
        {tip && <InfoTip text={tip} label={`Qué significa ${label}`} />}
      </span>
    </div>
  );
}

export function MetricCards({ latest, previous, capacity, loading }) {
  if (loading) {
    return (
      <div className="metric-grid">
        {[0, 1, 2].map((key) => (
          <article key={key} className="metric">
            <Skeleton height={40} width={40} radius={12} />
            <Skeleton height={32} width="45%" />
            <Skeleton height={10} />
          </article>
        ))}
      </div>
    );
  }

  const level = latest?.risk_level;
  const risk = riskMeta(level);
  const RiskIcon = level === "alto" ? ShieldAlert : level === "medio" ? AlertTriangle : ShieldCheck;
  const reserve = latest?.reserve_percent;
  const reserveState = reserveTone(reserve);
  const delta = latest && previous ? reserve - previous.reserve_percent : null;
  const dryDays = latest?.consecutive_dry_forecast_days;
  const dryTone = dryDays == null ? "neutral" : dryDays >= 5 ? "warn" : "ok";

  return (
    <div className="metric-grid">
      <article className={`metric tone-${risk.tone}`}>
        <MetricHead
          icon={RiskIcon}
          label="Riesgo agrícola"
          tip="Alto: reserva menor a 30%, o menor a 50% con 5 o más días secos previstos. Medio: reserva menor a 50%. Bajo: reserva de 50% o más."
        />
        <strong className="metric-value">{latest ? risk.short : "Sin datos"}</strong>
        <div className="risk-meter" aria-hidden="true">
          {["bajo", "medio", "alto"].map((item) => (
            <span key={item} className={`risk-meter-${item} ${item === level ? "on" : ""}`} />
          ))}
        </div>
        <p className="metric-foot">{latest ? "Según la reserva estimada y los días secos" : "Actualiza el pronóstico para calcularlo"}</p>
      </article>

      <article className={`metric tone-${reserveState}`}>
        <MetricHead
          icon={Droplets}
          label="Reserva hídrica"
          tip="Agua disponible estimada en el suelo para el cultivo. Se calcula con la lluvia, la ET₀ y el coeficiente del cultivo (Kc) según su etapa."
        />
        <div className="metric-value-row">
          <strong className="metric-value">{latest ? `${formatNumber(reserve)}%` : "--"}</strong>
          {delta != null && (
            <span className={`delta ${delta > 0.05 ? "up" : delta < -0.05 ? "down" : "flat"}`}>
              {delta > 0.05 ? <ArrowUpRight size={14} /> : delta < -0.05 ? <ArrowDownRight size={14} /> : <Minus size={14} />}
              {delta > 0 ? "+" : ""}
              {formatNumber(delta)} pts
            </span>
          )}
        </div>
        <div
          className="progress"
          role="progressbar"
          aria-label="Reserva hídrica estimada"
          aria-valuenow={reserve ?? 0}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span style={{ width: `${Math.min(Math.max(reserve ?? 0, 0), 100)}%` }} />
        </div>
        <p className="metric-foot">
          {latest
            ? `${formatNumber(latest.reserve_mm)} de ${formatNumber(capacity)} mm · ${latest.forecast ? "proyección al" : "al"} ${formatDay(latest.date)}`
            : "Sin balance calculado"}
        </p>
      </article>

      <article className={`metric tone-${dryTone}`}>
        <MetricHead
          icon={Sun}
          label="Días secos previstos"
          tip="Días consecutivos desde hoy con lluvia pronosticada menor a 1 mm."
        />
        <strong className="metric-value">{dryDays ?? "--"}</strong>
        <div className="day-dots" aria-hidden="true">
          {Array.from({ length: 7 }, (_, index) => (
            <span key={index} className={dryDays != null && index < dryDays ? "on" : ""} />
          ))}
        </div>
        <p className="metric-foot">
          {dryDays == null
            ? "Sin pronóstico disponible"
            : dryDays === 0
              ? "Se espera lluvia desde hoy"
              : dryDays >= 5
                ? "Periodo seco prolongado"
                : "Días seguidos sin lluvia significativa"}
        </p>
      </article>
    </div>
  );
}

function AnalysisProgress({ run }) {
  const steps = sortWorkflowSteps(run?.steps || []);
  return (
    <div className="analysis-progress" role="status" aria-live="polite">
      <p className="analysis-progress-title">
        <Loader2 size={16} className="spin" />
        Los agentes están analizando tu parcela
      </p>
      {!steps.length && <p className="analysis-progress-empty">Enviando la solicitud al workflow de n8n…</p>}
      <ol>
        {steps.map((step) => (
          <li key={step.id} className={`progress-step step-${step.status}`}>
            {step.status === "ok" ? (
              <CheckCircle2 size={15} />
            ) : step.status === "running" ? (
              <Loader2 size={15} className="spin" />
            ) : step.status === "error" ? (
              <XCircle size={15} />
            ) : (
              <Circle size={15} />
            )}
            {WORKFLOW_STEP_LABELS[step.step_key] || step.step_key}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function RecommendationHero({ recommendation, latestBalance, records, today, busy, run, loading, onAnalyze, onUpdate }) {
  if (loading) {
    return (
      <section className="hero hero-loading" aria-busy="true">
        <Skeleton height={14} width={180} className="on-dark" />
        <Skeleton height={38} width="55%" className="on-dark" />
        <Skeleton height={14} width="80%" className="on-dark" />
      </section>
    );
  }

  const hasBalance = Boolean(latestBalance);
  const level = recommendation?.risk_level || latestBalance?.risk_level;
  const meta = riskMeta(level);
  const review = nextReview(records, today);
  const explanation = recommendation ? cleanRecommendation(recommendation.recommendation_text) : meta.summary;
  const analyzing = busy === "analysis";

  if (!hasBalance && !recommendation) {
    return (
      <section className="hero tone-neutral">
        <div className="hero-main">
          <span className="hero-icon">
            <CloudSun size={28} />
          </span>
          <div className="hero-copy">
            <p className="hero-eyebrow">Recomendación agronómica</p>
            <h2>Comencemos con el clima de tu parcela</h2>
            <p className="hero-text">
              Descargamos el clima real de los últimos 7 días y el pronóstico de los próximos 7 para estimar cuánta agua
              tiene tu cultivo.
            </p>
            <button type="button" className="btn btn-light" onClick={onUpdate} disabled={Boolean(busy)}>
              {busy === "climate" ? <Loader2 size={16} className="spin" /> : <CloudRain size={16} />}
              Obtener datos del clima
            </button>
          </div>
        </div>
        <HeroSprout />
      </section>
    );
  }

  return (
    <section className={`hero tone-${meta.tone}`} aria-labelledby="hero-title">
      <div className="hero-main">
        <span className="hero-icon">
          <Sprout size={28} />
        </span>
        <div className="hero-copy">
          <div className="hero-eyebrow-row">
            <p className="hero-eyebrow">Recomendación agronómica</p>
            <RiskBadge level={level} size="sm" />
          </div>
          <h2 id="hero-title">{meta.headline}</h2>
          <p className="hero-text">{explanation}</p>
          {recommendation ? (
            <div className="hero-meta">
              <span>
                Generada el {formatDay(recommendation.analysis_date)} · agentes {recommendation.source}
              </span>
              {(recommendation.climate_summary || recommendation.risk_summary) && (
                <details className="hero-details">
                  <summary>
                    Ver análisis de los agentes <ChevronDown size={14} />
                  </summary>
                  {recommendation.climate_summary && (
                    <p>
                      <strong>Clima:</strong> {recommendation.climate_summary}
                    </p>
                  )}
                  {recommendation.risk_summary && (
                    <p>
                      <strong>Riesgo:</strong> {recommendation.risk_summary}
                    </p>
                  )}
                </details>
              )}
            </div>
          ) : (
            <div className="hero-meta">
              <span>Recomendación preliminar basada en el balance hídrico calculado.</span>
              <button type="button" className="btn btn-light btn-sm" onClick={onAnalyze} disabled={Boolean(busy)}>
                <Sprout size={15} />
                Generar recomendación con IA
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="hero-side">
        {analyzing ? (
          <AnalysisProgress run={run} />
        ) : (
          <>
            <p className="hero-side-title">¿Qué deberías hacer?</p>
            <ul className="hero-actions">
              {meta.actions.map((action) => (
                <li key={action}>
                  <span className="check">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  {action}
                </li>
              ))}
            </ul>
            {review && (
              <div className={`next-review ${review.urgent ? "is-urgent" : ""}`}>
                <CalendarClock size={18} />
                <div>
                  <span>Próxima revisión sugerida</span>
                  <strong>{relativeDay(review.date, today)}</strong>
                  <small>{review.reason}</small>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      <HeroSprout />
    </section>
  );
}

export function AlertStrip({ alerts, onSeen }) {
  if (!alerts.length) return null;
  const [first, ...rest] = alerts;
  const tone = riskMeta(first.risk_level).tone;
  return (
    <div className={`alert-strip tone-${tone}`} role="alert">
      <BellRing size={18} />
      <p>
        <strong>{first.message}</strong>
        <small>
          {formatLong(first.date)}
          {rest.length > 0 && ` · ${rest.length} alerta${rest.length > 1 ? "s" : ""} más`}
        </small>
      </p>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSeen(first.id)}>
        Marcar como vista
      </button>
    </div>
  );
}

export function ConditionsBanner({ level }) {
  const meta = riskMeta(level);
  const Icon = meta.tone === "ok" ? Sprout : meta.tone === "neutral" ? CloudSun : AlertTriangle;
  return (
    <section className={`conditions tone-${meta.tone}`}>
      <span className="conditions-icon">
        <Icon size={22} />
      </span>
      <div>
        <h3>{meta.banner.title}</h3>
        <p>{meta.banner.text}</p>
      </div>
      <FieldRows />
    </section>
  );
}

const COLUMN_SETS = {
  compact: ["date", "rain", "et0", "reserve", "risk"],
  balance: ["date", "type", "rain", "et0", "etc", "reserveMm", "reserve", "risk"],
  climate: ["date", "type", "rain", "et0", "tmin", "tmax", "humidity"],
};

const COLUMNS = {
  date: { label: "Fecha" },
  type: { label: "Tipo" },
  rain: { label: "Lluvia", numeric: true },
  et0: { label: "ET₀", numeric: true, tip: "Evapotranspiración de referencia: agua que pierde un cultivo de referencia por evaporación y transpiración." },
  etc: { label: "Consumo (ETc)", numeric: true, tip: "Agua que consume tu cultivo: ET₀ multiplicada por el coeficiente del cultivo (Kc)." },
  reserveMm: { label: "Agua (mm)", numeric: true },
  reserve: { label: "Reserva", numeric: true },
  risk: { label: "Riesgo" },
  tmin: { label: "T. mín", numeric: true },
  tmax: { label: "T. máx", numeric: true },
  humidity: { label: "Humedad", numeric: true },
};

function cell(key, row, today) {
  const weather = row.weather;
  switch (key) {
    case "date":
      return (
        <span className="cell-date">
          {formatDay(row.date)}
          {row.date === today && <em className="today-tag">Hoy</em>}
        </span>
      );
    case "type":
      return <span className={row.forecast ? "pill-forecast" : "pill-history"}>{row.forecast ? "Pronóstico" : "Histórico"}</span>;
    case "rain":
      return weather ? `${formatNumber(weather.precipitation_mm)} mm` : "--";
    case "et0":
      return weather ? `${formatNumber(weather.et0_mm, 2)} mm` : "--";
    case "etc":
      return `${formatNumber(row.crop_water_use_mm, 2)} mm`;
    case "reserveMm":
      return `${formatNumber(row.reserve_mm)} mm`;
    case "reserve":
      return (
        <span className={`cell-reserve tone-${reserveTone(row.reserve_percent)}`}>
          <span className="mini-bar" aria-hidden="true">
            <span style={{ width: `${Math.min(Math.max(row.reserve_percent, 0), 100)}%` }} />
          </span>
          {formatNumber(row.reserve_percent)}%
        </span>
      );
    case "risk":
      return <RiskBadge level={row.risk_level} size="sm" prefix={false} />;
    case "tmin":
      return weather ? `${formatNumber(weather.temp_min_c)} °C` : "--";
    case "tmax":
      return weather ? `${formatNumber(weather.temp_max_c)} °C` : "--";
    case "humidity":
      return weather?.relative_humidity_mean != null ? `${formatNumber(weather.relative_humidity_mean, 0)}%` : "--";
    default:
      return null;
  }
}

export function RecordsTable({ rows, today, variant = "compact", caption }) {
  const columns = COLUMN_SETS[variant];
  if (!rows.length) {
    return (
      <EmptyState icon={Droplets} title="Sin registros en este rango">
        Actualiza el pronóstico o cambia el filtro de fechas.
      </EmptyState>
    );
  }
  return (
    <div className="table-wrap">
      <table className="data-table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((key) => (
              <th key={key} scope="col" className={COLUMNS[key].numeric ? "num" : ""}>
                <span className="th-inner">
                  {COLUMNS[key].label}
                  {COLUMNS[key].tip && <InfoTip text={COLUMNS[key].tip} label={`Qué significa ${COLUMNS[key].label}`} />}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.date} className={`${row.forecast ? "is-forecast" : ""} ${row.date === today ? "is-today" : ""}`}>
              {columns.map((key) => (
                <td key={key} className={COLUMNS[key].numeric ? "num" : ""}>
                  {cell(key, row, today)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function WorkflowPanel({ runs, selectedRun, onSelect, onReload, busy }) {
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h3>Ejecuciones del workflow multiagente</h3>
          <p className="card-sub">
            Seguimiento de cada análisis en n8n: contexto de la API, tres agentes de IA, guardado de la recomendación y
            alerta.
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onReload} disabled={Boolean(busy)}>
          <RefreshCw size={15} />
          Actualizar ejecuciones
        </button>
      </div>
      {!runs.length ? (
        <EmptyState icon={ScanSearch} title="Aún no hay análisis registrados">
          Cuando analices la parcela verás aquí el avance de cada agente.
        </EmptyState>
      ) : (
        <div className="workflow-layout">
          <ul className="workflow-runs" aria-label="Ejecuciones">
            {runs.map((run) => (
              <li key={run.id}>
                <button
                  type="button"
                  className={`workflow-run ${selectedRun?.id === run.id ? "active" : ""}`}
                  aria-pressed={selectedRun?.id === run.id}
                  onClick={() => onSelect(run)}
                >
                  <span className="workflow-run-top">
                    <strong>Análisis #{run.id}</strong>
                    <em className={`run-status status-${run.status}`}>{RUN_STATUS_LABELS[run.status] || run.status}</em>
                  </span>
                  <small>{formatDateTime(run.created_at)}</small>
                </button>
              </li>
            ))}
          </ul>
          {selectedRun && (
            <div className="workflow-timeline">
              <p className="workflow-run-meta">
                Estado:{" "}
                <strong className={`run-status status-${selectedRun.status}`}>
                  {RUN_STATUS_LABELS[selectedRun.status] || selectedRun.status}
                </strong>
                {selectedRun.error_message && <span className="error-inline"> · {selectedRun.error_message}</span>}
              </p>
              <ol>
                {sortWorkflowSteps(selectedRun.steps).map((step) => (
                  <li key={step.id} className={`workflow-step step-${step.status}`}>
                    <span className="workflow-step-marker" aria-hidden="true" />
                    <div className="workflow-step-body">
                      <div className="workflow-step-head">
                        <strong>{WORKFLOW_STEP_LABELS[step.step_key] || step.step_key}</strong>
                        <span className={`step-chip step-chip-${step.status}`}>{STEP_STATUS_LABELS[step.status] || step.status}</span>
                      </div>
                      {step.message && <p>{step.message}</p>}
                      {step.detail && <small className="workflow-step-detail">{step.detail}</small>}
                      <time dateTime={step.updated_at}>{formatDateTime(step.updated_at)}</time>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
