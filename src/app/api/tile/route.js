import { NextResponse } from "next/server";
import { load, buildAuthHeaders } from "@/app/lib/store";

export const dynamic = "force-dynamic";

function tileBBox3857(z, x, y) {
  const n = Math.pow(2, z);
  const lonMin = (x / n) * 360 - 180;
  const lonMax = ((x + 1) / n) * 360 - 180;
  const latMax = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  const latMin = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 1)) / n))) * 180) / Math.PI;
  const toM = (lon, lat) => {
    const mx = (lon * 20037508.34) / 180;
    const lr = (lat * Math.PI) / 180;
    const my = (Math.log(Math.tan(Math.PI / 4 + lr / 2)) * 20037508.34) / Math.PI;
    return [mx, my];
  };
  const [minX, maxY] = toM(lonMin, latMax);
  const [maxX, minY] = toM(lonMax, latMin);
  return [minX, minY, maxX, maxY];
}

export async function GET(request) {
  const p = request.nextUrl.searchParams;
  const sourceId = p.get("source");
  const layer = p.get("layer");
  const z = parseInt(p.get("z"), 10);
  const x = parseInt(p.get("x"), 10);
  const y = parseInt(p.get("y"), 10);
  const cql = p.get("cql");
  if (!sourceId || !layer || [z, x, y].some(Number.isNaN)) {
    return NextResponse.json({ error: "parámetros requeridos: source, layer, z, x, y" }, { status: 400 });
  }

  const source = load().sources.find((s) => s.id === sourceId);
  if (!source) return NextResponse.json({ error: "source no encontrado" }, { status: 404 });

  const [minX, minY, maxX, maxY] = tileBBox3857(z, x, y);
  const base = source.url.includes("?") ? source.url : source.url + "?";
  const params = new URLSearchParams({
    service: "WMS",
    version: "1.1.1",
    request: "GetMap",
    layers: layer,
    bbox: `${minX},${minY},${maxX},${maxY}`,
    srs: "EPSG:3857",
    width: "256",
    height: "256",
    format: "image/png",
    transparent: "true",
    styles: "",
  });
  if (cql) params.set("CQL_FILTER", cql);

  try {
    const upstream = await fetch(base + params, { headers: buildAuthHeaders(source.auth) });
    const buf = Buffer.from(await upstream.arrayBuffer());
    return new Response(buf, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "image/png",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
