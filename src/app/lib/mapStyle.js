import { tileUrl } from "./wms.js";

export function buildStyle(baseLayer, activeLayers, cfg, sourcesById) {
  const srcById = sourcesById || new Map((cfg.sources || []).map((s) => [s.id, s]));
  const sources = {};
  const layers = [];

  layers.push({ id: "fondo", type: "background", paint: { "background-color": "#e7ecf0" } });

  sources.base = baseSourceDef(baseLayer);
  layers.push({ id: "base", type: "raster", source: "base" });

  const sorted = [...activeLayers].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
  for (const l of sorted) {
    const src = srcById.get(l.sourceId);
    if (!src) continue;
    const id = `wms-${l.uid}`;
    sources[id] = {
      type: "raster",
      tiles: [tileUrl(src, { workspace: l.workspace, layer: l.layer, cqlFilter: l.cqlFilter })],
      tileSize: 256,
    };
    layers.push({
      id,
      type: "raster",
      source: id,
      layout: { visibility: l.visible ? "visible" : "none" },
      paint: { "raster-opacity": l.opacity ?? 1 },
    });
  }

  return { version: 8, sources, layers };
}

const TYPE_TILE_URL = {
  usgs: "https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}",
};

export function baseSourceDef(b) {
  if (!b) return { type: "raster", tiles: [] };
  const subs = subdomains(b);
  const def = { type: "raster", tileSize: 256 };
  if (typeof b.attribution === "string" && b.attribution) def.attribution = b.attribution;
  if (b.maxZoom) def.maxzoom = b.maxZoom;

  if (b.type === "cartodb") {
    const path = ({ positron: "light_all", darkmatter: "dark_all", voyager: "rastertiles/voyager" })[b.cartoType] || "light_all";
    def.tiles = ["a", "b", "c", "d"].map((s) => `https://${s}.basemaps.cartocdn.com/${path}/{z}/{x}/{y}.png`);
    return def;
  }
  if (b.type === "google") {
    const lyrs = ({ roadmap: "m", satellite: "s", hybrid: "y", terrain: "p" })[b.googleType] || "m";
    def.tiles = ["0", "1", "2", "3"].map((s) => `https://mt${s}.google.com/vt/lyrs=${lyrs}&x={x}&y={y}&z={z}`);
    return def;
  }

  const url = typeof b.url === "string" && b.url ? b.url : TYPE_TILE_URL[b.type];

  def.tiles = !url ? [] : url.includes("{s}") ? subs.map((s) => url.replace(/\{s\}/g, s)) : [url];
  if (b.tms) def.scheme = "tms";
  return def;
}

function subdomains(b) {
  if (Array.isArray(b.subdomains)) return b.subdomains;
  if (typeof b.subdomains === "string" && b.subdomains.length) return b.subdomains.split("");
  return b.type === "cartodb" ? ["a", "b", "c", "d"] : ["a", "b", "c"];
}
