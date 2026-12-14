import { useId, useLayoutEffect, useRef, useState } from "react";
import { formatDay, formatNumber, formatShort } from "../lib/agro";

const PAD = { top: 22, right: 16, bottom: 30, left: 42 };

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    setWidth(element.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

function useSvgId(prefix) {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
}

function niceScale(maxValue, tickCount = 4) {
  if (!(maxValue > 0)) return { max: tickCount, step: 1 };
  const raw = maxValue / tickCount;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const stepNorm = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  const step = stepNorm * magnitude;
  return { max: Math.ceil(maxValue / step) * step, step };
}

function ticksFor({ max, step }, min = 0) {
  const ticks = [];
  for (let value = min; value <= max + step / 2; value += step) ticks.push(Number(value.toFixed(4)));
  return ticks;
}

function linePath(points) {
  return points.map(([px, py], index) => `${index ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`).join(" ");
}

function geometry(width, height, count) {
  const innerW = Math.max(width - PAD.left - PAD.right, 10);
  const innerH = height - PAD.top - PAD.bottom;
  const band = innerW / Math.max(count, 1);
  return { width, height, innerW, innerH, band, x: (index) => PAD.left + band * (index + 0.5) };
}

function ChartShell({ rows, height, ariaLabel, renderTooltip, children }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const geo = geometry(width, height, rows.length);
  const hovered = hover != null ? rows[hover] : null;

  return (
    <div className="chart" ref={ref} style={{ height }} onMouseLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={ariaLabel}>
          {children(geo, hover)}
          {rows.map((row, index) => (
            <rect
              key={row.date}
              x={geo.x(index) - geo.band / 2}
              y={PAD.top}
              width={geo.band}
              height={geo.innerH}
              fill="transparent"
              onMouseEnter={() => setHover(index)}
              onClick={() => setHover(index)}
            />
          ))}
        </svg>
      )}
      {hovered && (
        <div
          className="chart-tooltip"
          style={{ left: Math.min(Math.max(geo.x(hover), 84), Math.max(width - 84, 84)) }}
        >
          <div className="chart-tooltip-head">
            <strong>{formatDay(hovered.date)}</strong>
            <span className={hovered.forecast ? "pill-forecast" : "pill-history"}>
              {hovered.forecast ? "Pronóstico" : "Histórico"}
            </span>
          </div>
          {renderTooltip(hovered)}
        </div>
      )}
    </div>
  );
}

function YGrid({ ticks, y, geo, suffix = "" }) {
  return (
    <g>
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={PAD.left} x2={geo.width - PAD.right} y1={y(tick)} y2={y(tick)} className="grid-line" />
          <text x={PAD.left - 8} y={y(tick) + 4} className="axis-label" textAnchor="end">
            {formatNumber(tick)}
            {suffix}
          </text>
        </g>
      ))}
    </g>
  );
}

function XAxis({ rows, geo }) {
  const step = Math.max(1, Math.ceil(44 / geo.band));
  return (
    <g>
      {rows.map((row, index) =>
        index % step === 0 ? (
          <text key={row.date} x={geo.x(index)} y={geo.height - 9} className="axis-label" textAnchor="middle">
            {formatShort(row.date)}
          </text>
        ) : null,
      )}
    </g>
  );
}

function ForecastZone({ rows, geo }) {
  const first = rows.findIndex((row) => row.forecast);
  if (first === -1) return null;
  const startX = geo.x(first) - geo.band / 2;
  const endX = PAD.left + geo.band * rows.length;
  return (
    <g>
      <rect x={startX} y={PAD.top - 14} width={endX - startX} height={geo.innerH + 14} className="forecast-zone" rx="6" />
      {first > 0 && <line x1={startX} x2={startX} y1={PAD.top - 14} y2={PAD.top + geo.innerH} className="today-line" />}
      <text x={startX + 8} y={PAD.top - 3} className="zone-label">
        Pronóstico
      </text>
    </g>
  );
}

function HoverGuide({ hover, geo }) {
  if (hover == null) return null;
  return <line x1={geo.x(hover)} x2={geo.x(hover)} y1={PAD.top} y2={PAD.top + geo.innerH} className="hover-guide" />;
}

function Hatch({ id, color }) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill={color} opacity="0.28" />
      <line x1="0" y1="0" x2="0" y2="6" stroke={color} strokeWidth="3" />
    </pattern>
  );
}

export function Legend({ items }) {
  return (
    <ul className="legend">
      {items.map((item) => (
        <li key={item.label}>
          <span className={`legend-key legend-${item.kind}`} style={{ "--key": item.color }} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

function TooltipRows({ items }) {
  return (
    <dl className="chart-tooltip-rows">
      {items.map(([label, value, color]) => (
        <div key={label}>
          <dt>
            {color && <span className="tooltip-dot" style={{ background: color }} />}
            {label}
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ReserveChart({ rows, height = 260, compact = false }) {
  const fillId = useSvgId("reserve-fill");
  const hasForecast = rows.some((row) => row.forecast);
  const hasHistory = rows.some((row) => !row.forecast);

  return (
    <div className="chart-block">
      <ChartShell
        rows={rows}
        height={height}
        ariaLabel={`Evolución de la reserva hídrica en ${rows.length} días`}
        renderTooltip={(row) => (
          <TooltipRows
            items={[
              ["Reserva", `${formatNumber(row.reserve_percent)}%`, "var(--olive)"],
              ["Agua disponible", `${formatNumber(row.reserve_mm)} mm`],
              ["Consumo del cultivo", `${formatNumber(row.crop_water_use_mm, 2)} mm`],
            ]}
          />
        )}
      >
        {(geo, hover) => {
          const y = (value) => PAD.top + geo.innerH * (1 - value / 100);
          const points = rows.map((row, index) => [geo.x(index), y(row.reserve_percent)]);
          const firstForecast = rows.findIndex((row) => row.forecast);
          const history = firstForecast === -1 ? points : points.slice(0, firstForecast);
          const forecast = firstForecast === -1 ? [] : points.slice(Math.max(firstForecast - 1, 0));
          const area =
            points.length > 1
              ? `${linePath(points)} L${points.at(-1)[0]},${y(0)} L${points[0][0]},${y(0)} Z`
              : "";
          return (
            <>
              <defs>
                <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#789B4B" stopOpacity="0.28" />
                  <stop offset="1" stopColor="#789B4B" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <YGrid ticks={[0, 25, 50, 75, 100]} y={y} geo={geo} suffix="%" />
              <ForecastZone rows={rows} geo={geo} />
              <line x1={PAD.left} x2={geo.width - PAD.right} y1={y(50)} y2={y(50)} className="threshold threshold-warn" />
              <line x1={PAD.left} x2={geo.width - PAD.right} y1={y(30)} y2={y(30)} className="threshold threshold-danger" />
              {!compact && (
                <>
                  <text x={geo.width - PAD.right - 4} y={y(50) - 5} textAnchor="end" className="threshold-label warn">
                    50% · vigilancia
                  </text>
                  <text x={geo.width - PAD.right - 4} y={y(30) - 5} textAnchor="end" className="threshold-label danger">
                    30% · crítico
                  </text>
                </>
              )}
              {area && <path d={area} fill={`url(#${fillId})`} />}
              {history.length > 0 && <path d={linePath(history)} className="line line-reserve" />}
              {forecast.length > 1 && <path d={linePath(forecast)} className="line line-reserve is-forecast" />}
              <HoverGuide hover={hover} geo={geo} />
              {points.map(([px, py], index) => (
                <circle
                  key={rows[index].date}
                  cx={px}
                  cy={py}
                  r={hover === index ? 5.5 : 3.5}
                  className={`dot dot-reserve ${rows[index].forecast ? "is-forecast" : ""}`}
                />
              ))}
              <XAxis rows={rows} geo={geo} />
            </>
          );
        }}
      </ChartShell>
      <Legend
        items={[
          hasHistory && { label: "Reserva histórica", kind: "line", color: "var(--olive)" },
          hasForecast && { label: "Reserva pronosticada", kind: "dash", color: "var(--olive)" },
          !compact && { label: "Umbrales de riesgo", kind: "dash", color: "var(--warn)" },
        ].filter(Boolean)}
      />
    </div>
  );
}

export function RainEtChart({ rows, height = 260 }) {
  const hatchId = useSvgId("rain-hatch");
  const maxValue = Math.max(1, ...rows.map((row) => Math.max(row.rain ?? 0, row.et0 ?? 0)));
  const scale = niceScale(maxValue * 1.1);
  const ticks = ticksFor(scale);

  return (
    <div className="chart-block">
      <ChartShell
        rows={rows}
        height={height}
        ariaLabel="Comparación diaria de lluvia y evapotranspiración de referencia"
        renderTooltip={(row) => (
          <TooltipRows
            items={[
              ["Lluvia", `${formatNumber(row.rain)} mm`, "var(--water)"],
              ["ET₀", `${formatNumber(row.et0, 2)} mm`, "var(--brown-700)"],
              ["Diferencia", `${row.rain - row.et0 >= 0 ? "+" : ""}${formatNumber(row.rain - row.et0)} mm`],
            ]}
          />
        )}
      >
        {(geo, hover) => {
          const y = (value) => PAD.top + geo.innerH * (1 - value / scale.max);
          const barW = Math.min(geo.band * 0.52, 26);
          const points = rows.map((row, index) => [geo.x(index), y(row.et0 ?? 0)]);
          const firstForecast = rows.findIndex((row) => row.forecast);
          const history = firstForecast === -1 ? points : points.slice(0, firstForecast);
          const forecast = firstForecast === -1 ? [] : points.slice(Math.max(firstForecast - 1, 0));
          return (
            <>
              <defs>
                <Hatch id={hatchId} color="#5E93A6" />
              </defs>
              <YGrid ticks={ticks} y={y} geo={geo} />
              <ForecastZone rows={rows} geo={geo} />
              <HoverGuide hover={hover} geo={geo} />
              {rows.map((row, index) => {
                const top = y(row.rain ?? 0);
                const barH = Math.max(PAD.top + geo.innerH - top, row.rain > 0 ? 2 : 0);
                return (
                  <rect
                    key={row.date}
                    x={geo.x(index) - barW / 2}
                    y={PAD.top + geo.innerH - barH}
                    width={barW}
                    height={barH}
                    rx={Math.min(5, barW / 3)}
                    className={`bar bar-rain ${hover === index ? "is-hover" : ""}`}
                    style={row.forecast ? { fill: `url(#${hatchId})` } : undefined}
                  />
                );
              })}
              {history.length > 0 && <path d={linePath(history)} className="line line-et0" />}
              {forecast.length > 1 && <path d={linePath(forecast)} className="line line-et0 is-forecast" />}
              {points.map(([px, py], index) => (
                <circle key={rows[index].date} cx={px} cy={py} r={hover === index ? 5 : 3.2} className="dot dot-et0" />
              ))}
              <text x={PAD.left - 8} y={PAD.top - 9} className="axis-unit" textAnchor="end">
                mm
              </text>
              <XAxis rows={rows} geo={geo} />
            </>
          );
        }}
      </ChartShell>
      <Legend
        items={[
          { label: "Lluvia registrada", kind: "bar", color: "var(--water)" },
          rows.some((row) => row.forecast) && { label: "Lluvia pronosticada", kind: "hatch", color: "var(--water)" },
          { label: "ET₀ (evapotranspiración)", kind: "line", color: "var(--brown-700)" },
        ].filter(Boolean)}
      />
    </div>
  );
}

export function DailyBalanceChart({ rows, height = 220 }) {
  const extent = Math.max(1, ...rows.map((row) => Math.abs(row.net)));
  const scale = niceScale(extent * 1.1, 2);
  const ticks = [-scale.max, -scale.max / 2, 0, scale.max / 2, scale.max];

  return (
    <div className="chart-block">
      <ChartShell
        rows={rows}
        height={height}
        ariaLabel="Ganancia o pérdida diaria de agua: lluvia menos consumo del cultivo"
        renderTooltip={(row) => (
          <TooltipRows
            items={[
              ["Lluvia", `${formatNumber(row.rain)} mm`],
              ["Consumo cultivo (ETc)", `${formatNumber(row.etc, 2)} mm`],
              [row.net >= 0 ? "Ganancia" : "Pérdida", `${row.net >= 0 ? "+" : ""}${formatNumber(row.net)} mm`, row.net >= 0 ? "var(--olive)" : "var(--danger)"],
            ]}
          />
        )}
      >
        {(geo, hover) => {
          const y = (value) => PAD.top + geo.innerH * (1 - (value + scale.max) / (2 * scale.max));
          const barW = Math.min(geo.band * 0.52, 26);
          return (
            <>
              <YGrid ticks={ticks} y={y} geo={geo} />
              <ForecastZone rows={rows} geo={geo} />
              <line x1={PAD.left} x2={geo.width - PAD.right} y1={y(0)} y2={y(0)} className="zero-line" />
              <HoverGuide hover={hover} geo={geo} />
              {rows.map((row, index) => {
                const top = y(Math.max(row.net, 0));
                const barH = Math.max(Math.abs(y(row.net) - y(0)), 1.5);
                return (
                  <rect
                    key={row.date}
                    x={geo.x(index) - barW / 2}
                    y={top}
                    width={barW}
                    height={barH}
                    rx={Math.min(4, barW / 3)}
                    className={`bar ${row.net >= 0 ? "bar-gain" : "bar-loss"} ${row.forecast ? "is-forecast" : ""} ${hover === index ? "is-hover" : ""}`}
                  />
                );
              })}
              <text x={PAD.left - 8} y={PAD.top - 9} className="axis-unit" textAnchor="end">
                mm
              </text>
              <XAxis rows={rows} geo={geo} />
            </>
          );
        }}
      </ChartShell>
      <Legend
        items={[
          { label: "Ganancia de agua", kind: "bar", color: "var(--olive)" },
          { label: "Pérdida de agua", kind: "bar", color: "var(--danger)" },
          rows.some((row) => row.forecast) && { label: "Días pronosticados (tono claro)", kind: "zone", color: "var(--olive)" },
        ].filter(Boolean)}
      />
    </div>
  );
}
