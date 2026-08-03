export function tileUrl(source, layer) {
  const ws = layer.workspace || source.workspace;
  const q = ws ? `${ws}:${layer.layer}` : layer.layer;
  let url = `/api/tile?source=${encodeURIComponent(source.id)}&layer=${encodeURIComponent(q)}&z={z}&x={x}&y={y}`;
  if (layer.cqlFilter) url += `&cql=${encodeURIComponent(layer.cqlFilter)}`;
  return url;
}

export function featureInfoUrl(source, layer, p) {
  const ws = layer.workspace || source.workspace;
  const q = ws ? `${ws}:${layer.layer}` : layer.layer;
  const base = source.url.includes("?")
    ? (source.url.endsWith("?") ? source.url : source.url + "&")
    : source.url + "?";
  const params = new URLSearchParams({
    service: "WMS", version: "1.1.1", request: "GetFeatureInfo",
    layers: q, query_layers: q,
    info_format: p.infoFormat || "application/json",
    feature_count: String(p.featureCount ?? 5),
    srs: "EPSG:4326", bbox: p.bbox,
    width: String(p.width), height: String(p.height),
    x: String(p.x), y: String(p.y),
  });
  if (layer.cqlFilter) params.set("CQL_FILTER", layer.cqlFilter);
  const full = base + params;
  return source.useProxy ? `/api/proxy?url=${encodeURIComponent(full)}` : full;
}
