"use client";
import { memo, useCallback, useMemo, useRef, useState } from "react";
import {
  IconX, IconMenu2, IconPlus, IconMap2, IconChevronDown, IconChevronUp, IconStack2,
  IconChevronRight, IconEye, IconEyeOff, IconGripVertical,
  IconChevronsDown, IconChevronsUp,
} from "@tabler/icons-react";
import LayerRow from "@/app/components/LayerRow";
import CatalogDrawer from "@/app/components/CatalogDrawer";
import { BASEMAP_CATEGORIES, categoryOf, catalogRank } from "@/app/lib/basemaps";
import {
  NO_GROUP, SEP, ROW, GROUP, buildTree, topLevel, flattenTree, groupNames,
  normalizeGroup, isDescendant, rebase, rowKey, groupKey, parseKey,
} from "@/app/lib/groups";

function Sidebar({
  cfg, sourcesById, activeLayers, baseLayerId, activeKeys,
  collapsed, onToggleCollapse,
  onAddLayer, onRemoveLayer, onToggleVisible, onSetOpacity, onSetBaseLayer,
  onZoomTo, onReorder, onSetCql, onSetLayerGroup, onToggleGroupVisible,
  onPersistLayer,
}) {
  const [expandedUid, setExpandedUid] = useState(null);
  const [catalogOpen, setCatalogOpen] = useState(false);

  const toggleExpand = useCallback((uid) => {
    setExpandedUid((prev) => (prev === uid ? null : uid));
  }, []);

  const [folded, setFolded] = useState(() => {
    const paths = new Set(groupNames(activeLayers));
    if (activeLayers.some((l) => !normalizeGroup(l.group))) paths.add(NO_GROUP);
    return paths;
  });

  const toggleFold = useCallback((path) => {
    setFolded((prev) => {
      const next = new Set(prev);
      next.has(path) ? next.delete(path) : next.add(path);
      return next;
    });
  }, []);

  const catPaths = useMemo(() => {
    const paths = groupNames(activeLayers);
    return activeLayers.some((l) => !normalizeGroup(l.group)) ? [...paths, NO_GROUP] : paths;
  }, [activeLayers]);

  const algunaAbierta = catPaths.some((p) => !folded.has(p));

  const toggleAll = useCallback(() => {
    setFolded((prev) => (catPaths.some((p) => !prev.has(p)) ? new Set(catPaths) : new Set()));
  }, [catPaths]);

  const handleAddLayer = useCallback(
    (cat, sourceId) => {
      setFolded((prev) => {
        if (!prev.has(NO_GROUP)) return prev;
        const next = new Set(prev);
        next.delete(NO_GROUP);
        return next;
      });
      onAddLayer(cat, sourceId);
    },
    [onAddLayer]
  );

  if (collapsed) {
    return (
      <button className="sidebar-open-btn" onClick={onToggleCollapse} title="Abrir panel">
        <IconMenu2 size={20} />
      </button>
    );
  }

  return (
    <aside className="sidebar">
      <header className="sidebar-head">
        <span className="sidebar-title">{cfg.meta?.title || "Visor GeoServer"}</span>
        <button className="icon-btn" onClick={onToggleCollapse} title="Contraer">
          <IconX size={18} />
        </button>
      </header>

      <div className="sidebar-actions">
        <button className="btn btn-primary btn-block" onClick={() => setCatalogOpen(true)}>
          <IconPlus size={16} /> Agregar capas
        </button>
      </div>

      {catPaths.length > 1 ? (
        <div className="list-bar">
          <button onClick={toggleAll} title={algunaAbierta ? "Plegar todas las categorías" : "Desplegar todas las categorías"}>
            {algunaAbierta ? <IconChevronsUp size={15} /> : <IconChevronsDown size={15} />}
            {algunaAbierta ? "Plegar todo" : "Desplegar todo"}
          </button>
        </div>
      ) : null}

      <LayerList
        activeLayers={activeLayers}
        sourcesById={sourcesById}
        expandedUid={expandedUid}
        onToggleExpand={toggleExpand}
        onToggleVisible={onToggleVisible}
        onSetOpacity={onSetOpacity}
        onRemoveLayer={onRemoveLayer}
        onZoomTo={onZoomTo}
        onSetCql={onSetCql}
        onReorder={onReorder}
        onSetLayerGroup={onSetLayerGroup}
        onToggleGroupVisible={onToggleGroupVisible}
        onPersistLayer={onPersistLayer}
        folded={folded}
        onToggleFold={toggleFold}
        onOpenCatalog={() => setCatalogOpen(true)}
      />

      <BaseMapPicker cfg={cfg} baseLayerId={baseLayerId} onSetBaseLayer={onSetBaseLayer} />

      {catalogOpen ? (
        <CatalogDrawer
          cfg={cfg}
          activeKeys={activeKeys}
          onAddLayer={handleAddLayer}
          onClose={() => setCatalogOpen(false)}
        />
      ) : null}
    </aside>
  );
}

export default memo(Sidebar);

function LayerList({
  activeLayers, sourcesById, expandedUid, onToggleExpand, onToggleVisible,
  onSetOpacity, onRemoveLayer, onZoomTo, onSetCql, onReorder, onSetLayerGroup,
  onToggleGroupVisible, onPersistLayer, folded, onToggleFold, onOpenCatalog,
}) {
  const root = useMemo(() => buildTree(activeLayers), [activeLayers]);
  const bloques = useMemo(() => topLevel(root), [root]);
  const names = useMemo(() => groupNames(activeLayers), [activeLayers]);

  const [armed, setArmed] = useState(null);
  const [dragKey, setDragKey] = useState(null);
  const [overKey, setOverKey] = useState(null);

  const dragRef = useRef(null);
  const overRef = useRef(null);

  const beginDrag = useCallback((key) => { dragRef.current = key; setDragKey(key); }, []);
  const hoverOver = useCallback((key) => { overRef.current = key; setOverKey(key); }, []);

  const flat = useMemo(
    () => flattenTree(root).map((l) => ({ uid: l.uid, group: normalizeGroup(l.group) })),
    [root]
  );

  const commitRow = useCallback(
    (fromUid, target) => {
      if (!fromUid || !target) return;
      const items = flat.map((x) => ({ ...x }));
      const from = items.findIndex((x) => x.uid === fromUid);
      if (from < 0) return;
      const [moved] = items.splice(from, 1);

      if (target.kind === ROW) {
        if (target.id === fromUid) return;
        const to = items.findIndex((x) => x.uid === target.id);
        if (to < 0) return;
        moved.group = items[to].group;
        items.splice(to, 0, moved);
      } else {
        const destino = normalizeGroup(target.id);
        const to = items.findIndex((x) => enSubarbol(x.group, destino));
        if (to < 0) return;
        moved.group = destino;
        items.splice(to, 0, moved);
      }
      onReorder(items);
    },
    [flat, onReorder]
  );

  const commitGroup = useCallback(
    (fromPath, toPath) => {
      const desde = normalizeGroup(fromPath);
      const hasta = normalizeGroup(toPath);
      if (desde === hasta || desde === NO_GROUP) return;

      if (isDescendant(hasta, desde)) return;

      const padreDestino = hasta.includes(SEP) ? hasta.slice(0, hasta.lastIndexOf(SEP)) : NO_GROUP;
      const etiqueta = desde.includes(SEP) ? desde.slice(desde.lastIndexOf(SEP) + SEP.length) : desde;
      const nuevoPath = padreDestino === NO_GROUP ? etiqueta : padreDestino + SEP + etiqueta;

      const items = flat.map((x) => ({ ...x }));
      const rama = items.filter((x) => enSubarbol(x.group, desde));
      if (!rama.length) return;
      const resto = items.filter((x) => !enSubarbol(x.group, desde));
      const to = resto.findIndex((x) => enSubarbol(x.group, hasta));
      if (to < 0) return;

      for (const it of rama) it.group = rebase(it.group, desde, nuevoPath);
      resto.splice(to, 0, ...rama);
      onReorder(resto);
    },
    [flat, onReorder]
  );

  const reset = useCallback(() => {
    dragRef.current = null;
    overRef.current = null;
    setDragKey(null);
    setOverKey(null);
    setArmed(null);
  }, []);

  const handleDrop = useCallback(() => {
    const drag = dragRef.current ? parseKey(dragRef.current) : null;
    const over = overRef.current ? parseKey(overRef.current) : null;
    if (drag && over) {
      if (drag.kind === ROW) commitRow(drag.id, over);
      else if (over.kind === GROUP) commitGroup(drag.id, over.id);
    }
    reset();
  }, [commitRow, commitGroup, reset]);

  const moveRow = useCallback(
    (uid, delta) => {
      const from = flat.findIndex((x) => x.uid === uid);
      const to = from + delta;
      if (from < 0 || to < 0 || to >= flat.length) return;
      commitRow(uid, { kind: ROW, id: flat[to].uid });
    },
    [flat, commitRow]
  );

  const moveGroup = useCallback(
    (path, delta) => {
      const hermanas = hermanasDe(root, normalizeGroup(path));
      const from = hermanas.indexOf(normalizeGroup(path));
      const to = from + delta;
      if (from < 0 || to < 0 || to >= hermanas.length) return;

      if (delta < 0) commitGroup(path, hermanas[to]);
      else if (to + 1 < hermanas.length) commitGroup(path, hermanas[to + 1]);
      else commitGroup(hermanas[to], path);
    },
    [root, commitGroup]
  );

  if (!activeLayers.length) {
    return (
      <div className="layer-list layer-list-empty">
        <div className="empty-cta">
          <IconStack2 size={28} />
          <p>Todavía no hay capas en el mapa.</p>
          <button className="btn btn-primary btn-sm" onClick={onOpenCatalog}>
            <IconPlus size={15} /> Agregar capas
          </button>
        </div>
      </div>
    );
  }

  const comunes = {
    sourcesById, expandedUid, folded, armed, dragKey, overKey, names,
    onToggleExpand, onToggleVisible, onSetOpacity, onRemoveLayer, onZoomTo, onSetCql,
    onSetLayerGroup, onPersistLayer, onToggleGroupVisible, onToggleFold,
    onArm: setArmed, onDragStart: beginDrag, onDragOver: hoverOver,
    onDrop: handleDrop, onDragEnd: reset, onMoveRow: moveRow, onMoveGroup: moveGroup,
  };

  return (
    <div className="layer-list">
      {bloques.map((n) => (
        <CategoryBlock key={n.path || "__sin_categoria__"} node={n} {...comunes} />
      ))}
    </div>
  );
}

const enSubarbol = (path, raiz) =>
  raiz === NO_GROUP ? path === NO_GROUP : path === raiz || path.startsWith(raiz + SEP);

function hermanasDe(root, path) {
  const padre = path.includes(SEP) ? path.slice(0, path.lastIndexOf(SEP)) : NO_GROUP;
  const buscar = (n) => {
    if (n.path === padre) return n;
    for (const c of n.children) { const r = buscar(c); if (r) return r; }
    return null;
  };
  const nodo = buscar(root);
  if (!nodo) return [];
  return (nodo.items || []).filter((it) => it.tipo === "cat").map((it) => it.node.path);
}

function CategoryBlock({ node, ...p }) {
  const plegada = p.folded.has(node.path);
  const key = groupKey(node.path);
  return (
    <section
      className={[
        "cat-block",
        p.dragKey === key ? "is-dragging" : "",
        p.overKey === key && p.dragKey && p.dragKey !== key ? "is-drop-target" : "",
      ].filter(Boolean).join(" ")}
      style={{ "--cat-depth": node.depth }}
    >
      <CategoryHead
        node={node}
        folded={plegada}
        armed={p.armed === key}
        onToggleFold={p.onToggleFold}
        onToggleGroupVisible={p.onToggleGroupVisible}
        onArm={p.onArm}
        onDragStart={p.onDragStart}
        onDragOver={p.onDragOver}
        onDrop={p.onDrop}
        onDragEnd={p.onDragEnd}
        onMove={p.onMoveGroup}
      />

      {plegada ? null : (
        <div className="cat-rows">
          {(node.items || []).map((it) =>
            it.tipo === "cat" ? (
              <CategoryBlock key={it.node.path} node={it.node} {...p} />
            ) : (
              <LayerRow
                key={it.layer.uid}
                l={it.layer}
                source={p.sourcesById.get(it.layer.sourceId)}
                groupNames={p.names}
                expanded={p.expandedUid === it.layer.uid}
                armed={p.armed === rowKey(it.layer.uid)}
                dragging={p.dragKey === rowKey(it.layer.uid)}
                dropTarget={
                  p.overKey === rowKey(it.layer.uid) &&
                  p.dragKey !== null && p.dragKey !== rowKey(it.layer.uid)
                }
                onToggleExpand={p.onToggleExpand}
                onToggleVisible={p.onToggleVisible}
                onSetOpacity={p.onSetOpacity}
                onRemoveLayer={p.onRemoveLayer}
                onZoomTo={p.onZoomTo}
                onSetCql={p.onSetCql}
                onSetLayerGroup={p.onSetLayerGroup}
                onPersistLayer={p.onPersistLayer}
                onArm={p.onArm}
                onDragStartRow={p.onDragStart}
                onDragOverRow={p.onDragOver}
                onDropRow={p.onDrop}
                onDragEndRow={p.onDragEnd}
                onMove={p.onMoveRow}
              />
            )
          )}
        </div>
      )}
    </section>
  );
}

const CategoryHead = memo(function CategoryHead({
  node, folded, armed, onToggleFold, onToggleGroupVisible, onArm,
  onDragStart, onDragOver, onDrop, onDragEnd, onMove,
}) {
  const { total, shown } = contarSubarbol(node);
  const allOn = total > 0 && shown === total;
  const someOn = shown > 0 && !allOn;
  const key = groupKey(node.path);

  return (
    <div
      className="cat-head"
      draggable={armed}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; onDragStart(key); }}
      onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); onDragOver(key); }}
      onDrop={(e) => { e.preventDefault(); onDrop(); }}
      onDragEnd={onDragEnd}
    >

      {node.esBandeja ? (
        <span className="cat-handle is-fixed" aria-hidden="true"><IconGripVertical size={14} /></span>
      ) : (
        <button
          className="cat-handle"
          title="Arrastrar para mover la categoría entera (o con las flechas del teclado)"
          aria-label={`Mover la categoría ${node.label}`}
          onPointerDown={() => onArm(key)}
          onPointerUp={() => onArm(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowUp") { e.preventDefault(); onMove(node.path, -1); }
            else if (e.key === "ArrowDown") { e.preventDefault(); onMove(node.path, 1); }
          }}
        >
          <IconGripVertical size={14} />
        </button>
      )}

      <button
        className="cat-toggle"
        onClick={() => onToggleFold(node.path)}
        aria-expanded={!folded}
        title={folded ? "Desplegar categoría" : "Plegar categoría"}
      >
        {folded ? <IconChevronRight size={15} /> : <IconChevronDown size={15} />}
        <span className={`cat-name ${node.esBandeja ? "is-untagged" : ""}`}>{node.label}</span>

        <span className="cat-count">{someOn ? `${shown}/${total}` : total}</span>
      </button>

      <button
        className={`icon-btn mini ${someOn ? "is-partial" : ""}`}
        onClick={() => onToggleGroupVisible(node.path, !allOn)}
        title={allOn ? `Ocultar ${node.label}` : `Mostrar ${node.label}`}
        aria-label={allOn ? `Ocultar la categoría ${node.label}` : `Mostrar la categoría ${node.label}`}
        aria-pressed={allOn}
      >
        {allOn ? <IconEye size={15} /> : <IconEyeOff size={15} />}
      </button>
    </div>
  );
});

function contarSubarbol(node) {
  let total = 0, shown = 0;
  const rec = (n) => {
    for (const l of n.layers) { total++; if (l.visible) shown++; }
    for (const c of n.children || []) rec(c);
  };
  rec(node);
  return { total, shown };
}

function BaseMapPicker({ cfg, baseLayerId, onSetBaseLayer }) {
  const [open, setOpen] = useState(false);
  const current = cfg.baseLayers.find((b) => b.id === baseLayerId) || cfg.baseLayers[0];

  const groups = useMemo(() => {
    const byCat = new Map();
    for (const b of cfg.baseLayers) {
      const c = categoryOf(b);
      if (!byCat.has(c)) byCat.set(c, []);
      byCat.get(c).push(b);
    }
    return BASEMAP_CATEGORIES.filter((c) => byCat.has(c.id)).map((c) => ({
      ...c,
      items: byCat.get(c.id).sort((a, b) => catalogRank(a.id) - catalogRank(b.id)),
    }));
  }, [cfg]);

  return (
    <div className={`basemap ${open ? "is-open" : ""}`}>
      {open ? (
        <div className="basemap-options" role="radiogroup" aria-label="Mapa base">
          {groups.map((g) => (
            <div className="basemap-group" key={g.id}>
              <div className="basemap-group-head">{g.label}</div>
              {g.items.map((b) => (
                <label key={b.id} className={`base-radio ${b.id === baseLayerId ? "on" : ""}`}>
                  <input
                    type="radio"
                    name="baseLayer"
                    checked={b.id === baseLayerId}
                    onChange={() => { onSetBaseLayer(b.id); setOpen(false); }}
                  />
                  <span>{b.name}</span>
                </label>
              ))}
            </div>
          ))}
        </div>
      ) : null}
      <button className="basemap-current" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <IconMap2 size={16} />
        <span className="basemap-label">Mapa base</span>
        <span className="basemap-value">{current?.name || "-"}</span>
        {open ? <IconChevronDown size={16} /> : <IconChevronUp size={16} />}
      </button>
    </div>
  );
}
