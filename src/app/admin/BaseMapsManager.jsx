"use client";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { IconPlus, IconTrash, IconCheck, IconRefresh, IconMapPin } from "@tabler/icons-react";
import { toast, confirmDialog } from "@/app/lib/ui";
import { BASEMAP_CATEGORIES } from "@/app/lib/basemaps";

const KEY = "/api/basemaps";
const getJson = (url) => fetch(url, { cache: "no-store" }).then((r) => r.json());

export default function BaseMapsManager() {
  const { data, isLoading, mutate: reload } = useSWR(KEY, getJson);
  const [busy, setBusy] = useState(false);

  const catalog = data?.catalog || [];
  const missing = useMemo(() => catalog.filter((b) => !b.present), [catalog]);

  const groups = useMemo(() => {
    const byCat = new Map();
    for (const b of catalog) {
      if (!byCat.has(b.category)) byCat.set(b.category, []);
      byCat.get(b.category).push(b);
    }
    return BASEMAP_CATEGORIES.filter((c) => byCat.has(c.id)).map((c) => ({
      ...c,
      items: byCat.get(c.id),
    }));
  }, [catalog]);

  async function post(ids, msg) {
    setBusy(true);
    try {
      const r = await fetch(KEY, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ids ? { ids } : {}),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudo agregar");
      toast.success(msg(d.added?.length ?? 0));
      await reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(b) {
    const ok = await confirmDialog({
      title: "Quitar mapa base",
      message: `¿Quitar "${b.name}" del visor?`,
      confirmText: "Quitar", cancelText: "Cancelar", danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      const r = await fetch(`${KEY}?id=${encodeURIComponent(b.id)}`, { method: "DELETE" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "No se pudo quitar");
      toast.success("Mapa base quitado.");
      await reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (isLoading || !data) return <p className="hint">Cargando mapas base...</p>;

  return (
    <div>
      <div className="bm-bar">
        <span className="hint">
          {data.inConfig} en el visor - {missing.length} del catálogo sin agregar
        </span>
        <span style={{ flex: 1 }} />
        {missing.length ? (
          <button
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={() => post(null, (n) => `${n} mapa(s) base agregado(s).`)}
          >
            <IconPlus size={15} /> Agregar los {missing.length} que faltan
          </button>
        ) : (
          <span className="tag tag-ok"><IconCheck size={12} /> Catálogo completo</span>
        )}
        <button className="btn btn-sm" disabled={busy} onClick={() => reload()} title="Recargar">
          <IconRefresh size={15} />
        </button>
      </div>

      {groups.map((g) => (
        <div className="bm-group" key={g.id}>
          <h3 className="bm-group-head">{g.label}</h3>
          <div className="bm-items">
            {g.items.map((b) => (
              <div className={`bm-item ${b.present ? "is-present" : ""}`} key={b.id}>
                <div className="bm-item-info">
                  <span className="bm-item-name">
                    {b.name}
                    {b.id === data.activeId ? (
                      <span className="tag tag-ok" style={{ marginLeft: 6 }}>
                        <IconMapPin size={11} /> activa
                      </span>
                    ) : null}
                  </span>
                  <span className="bm-item-sub">z hasta {b.maxZoom} - {b.attribution}</span>
                </div>
                {b.present ? (
                  <button
                    className="icon-btn mini danger"
                    disabled={busy}
                    title="Quitar del visor"
                    aria-label={`Quitar ${b.name}`}
                    onClick={() => remove(b)}
                  >
                    <IconTrash size={15} />
                  </button>
                ) : (
                  <button
                    className="icon-btn mini"
                    disabled={busy}
                    title="Agregar al visor"
                    aria-label={`Agregar ${b.name}`}
                    onClick={() => post([b.id], () => `"${b.name}" agregado.`)}
                  >
                    <IconPlus size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      {data.extra?.length ? (
        <div className="bm-group">
          <h3 className="bm-group-head">Fuera del catálogo (cargadas a mano)</h3>
          <div className="bm-items">
            {data.extra.map((b) => (
              <div className="bm-item is-present" key={b.id}>
                <div className="bm-item-info">
                  <span className="bm-item-name">{b.name}</span>
                  <span className="bm-item-sub">{b.id}</span>
                </div>
                <button
                  className="icon-btn mini danger"
                  disabled={busy}
                  title="Quitar del visor"
                  onClick={() => remove(b)}
                >
                  <IconTrash size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
