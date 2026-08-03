import { NextResponse } from "next/server";
import { findSourceByUrl, buildAuthHeaders } from "@/app/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const url = request.nextUrl.searchParams.get("url");
  if (!url) return NextResponse.json({ error: "falta el parámetro ?url=" }, { status: 400 });

  const source = findSourceByUrl(url);
  if (!source) return NextResponse.json({ error: "URL no permitida: no coincide con ningún source" }, { status: 403 });

  try {
    const upstream = await fetch(url, { headers: buildAuthHeaders(source.auth) });
    const buf = Buffer.from(await upstream.arrayBuffer());
    return new Response(buf, {
      status: upstream.status,
      headers: { "Content-Type": upstream.headers.get("content-type") || "application/octet-stream" },
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
