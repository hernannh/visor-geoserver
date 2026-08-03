"use client";
import { IconX, IconMapPin, IconAlertTriangle } from "@tabler/icons-react";

function fmtValue(v) {
  if (v === null || v === undefined) return "-";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

const HIDDEN = new Set(["geometry_name", "wkb_geometry", "ogc_fid", "the_geom"]);

function FeatureTable({ props }) {
  const rows = Object.entries(props || {}).filter(([k]) => !HIDDEN.has(k));
  if (!rows.length) return null;
  return (
    <table className="fi-table">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <th>{k}</th>
            <td>{fmtValue(v)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function FeatureBlock({ result }) {
  const { layer, features = [], error } = result;
  return (
    <div className="fi-block">
      <div className="fi-layer">
        <IconMapPin size={15} />
        <span>{layer.name}</span>
        <span className="fi-count">{features.length}</span>
        {error && <span className="fi-err"> - {error}</span>}
      </div>
      {features.map((f, i) => (
        <FeatureTable key={f.id ?? f.properties?.ogc_fid ?? `${layer.uid}-${i}`} props={f.properties} />
      ))}
    </div>
  );
}

export default function DetailPanel({ feature, onClose }) {
  if (!feature) return null;
  const [lng, lat] = feature.lngLat ? feature.lngLat.toArray() : [];

  return (
    <aside className="detail-panel">
      <button className="detail-close" onClick={onClose} title="Cerrar">
        <IconX size={18} />
      </button>
      <div className="detail-head">
        <h2 className="detail-title">Información del elemento</h2>
        {lng !== undefined && (
          <p className="detail-coord">
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </p>
        )}
      </div>

      {feature.loading ? (
        <div className="detail-body fi-loading">
          <div className="spinner" />
          <p>Consultando capas...</p>
        </div>
      ) : feature.empty ? (
        <div className="detail-body">
          <div className="fi-empty">
            <IconAlertTriangle size={20} />
            <p>No se encontraron elementos en este punto.</p>
          </div>
        </div>
      ) : (
        <div className="detail-body">

          {feature.results.map((r) => (
            <FeatureBlock key={r.layer.uid} result={r} />
          ))}
        </div>
      )}
    </aside>
  );
}
