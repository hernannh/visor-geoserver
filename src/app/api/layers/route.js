import { NextResponse } from "next/server";
import { load, mutate } from "@/app/lib/store";
import { normalizeConfigOrder, zIndexForGroup } from "@/app/lib/groups";

export const dynamic = "force-dynamic";

const slug = (s) =>
  (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "") || "capa";

export async function GET() {
  return NextResponse.json({ layers: load().layers || [] });
}

export async function POST(request) {
  const b = await request.json().catch(() => ({}));

  let nuevoId = null;
  try {
    const cfg = mutate((c) => {
      const id = slug(b.id || b.name);
      nuevoId = id;
      if ((c.layers || []).some((l) => l.id === id))
        throw new Error(`Ya existe una capa con id '${id}'`);
      if (!(b.layer || "").trim()) throw new Error("El nombre técnico de la capa es obligatorio");
      if (!(c.sources || []).some((s) => s.id === b.sourceId))
        throw new Error(`sourceId inexistente: '${b.sourceId}'`);
      c.layers.push({
        id,
        name: b.name || b.layer,
        layer: b.layer.trim(),
        workspace: b.workspace || "",
        sourceId: b.sourceId,
        group: b.group || "",
        description: b.description || "",
        visible: !!b.visible,
        opacity: b.opacity ?? 1,
        queryable: b.queryable !== false,
        transparent: true,
        cqlFilter: b.cqlFilter ?? null,

        zIndex: zIndexForGroup(c.layers, b.group, Number(b.zIndex)),
      });
      c.layers = normalizeConfigOrder(c.layers);
    });
    return NextResponse.json({ ok: true, id: nuevoId, layers: cfg.layers });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: e.code === "VALIDATION" ? 422 : 400 });
  }
}
