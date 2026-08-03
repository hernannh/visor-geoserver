import { NextResponse } from "next/server";
import { load, mutate } from "@/app/lib/store";
import { BASEMAPS, basemapById, toConfigEntry } from "@/app/lib/basemaps";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = load();
  const present = new Set((cfg.baseLayers || []).map((b) => b.id));
  const activeId = (cfg.baseLayers || []).find((b) => b.active)?.id || null;
  return NextResponse.json({
    activeId,
    inConfig: (cfg.baseLayers || []).length,
    catalog: BASEMAPS.map((b) => ({
      id: b.id, name: b.name, category: b.category, maxZoom: b.maxZoom,
      attribution: b.attribution, present: present.has(b.id),
    })),

    extra: (cfg.baseLayers || [])
      .filter((b) => !basemapById(b.id))
      .map((b) => ({ id: b.id, name: b.name })),
  });
}

export async function POST(request) {
  const b = await request.json().catch(() => ({}));
  const wanted = Array.isArray(b.ids) && b.ids.length
    ? b.ids.filter((id) => basemapById(id))
    : BASEMAPS.map((x) => x.id);

  try {
    let added = [];
    const cfg = mutate((c) => {
      c.baseLayers = c.baseLayers || [];
      const present = new Set(c.baseLayers.map((x) => x.id));

      const missing = wanted.filter((id) => !present.has(id));
      for (const id of missing) c.baseLayers.push(toConfigEntry(basemapById(id)));
      added = missing;

      if (c.baseLayers.length && !c.baseLayers.some((x) => x.active)) {
        c.baseLayers[0].active = true;
      }
    });
    return NextResponse.json({ ok: true, added, total: cfg.baseLayers.length });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: e.code === "VALIDATION" ? 422 : 400 });
  }
}

export async function DELETE(request) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "falta ?id=" }, { status: 400 });
  try {
    const cfg = mutate((c) => {
      const list = c.baseLayers || [];
      const target = list.find((x) => x.id === id);
      if (!target) throw new Error("Capa base no encontrada");
      if (list.length <= 1) throw new Error("Tiene que quedar al menos una capa base");
      c.baseLayers = list.filter((x) => x.id !== id);

      if (target.active) c.baseLayers[0].active = true;
    });
    return NextResponse.json({ ok: true, total: cfg.baseLayers.length });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: e.code === "VALIDATION" ? 422 : 400 });
  }
}
