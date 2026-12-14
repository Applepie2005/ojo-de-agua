import { useCallback, useEffect, useRef, useState } from "react";
import { request, sleep } from "../api";

export function useToasts() {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback(
    (type, text) => {
      if (!text) return;
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-3), { id, type, text }]);
      setTimeout(() => dismiss(id), type === "error" ? 9000 : 6000);
    },
    [dismiss],
  );

  return { toasts, notify, dismiss };
}

const ANALYSIS_MESSAGES = {
  completed: "Análisis completado: hay una nueva recomendación para tu parcela.",
  processing: "El análisis sigue en proceso. Revisa el Historial en unos minutos.",
};

export function useParcelData(token, parcel, notify) {
  const parcelId = parcel?.id;
  const currentId = useRef(parcelId);
  const [weather, setWeather] = useState([]);
  const [balance, setBalance] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [workflowRuns, setWorkflowRuns] = useState([]);
  const [activeRun, setActiveRun] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState("");

  currentId.current = parcelId;

  const loadWorkflowRuns = useCallback(async () => {
    if (!parcelId) return [];
    const runs = await request(`/parcelas/${parcelId}/workflow-runs`, { token });
    if (currentId.current === parcelId) setWorkflowRuns(runs);
    return runs;
  }, [parcelId, token]);

  const loadDetail = useCallback(async () => {
    if (!parcelId) return;
    const [weatherData, balanceData, recommendationData, alertData] = await Promise.all([
      request(`/parcelas/${parcelId}/clima`, { token }),
      request(`/parcelas/${parcelId}/balance`, { token }),
      request(`/parcelas/${parcelId}/recomendaciones`, { token }),
      request(`/parcelas/${parcelId}/alertas`, { token }),
    ]);
    if (currentId.current !== parcelId) return;
    setWeather(weatherData);
    setBalance(balanceData);
    setRecommendations(recommendationData);
    setAlerts(alertData);
    await loadWorkflowRuns().catch(() => {});
  }, [parcelId, token, loadWorkflowRuns]);

  useEffect(() => {
    setWeather([]);
    setBalance([]);
    setRecommendations([]);
    setAlerts([]);
    setWorkflowRuns([]);
    setActiveRun(null);
    if (!parcelId) return undefined;
    let cancelled = false;
    setLoading(true);
    loadDetail()
      .catch((err) => notify("error", err.message))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [parcelId]);

  async function refreshRun(runId) {
    const run = await request(`/workflow-runs/${runId}`, { token });
    setActiveRun(run);
    setWorkflowRuns((current) =>
      current.some((item) => item.id === run.id)
        ? current.map((item) => (item.id === run.id ? run : item))
        : [run, ...current],
    );
    return run;
  }

  async function pollWorkflowRun(runId) {
    for (let attempt = 0; attempt < 45; attempt += 1) {
      const run = await refreshRun(runId);
      if (run.status === "completed" || run.status === "failed") return run;
      await sleep(1500);
    }
    return refreshRun(runId);
  }

  async function updateClimate() {
    setBusy("climate");
    try {
      await request(`/parcelas/${parcelId}/clima/actualizar`, { token, method: "POST" });
      await loadDetail();
      notify("success", "Clima y balance actualizados desde Open-Meteo.");
    } catch (err) {
      notify("error", err.message);
    } finally {
      setBusy("");
    }
  }

  async function analyze() {
    setBusy("analysis");
    setActiveRun(null);
    try {
      const response = await request(`/parcelas/${parcelId}/analisis`, { token, method: "POST" });
      let run = null;
      if (response.workflow_run_id) {
        await refreshRun(response.workflow_run_id);
        run = await pollWorkflowRun(response.workflow_run_id);
      }
      await loadDetail();
      if (run?.status === "failed") {
        notify("error", run.error_message || "El workflow multiagente terminó con errores. Revisa el Historial.");
      } else {
        notify("success", ANALYSIS_MESSAGES[response.status] || response.message);
      }
    } catch (err) {
      notify("error", err.message);
      await loadWorkflowRuns().catch(() => {});
    } finally {
      setBusy("");
    }
  }

  async function markAlertSeen(alertId) {
    try {
      const updated = await request(`/alertas/${alertId}/vista`, { token, method: "PATCH" });
      setAlerts((current) => current.map((alert) => (alert.id === alertId ? updated : alert)));
    } catch (err) {
      notify("error", err.message);
    }
  }

  return {
    weather,
    balance,
    recommendations,
    alerts,
    workflowRuns,
    selectedRun: activeRun || workflowRuns[0] || null,
    setActiveRun,
    loading,
    busy,
    updateClimate,
    analyze,
    markAlertSeen,
    reloadRuns: () => loadWorkflowRuns().catch((err) => notify("error", err.message)),
  };
}
