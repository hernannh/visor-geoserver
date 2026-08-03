import { NextResponse } from "next/server";
import { mutate } from "@/app/lib/store";
import { normalizeConfigOrder, zIndexForGroup } from "@/app/lib/groups";

export const dynamic = "force-dynamic";

export async function PUT(request, { params }) {
  const { id } = await params;
  const b = await request.json().catch(() => ({}));
  try {
    const cfg = mutate((c) => {
      const l = (c.layers || []).find((x) => x.id === id);
      if (!l) throw new Error("Capa no encontrada");
      const grupoAnterior = l.group || "";
      for (const k of ["name", "layer", "workspace", "sourceId", "group", "description", "cqlFilter", "zIndex"]) {
        if (k in b) l[k] = b[k];
      }

      if ("group" in b && (b.group || "") !== grupoAnterior) {
        const otras = c.layers.filter((x) => x.id !== id);
        l.zIndex = zIndexForGroup(otras, b.group, "zIndex" in b ? Number(b.zIndex) : NaN);
      }
      if ("sourceId" in b && !(c.sources || []).some((s) => s.id === b.sourceId))
        throw new Error(`sourceId inexistente: '${b.sourceId}'`);
      if ("visible" in b) l.visible = !!b.visible;
      if ("queryable" in b) l.queryable = !!b.queryable;
      if ("opacity" in b) l.opacity = b.opacity;

      if ("group" in b || "zIndex" in b) c.layers = normalizeConfigOrder(c.layers);
    });
    return NextResponse.json({ ok: true, layers: cfg.layers });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: e.code === "VALIDATION" ? 422 : 400 });
  }
}

export async function DELETE(_request, { params }) {
  const { id } = await params;
  try {
    const cfg = mutate((c) => {
      const before = (c.layers || []).length;
      c.layers = (c.layers || []).filter((l) => l.id !== id);
      if (c.layers.length === before) throw new Error("Capa no encontrada");

      c.layers = normalizeConfigOrder(c.layers);
    });
    return NextResponse.json({ ok: true, layers: cfg.layers });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: e.code === "VALIDATION" ? 422 : 400 });
  }
}
