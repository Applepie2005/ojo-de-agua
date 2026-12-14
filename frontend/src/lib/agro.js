export const CROP_LABELS = {
  maiz: "Maíz",
  arroz: "Arroz",
  tomate: "Tomate",
  platano: "Plátano",
  yuca: "Yuca",
};

export const STAGE_LABELS = {
  inicial: "Etapa inicial",
  desarrollo: "Desarrollo",
  media: "Etapa media",
  final: "Etapa final",
};

export const STAGE_HINTS = {
  inicial: "Siembra y primeras hojas",
  desarrollo: "Crecimiento vegetativo",
  media: "Floración y llenado",
  final: "Maduración y cosecha",
};

export const TEXTURE_LABELS = {
  arenoso: "Arenoso",
  franco: "Franco",
  arcilloso: "Arcilloso",
};

export const TEXTURE_HINTS = {
  arenoso: "Drena rápido, retiene poca agua",
  franco: "Equilibrado, retención media",
  arcilloso: "Retiene mucha agua, drena lento",
};

export function labelFrom(map, key) {
  if (!key) return "—";
  return map[key] || key.charAt(0).toUpperCase() + key.slice(1);
}

export function soilLabel(texture) {
  return `Suelo ${labelFrom(TEXTURE_LABELS, texture).toLowerCase()}`;
}

const RISK_META = {
  bajo: {
    tone: "ok",
    label: "Riesgo bajo",
    short: "Bajo",
    headline: "No requiere riego inmediato",
    summary:
      "La reserva hídrica estimada es adecuada para las condiciones actuales. Se recomienda continuar monitoreando la humedad del suelo.",
    actions: ["Continúa monitoreando la humedad del suelo.", "Actualiza el pronóstico en los próximos días."],
    banner: {
      title: "Condiciones favorables",
      text: "El cultivo cuenta con agua suficiente según el balance hídrico estimado.",
    },
  },
  medio: {
    tone: "warn",
    label: "Riesgo medio",
    short: "Medio",
    headline: "Vigila la humedad del suelo",
    summary:
      "La reserva hídrica estimada está por debajo del 50%. Revisa el suelo en campo y prepárate para un riego moderado si no llueve.",
    actions: [
      "Revisa la humedad del suelo directamente en campo.",
      "Prepara un riego moderado si no llueve en los próximos días.",
      "Vuelve a analizar la parcela después de la próxima lluvia.",
    ],
    banner: {
      title: "Atención recomendada",
      text: "La reserva de agua está bajando; conviene revisar el cultivo pronto.",
    },
  },
  alto: {
    tone: "danger",
    label: "Riesgo alto",
    short: "Alto",
    headline: "Riego recomendado pronto",
    summary:
      "La reserva hídrica estimada es baja o se esperan varios días secos. El cultivo podría sufrir estrés por falta de agua.",
    actions: [
      "Evalúa regar la parcela lo antes posible.",
      "Prioriza las zonas más secas o de suelo arenoso.",
      "Confirma la humedad a la profundidad de las raíces antes de regar.",
    ],
    banner: {
      title: "Situación crítica",
      text: "El cultivo podría estar bajo estrés hídrico. Actúa lo antes posible.",
    },
  },
};

const NO_RISK = {
  tone: "neutral",
  label: "Sin datos",
  short: "Sin datos",
  headline: "Aún no hay datos suficientes",
  summary: "Actualiza el pronóstico para calcular el balance hídrico estimado de esta parcela.",
  actions: ["Actualiza el pronóstico del clima.", "Luego analiza la parcela para obtener una recomendación."],
  banner: {
    title: "Esperando datos del clima",
    text: "Actualiza el pronóstico para conocer el estado hídrico del cultivo.",
  },
};

export function riskMeta(level) {
  return RISK_META[level] || NO_RISK;
}

export function reserveTone(percent) {
  if (percent == null) return "neutral";
  if (percent >= 50) return "ok";
  if (percent >= 30) return "warn";
  return "danger";
}

function pad(value) {
  return String(value).padStart(2, "0");
}

export function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function parseISODate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDaysISO(iso, days) {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatShort(iso) {
  const [, month, day] = iso.split("-");
  return `${day}/${month}`;
}

export function formatDay(iso) {
  return parseISODate(iso).toLocaleDateString("es-PA", { day: "numeric", month: "short" });
}

export function formatLong(iso) {
  const text = parseISODate(iso).toLocaleDateString("es-PA", { weekday: "long", day: "numeric", month: "long" });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function relativeDay(iso, today = todayISO()) {
  if (iso === today) return "Hoy";
  if (iso === addDaysISO(today, 1)) return "Mañana";
  if (iso === addDaysISO(today, -1)) return "Ayer";
  return formatLong(iso);
}

export function formatDateTime(value) {
  return new Date(value).toLocaleString("es-PA", { dateStyle: "medium", timeStyle: "short" });
}

export function formatNumber(value, digits = 1) {
  if (value == null || Number.isNaN(value)) return "--";
  return Number(value).toLocaleString("es-PA", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function cleanRecommendation(text = "") {
  return text
    .replace(
      /Recomendacion de apoyo a la decision\.\s*No sustituye el criterio del agricultor ni una asesoria agronomica profesional\.?\s*/gi,
      "",
    )
    .trim();
}

export function nextReview(records, today = todayISO()) {
  const upcoming = records.filter((row) => row.date >= today);
  if (!upcoming.length) return null;
  const critical = upcoming.find((row) => row.reserve_percent < 50);
  if (critical) {
    return {
      date: critical.date,
      urgent: critical.date <= addDaysISO(today, 1),
      reason: `La reserva proyectada bajaría a ${formatNumber(critical.reserve_percent)}% ese día.`,
    };
  }
  const last = upcoming[upcoming.length - 1];
  return {
    date: last.date,
    urgent: false,
    reason: "La reserva se mantiene sobre 50% durante todo el pronóstico disponible.",
  };
}

export const WORKFLOW_STEP_ORDER = [
  "disparo_n8n",
  "obtener_contexto",
  "agente_climatico",
  "agente_riesgo",
  "agente_riego",
  "guardar_recomendacion",
  "crear_alerta",
];

export const WORKFLOW_STEP_LABELS = {
  disparo_n8n: "Disparo webhook n8n",
  obtener_contexto: "Obtener contexto (API)",
  agente_climatico: "Agente climático",
  agente_riesgo: "Agente de riesgo",
  agente_riego: "Agente de riego",
  guardar_recomendacion: "Guardar recomendación",
  crear_alerta: "Crear alerta",
};

export const RUN_STATUS_LABELS = {
  queued: "En cola",
  running: "En curso",
  completed: "Completado",
  failed: "Falló",
};

export const STEP_STATUS_LABELS = {
  pending: "Pendiente",
  running: "En curso",
  ok: "Listo",
  error: "Error",
  skipped: "Omitido",
};

export function sortWorkflowSteps(steps = []) {
  return [...steps].sort(
    (a, b) => WORKFLOW_STEP_ORDER.indexOf(a.step_key) - WORKFLOW_STEP_ORDER.indexOf(b.step_key),
  );
}
