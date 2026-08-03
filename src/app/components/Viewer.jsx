"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { featureInfoUrl } from "@/app/lib/wms";
import { toast } from "@/app/lib/ui";
import ToastHost from "@/app/components/ToastHost";
import ConfirmHost from "@/app/components/ConfirmHost";
import Sidebar from "@/app/components/Sidebar";
import LegendPanel from "@/app/components/LegendPanel";
import DetailPanel from "@/app/components/DetailPanel";
import SearchBar from "@/app/components/SearchBar";
import { NO_GROUP, normalizeGroup, needsNormalize, applyTreeOrder } from "@/app/lib/groups";

const MapView = dynamic(() => import("@/app/components/MapView"), {
  ssr: false,
  loading: () => <div className="boot"><div className="spinner" /></div>,
});

const LS_KEY = "visor:session:v2";
const PERSIST_MS = 400;
const sanitize = (s) => s.replace(/[^a-zA-Z0-9_-]/g, "_");

function seedActive(c) {
  const srcById = new Map((c.sources || []).map((s) => [s.id, s]));
  const layers = c.layers.map((l) => {
    const src = srcById.get(l.sourceId);
    return {
      uid: l.id,
      sourceId: l.sourceId,
      workspace: l.workspace || src?.workspace,
      layer: l.layer,
      name: l.name,
      visible: !!l.visible,
      opacity: l.opacity ?? 1,
      queryable: l.queryable ?? true,
      cqlFilter: l.cqlFilter ?? null,
      zIndex: l.zIndex ?? 0,

      group: l.group || NO_GROUP,
      extent4326: null,

      abstract: l.description || null,
    };
  });

  return needsNormalize(layers) ? applyTreeOrder(layers) : layers;
}

function initialBaseId(c) {
  return c.baseLayers.find((b) => b.active)?.id || c.baseLayers[0]?.id || null;
}

function orgStamp(c) {
  return (c.layers || [])
    .map((l) => `${l.id}:${l.group || ""}:${l.zIndex ?? 0}`)
    .join("|");
}

function mergeSession(seed, saved, sameOrg) {
  const savedByUid = new Map(saved.map((l) => [l.uid, l]));
  const merged = seed.map((l) => {
    const s = savedByUid.get(l.uid);
    if (!s) return l;
    const state = { visible: !!s.visible, opacity: s.opacity ?? 1, cqlFilter: s.cqlFilter ?? null };
    return sameOrg
      ? { ...l, ...state, group: s.group ?? l.group, zIndex: s.zIndex ?? l.zIndex }
      : { ...l, ...state };
  });
  const seedUids = new Set(seed.map((l) => l.uid));
  for (const s of saved) {
    if (!seedUids.has(s.uid) && s.uid.startsWith("dyn_")) merged.push({ ...s, group: s.group ?? NO_GROUP });
  }

  return needsNormalize(merged) ? applyTreeOrder(merged) : merged;
}

export default function Viewer({ cfg }) {
  const [activeLayers, setActiveLayers] = useState(() => seedActive(cfg));
  const [baseLayerId, setBaseLayerId] = useState(() => initialBaseId(cfg));
  const [collapsed, setCollapsed] = useState(false);
  const [feature, setFeature] = useState(null);
  const mapHandle = useRef(null);
  const restored = useRef(false);

  const sourcesById = useMemo(
    () => new Map((cfg.sources || []).map((s) => [s.id, s])),
    [cfg]
  );

  const stamp = useMemo(() => orgStamp(cfg), [cfg]);

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!Array.isArray(data.activeLayers) || data.activeLayers.length === 0) return;

      if (!data.activeLayers.every((l) => sourcesById.has(l.sourceId))) return;
      setActiveLayers(mergeSession(seedActive(cfg), data.activeLayers, data.org === orgStamp(cfg)));
      if (data.baseLayerId && cfg.baseLayers.some((b) => b.id === data.baseLayerId)) {
        setBaseLayerId(data.baseLayerId);
      }
    } catch {}
  }, [cfg, sourcesById]);

  useEffect(() => {
    if (!activeLayers || !baseLayerId) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({ activeLayers, baseLayerId, org: stamp }));
      } catch {}
    }, PERSIST_MS);
    return () => clearTimeout(t);
  }, [activeLayers, baseLayerId, stamp]);

  const activeKeys = useMemo(
    () => new Set(activeLayers.map((l) => `${l.sourceId}|${l.workspace}|${l.layer}`)),
    [activeLayers]
  );

  const addLayer = useCallback(
    (cat, sourceId) => {
      const src = sourcesById.get(sourceId);
      const [ws, layer] = cat.name.includes(":")
        ? cat.name.split(":")
        : [src?.workspace || "", cat.name];
      setActiveLayers((prev) => {
        if (prev.some((l) => l.sourceId === sourceId && l.workspace === ws && l.layer === layer)) {
          return prev;
        }
        const uid = "dyn_" + sanitize(`${sourceId}_${ws}_${layer}`);
        let maxZ = 0;
        for (const l of prev) if ((l.zIndex || 0) > maxZ) maxZ = l.zIndex || 0;
        return [
          ...prev,
          {
            uid, sourceId, workspace: ws, layer,
            name: cat.title || cat.name,
            visible: true, opacity: 1, queryable: !!cat.queryable,

            group: NO_GROUP,
            cqlFilter: null, zIndex: maxZ + 1, extent4326: cat.bbox4326 || null,
            abstract: cat.abstract || null,
          },
        ];
      });
    },
    [sourcesById]
  );

  const removeLayer = useCallback((uid) => {
    setActiveLayers((prev) => prev.filter((l) => l.uid !== uid));
  }, []);

  const toggleVisible = useCallback((uid) => {
    setActiveLayers((prev) => prev.map((l) => (l.uid === uid ? { ...l, visible: !l.visible } : l)));
  }, []);

  const setOpacity = useCallback((uid, v) => {
    setActiveLayers((prev) => prev.map((l) => (l.uid === uid ? { ...l, opacity: v } : l)));
  }, []);

  const setCqlFilter = useCallback((uid, cql) => {
    setActiveLayers((prev) =>
      prev.map((l) => (l.uid === uid ? { ...l, cqlFilter: cql } : l))
    );
  }, []);

  const reorderLayers = useCallback((items) => {
    setActiveLayers((prev) => {
      const n = items.length;
      const byUid = new Map(items.map((it, i) => [it.uid, { z: n - 1 - i, group: it.group }]));
      let changed = false;
      const next = prev.map((l) => {
        const want = byUid.get(l.uid);
        if (!want) return l;
        const group = want.group ?? l.group ?? NO_GROUP;
        if ((l.zIndex ?? 0) === want.z && (l.group ?? NO_GROUP) === group) return l;
        changed = true;
        return { ...l, zIndex: want.z, group };
      });
      return changed ? next : prev;
    });
  }, []);

  const setLayerGroup = useCallback((uid, group) => {
    setActiveLayers((prev) => {
      const cur = prev.find((l) => l.uid === uid);
      if (!cur || (cur.group || NO_GROUP) === group) return prev;
      const moved = prev.map((l) => (l.uid === uid ? { ...l, group } : l));
      return applyTreeOrder(moved);
    });
  }, []);

  const toggleGroupVisible = useCallback((group, visible) => {
    const g = normalizeGroup(group);
    setActiveLayers((prev) => {
      let changed = false;
      const next = prev.map((l) => {
        const lg = normalizeGroup(l.group);
        const dentro = g === NO_GROUP ? lg === NO_GROUP : lg === g || lg.startsWith(g + "/");
        if (!dentro || !!l.visible === visible) return l;
        changed = true;
        return { ...l, visible };
      });
      return changed ? next : prev;
    });
  }, []);

  const persistLayer = useCallback(
    async (uid) => {
      const l = activeLayers.find((x) => x.uid === uid);
      if (!l) return;
      try {
        const res = await fetch("/api/layers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: l.name, layer: l.layer, workspace: l.workspace, sourceId: l.sourceId,
            group: l.group || NO_GROUP, description: l.abstract || "",
            visible: l.visible, opacity: l.opacity, queryable: l.queryable,
            cqlFilter: l.cqlFilter, zIndex: l.zIndex,
          }),
        });
        if (res.status === 401) {
          toast.error("Para guardar en el proyecto hay que entrar a /admin con la contraseña.");
          return;
        }
        const data = await res.json();
        if (!res.ok) { toast.error(data.error || "No se pudo guardar en el proyecto."); return; }

        setActiveLayers((prev) =>
          prev.map((x) => (x.uid === uid ? { ...x, uid: data.id } : x))
        );
        toast.success(`"${l.name}" quedó en el proyecto.`);
      } catch {
        toast.error("No se pudo guardar en el proyecto.");
      }
    },
    [activeLayers]
  );

  const zoomTo = useCallback((ext) => {
    if (!ext) return;
    mapHandle.current?.getMap()?.fitBounds([[ext[0], ext[1]], [ext[2], ext[3]]], { padding: 40 });
  }, []);

  const toggleCollapse = useCallback(() => setCollapsed((v) => !v), []);
  const closeDetail = useCallback(() => setFeature(null), []);
  const getMap = useCallback(() => mapHandle.current?.getMap(), []);

  const handleMapClick = useCallback(
    async (e) => {
      const map = mapHandle.current?.getMap();
      if (!map) return;
      const canvas = map.getCanvas();
      const b = map.getBounds().toArray();
      const bbox = `${b[0][0]},${b[0][1]},${b[1][0]},${b[1][1]}`;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const x = Math.round(e.point.x);
      const y = Math.round(e.point.y);
      const opts = cfg.tools?.featureInfo?.options || {};
      const infoFormat = opts.infoFormat || "application/json";
      const featureCount = opts.maxFeatures ?? 5;

      const targets = activeLayers.filter((l) => l.visible && l.queryable);
      if (!targets.length) {
        toast.info("No hay capas consultables visibles.");
        return;
      }

      setFeature({ loading: true, lngLat: e.lngLat });
      const results = await Promise.all(
        targets.map(async (l) => {
          const src = sourcesById.get(l.sourceId);
          if (!src) return null;
          const url = featureInfoUrl(src, l, { bbox, width, height, x, y, infoFormat, featureCount });
          try {
            const res = await fetch(url, { headers: { Accept: "application/json" } });
            if (!res.ok) return { layer: l, error: `HTTP ${res.status}`, features: [] };
            const data = await res.json();
            const feats = Array.isArray(data?.features)
              ? data.features
              : Array.isArray(data)
              ? data
              : [];
            return { layer: l, features: feats };
          } catch {
            return { layer: l, error: "sin respuesta", features: [] };
          }
        })
      );
      const clean = results.filter(Boolean);
      setFeature({
        loading: false,
        lngLat: e.lngLat,
        results: clean,
        empty: clean.every((r) => !r.features.length),
      });
    },
    [cfg, activeLayers, sourcesById]
  );

  return (
    <div className="map-shell">
      <MapView
        ref={mapHandle}
        cfg={cfg}
        sourcesById={sourcesById}
        activeLayers={activeLayers}
        baseLayerId={baseLayerId}
        onMapClick={handleMapClick}
      />
      <SearchBar getMap={getMap} />
      <Sidebar
        cfg={cfg}
        sourcesById={sourcesById}
        activeLayers={activeLayers}
        baseLayerId={baseLayerId}
        activeKeys={activeKeys}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        onAddLayer={addLayer}
        onRemoveLayer={removeLayer}
        onToggleVisible={toggleVisible}
        onSetOpacity={setOpacity}
        onSetBaseLayer={setBaseLayerId}
        onZoomTo={zoomTo}
        onReorder={reorderLayers}
        onSetCql={setCqlFilter}
        onSetLayerGroup={setLayerGroup}
        onToggleGroupVisible={toggleGroupVisible}
        onPersistLayer={persistLayer}
      />

      <LegendPanel activeLayers={activeLayers} sourcesById={sourcesById} />
      <DetailPanel feature={feature} onClose={closeDetail} />
      <ToastHost />
      <ConfirmHost />
    </div>
  );
}
