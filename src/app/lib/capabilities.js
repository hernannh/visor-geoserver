import { XMLParser } from "fast-xml-parser";
import { buildAuthHeaders } from "./store.js";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",

  parseAttributeValue: false,
  isArray: (name) => name === "Layer" || name === "BoundingBox",
});

const TTL = 60_000;
const cache = new Map();

export function clearCapabilitiesCache(sourceId) {
  if (sourceId) cache.delete(sourceId);
  else cache.clear();
}

export async function getCapabilities(source) {
  const now = Date.now();
  const hit = cache.get(source.id);
  if (hit && now - hit.ts < TTL) return hit.list;

  const base = source.url.includes("?") ? source.url : source.url + "?";
  const url = base + new URLSearchParams({ service: "WMS", version: "1.3.0", request: "GetCapabilities" });

  const res = await fetch(url, { headers: buildAuthHeaders(source.auth) });
  if (!res.ok) throw new Error(`GetCapabilities HTTP ${res.status}`);
  const xml = await res.text();
  const list = parseCapabilities(xml);
  cache.set(source.id, { ts: now, list });
  return list;
}

function parseCapabilities(xml) {
  const doc = parser.parse(xml);
  const root = doc?.WMS_Capabilities?.Capability?.Layer;
  const acc = [];
  walk(root, acc);
  const seen = new Set();
  const out = [];
  for (const l of acc) {
    if (!l.name || seen.has(l.name)) continue;
    seen.add(l.name);
    out.push(l);
  }
  return out;
}

function walk(node, acc) {
  if (!node) return;
  const layers = Array.isArray(node) ? node : [node];
  for (const l of layers) {
    if (!l) continue;
    const name = txt(l.Name);
    if (name) {
      acc.push({
        name,
        title: txt(l.Title) || name,
        abstract: txt(l.Abstract) || null,
        queryable: l["@_queryable"] === "1" || l["@_queryable"] === "true",
        bbox4326: pickBbox(l),
      });
    }
    if (l.Layer) walk(l.Layer, acc);
  }
}

const txt = (v) => (typeof v === "string" ? v : v?.["#text"] ?? null);

function pickBbox(l) {
  const ex = l.EX_GeographicBoundingBox;
  if (Array.isArray(ex) && ex.length === 4) return ex.map(Number);

  const bbs = Array.isArray(l.BoundingBox) ? l.BoundingBox : l.BoundingBox ? [l.BoundingBox] : [];
  const byCrs = (crs) =>
    bbs.find((b) => b["@_CRS"] === crs || b["@_crs"] === crs || b["@_SRS"] === crs);

  const c84 = byCrs("CRS:84");
  if (c84) return [+c84["@_minx"], +c84["@_miny"], +c84["@_maxx"], +c84["@_maxy"]];

  const g4326 = byCrs("EPSG:4326");
  if (g4326) return [+g4326["@_miny"], +g4326["@_minx"], +g4326["@_maxy"], +g4326["@_maxx"]];

  const ll = l.LatLonBoundingBox;
  if (ll) return [+ll["@_minx"], +ll["@_miny"], +ll["@_maxx"], +ll["@_maxy"]];

  return null;
}
