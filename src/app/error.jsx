"use client";

export default function Error({ error, reset }) {
  return (
    <div className="boot">
      <h2>No se pudo iniciar el visor</h2>
      <p className="hint">{error?.message || "Error inesperado."}</p>
      {error?.digest && <p className="hint small">ref: {error.digest}</p>}
      <div className="actions">
        <button className="btn btn-primary" onClick={reset}>Reintentar</button>
        <a className="btn" href="/admin">Ir a administración</a>
      </div>
    </div>
  );
}
