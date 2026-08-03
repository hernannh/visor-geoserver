import { NextResponse } from "next/server";
import { load } from "@/app/lib/store";
import { getCapabilities, clearCapabilitiesCache } from "@/app/lib/capabilities";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const p = request.nextUrl.searchParams;
  const sourceId = p.get("source");
  const q = (p.get("q") || "").trim().toLowerCase();
  if (!sourceId) return NextResponse.json({ error: "falta ?source=" }, { status: 400 });

  const source = load().sources.find((s) => s.id === sourceId);
  if (!source) return NextResponse.json({ error: "source no encontrado" }, { status: 404 });

  if (p.get("refresh") === "1") clearCapabilitiesCache(sourceId);

  try {
    let list = await getCapabilities(source);
    if (q) {
      list = list.filter((l) =>
        `${l.name} ${l.title || ""} ${l.abstract || ""}`.toLowerCase().includes(q)
      );
    }
    return NextResponse.json({ sourceId, count: list.length, layers: list });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
