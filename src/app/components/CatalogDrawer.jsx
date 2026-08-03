"use client";
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import useSWRImmutable from "swr/immutable";
import {
  IconSearch, IconPlus, IconCheck, IconChevronDown, IconChevronRight,
  IconX, IconAlertTriangle,
} from "@tabler/icons-react";
import { toast } from "@/app/lib/ui";

const fetchCaps = async (url) => {
  const r = await fetch(url);
  const d = await r.json();
  if (d.error) throw new Error(d.error);

  return (d.layers || []).map((l) => ({
    ...l,
    hay: `${l.name} ${l.title || ""} ${l.abstract || ""}`.toLowerCase(),
  }));
};

const capsKey = (sourceId) => `/api/capabilities?source=${encodeURIComponent(sourceId)}`;

export default function CatalogDrawer({ cfg, activeKeys, onAddLayer, onClose }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState({});

  const deferredQuery = useDeferredValue(query);
  const q = deferredQuery.trim().toLowerCase();
  const searching = q.length > 0;
  const isStale = query !== deferredQuery;

  const [counts, setCounts] = useState({});
  const report = useCallback((id, n) => {
    setCounts((prev) => (prev[id] === n ? prev : { ...prev, [id]: n }));
  }, []);

  const toggleSource = useCallback((sourceId) => {
    setOpen((p) => ({ ...p, [sourceId]: !p[sourceId] }));
  }, []);

  const noResults = searching && cfg.sources.every((s) => counts[s.id] === 0);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="drawer" role="dialog" aria-label="Agregar capas">
      <header className="drawer-head">
        <span className="drawer-title">Agregar capas</span>
        <button className="icon-btn" onClick={onClose} title="Cerrar" aria-label="Cerrar catálogo">
          <IconX size={18} />
        </button>
      </header>

      <div className="drawer-search">
        <div className="search">
          <IconSearch size={16} />
          <input
            placeholder="Buscar capas en todas las fuentes..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </div>
      </div>

      <div className="drawer-body">
        <div className={isStale ? "catalog-stale" : undefined}>
          {cfg.sources.length === 0 ? (
            <div className="empty">
              No hay fuentes configuradas.<br />
              <a href="/admin">Cargalas en administración</a>.
            </div>
          ) : null}
          {cfg.sources.map((s) => (
            <SourceGroup
              key={s.id}
              source={s}
              q={q}
              searching={searching}
              isOpen={!!open[s.id]}
              onToggle={toggleSource}
              activeKeys={activeKeys}
              onAddLayer={onAddLayer}
              onReport={report}
            />
          ))}
          {noResults ? <div className="empty">Sin resultados.</div> : null}
        </div>
      </div>
    </div>
  );
}

const SourceGroup = memo(function SourceGroup({
  source, q, searching, isOpen, onToggle, activeKeys, onAddLayer, onReport,
}) {
  const shouldFetch = isOpen || searching;
  const { data, error, isLoading } = useSWRImmutable(
    shouldFetch ? capsKey(source.id) : null,
    fetchCaps,
    { onError: (e) => toast.error(`Catálogo: ${e.message}`) }
  );

  const list = data || [];

  const matches = useMemo(() => (q ? list.filter((l) => l.hay.includes(q)) : list), [list, q]);

  const n = isLoading ? -1 : q ? matches.length : 0;
  useEffect(() => { onReport(source.id, n); }, [onReport, source.id, n]);

  const handleToggle = useCallback(() => onToggle(source.id), [onToggle, source.id]);

  if (searching) {
    if (!matches.length) return null;
    return (
      <div className="cat-group">
        <div className="cat-group-head">{source.label} - {matches.length}</div>
        <Rows list={matches} sourceId={source.id} activeKeys={activeKeys} onAddLayer={onAddLayer} />
      </div>
    );
  }

  return (
    <div className="cat-group">
      <button className="cat-group-head btn-like" onClick={handleToggle} aria-expanded={isOpen}>
        {isOpen ? <IconChevronDown size={16} /> : <IconChevronRight size={16} />}
        <span>{source.label}</span>
      </button>
      {isOpen ? (
        <div className="cat-list">
          {isLoading ? <div className="hint small">Cargando capas...</div> : null}
          {error ? (
            <div className="cat-err"><IconAlertTriangle size={14} /> {error.message}</div>
          ) : null}
          {data && list.length === 0 ? <div className="hint small">Sin capas.</div> : null}
          <Rows list={list} sourceId={source.id} activeKeys={activeKeys} onAddLayer={onAddLayer} />
        </div>
      ) : null}
    </div>
  );
});

function Rows({ list, sourceId, activeKeys, onAddLayer }) {
  return list.map((l) => (
    <CatalogRow key={l.name} l={l} sourceId={sourceId} activeKeys={activeKeys} onAddLayer={onAddLayer} />
  ));
}

const CatalogRow = memo(function CatalogRow({ l, sourceId, activeKeys, onAddLayer }) {
  const [ws, layer] = l.name.includes(":") ? l.name.split(":") : ["", l.name];
  const isActive = activeKeys.has(`${sourceId}|${ws}|${layer}`);
  return (
    <div className="cat-row">
      <div className="cat-row-info">
        <div className="cat-row-title">{l.title || l.name}</div>
        <div className="cat-row-name">{l.name}{l.queryable ? " - consultable" : ""}</div>
      </div>
      {isActive ? (
        <span className="cat-added" title="Ya en el mapa"><IconCheck size={16} /> En mapa</span>
      ) : (
        <button
          className="icon-btn mini"
          onClick={() => onAddLayer(l, sourceId)}
          title="Añadir al mapa"
          aria-label={`Añadir ${l.title || l.name} al mapa`}
        >
          <IconPlus size={16} />
        </button>
      )}
    </div>
  );
});
