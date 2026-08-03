import { NextResponse } from "next/server";
import { mutate, mergeAuthSecrets, redactAdmin } from "@/app/lib/store";

export const dynamic = "force-dynamic";

export async function PUT(request, { params }) {
  const { id } = await params;
  const b = await request.json().catch(() => ({}));
  try {
    const cfg = mutate((c) => {
      const s = (c.sources || []).find((x) => x.id === id);
      if (!s) throw new Error("Fuente no encontrada");
      for (const k of ["label", "type", "url", "workspace", "wmsVersion", "format"]) {
        if (k in b) s[k] = b[k];
      }

      if ("auth" in b) s.auth = mergeAuthSecrets(b.auth, s.auth);
      if ("useProxy" in b) s.useProxy = !!b.useProxy;
      if ("url" in b) s.url = (s.url || "").trim();
      if (!s.url) throw new Error("La URL es obligatoria");
    });
    return NextResponse.json({ ok: true, sources: redactAdmin(cfg).sources });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: e.code === "VALIDATION" ? 422 : 400 });
  }
}

export async function DELETE(_request, { params }) {
  const { id } = await params;
  try {
    const cfg = mutate((c) => {
      const before = (c.sources || []).length;
      c.sources = (c.sources || []).filter((s) => s.id !== id);
      if (c.sources.length === before) throw new Error("Fuente no encontrada");
      const used = (c.layers || []).filter((l) => l.sourceId === id);
      if (used.length) throw new Error(`No se puede borrar: la usan ${used.length} capa(s). Borralas o reasignalas primero.`);
    });
    return NextResponse.json({ ok: true, sources: redactAdmin(cfg).sources });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: e.code === "VALIDATION" ? 422 : 400 });
  }
}
