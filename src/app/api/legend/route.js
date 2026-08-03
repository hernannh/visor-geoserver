import { NextResponse } from "next/server";
import { load, buildAuthHeaders } from "@/app/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const p = request.nextUrl.searchParams;
  const sourceId = p.get("source");
  const layer = p.get("layer");
  if (!sourceId || !layer) {
    return NextResponse.json({ error: "parámetros requeridos: source, layer" }, { status: 400 });
  }
  const source = load().sources.find((s) => s.id === sourceId);
  if (!source) return NextResponse.json({ error: "source no encontrado" }, { status: 404 });

  const base = source.url.includes("?") ? source.url : source.url + "?";
  const params = new URLSearchParams({
    service: "WMS",
    version: "1.1.1",
    request: "GetLegendGraphic",
    layer,
    format: "image/png",
    transparent: "true",

    LEGEND_OPTIONS: "fontName:Arial;fontSize:11;fontAntiAliasing:true",
  });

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
