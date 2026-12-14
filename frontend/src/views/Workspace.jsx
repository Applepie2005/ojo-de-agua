import { ArrowRight, BellRing, CloudRain, Droplets, Lightbulb, LineChart, Thermometer, Waves } from "lucide-react";
import { useMemo, useState } from "react";
import { DailyBalanceChart, RainEtChart, ReserveChart } from "../components/Charts";
import {
  AlertStrip,
  ConditionsBanner,
  MetricCards,
  ParcelHeader,
  RecommendationHero,
  RecordsTable,
  WorkflowPanel,
} from "../components/Dashboard";
import { NAV_ITEMS } from "../components/Sidebar";
import { EmptyState, InfoTip, RiskBadge, Segmented, Skeleton } from "../components/ui";
import { addDaysISO, cleanRecommendation, formatDateTime, formatDay, formatLong, formatNumber, todayISO } from "../lib/agro";

const RANGE_OPTIONS = [
  { value: "recent", label: "Recientes" },
  { value: "past", label: "Histórico" },
  { value: "forecast", label: "Pronóstico" },
  { value: "all", label: "Todo" },
];

function filterRange(records, range, today) {
  if (range === "past") return records.filter((row) => !row.forecast);
  if (range === "forecast") return records.filter((row) => row.forecast);
  if (range === "recent") return records.filter((row) => row.date >= addDaysISO(today, -7));
  return records;
}

function ChartCard({ icon: Icon, title, tip, range, onRange, children, action }) {
  return (
    <section className="card">
      <div className="card-head">
        <h3 className="card-title">
          <Icon size={18} />
          {title}
          {tip && <InfoTip text={tip} label={`Sobre ${title}`} />}
        </h3>
        <div className="card-tools">
          {onRange && <Segmented value={range} onChange={onRange} options={RANGE_OPTIONS} label="Rango de fechas" />}
          {action}
        </div>
      </div>
      {children}
    </section>
  );
}

function ChartOrEmpty({ rows, loading, height = 260, children }) {
  if (loading) return <Skeleton height={height} radius={14} />;
  if (!rows.length) {
    return (
      <EmptyState icon={LineChart} title="Sin datos para graficar">
        Actualiza el pronóstico o cambia el rango de fechas seleccionado.
      </EmptyState>
    );
  }
  return children;
}

function Overview({ ctx }) {
  const { records, latest, previous, capacity, data, today, pendingAlerts, onNavigate, latestRecommendation } = ctx;
  const [range, setRange] = useState("recent");
  const rows = filterRange(records, range, today);

  return (
    <>
      <AlertStrip alerts={pendingAlerts} onSeen={data.markAlertSeen} />
      <MetricCards latest={latest} previous={previous} capacity={capacity} loading={data.loading} />
      <RecommendationHero
        recommendation={latestRecommendation}
        latestBalance={latest}
        records={records}
        today={today}
        busy={data.busy}
        run={data.selectedRun}
        loading={data.loading}
        onAnalyze={data.analyze}
        onUpdate={data.updateClimate}
      />
      <div className="grid-2">
        <ChartCard
          icon={LineChart}
          title="Evolución de la reserva hídrica"
          tip="Porcentaje estimado de agua disponible en el suelo. La zona sombreada corresponde a días pronosticados."
          range={range}
          onRange={setRange}
        >
          <ChartOrEmpty rows={rows} loading={data.loading} height={240}>
            <ReserveChart rows={rows} height={240} compact />
          </ChartOrEmpty>
        </ChartCard>
        <ChartCard
          icon={CloudRain}
          title="Balance y clima"
          action={
            <button type="button" className="btn btn-link" onClick={() => onNavigate("balance")}>
              Ver todo <ArrowRight size={15} />
            </button>
          }
        >
          {data.loading ? (
            <Skeleton height={240} radius={14} />
          ) : (
            <RecordsTable rows={rows.slice(-6).reverse()} today={today} caption="Últimos registros de balance y clima" />
          )}
        </ChartCard>
      </div>
      <ConditionsBanner level={latest?.risk_level} />
    </>
  );
}

function StatTile({ icon: Icon, label, value, unit, foot, tip }) {
  return (
    <article className="stat">
      <span className="stat-icon">
        <Icon size={18} />
      </span>
      <span className="stat-label">
        {label}
        {tip && <InfoTip text={tip} label={`Qué significa ${label}`} />}
      </span>
      <strong className="stat-value">
        {value}
        {unit && <small>{unit}</small>}
      </strong>
      {foot && <span className="stat-foot">{foot}</span>}
    </article>
  );
}

function ClimateView({ ctx }) {
  const { records, data, today } = ctx;
  const [range, setRange] = useState("all");
  const withWeather = records.filter((row) => row.weather);
  const rows = filterRange(withWeather, range, today);
  const chartRows = rows.map((row) => ({
    ...row,
    rain: row.weather.precipitation_mm,
    et0: row.weather.et0_mm,
    etc: row.crop_water_use_mm,
    net: row.weather.precipitation_mm - row.crop_water_use_mm,
  }));

  const past = withWeather.filter((row) => !row.forecast && row.date > addDaysISO(today, -7));
  const forecast = withWeather.filter((row) => row.forecast);
  const sum = (list, pick) => list.reduce((total, row) => total + pick(row), 0);
  const avgEt0 = rows.length ? sum(rows, (row) => row.weather.et0_mm) / rows.length : null;
  const tMin = rows.length ? Math.min(...rows.map((row) => row.weather.temp_min_c)) : null;
  const tMax = rows.length ? Math.max(...rows.map((row) => row.weather.temp_max_c)) : null;

  return (
    <>
      <div className="stat-grid">
        <StatTile
          icon={CloudRain}
          label="Lluvia últimos 7 días"
          value={past.length ? formatNumber(sum(past, (row) => row.weather.precipitation_mm)) : "--"}
          unit="mm"
          foot={`${past.length} días registrados`}
        />
        <StatTile
          icon={Waves}
          label="Lluvia pronosticada"
          value={forecast.length ? formatNumber(sum(forecast, (row) => row.weather.precipitation_mm)) : "--"}
          unit="mm"
          foot={`Próximos ${forecast.length} días`}
        />
        <StatTile
          icon={Droplets}
          label="ET₀ promedio"
          value={avgEt0 != null ? formatNumber(avgEt0, 2) : "--"}
          unit="mm/día"
          foot="En el rango seleccionado"
          tip="Evapotranspiración de referencia: cuánta agua se pierde al día por evaporación del suelo y transpiración de las plantas."
        />
        <StatTile
          icon={Thermometer}
          label="Temperatura"
          value={tMin != null ? `${formatNumber(tMin)}–${formatNumber(tMax)}` : "--"}
          unit="°C"
          foot="Mínima y máxima del rango"
        />
      </div>
      <ChartCard
        icon={CloudRain}
        title="Lluvia frente a evapotranspiración (ET₀)"
        tip="Cuando la ET₀ supera la lluvia, el suelo pierde agua. Las barras rayadas son lluvia pronosticada."
        range={range}
        onRange={setRange}
      >
        <ChartOrEmpty rows={chartRows} loading={data.loading}>
          <RainEtChart rows={chartRows} />
        </ChartOrEmpty>
      </ChartCard>
      <ChartCard
        icon={Droplets}
        title="Ganancia o pérdida diaria de agua"
        tip="Lluvia menos el consumo de agua del cultivo (ETc = ET₀ × Kc). Valores negativos indican que el suelo se seca."
      >
        <ChartOrEmpty rows={chartRows} loading={data.loading} height={220}>
          <DailyBalanceChart rows={chartRows} />
        </ChartOrEmpty>
      </ChartCard>
      <ChartCard icon={Thermometer} title="Registro diario del clima">
        {data.loading ? (
          <Skeleton height={220} radius={14} />
        ) : (
          <RecordsTable rows={[...rows].reverse()} today={today} variant="climate" caption="Registro diario del clima" />
        )}
      </ChartCard>
    </>
  );
}

function BalanceView({ ctx }) {
  const { records, latest, previous, capacity, data, today } = ctx;
  const [range, setRange] = useState("all");
  const rows = filterRange(records, range, today);

  return (
    <>
      <MetricCards latest={latest} previous={previous} capacity={capacity} loading={data.loading} />
      <ChartCard
        icon={LineChart}
        title="Evolución de la reserva hídrica"
        tip="Bajo 50% la reserva entra en vigilancia y bajo 30% se considera crítica. La línea punteada es la proyección con el pronóstico."
        range={range}
        onRange={setRange}
      >
        <ChartOrEmpty rows={rows} loading={data.loading} height={300}>
          <ReserveChart rows={rows} height={300} />
        </ChartOrEmpty>
      </ChartCard>
      <ChartCard icon={Droplets} title="Registros diarios del balance">
        {data.loading ? (
          <Skeleton height={260} radius={14} />
        ) : (
          <RecordsTable rows={[...rows].reverse()} today={today} variant="balance" caption="Registros diarios del balance hídrico" />
        )}
      </ChartCard>
    </>
  );
}

function RecommendationsView({ ctx }) {
  const { records, latest, data, today, latestRecommendation, pendingAlerts } = ctx;
  const history = data.recommendations;

  return (
    <>
      <RecommendationHero
        recommendation={latestRecommendation}
        latestBalance={latest}
        records={records}
        today={today}
        busy={data.busy}
        run={data.selectedRun}
        loading={data.loading}
        onAnalyze={data.analyze}
        onUpdate={data.updateClimate}
      />
      <div className="grid-2 grid-2-wide">
        <section className="card">
          <div className="card-head">
            <h3 className="card-title">
              <Lightbulb size={18} />
              Recomendaciones anteriores
            </h3>
          </div>
          {!history.length ? (
            <EmptyState icon={Lightbulb} title="Aún no hay recomendaciones">
              Analiza la parcela para que los agentes generen la primera recomendación.
            </EmptyState>
          ) : (
            <ol className="rec-list">
              {history.map((item) => (
                <li key={item.id} className="rec-item">
                  <div className="rec-item-head">
                    <strong>{formatLong(item.analysis_date)}</strong>
                    <RiskBadge level={item.risk_level} size="sm" />
                  </div>
                  <p>{cleanRecommendation(item.recommendation_text)}</p>
                  {(item.climate_summary || item.risk_summary) && (
                    <details>
                      <summary>Ver análisis de clima y riesgo</summary>
                      {item.climate_summary && (
                        <p>
                          <strong>Clima:</strong> {item.climate_summary}
                        </p>
                      )}
                      {item.risk_summary && (
                        <p>
                          <strong>Riesgo:</strong> {item.risk_summary}
                        </p>
                      )}
                    </details>
                  )}
                  <small>
                    {formatDateTime(item.created_at)} · {item.source}
                  </small>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section className="card">
          <div className="card-head">
            <h3 className="card-title">
              <BellRing size={18} />
              Alertas
            </h3>
            {pendingAlerts.length > 0 && <span className="count-chip">{pendingAlerts.length} pendientes</span>}
          </div>
          {!data.alerts.length ? (
            <EmptyState icon={BellRing} title="Sin alertas">
              Te avisaremos aquí cuando los agentes detecten riesgo para el cultivo.
            </EmptyState>
          ) : (
            <ul className="alert-list">
              {data.alerts.map((alert) => (
                <li key={alert.id} className={alert.seen ? "is-seen" : ""}>
                  <RiskBadge level={alert.risk_level} size="sm" prefix={false} />
                  <div>
                    <p>{alert.message}</p>
                    <small>{formatDay(alert.date)}</small>
                  </div>
                  {!alert.seen ? (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => data.markAlertSeen(alert.id)}>
                      Marcar vista
                    </button>
                  ) : (
                    <span className="seen-tag">Vista</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function HistoryView({ ctx }) {
  const { data } = ctx;
  return (
    <WorkflowPanel
      runs={data.workflowRuns}
      selectedRun={data.selectedRun}
      onSelect={data.setActiveRun}
      onReload={data.reloadRuns}
      busy={data.busy}
    />
  );
}

const VIEWS = {
  resumen: Overview,
  clima: ClimateView,
  balance: BalanceView,
  recomendaciones: RecommendationsView,
  historial: HistoryView,
};

export default function Workspace({ parcel, view, data, catalog, onNavigate, onEdit }) {
  const today = todayISO();
  const records = useMemo(() => {
    const weatherByDate = new Map(data.weather.map((row) => [row.date, row]));
    return data.balance.map((row) => ({ ...row, weather: weatherByDate.get(row.date), forecast: row.date > today }));
  }, [data.weather, data.balance, today]);

  const latest = records[records.length - 1];
  const ctx = {
    records,
    latest,
    previous: records[records.length - 2],
    capacity: catalog?.textures?.[parcel.texture],
    data,
    today,
    onNavigate,
    latestRecommendation: data.recommendations[0],
    pendingAlerts: data.alerts.filter((alert) => !alert.seen),
  };
  const View = VIEWS[view] || Overview;
  const viewLabel = NAV_ITEMS.find((item) => item.key === view)?.label || "Resumen";

  return (
    <div className="workspace" key={parcel.id}>
      <ParcelHeader
        parcel={parcel}
        viewLabel={viewLabel}
        riskLevel={latest?.risk_level}
        busy={data.busy}
        hasBalance={records.length > 0}
        onUpdate={data.updateClimate}
        onAnalyze={data.analyze}
        onEdit={onEdit}
      />
      <div className="view-body" key={view}>
        <View ctx={ctx} />
      </div>
    </div>
  );
}
