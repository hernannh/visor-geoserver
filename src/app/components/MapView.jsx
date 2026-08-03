"use client";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { buildStyle, baseSourceDef } from "@/app/lib/mapStyle";
import { tileUrl } from "@/app/lib/wms";
import MapToolbar from "@/app/components/MapToolbar";
import DrawPanel from "@/app/components/DrawPanel";

const toLngLat = (c) => (c ? [c[1], c[0]] : null);

function formatMeasure(r) {
  if (!r) return "";
  if (r.unit === "km") return r.value < 1 ? `${Math.round(r.value * 1000)} m` : `${r.value.toFixed(2)} km`;
  return r.value < 10000 ? `${Math.round(r.value)} m²` : `${(r.value / 1000000).toFixed(2)} km²`;
}

function centroidOf(f) {
  const g = f.geometry;
  if (!g) return null;
  if (g.type === "Point") return g.coordinates;
  if (g.type === "LineString") return g.coordinates[Math.floor(g.coordinates.length / 2)];
  if (g.type === "Polygon") return g.coordinates[0][0];
  if (g.type === "MultiPoint") return g.coordinates[0];
  return null;
}

const tilesKey = (t) => (t || []).join("|");

const MapView = forwardRef(function MapView(
  { cfg, sourcesById, activeLayers, baseLayerId, onMapClick },
  ref
) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const styleReadyRef = useRef(false);
  const attribCtrlRef = useRef(null);

  const [measureMode, setMeasureMode] = useState(null);
  const [measureResult, setMeasureResult] = useState(null);
  const measureModeRef = useRef(null);
  const measurePts = useRef([]);
  const turfRef = useRef(null);

  const [drawMode, setDrawMode] = useState(null);
  const drawModeRef = useRef(null);
  const drawFeatures = useRef([]);
  const drawCurrent = useRef([]);
  const drawIdRef = useRef(0);
  const labelMarkersRef = useRef([]);
  const [drawColor, setDrawColor] = useState("#0f9d58");
  const [drawLabel, setDrawLabel] = useState("");
  const drawColorRef = useRef(drawColor);
  const drawLabelRef = useRef(drawLabel);
  const onMapClickRef = useRef(onMapClick);

  useEffect(() => {
    drawColorRef.current = drawColor;
    drawLabelRef.current = drawLabel;
    onMapClickRef.current = onMapClick;
  }, [drawColor, drawLabel, onMapClick]);

  const baseLayer = useMemo(
    () => cfg?.baseLayers.find((b) => b.id === baseLayerId) || cfg?.baseLayers[0],
    [cfg, baseLayerId]
  );

  function whenStyleReady(map, fn) {
    if (styleReadyRef.current) fn();
    else map.once("style.load", fn);
  }

  function syncAttribution(map, layer) {
    if (attribCtrlRef.current) {
      try { map.removeControl(attribCtrlRef.current); } catch {}
    }
    const ctrl = new maplibregl.AttributionControl({
      compact: true,
      customAttribution: layer?.attribution ? [layer.attribution] : [],
    });
    map.addControl(ctrl, "bottom-right");
    attribCtrlRef.current = ctrl;
  }

  async function ensureTurf() {
    if (!turfRef.current) {
      const [len, ar] = await Promise.all([import("@turf/length"), import("@turf/area")]);
      turfRef.current = { length: len.length, area: ar.area };
    }
    return turfRef.current;
  }

  useEffect(() => {
    if (mapRef.current || !containerRef.current || !cfg || !activeLayers) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildStyle(baseLayer, activeLayers, cfg, sourcesById),
      center: toLngLat(cfg.map?.center) || [-68.1066, -17.05],
      zoom: cfg.map?.zoom ?? 10,
      minZoom: cfg.map?.minZoom ?? 0,
      maxZoom: cfg.map?.maxZoom ?? 19,
      attributionControl: false,
      preserveDrawingBuffer: true,
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
    syncAttribution(map, baseLayer);

    map.once("style.load", () => {
      styleReadyRef.current = true;
      if (!map.getSource("measure-src")) {
        map.addSource("measure-src", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        map.addLayer({ id: "measure-fill", type: "fill", source: "measure-src", filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": "#1a73e8", "fill-opacity": 0.15 } });
        map.addLayer({ id: "measure-line", type: "line", source: "measure-src", paint: { "line-color": "#1a73e8", "line-width": 2.5, "line-dasharray": [2, 1.5] } });
        map.addLayer({ id: "measure-vertices", type: "circle", source: "measure-src", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 4.5, "circle-color": "#fff", "circle-stroke-color": "#1a73e8", "circle-stroke-width": 2 } });
      }
      if (!map.getSource("draw-src")) {
        map.addSource("draw-src", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        const c = ["coalesce", ["get", "color"], "#0f9d58"];
        map.addLayer({ id: "draw-fill", type: "fill", source: "draw-src", paint: { "fill-color": c, "fill-opacity": 0.15 } });
        map.addLayer({ id: "draw-line", type: "line", source: "draw-src", paint: { "line-color": c, "line-width": 2 } });
        map.addLayer({ id: "draw-vertices", type: "circle", source: "draw-src", paint: { "circle-radius": 4.5, "circle-color": c, "circle-stroke-color": "#fff", "circle-stroke-width": 1.5 } });
      }
    });

    map.on("click", (e) => {
      const ll = [e.lngLat.lng, e.lngLat.lat];
      if (measureModeRef.current) {
        measurePts.current.push(ll);
        redrawMeasure();
      } else if (drawModeRef.current === "erase") {
        eraseAt(e);
      } else if (drawModeRef.current) {
        handleDrawClick(ll);
      } else {
        onMapClickRef.current?.(e);
      }
    });
    map.on("dblclick", (e) => {
      if (measureModeRef.current) { e.preventDefault(); finishMeasure(); }
      else if (drawModeRef.current && drawModeRef.current !== "point") { e.preventDefault(); finishDraw(); }
    });
    map.on("mousemove", (e) => {
      const ll = [e.lngLat.lng, e.lngLat.lat];
      if (measureModeRef.current && measurePts.current.length) redrawMeasure(ll);
      else if (drawModeRef.current && drawModeRef.current !== "point" && drawCurrent.current.length) redrawDraw(ll);
    });
    map.on("error", (e) => {
      const msg = e?.error?.message || "";

      if (/Failed to fetch|NetworkError|ERR_|Error loading (tile|source)/i.test(msg)) return;
      console.error("[maplibre]", msg || e);
    });
    mapRef.current = map;
    if (typeof window !== "undefined") window.__map = map;
    setMapReady(true);

    return () => {
      for (const m of labelMarkersRef.current) m.remove();
      labelMarkersRef.current = [];
      map.remove();
      if (typeof window !== "undefined" && window.__map === map) window.__map = null;
      mapRef.current = null;
      styleReadyRef.current = false;
      attribCtrlRef.current = null;
      setMapReady(false);
    };
  }, [cfg]);

  const structureSig = useMemo(
    () =>
      baseLayerId +
      "::" +
      activeLayers
        .map((l) => [l.uid, l.sourceId, l.workspace, l.layer, l.cqlFilter || "", l.zIndex || 0].join("|"))
        .join("::"),
    [baseLayerId, activeLayers]
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !cfg) return;

    const apply = () => {
      const wantBaseTiles = tilesKey(baseSourceDef(baseLayer).tiles);
      const curBase = map.getSource("base");
      if (!curBase || tilesKey(curBase.tiles) !== wantBaseTiles) {
        if (map.getLayer("base")) map.removeLayer("base");
        if (map.getSource("base")) map.removeSource("base");
        map.addSource("base", baseSourceDef(baseLayer));
        syncAttribution(map, baseLayer);
      }

      const desired = new Set(activeLayers.map((l) => `wms-${l.uid}`));
      for (const pl of map.getStyle().layers.filter((x) => x.id.startsWith("wms-"))) {
        if (!desired.has(pl.id)) {
          if (map.getLayer(pl.id)) map.removeLayer(pl.id);
          if (map.getSource(pl.id)) map.removeSource(pl.id);
        }
      }

      const sorted = [...activeLayers].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
      for (const l of sorted) {
        const id = `wms-${l.uid}`;
        const src = sourcesById.get(l.sourceId);
        if (!src) continue;
        const wantUrl = tileUrl(src, { workspace: l.workspace, layer: l.layer, cqlFilter: l.cqlFilter });
        const cur = map.getSource(id);

        if (cur && cur.tiles?.length === 1 && cur.tiles[0] === wantUrl) continue;
        if (map.getLayer(id)) map.removeLayer(id);
        if (map.getSource(id)) map.removeSource(id);
        map.addSource(id, { type: "raster", tiles: [wantUrl], tileSize: 256 });
        map.addLayer({
          id,
          type: "raster",
          source: id,
          layout: { visibility: l.visible ? "visible" : "none" },
          paint: { "raster-opacity": l.opacity ?? 1 },
        });
      }

      if (!map.getLayer("base") && map.getSource("base")) {
        map.addLayer({ id: "base", type: "raster", source: "base" });
      }

      for (const l of sorted) {
        const id = `wms-${l.uid}`;
        if (map.getLayer(id)) map.moveLayer(id);
      }

      const firstOverlay = map.getStyle().layers.find((x) => x.id.startsWith("wms-"));
      if (map.getLayer("base") && firstOverlay) {
        map.moveLayer("base", firstOverlay.id);
      }
    };

    whenStyleReady(map, apply);
  }, [structureSig]);

  const paintSig = useMemo(
    () => activeLayers.map((l) => [l.uid, l.visible ? 1 : 0, l.opacity ?? 1].join("|")).join("::"),
    [activeLayers]
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      for (const l of activeLayers) {
        const id = `wms-${l.uid}`;
        if (!map.getLayer(id)) continue;
        map.setLayoutProperty(id, "visibility", l.visible ? "visible" : "none");
        map.setPaintProperty(id, "raster-opacity", l.opacity ?? 1);
      }
    };
    whenStyleReady(map, apply);
  }, [paintSig]);

  useImperativeHandle(ref, () => ({ getMap: () => mapRef.current }));

  function redrawMeasure(preview) {
    const map = mapRef.current;
    const src = map?.getSource("measure-src");
    if (!src) return;
    const turf = turfRef.current;
    const pts = measurePts.current;
    const mode = measureModeRef.current;
    const features = [];
    if (pts.length) features.push({ type: "Feature", geometry: { type: "MultiPoint", coordinates: pts }, properties: {} });
    const linePts = preview ? [...pts, preview] : pts;
    let result = null;
    if (mode === "distance") {
      if (linePts.length >= 2) {
        const geom = { type: "Feature", geometry: { type: "LineString", coordinates: linePts } };
        features.push({ ...geom, properties: {} });
        result = { label: "Distancia", value: turf ? turf.length(geom) : 0, unit: "km" };
      } else result = { label: "Distancia", value: 0, unit: "km" };
    } else if (mode === "area") {
      if (linePts.length >= 3) {
        const ring = [...linePts, linePts[0]];
        const geom = { type: "Feature", geometry: { type: "Polygon", coordinates: [ring] } };
        features.push({ ...geom, properties: {} });
        result = { label: "Área", value: turf ? turf.area(geom) : 0, unit: "m²" };
      } else result = { label: "Área", value: 0, unit: "m²" };
    }
    src.setData({ type: "FeatureCollection", features });
    ["measure-fill", "measure-line", "measure-vertices"].forEach((id) => { if (map.getLayer(id)) map.moveLayer(id); });
    setMeasureResult(result);
  }

  function clearMeasureDrawing() {
    const map = mapRef.current;
    if (map?.getSource("measure-src")) map.getSource("measure-src").setData({ type: "FeatureCollection", features: [] });
  }

  async function setMode(mode) {
    if (mode) {
      try {
        await ensureTurf();
      } catch {
        return;
      }
    }
    measureModeRef.current = mode;
    drawModeRef.current = null;
    setDrawMode(null);
    measurePts.current = [];
    setMeasureMode(mode);
    setMeasureResult(null);
    clearMeasureDrawing();
    const map = mapRef.current;
    if (map) map.getCanvas().style.cursor = mode ? "crosshair" : "";
  }

  function finishMeasure() {
    measureModeRef.current = null;
    setMeasureMode(null);
    const map = mapRef.current;
    if (map) map.getCanvas().style.cursor = "";
  }

  function clearAll() {
    measureModeRef.current = null;
    drawModeRef.current = null;
    measurePts.current = [];
    drawCurrent.current = [];
    drawFeatures.current = [];
    setMeasureMode(null);
    setDrawMode(null);
    setMeasureResult(null);
    clearMeasureDrawing();
    clearDrawDrawing();
    updateLabelMarkers();
    const map = mapRef.current;
    if (map) map.getCanvas().style.cursor = "";
  }

  function resetNorth() {
    mapRef.current?.easeTo({ bearing: 0, pitch: 0 });
  }

  function clearDrawDrawing() {
    const map = mapRef.current;
    if (map?.getSource("draw-src")) map.getSource("draw-src").setData({ type: "FeatureCollection", features: [] });
  }

  function redrawDraw(preview) {
    const map = mapRef.current;
    const src = map?.getSource("draw-src");
    if (!src) return;
    const feats = [];
    for (const f of drawFeatures.current) {
      feats.push(f);

      if (f.geometry.type === "Polygon") {
        feats.push({ type: "Feature", geometry: { type: "LineString", coordinates: f.geometry.coordinates[0] }, properties: { color: f.properties?.color } });
      }
    }
    const mode = drawModeRef.current;
    if (mode && mode !== "point" && drawCurrent.current.length) {
      const draftProps = { color: drawColorRef.current || "#0f9d58" };
      const pts = preview ? [...drawCurrent.current, preview] : drawCurrent.current;
      if (mode === "line" && pts.length >= 2) {
        feats.push({ type: "Feature", geometry: { type: "LineString", coordinates: pts }, properties: draftProps });
      } else if (mode === "polygon" && pts.length >= 2) {
        const ring = [...pts, pts[0]];
        feats.push({ type: "Feature", geometry: { type: "Polygon", coordinates: [ring] }, properties: draftProps });
        feats.push({ type: "Feature", geometry: { type: "LineString", coordinates: ring }, properties: draftProps });
      }
      feats.push({ type: "Feature", geometry: { type: "MultiPoint", coordinates: drawCurrent.current }, properties: draftProps });
    }
    src.setData({ type: "FeatureCollection", features: feats });
    ["draw-fill", "draw-line", "draw-vertices"].forEach((id) => { if (map.getLayer(id)) map.moveLayer(id); });
    if (!preview) updateLabelMarkers();
  }

  function updateLabelMarkers() {
    const map = mapRef.current;
    if (!map) return;
    for (const m of labelMarkersRef.current) m.remove();
    labelMarkersRef.current = [];
    for (const f of drawFeatures.current) {
      if (!f.properties?.label) continue;
      const pos = centroidOf(f);
      if (!pos) continue;
      const el = document.createElement("div");
      el.className = "draw-label-marker";
      el.textContent = f.properties.label;
      labelMarkersRef.current.push(
        new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat(pos).addTo(map)
      );
    }
  }

  function drawProps() {
    const p = { _id: ++drawIdRef.current, color: drawColorRef.current || "#0f9d58" };
    if (drawLabelRef.current) p.label = drawLabelRef.current;
    return p;
  }

  function eraseAt(e) {
    const map = mapRef.current;
    if (!map) return;
    const hits = map.queryRenderedFeatures(e.point, { layers: ["draw-fill", "draw-line", "draw-vertices"] });
    const ids = new Set(hits.map((h) => h.properties?._id).filter((id) => id != null));
    if (!ids.size) return;
    drawFeatures.current = drawFeatures.current.filter((f) => !ids.has(f.properties?._id));
    redrawDraw();
  }

  function handleDrawClick(ll) {
    const mode = drawModeRef.current;
    if (mode === "point") {
      drawFeatures.current.push({ type: "Feature", geometry: { type: "Point", coordinates: ll }, properties: drawProps() });
      redrawDraw();
    } else {
      drawCurrent.current.push(ll);
      redrawDraw();
    }
  }

  function finishDraw() {
    const mode = drawModeRef.current;
    const pts = drawCurrent.current;
    if (mode === "line" && pts.length >= 2) {
      drawFeatures.current.push({ type: "Feature", geometry: { type: "LineString", coordinates: pts }, properties: drawProps() });
    } else if (mode === "polygon" && pts.length >= 3) {
      drawFeatures.current.push({ type: "Feature", geometry: { type: "Polygon", coordinates: [[...pts, pts[0]]] }, properties: drawProps() });
    }
    drawCurrent.current = [];
    redrawDraw();
  }

  function setDrawTool(mode) {
    drawModeRef.current = mode;
    measureModeRef.current = null;
    setMeasureMode(null);
    setMeasureResult(null);
    measurePts.current = [];
    drawCurrent.current = [];
    setDrawMode(mode);
    clearMeasureDrawing();
    redrawDraw();
    const map = mapRef.current;
    if (map) map.getCanvas().style.cursor = mode === "erase" ? "pointer" : mode ? "crosshair" : "";
  }

  return (
    <>
      <div ref={containerRef} className="map-canvas" />
      {mapReady ? (
        <MapToolbar
          getMap={() => mapRef.current}
          measureMode={measureMode}
          onSetMode={setMode}
          drawMode={drawMode}
          onSetDrawMode={setDrawTool}
          onClear={clearAll}
          onResetNorth={resetNorth}
        />
      ) : null}
      {measureResult ? (
        <div className="measure-readout">
          <span className="measure-label">{measureResult.label}</span>
          <span className="measure-value">{formatMeasure(measureResult)}</span>
        </div>
      ) : null}
      {drawMode && drawMode !== "erase" ? (
        <DrawPanel color={drawColor} onColor={setDrawColor} label={drawLabel} onLabel={setDrawLabel} />
      ) : null}
    </>
  );
});

export default MapView;
