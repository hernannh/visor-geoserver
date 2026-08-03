"use client";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";
import { IconPlus, IconEdit, IconTrash, IconRefresh, IconEye, IconEyeOff } from "@tabler/icons-react";
import { toast, confirmDialog } from "@/app/lib/ui";
import { NO_GROUP, groupLabel, buildTree, flattenTree, groupNames, normalizeGroup } from "@/app/lib/groups";

const EMPTY = {
  name: "", layer: "", workspace: "", sourceId: "", group: "",
  visible: false, opacity: 1, queryable: true, zIndex: 0, description: "",
};

const getJson = (url) => fetch(url, { cache: "no-store" }).then((r) => r.json());

export default function LayersManager() {
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const layersReq = useSWR("/api/layers", getJson);
  const sourcesReq = useSWR("/api/sources", getJson);
  const layers = layersReq.data?.layers;
  const sources = sourcesReq.data?.sources || [];

  const loadAll = useCallback(
    () => Promise.all([layersReq.mutate(), sourcesReq.mutate()]),
    [layersReq, sourcesReq]
  );

  const srcById = useMemo(() => new Map(sources.map((s) => [s.id, s])), [sources]);
  const srcLabel = (id) => srcById.get(id)?.label || id;

  const enOrden = useMemo(() => flattenTree(buildTree(layers || [])), [layers]);

  const categorias = useMemo(() => groupNames(layers || []), [layers]);

  const cuentaPorCategoria = useMemo(() => {
    const m = new Map();
    for (const l of layers || []) {
      const k = normalizeGroup(l.group);
      m.set(k, (m.get(k) || 0) + 1);
    }
    return m;
  }, [layers]);

  function openNew() {
    if (!sources.length) { toast.info("Primero creá una fuente en la pestaña Fuentes."); return; }
    setForm({ ...EMPTY, sourceId: sources[0].id }); setEditing("new"); setFormError("");
  }
  function openEdit(l) { setForm({ ...EMPTY, ...structuredClone(l) }); setEditing(l); setFormError(""); }

  function set(k, v) { setForm((p) => ({ ...p, [k]: v })); }

  async function save(e) {
    e.preventDefault();
    setSaving(true); setFormError("");
    const isEdit = editing && editing !== "new";
    const url = isEdit ? `/api/layers/${editing.id}` : "/api/layers";
    const method = isEdit ? "PUT" : "POST";
    try {
      const r = await fetch(url, {
        method, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, opacity: Number(form.opacity), zIndex: Number(form.zIndex) }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Error al guardar");
      setEditing(null);
      toast.success(editing === "new" ? "Capa creada." : "Cambios guardados.");
      await loadAll();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(l) {
    const ok = await confirmDialog({
      title: "Borrar capa",
      message: `¿Borrar "${l.name}" (${l.id})?`,
      confirmText: "Borrar", cancelText: "Cancelar", danger: true,
    });
    if (!ok) return;
    const r = await fetch(`/api/layers/${l.id}`, { method: "DELETE" });
    const d = await r.json();
    if (!r.ok) { toast.error(d.error || "No se pudo borrar"); return; }
    toast.success("Capa borrada.");
    await loadAll();
  }

  if (layersReq.isLoading || !layers) return <p className="hint">Cargando capas...</p>;

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <button className="btn btn-primary btn-sm" onClick={openNew}>
          <IconPlus size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> Nueva capa
        </button>
        <button className="btn btn-sm" onClick={loadAll} style={{ marginLeft: 8 }} title="Recargar">
          <IconRefresh size={15} style={{ verticalAlign: "middle" }} />
        </button>
        <span className="hint" style={{ marginLeft: 10 }}>Las capas preconfiguradas aparecen al arrancar el visor.</span>
      </div>

      {layers.length === 0 && <p className="empty">No hay capas preconfiguradas.</p>}

      {enOrden.map((l, i) => {
        const cat = normalizeGroup(l.group);

        const nuevaCat = i === 0 || normalizeGroup(enOrden[i - 1].group) !== cat;
        const tramos = cat ? cat.split("/") : [];
        return (
          <div key={l.id}>
            {nuevaCat && (
              <h3 className="adm-group-head" style={{ "--cat-depth": Math.max(0, tramos.length - 1) }}>

                {tramos.length > 1 && (
                  <span className="adm-group-path">{tramos.slice(0, -1).join(" / ")} /</span>
                )}
                <span>{groupLabel(cat)}</span>
                <span className="adm-group-count">{cuentaPorCategoria.get(cat)}</span>
              </h3>
            )}
            <div className="card" style={{ "--cat-depth": tramos.length }}>
              <div className="card-head">
                <div>
                  <p className="card-title">
                    {l.visible ? <IconEye size={15} style={{ verticalAlign: "middle", marginRight: 6, color: "#137333" }} />
                      : <IconEyeOff size={15} style={{ verticalAlign: "middle", marginRight: 6, color: "#bdc1c6" }} />}
                    {l.name}
                  </p>
                  <p className="card-sub">{l.workspace ? `${l.workspace}:` : ""}{l.layer} - {srcLabel(l.sourceId)}</p>
                </div>
                <div className="actions" style={{ margin: 0 }}>
                  <button className="btn btn-sm" onClick={() => openEdit(l)} title="Editar"><IconEdit size={15} /></button>
                  <button className="btn btn-sm btn-danger" onClick={() => remove(l)} title="Borrar"><IconTrash size={15} /></button>
                </div>
              </div>
              <div className="card-tags">
                <span className="tag">{l.id}</span>
                <span className="tag">z:{l.zIndex ?? 0}</span>
                <span className="tag">opacidad {l.opacity ?? 1}</span>
                {l.queryable && <span className="tag">consultable</span>}
              </div>
            </div>
          </div>
        );
      })}

      {editing && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={save}>
            <h2>{editing === "new" ? "Nueva capa" : `Editar "${editing.name}"`}</h2>
            <p className="sub">Capa WMS preconfigurada del visor.</p>
            <div className="field">
              <label>Nombre visible *</label>
              <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Capitales" required />
            </div>
            <div className="row">
              <div className="field">
                <label>Capa técnica (layer) *</label>
                <input value={form.layer} onChange={(e) => set("layer", e.target.value)} placeholder="bol_capitales" required />
              </div>
              <div className="field">
                <label>Fuente *</label>
                <select value={form.sourceId} onChange={(e) => set("sourceId", e.target.value)} required>
                  {sources.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </div>
            </div>
            <div className="row">
              <div className="field">
                <label>Workspace</label>
                <input value={form.workspace} onChange={(e) => set("workspace", e.target.value)} placeholder="(usa el de la fuente)" />
              </div>
              <div className="field">
                <label>Categoría</label>

                <input
                  value={form.group}
                  onChange={(e) => set("group", e.target.value)}
                  placeholder="Recursos Hídricos"
                  list="adm-categorias"
                  autoComplete="off"
                />
                <datalist id="adm-categorias">
                  {categorias.map((c) => <option key={c} value={c} />)}
                </datalist>
                <span className="hint small">
                  Vacío = queda en "{groupLabel(NO_GROUP)}". Con "/" se anida:
                  <code>Recursos Hídricos/Superficiales</code>.
                </span>
              </div>
            </div>
            <div className="row">
              <div className="field">
                <label>zIndex</label>
                <input type="number" value={form.zIndex} onChange={(e) => set("zIndex", e.target.value)} />
              </div>
              <div className="field">
                <label>Opacidad: {Number(form.opacity).toFixed(2)}</label>
                <input type="range" min="0" max="1" step="0.05" value={form.opacity} onChange={(e) => set("opacity", e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label>Descripción</label>
              <textarea rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} />
            </div>
            <div style={{ display: "flex", gap: 20, marginBottom: 8 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                <input type="checkbox" checked={form.visible} onChange={(e) => set("visible", e.target.checked)} /> Visible al arrancar
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                <input type="checkbox" checked={form.queryable} onChange={(e) => set("queryable", e.target.checked)} /> Consultable (GetFeatureInfo)
              </label>
            </div>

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
