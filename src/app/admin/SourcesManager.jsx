"use client";
import { useState } from "react";
import useSWR from "swr";
import { IconPlus, IconEdit, IconTrash, IconPlugConnected, IconRefresh } from "@tabler/icons-react";
import { toast, confirmDialog } from "@/app/lib/ui";

const EMPTY = {
  label: "", url: "", workspace: "", wmsVersion: "1.1.0",
  format: "image/png", useProxy: true, auth: { type: "none" },
};

const SOURCES_KEY = "/api/sources";
const getJson = (url) => fetch(url, { cache: "no-store" }).then((r) => r.json());

const secretHint = (auth) =>
  auth?.hasSecret ? "******** (guardado - dejar vacío para conservarlo)" : "";

export default function SourcesManager() {
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [tests, setTests] = useState({});

  const { data, isLoading, mutate: reload } = useSWR(SOURCES_KEY, getJson);
  const sources = data?.sources;
  const load = reload;

  function openNew() { setForm(EMPTY); setEditing("new"); setFormError(""); }
  function openEdit(s) { setForm({ ...EMPTY, ...structuredClone(s) }); setEditing(s); setFormError(""); }

  function set(k, v) { setForm((p) => ({ ...p, [k]: v })); }
  function setAuth(k, v) { setForm((p) => ({ ...p, auth: { ...p.auth, [k]: v } })); }

  async function save(e) {
    e.preventDefault();
    setSaving(true); setFormError("");
    const body = {
      label: form.label, url: form.url, workspace: form.workspace,
      wmsVersion: form.wmsVersion, format: form.format, useProxy: form.useProxy,
      auth: form.auth,
    };
    const isEdit = editing && editing !== "new";
    const url = isEdit ? `/api/sources/${editing.id}` : "/api/sources";
    const method = isEdit ? "PUT" : "POST";
    try {
      const r = await fetch(url, {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Error al guardar");
      setEditing(null);
      toast.success(editing === "new" ? "Fuente creada." : "Cambios guardados.");
      await load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(s) {
    const ok = await confirmDialog({
      title: "Borrar fuente",
      message: `¿Borrar "${s.label}" (${s.id})?`,
      confirmText: "Borrar", cancelText: "Cancelar", danger: true,
    });
    if (!ok) return;
    const r = await fetch(`/api/sources/${s.id}`, { method: "DELETE" });
    const d = await r.json();
    if (!r.ok) { toast.error(d.error || "No se pudo borrar"); return; }
    toast.success("Fuente borrada.");
    await load();
  }

  async function test(s) {
    setTests((p) => ({ ...p, [s.id]: { loading: true } }));
    try {
      const r = await fetch(`/api/capabilities?source=${encodeURIComponent(s.id)}`, { cache: "no-store" });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      setTests((p) => ({ ...p, [s.id]: { loading: false, ok: true, count: (d.layers || []).length } }));
    } catch (e) {
      setTests((p) => ({ ...p, [s.id]: { loading: false, ok: false, error: e.message } }));
    }
  }

  if (isLoading || !sources) return <p className="hint">Cargando fuentes...</p>;

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <button className="btn btn-primary btn-sm" onClick={openNew}>
          <IconPlus size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> Nueva fuente
        </button>
        <button className="btn btn-sm" onClick={load} style={{ marginLeft: 8 }} title="Recargar">
          <IconRefresh size={15} style={{ verticalAlign: "middle" }} />
        </button>
      </div>

      {sources.length === 0 && <p className="empty">No hay fuentes. Creá la primera.</p>}

      {sources.map((s) => {
        const t = tests[s.id];
        return (
          <div className="card" key={s.id}>
            <div className="card-head">
              <div>
                <p className="card-title">{s.label}</p>
                <p className="card-sub">{s.url}</p>
              </div>
              <div className="actions" style={{ margin: 0 }}>
                <button className="btn btn-sm" onClick={() => test(s)} title="Probar conexión (GetCapabilities)">
                  <IconPlugConnected size={15} style={{ verticalAlign: "middle", marginRight: 4 }} />
                  {t?.loading ? "..." : "Probar"}
                </button>
                <button className="btn btn-sm" onClick={() => openEdit(s)} title="Editar"><IconEdit size={15} /></button>
                <button className="btn btn-sm btn-danger" onClick={() => remove(s)} title="Borrar"><IconTrash size={15} /></button>
              </div>
            </div>
            <div className="card-tags">
              <span className="tag">{s.id}</span>
              {s.workspace && <span className="tag">ws: {s.workspace}</span>}
              <span className="tag">{s.wmsVersion}</span>
              <span className="tag">{s.useProxy ? "proxy" : "directo"}</span>
              {s.auth && s.auth.type !== "none" && <span className="tag">auth: {s.auth.type}</span>}
              {t?.ok && <span className="tag tag-ok">{t.count} capas</span>}
              {t?.ok === false && <span className="tag" style={{ background: "#fce8e6", color: "#d93025" }}>Error: {t.error}</span>}
            </div>
          </div>
        );
      })}

      {editing && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={save}>
            <h2>{editing === "new" ? "Nueva fuente" : `Editar "${editing.label}"`}</h2>
            <p className="sub">Conexión a un servidor GeoServer/WMS.</p>
            <div className="field">
              <label>Etiqueta *</label>
              <input value={form.label} onChange={(e) => set("label", e.target.value)} placeholder="GeoServer local" required />
            </div>
            <div className="field">
              <label>URL del endpoint WMS *</label>
              <input value={form.url} onChange={(e) => set("url", e.target.value)} placeholder="http://host/geoserver/wms" required />
            </div>
            <div className="row">
              <div className="field">
                <label>Workspace</label>
                <input value={form.workspace} onChange={(e) => set("workspace", e.target.value)} placeholder="bolivia_curso" />
              </div>
              <div className="field">
                <label>Versión WMS</label>
                <select value={form.wmsVersion} onChange={(e) => set("wmsVersion", e.target.value)}>
                  <option>1.1.0</option><option>1.1.1</option><option>1.3.0</option>
                </select>
              </div>
            </div>
            <div className="row">
              <div className="field">
                <label>Formato</label>
                <select value={form.format} onChange={(e) => set("format", e.target.value)}>
                  <option>image/png</option><option>image/png8</option>
                  <option>image/jpeg</option><option>image/gif</option>
                </select>
              </div>
              <div className="field">
                <label>Autenticación</label>
                <select value={form.auth.type} onChange={(e) => setForm((p) => ({ ...p, auth: { type: e.target.value } }))}>
                  <option value="none">ninguna</option>
                  <option value="basic">basic (usuario/clave)</option>
                  <option value="apikey">API key</option>
                  <option value="bearer">bearer token</option>
                </select>
              </div>
            </div>
            <label className="field" style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
              <input type="checkbox" checked={form.useProxy} onChange={(e) => set("useProxy", e.target.checked)} />
              <span>Usar proxy del visor (mismo origen; recomendado para localhost/CORS)</span>
            </label>

            {form.auth.type === "basic" ? (
              <div className="row">
                <div className="field"><label>Usuario</label><input value={form.auth.username || ""} onChange={(e) => setAuth("username", e.target.value)} /></div>
                <div className="field"><label>Clave</label><input type="password" value={form.auth.password || ""} placeholder={secretHint(form.auth)} onChange={(e) => setAuth("password", e.target.value)} /></div>
              </div>
            ) : null}
            {form.auth.type === "apikey" ? (
              <div className="row">
                <div className="field"><label>Token</label><input value={form.auth.token || ""} placeholder={secretHint(form.auth)} onChange={(e) => setAuth("token", e.target.value)} /></div>
                <div className="field"><label>Header</label><input value={form.auth.header || "X-API-Key"} onChange={(e) => setAuth("header", e.target.value)} /></div>
              </div>
            ) : null}
            {form.auth.type === "bearer" ? (
              <div className="field"><label>Token</label><input value={form.auth.token || ""} placeholder={secretHint(form.auth)} onChange={(e) => setAuth("token", e.target.value)} /></div>
            ) : null}

            {formError && <p className="err">{formError}</p>}
            <div className="actions">
              <button type="button" className="btn" onClick={() => setEditing(null)}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Guardando..." : "Guardar"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
