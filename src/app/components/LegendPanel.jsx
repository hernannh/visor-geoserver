"use client";
import { memo, useMemo, useState } from "react";
import { IconX, IconListDetails } from "@tabler/icons-react";
import { buildTree, topLevel } from "@/app/lib/groups";

function LegendPanel({ activeLayers, sourcesById }) {
  const [open, setOpen] = useState(false);

  const visibles = useMemo(() => activeLayers.filter((l) => l.visible), [activeLayers]);

  const bloques = useMemo(() => (open ? topLevel(buildTree(visibles)) : []), [open, visibles]);

  if (!activeLayers.length) return null;

  if (!open) {
    return (
      <button
        className="legend-fab"
        onClick={() => setOpen(true)}
        title="Ver la leyenda de todas las capas visibles"
        aria-expanded="false"
      >
        <IconListDetails size={17} />
        <span>Leyenda</span>
      </button>
    );
  }

  return (
    <aside className="legend-panel" aria-label="Leyenda del mapa">
      <header className="legend-head">
        <IconListDetails size={16} />
        <span className="legend-head-title">Leyenda</span>
        {visibles.length ? <span className="legend-head-count">{visibles.length}</span> : null}
        <button className="icon-btn mini" onClick={() => setOpen(false)} title="Cerrar leyenda" aria-label="Cerrar leyenda">
          <IconX size={16} />
        </button>
      </header>

      <div className="legend-body">
        {visibles.length ? (
          bloques.map((n) => (
            <LegendBlock
              key={n.path || "__sin_categoria__"}
              node={n}
              sourcesById={sourcesById}

              soloBloque={bloques.length === 1}
            />
          ))
        ) : (
          <p className="legend-empty">No hay capas visibles. Prendé alguna en el panel para ver su simbología.</p>
        )}
      </div>
    </aside>
  );
}

export default memo(LegendPanel);

function LegendBlock({ node, sourcesById, soloBloque }) {
  const mostrarTitulo = !(node.esBandeja && soloBloque);
  return (
    <section className="legend-block" style={{ "--cat-depth": node.depth }}>
      {mostrarTitulo ? <h3 className="legend-cat">{node.label}</h3> : null}
      {(node.items || []).map((it) =>
        it.tipo === "cat" ? (
          <LegendBlock key={it.node.path} node={it.node} sourcesById={sourcesById} soloBloque={false} />
        ) : (
          <LegendItem key={it.layer.uid} l={it.layer} source={sourcesById.get(it.layer.sourceId)} />
        )
      )}
    </section>
  );
}

function LegendItem({ l, source }) {
  const ws = l.workspace || source?.workspace;
  const qualified = ws ? `${ws}:${l.layer}` : l.layer;
  const url = source
    ? `/api/legend?source=${encodeURIComponent(l.sourceId)}&layer=${encodeURIComponent(qualified)}`
    : null;

  return (
    <div className="legend-item">
      <span className="legend-item-name" title={l.name}>{l.name}</span>
      {url ? (
        <div className="legend-item-img">

          <img
            className="legend-img"
            src={url}
            alt={`Leyenda de ${l.name}`}
            loading="lazy"
            onError={(e) => { e.currentTarget.parentNode.classList.add("legend-fail"); }}
          />
        </div>
      ) : null}
    </div>
  );
}
