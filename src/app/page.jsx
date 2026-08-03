import { preconnect } from "react-dom";
import { load, redact } from "@/app/lib/store";
import { baseSourceDef } from "@/app/lib/mapStyle";
import Viewer from "@/app/components/Viewer";

export const dynamic = "force-dynamic";

const GEOCODER_ORIGIN = "https://nominatim.openstreetmap.org";

export default function Page() {
  const cfg = redact(load());

  const active = cfg.baseLayers?.find((b) => b.active) || cfg.baseLayers?.[0];
  preconnect(GEOCODER_ORIGIN);
  for (const origin of tileOrigins(active)) preconnect(origin);

  return <Viewer cfg={cfg} />;
}

function tileOrigins(baseLayer) {
  const out = new Set();
  if (!baseLayer) return out;
  for (const t of baseSourceDef(baseLayer).tiles || []) {
    try {
      out.add(new URL(t).origin);
    } catch {}
  }
  return out;
}
