import { Check, Info, Loader2, LocateFixed, MapPin, Mountain, Sprout, Tag } from "lucide-react";
import { useRef, useState } from "react";
import { request } from "../api";
import { CROP_LABELS, STAGE_HINTS, STAGE_LABELS, TEXTURE_HINTS, TEXTURE_LABELS, labelFrom } from "../lib/agro";

function emptyParcel() {
  return {
    name: "",
    latitude: "8.43",
    longitude: "-82.43",
    crop: "maiz",
    stage: "inicial",
    texture: "franco",
    initial_reserve_percent: 60,
  };
}

function fromParcel(parcel) {
  return {
    name: parcel.name,
    latitude: String(parcel.latitude),
    longitude: String(parcel.longitude),
    crop: parcel.crop,
    stage: parcel.stage,
    texture: parcel.texture,
    initial_reserve_percent: parcel.initial_reserve_percent,
  };
}

function validate(form) {
  const errors = {};
  const name = form.name.trim();
  if (name.length < 2) errors.name = "Escribe un nombre de al menos 2 caracteres.";
  else if (name.length > 120) errors.name = "El nombre no puede superar 120 caracteres.";
  const latitude = Number(form.latitude);
  if (form.latitude === "" || Number.isNaN(latitude)) errors.latitude = "Ingresa una latitud válida.";
  else if (latitude < -90 || latitude > 90) errors.latitude = "La latitud debe estar entre -90 y 90.";
  const longitude = Number(form.longitude);
  if (form.longitude === "" || Number.isNaN(longitude)) errors.longitude = "Ingresa una longitud válida.";
  else if (longitude < -180 || longitude > 180) errors.longitude = "La longitud debe estar entre -180 y 180.";
  return errors;
}

function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} className="field-error">
      {message}
    </p>
  );
}

function FormGroup({ icon: Icon, step, title, description, children }) {
  return (
    <fieldset className="form-group">
      <legend>
        <span className="form-step">{step}</span>
        <span>
          <strong>
            <Icon size={15} /> {title}
          </strong>
          {description && <small>{description}</small>}
        </span>
      </legend>
      <div className="form-group-body">{children}</div>
    </fieldset>
  );
}

export default function ParcelForm({ catalog, token, parcel, onSaved, onCancel }) {
  const editing = Boolean(parcel);
  const [form, setForm] = useState(() => (parcel ? fromParcel(parcel) : emptyParcel()));
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef(null);

  const errors = validate(form);
  const visibleError = (key) => ((touched[key] || submitted) && errors[key]) || "";
  const crops = Object.keys(catalog?.crops || { maiz: {} });
  const stages = catalog?.stages || ["inicial", "desarrollo", "media", "final"];
  const textures = catalog?.textures || { franco: 100 };

  function updateField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function touch(key) {
    setTouched((current) => ({ ...current, [key]: true }));
  }

  function fillMyLocation() {
    if (!navigator.geolocation) {
      setError("Tu navegador no permite obtener la ubicación. Ingresa las coordenadas manualmente.");
      return;
    }
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        updateField("latitude", position.coords.latitude.toFixed(4));
        updateField("longitude", position.coords.longitude.toFixed(4));
        setLocating(false);
      },
      () => {
        setError("No pudimos obtener tu ubicación. Ingresa las coordenadas manualmente.");
        setLocating(false);
      },
      { timeout: 10000 },
    );
  }

  async function submit(event) {
    event.preventDefault();
    setSubmitted(true);
    setError("");
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      formRef.current?.querySelector(`[name="${firstInvalid}"]`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const saved = await request(editing ? `/parcelas/${parcel.id}` : "/parcelas", {
        token,
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          latitude: Number(form.latitude),
          longitude: Number(form.longitude),
          initial_reserve_percent: Number(form.initial_reserve_percent),
        }),
      });
      if (!editing) {
        setForm(emptyParcel());
        setTouched({});
        setSubmitted(false);
      }
      onSaved(saved);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} className="parcel-form" onSubmit={submit} noValidate>
      <FormGroup icon={Tag} step="1" title="Información general" description="¿Cómo identificas esta parcela?">
        <div className="field">
          <label htmlFor="parcel-name">Nombre de la parcela</label>
          <input
            id="parcel-name"
            name="name"
            value={form.name}
            onChange={(event) => updateField("name", event.target.value)}
            onBlur={() => touch("name")}
            placeholder="Ej. Lote maíz Chiriquí"
            aria-invalid={Boolean(visibleError("name"))}
            aria-describedby={visibleError("name") ? "parcel-name-error" : undefined}
            maxLength={120}
            required
          />
          <FieldError id="parcel-name-error" message={visibleError("name")} />
        </div>
      </FormGroup>

      <FormGroup icon={MapPin} step="2" title="Ubicación geográfica" description="Se usa para consultar el clima en Open-Meteo.">
        <div className="field-row">
          <div className="field">
            <label htmlFor="parcel-lat">Latitud</label>
            <input
              id="parcel-lat"
              name="latitude"
              value={form.latitude}
              onChange={(event) => updateField("latitude", event.target.value)}
              onBlur={() => touch("latitude")}
              type="number"
              inputMode="decimal"
              step="0.0001"
              aria-invalid={Boolean(visibleError("latitude"))}
              aria-describedby={visibleError("latitude") ? "parcel-lat-error" : undefined}
              required
            />
            <FieldError id="parcel-lat-error" message={visibleError("latitude")} />
          </div>
          <div className="field">
            <label htmlFor="parcel-lon">Longitud</label>
            <input
              id="parcel-lon"
              name="longitude"
              value={form.longitude}
              onChange={(event) => updateField("longitude", event.target.value)}
              onBlur={() => touch("longitude")}
              type="number"
              inputMode="decimal"
              step="0.0001"
              aria-invalid={Boolean(visibleError("longitude"))}
              aria-describedby={visibleError("longitude") ? "parcel-lon-error" : undefined}
              required
            />
            <FieldError id="parcel-lon-error" message={visibleError("longitude")} />
          </div>
        </div>
        <div className="field-help-row">
          <p className="field-help">Ejemplo en Chiriquí: 8.43, -82.43</p>
          <button type="button" className="btn btn-link" onClick={fillMyLocation} disabled={locating}>
            {locating ? <Loader2 size={15} className="spin" /> : <LocateFixed size={15} />}
            Usar mi ubicación
          </button>
        </div>
      </FormGroup>

      <FormGroup icon={Sprout} step="3" title="Características del cultivo">
        <div className="field">
          <span className="field-label" id="crop-label">
            Cultivo
          </span>
          <div className="choice-grid choice-grid-crops" role="radiogroup" aria-labelledby="crop-label">
            {crops.map((crop) => (
              <label key={crop} className={`choice ${form.crop === crop ? "is-checked" : ""}`}>
                <input
                  type="radio"
                  name="crop"
                  value={crop}
                  checked={form.crop === crop}
                  onChange={() => updateField("crop", crop)}
                  className="sr-only"
                />
                <span className="choice-title">{labelFrom(CROP_LABELS, crop)}</span>
                {form.crop === crop && <Check size={14} className="choice-check" />}
              </label>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="field-label" id="stage-label">
            Etapa del cultivo
          </span>
          <div className="choice-grid choice-grid-stages" role="radiogroup" aria-labelledby="stage-label">
            {stages.map((stage) => (
              <label key={stage} className={`choice choice-stacked ${form.stage === stage ? "is-checked" : ""}`}>
                <input
                  type="radio"
                  name="stage"
                  value={stage}
                  checked={form.stage === stage}
                  onChange={() => updateField("stage", stage)}
                  className="sr-only"
                />
                <span className="choice-title">{labelFrom(STAGE_LABELS, stage)}</span>
                <span className="choice-hint">{STAGE_HINTS[stage] || ""}</span>
              </label>
            ))}
          </div>
        </div>
      </FormGroup>

      <FormGroup icon={Mountain} step="4" title="Características del suelo" description="Define cuánta agua puede almacenar el suelo.">
        <div className="field">
          <span className="field-label" id="texture-label">
            Textura del suelo
          </span>
          <div className="choice-grid choice-grid-soil" role="radiogroup" aria-labelledby="texture-label">
            {Object.keys(textures).map((texture) => (
              <label key={texture} className={`choice choice-stacked ${form.texture === texture ? "is-checked" : ""}`}>
                <input
                  type="radio"
                  name="texture"
                  value={texture}
                  checked={form.texture === texture}
                  onChange={() => updateField("texture", texture)}
                  className="sr-only"
                />
                <span className="choice-title">
                  {labelFrom(TEXTURE_LABELS, texture)} <em>{textures[texture]} mm</em>
                </span>
                <span className="choice-hint">{TEXTURE_HINTS[texture] || ""}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="field">
          <div className="range-head">
            <label htmlFor="parcel-reserve">Humedad inicial estimada</label>
            <output htmlFor="parcel-reserve">{form.initial_reserve_percent}%</output>
          </div>
          <input
            id="parcel-reserve"
            name="initial_reserve_percent"
            type="range"
            min="0"
            max="100"
            step="5"
            value={form.initial_reserve_percent}
            onChange={(event) => updateField("initial_reserve_percent", Number(event.target.value))}
            style={{ "--fill": `${form.initial_reserve_percent}%` }}
            aria-describedby="parcel-reserve-help"
          />
          <p className="field-help" id="parcel-reserve-help">
            <Info size={13} /> Si no la conoces, deja 60%: es el valor usado por defecto en el cálculo del balance.
          </p>
        </div>
      </FormGroup>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
            Cancelar
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy && <Loader2 size={16} className="spin" />}
          {busy ? "Guardando..." : editing ? "Guardar cambios" : "Guardar parcela"}
        </button>
      </div>
    </form>
  );
}
