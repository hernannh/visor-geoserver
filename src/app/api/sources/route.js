import { NextResponse } from "next/server";
import { load, mutate, redactAdmin, mergeAuthSecrets } from "@/app/lib/store";

export const dynamic = "force-dynamic";

const slug = (s) =>
  (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "") || "fuente";

export async function GET() {
  return NextResponse.json({ sources: redactAdmin(load()).sources || [] });
}

export async function POST(request) {
  const b = await request.json().catch(() => ({}));
  try {
    const cfg = mutate((c) => {
      const id = slug(b.id || b.label);
      if ((c.sources || []).some((s) => s.id === id))
        throw new Error(`Ya existe una fuente con id '${id}'`);
      if (!(b.url || "").trim()) throw new Error("La URL es obligatoria");
      c.sources.push({
        id,
        label: b.label || id,
        type: b.type || "geoserver",
        url: b.url.trim(),
        workspace: b.workspace || "",
        wmsVersion: b.wmsVersion || "1.1.0",
        format: b.format || "image/png",
        useProxy: b.useProxy !== false,

        auth: mergeAuthSecrets(b.auth || { type: "none" }, null),
      });
    });

    return NextResponse.json({ ok: true, sources: redactAdmin(cfg).sources });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: e.code === "VALIDATION" ? 422 : 400 });
  }
}
