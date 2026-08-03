"use client";
import { useState } from "react";
import { IconArrowLeft, IconServer2, IconStack2, IconMap2 } from "@tabler/icons-react";
import SourcesManager from "./SourcesManager";
import LayersManager from "./LayersManager";
import BaseMapsManager from "./BaseMapsManager";
import ToastHost from "@/app/components/ToastHost";
import ConfirmHost from "@/app/components/ConfirmHost";

export default function AdminPage() {
  const [tab, setTab] = useState("sources");
  return (
    <main className="admin">
      <header className="admin-head">
        <div>
          <h1>Administración del visor</h1>
          <p className="sub">Gestioná fuentes GeoServer y capas del visor. Los cambios se guardan en <code>config.json</code> (con backup).</p>
        </div>

        <a className="btn btn-sm btn-primary" href="/" title="Volver al visor">
          <IconArrowLeft size={16} />
          Volver al visor
        </a>
      </header>

      <nav className="tabs">
        <button className={`sidebar-tab ${tab === "sources" ? "on" : ""}`} onClick={() => setTab("sources")}>
          <IconServer2 size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> Fuentes
        </button>
        <button className={`sidebar-tab ${tab === "layers" ? "on" : ""}`} onClick={() => setTab("layers")}>
          <IconStack2 size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> Capas
        </button>
        <button className={`sidebar-tab ${tab === "basemaps" ? "on" : ""}`} onClick={() => setTab("basemaps")}>
          <IconMap2 size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> Mapas base
        </button>
      </nav>

      {tab === "sources" ? <SourcesManager /> : null}
      {tab === "layers" ? <LayersManager /> : null}
      {tab === "basemaps" ? <BaseMapsManager /> : null}

      <ToastHost />
      <ConfirmHost />
    </main>
  );
}
