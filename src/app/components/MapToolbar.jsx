"use client";
import { useRef } from "react";

import maplibregl from "maplibre-gl";
import {
  IconCurrentLocation, IconDownload, IconMaximize,
  IconRuler2, IconSquare, IconPolygon, IconEraser, IconCompass,
  IconPoint, IconLine, IconTarget,
} from "@tabler/icons-react";
import { toast } from "@/app/lib/ui";

export default function MapToolbar({ getMap, measureMode, onSetMode, drawMode, onSetDrawMode, onClear, onResetNorth }) {
  const markerRef = useRef(null);

  function fullscreen() {
    const el = getMap()?.getContainer();
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen?.();
    else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
  }

  function geolocate() {
    const map = getMap();
    if (!map) return;
    if (!navigator.geolocation) { toast.error("La geolocalización no está disponible."); return; }
    toast.info("Obteniendo tu ubicación...", 2000);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const c = [pos.coords.longitude, pos.coords.latitude];
        map.flyTo({ center: c, zoom: Math.max(map.getZoom(), 11), speed: 1.2 });
        if (!markerRef.current) {
          const el = document.createElement("div");
          el.className = "geoloc-dot";
          markerRef.current = new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat(c).addTo(map);
        } else markerRef.current.setLngLat(c);
      },
      (err) => toast.error(`No se pudo obtener la ubicación: ${err.message}`),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function exportPng() {
    const map = getMap();
    if (!map) return;
    try {
      const url = map.getCanvas().toDataURL("image/png");
      const a = document.createElement("a");
      const d = new Date();
      const p = (n) => String(n).padStart(2, "0");
      a.href = url;
      a.download = `visor-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast.success("Imagen exportada.");
    } catch (e) {
      toast.error(`No se pudo exportar: ${e.message}`);
    }
  }

  const btns = [
    { icon: IconCurrentLocation, title: "Mi ubicación", fn: geolocate },
    { icon: IconRuler2, title: "Medir distancia", fn: () => onSetMode(measureMode === "distance" ? null : "distance"), active: measureMode === "distance" },
    { icon: IconSquare, title: "Medir área", fn: () => onSetMode(measureMode === "area" ? null : "area"), active: measureMode === "area" },
    { icon: IconPoint, title: "Dibujar punto", fn: () => onSetDrawMode(drawMode === "point" ? null : "point"), active: drawMode === "point" },
    { icon: IconLine, title: "Dibujar línea", fn: () => onSetDrawMode(drawMode === "line" ? null : "line"), active: drawMode === "line" },
    { icon: IconPolygon, title: "Dibujar polígono", fn: () => onSetDrawMode(drawMode === "polygon" ? null : "polygon"), active: drawMode === "polygon" },
    { icon: IconTarget, title: "Borrar un elemento dibujado", fn: () => onSetDrawMode(drawMode === "erase" ? null : "erase"), active: drawMode === "erase" },
    { icon: IconEraser, title: "Borrar medición y dibujo", fn: onClear },
    { icon: IconCompass, title: "Orientar al norte", fn: onResetNorth },
    { icon: IconDownload, title: "Exportar imagen (PNG)", fn: exportPng },
    { icon: IconMaximize, title: "Pantalla completa", fn: fullscreen },
  ];

  return (
    <div className="map-toolbar" role="toolbar" aria-label="Herramientas del mapa">
      {btns.map((b) => (
        <button
          key={b.title}
          type="button"
          title={b.title}
          aria-label={b.title}
          aria-pressed={b.active ? "true" : "false"}
          className={b.active ? "on" : ""}
          onClick={b.fn}
        >
          <b.icon size={18} />
        </button>
      ))}
    </div>
  );
}
