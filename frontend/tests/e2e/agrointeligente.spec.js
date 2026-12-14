import { expect, test } from "@playwright/test";

const API_URL = "http://localhost:8000";
const today = "2027-01-10";

function jsonResponse(body, status = 200) {
  return {
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization,content-type",
      "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    },
  };
}

async function mockApi(page) {
  let parcels = [];
  let weather = [];
  let balance = [];
  let recommendations = [];
  let alerts = [];

  await page.route(`${API_URL}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    if (method === "OPTIONS") {
      await route.fulfill(jsonResponse({}));
      return;
    }

    if (path === "/auth/registro" && method === "POST") {
      await route.fulfill(jsonResponse({ id: 1, email: "agricultor@example.com", created_at: "2027-01-01T00:00:00Z" }, 201));
      return;
    }

    if (path === "/auth/login" && method === "POST") {
      await route.fulfill(jsonResponse({ access_token: "mock-token", token_type: "bearer" }));
      return;
    }

    if (path === "/auth/me" && method === "GET") {
      await route.fulfill(jsonResponse({ id: 1, email: "agricultor@example.com", created_at: "2027-01-01T00:00:00Z" }));
      return;
    }

    if (path === "/catalogo" && method === "GET") {
      await route.fulfill(
        jsonResponse({
          crops: { maiz: { kc_initial: 0.35, kc_development: 0.75, kc_mid: 1.15, kc_late: 0.6 } },
          stages: ["inicial", "desarrollo", "media", "final"],
          textures: { arenoso: 60, franco: 100, arcilloso: 140 },
        }),
      );
      return;
    }

    if (path === "/parcelas" && method === "GET") {
      await route.fulfill(jsonResponse(parcels));
      return;
    }

    if (path === "/parcelas" && method === "POST") {
      const body = request.postDataJSON();
      const parcel = {
        id: 1,
        user_id: 1,
        created_at: "2027-01-01T00:00:00Z",
        ...body,
      };
      parcels = [parcel];
      await route.fulfill(jsonResponse(parcel, 201));
      return;
    }

    if (path === "/parcelas/1/clima" && method === "GET") {
      await route.fulfill(jsonResponse(weather));
      return;
    }

    if (path === "/parcelas/1/balance" && method === "GET") {
      await route.fulfill(jsonResponse(balance));
      return;
    }

    if (path === "/parcelas/1/recomendaciones" && method === "GET") {
      await route.fulfill(jsonResponse(recommendations));
      return;
    }

    if (path === "/parcelas/1/alertas" && method === "GET") {
      await route.fulfill(jsonResponse(alerts));
      return;
    }

    if (path === "/parcelas/1/clima/actualizar" && method === "POST") {
      weather = [
        {
          date: today,
          precipitation_mm: 0.4,
          temp_min_c: 22.1,
          temp_max_c: 32.4,
          et0_mm: 4.2,
          relative_humidity_mean: 74,
          source: "open-meteo",
        },
      ];
      balance = [
        {
          date: today,
          reserve_mm: 42,
          reserve_percent: 42,
          crop_water_use_mm: 1.47,
          risk_level: "medio",
          consecutive_dry_forecast_days: 5,
        },
      ];
      await route.fulfill(jsonResponse(balance));
      return;
    }

    if (path === "/parcelas/1/analisis" && method === "POST") {
      recommendations = [
        {
          id: 1,
          parcel_id: 1,
          analysis_date: today,
          climate_summary: "Semana seca con baja lluvia.",
          risk_summary: "Riesgo medio por reserva estimada al 42%.",
          recommendation_text:
            "Observe el cultivo y considere un riego moderado si el suelo se mantiene seco. Esta recomendacion es de apoyo a la decision.",
          risk_level: "medio",
          disclaimer: "",
          source: "n8n-openai",
          created_at: "2027-01-10T12:00:00Z",
        },
      ];
      alerts = [
        {
          id: 1,
          parcel_id: 1,
          date: today,
          risk_level: "medio",
          message: "Alerta preventiva por posible estres hidrico.",
          seen: false,
          created_at: "2027-01-10T12:00:00Z",
        },
      ];
      await route.fulfill(
        jsonResponse({
          status: "completed",
          recommendation: recommendations[0],
          message: "Workflow multiagente ejecutado. Consulta recomendaciones para ver el resultado.",
        }),
      );
      return;
    }

    await route.fulfill(jsonResponse({ detail: `Ruta mock no implementada: ${method} ${path}` }, 404));
  });
}

test("agricultor registra parcela, actualiza clima y obtiene recomendacion", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");

  await page.getByRole("button", { name: "Crear cuenta nueva" }).click();
  await page.getByRole("button", { name: "Crear cuenta y entrar" }).click();

  await expect(page.getByText("AgroInteligente").first()).toBeVisible();
  await page.getByLabel("Nombre").fill("Lote maiz Chiriqui");
  await page.getByRole("button", { name: "Guardar parcela" }).click();

  await expect(page.getByRole("button", { name: /Lote maiz Chiriqui/ })).toBeVisible();
  await page.getByRole("button", { name: /Actualizar pronóstico/ }).click();

  await expect(page.getByText("Clima y balance actualizados desde Open-Meteo.")).toBeVisible();
  await expect(page.locator(".page-header").getByText("Riesgo medio")).toBeVisible();
  await expect(page.locator(".metric", { hasText: "Reserva hídrica" }).getByText("42%")).toBeVisible();

  await page.getByRole("button", { name: /Analizar parcela/ }).click();

  await expect(page.getByText("Alerta preventiva por posible estres hidrico.")).toBeVisible();
  await expect(page.getByText(/considere un riego moderado/)).toBeVisible();
});
