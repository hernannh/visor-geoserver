"use client";
import { memo, useEffect, useState } from "react";
import {
  IconGripVertical, IconEye, IconEyeOff, IconTrash, IconZoomScan,
  IconChevronDown, IconChevronUp, IconFilter, IconFilterOff, IconCheck, IconDeviceFloppy,
} from "@tabler/icons-react";
import { NO_GROUP, NO_GROUP_LABEL, rowKey } from "@/app/lib/groups";

const LayerRow = memo(function LayerRow({
  l, source, groupNames, expanded, armed, dragging, dropTarget,
  onToggleExpand, onToggleVisible, onSetOpacity, onRemoveLayer, onZoomTo, onSetCql,
  onSetLayerGroup, onPersistLayer, onArm, onDragStartRow, onDragOverRow, onDropRow,
  onDragEndRow, onMove,
}) {
  const cls = [
    "layer-row",
    expanded ? "is-open" : "",
    dragging ? "is-dragging" : "",
    dropTarget ? "is-drop-target" : "",
    l.visible ? "" : "is-hidden",
  ].filter(Boolean).join(" ");

  return (
    <div
      className={cls}

      draggable={armed}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; onDragStartRow(rowKey(l.uid)); }}
      onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); onDragOverRow(rowKey(l.uid)); }}
      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onDropRow(); }}
      onDragEnd={onDragEndRow}
    >
      <div className="layer-main">
        <button
          className="layer-handle"
          title="Arrastrar para reordenar (o con las flechas del teclado)"
          aria-label={`Reordenar ${l.name}`}
          onPointerDown={() => onArm(rowKey(l.uid))}
          onPointerUp={() => onArm(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") { e.preventDefault(); onMove(l.uid, -1); }
            else if (e.key === "ArrowDown") { e.preventDefault(); onMove(l.uid, 1); }
          }}
        >
          <IconGripVertical size={15} />
        </button>

        <button
          className="icon-btn mini"
          onClick={() => onToggleVisible(l.uid)}
          title={l.visible ? "Ocultar" : "Mostrar"}
          aria-label={l.visible ? `Ocultar ${l.name}` : `Mostrar ${l.name}`}
          aria-pressed={l.visible}
        >
          {l.visible ? <IconEye size={16} /> : <IconEyeOff size={16} />}
        </button>

        <button
          className="layer-name"
          onClick={() => onToggleExpand(l.uid)}
          aria-expanded={expanded}
          title={expanded ? "Ocultar detalle" : "Ver leyenda y detalle"}
        >
          <span className="layer-name-text">{l.name}</span>
          {l.cqlFilter ? <IconFilter size={13} className="layer-badge-ico" title="Con filtro CQL" /> : null}
          {expanded ? <IconChevronUp size={16} /> : <IconChevronDown size={16} />}
        </button>
      </div>

      <div className="layer-opacity">
        <input
          type="range" min="0" max="1" step="0.05"
          value={l.opacity ?? 1}
          onChange={(e) => onSetOpacity(l.uid, parseFloat(e.target.value))}
          aria-label={`Opacidad de ${l.name}`}
        />
        <span className="layer-opacity-val">{Math.round((l.opacity ?? 1) * 100)}%</span>
      </div>

      {expanded ? (
        <LayerDetail
          l={l}
          source={source}
          groupNames={groupNames}
          onZoomTo={onZoomTo}
          onRemoveLayer={onRemoveLayer}
          onSetCql={onSetCql}
          onSetLayerGroup={onSetLayerGroup}
          onPersistLayer={onPersistLayer}
        />
      ) : null}
    </div>
  );
});

export default LayerRow;

function LayerDetail({
  l, source, groupNames, onZoomTo, onRemoveLayer, onSetCql, onSetLayerGroup, onPersistLayer,
}) {
  const ws = l.workspace || source?.workspace;
  const qualified = ws ? `${ws}:${l.layer}` : l.layer;

  const legendUrl = source
    ? `/api/legend?source=${encodeURIComponent(l.sourceId)}&layer=${encodeURIComponent(qualified)}`
    : null;

  return (
    <div className="layer-detail">
      {legendUrl ? (
        <div className="layer-legend">
          <img
            className="legend-img"
            src={legendUrl}
            alt={`Leyenda de ${l.name}`}
            loading="lazy"
            onError={(e) => { e.currentTarget.parentNode.classList.add("legend-fail"); }}
          />
        </div>
      ) : null}

      <dl className="layer-meta">
        <dt>Fuente</dt>
        <dd>{source?.label || l.sourceId}</dd>
        <dt>Capa</dt>
        <dd><code>{qualified}</code></dd>
      </dl>

      <div className="layer-flags">
        {l.queryable ? (
          <span className="tag tag-ok"><IconCheck size={12} /> Consultable</span>
        ) : (
          <span className="tag" title="El servidor no permite GetFeatureInfo en esta capa: clickearla en el mapa no devuelve datos.">
            No consultable
          </span>
        )}
      </div>

      {l.abstract ? <p className="layer-abstract">{l.abstract}</p> : null}

      <GroupField uid={l.uid} value={l.group} names={groupNames} onSetLayerGroup={onSetLayerGroup} />

      <CqlField uid={l.uid} value={l.cqlFilter} onSetCql={onSetCql} />

      {l.uid.startsWith("dyn_") ? (
        <button
          className="btn btn-sm layer-persist"
          onClick={() => onPersistLayer(l.uid)}
          title="Sumarla al proyecto para que la vean todos, en esta categoría"
        >
          <IconDeviceFloppy size={14} /> Guardar en el proyecto
        </button>
      ) : null}

      <div className="layer-actions">
        {l.extent4326 ? (
          <button className="btn btn-sm" onClick={() => onZoomTo(l.extent4326)}>
            <IconZoomScan size={14} /> Zoom
          </button>
        ) : null}
        <button className="btn btn-sm btn-danger-ghost" onClick={() => onRemoveLayer(l.uid)}>
          <IconTrash size={14} /> Quitar
        </button>
      </div>
    </div>
  );
}

const NEW_GROUP = "__nueva__";

function GroupField({ uid, value, names, onSetLayerGroup }) {
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState("");
  const current = value || NO_GROUP;

  const options = names.includes(current) || current === NO_GROUP ? names : [...names, current];

  if (creating) {
    return (
      <form
        className="layer-group"
        onSubmit={(e) => {
          e.preventDefault();
          const name = draft.trim();
          if (name) onSetLayerGroup(uid, name);
          setCreating(false);
          setDraft("");
        }}
      >
        <label className="layer-group-label" htmlFor={`grp-new-${uid}`}>Nueva categoría</label>
        <div className="layer-group-row">
          <input
            id={`grp-new-${uid}`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Recursos Hídricos"
            autoFocus
            onKeyDown={(e) => { if (e.key === "Escape") { setCreating(false); setDraft(""); } }}
          />
          <button type="submit" className="icon-btn mini" disabled={!draft.trim()} title="Crear y mover acá">
            <IconCheck size={15} />
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="layer-group">
      <label className="layer-group-label" htmlFor={`grp-${uid}`}>Categoría</label>
      <select
        id={`grp-${uid}`}
        value={current}
        onChange={(e) => {
          if (e.target.value === NEW_GROUP) setCreating(true);
          else onSetLayerGroup(uid, e.target.value);
        }}
      >
        <option value={NO_GROUP}>{NO_GROUP_LABEL}</option>
        {options.map((n) => (
          <option key={n} value={n}>{n}</option>
        ))}
        <option value={NEW_GROUP}>Nueva categoría...</option>
      </select>
    </div>
  );
}

function CqlField({ uid, value, onSetCql }) {
  const [draft, setDraft] = useState(value ?? "");

  useEffect(() => { setDraft(value ?? ""); }, [value]);

  const current = value ?? "";
  const dirty = draft.trim() !== current;

  return (
    <form
      className="layer-cql"
      onSubmit={(e) => { e.preventDefault(); onSetCql(uid, draft.trim() || null); }}
    >
      <label className="layer-cql-label">Filtro CQL</label>
      <div className="layer-cql-row">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="depto = 'La Paz'"
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" className="icon-btn mini" disabled={!dirty} title="Aplicar filtro">
          <IconCheck size={15} />
        </button>
        <button
          type="button"
          className="icon-btn mini"
          disabled={!current}
          title="Quitar filtro"
          onClick={() => { setDraft(""); onSetCql(uid, null); }}
        >
          <IconFilterOff size={15} />
        </button>
      </div>
    </form>
  );
}
