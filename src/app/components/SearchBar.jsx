"use client";
import { useEffect, useRef, useState } from "react";
import { IconSearch, IconX, IconLoader2, IconMapPin } from "@tabler/icons-react";
import { toast } from "@/app/lib/ui";

export default function SearchBar({ getMap }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef(null);
  const boxRef = useRef(null);
  const markerRef = useRef(null);

  async function runSearch(query) {
    const term = query.trim();
    if (!term) { setResults([]); setOpen(false); return; }
    setLoading(true);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=6&addressdetails=1&q=${encodeURIComponent(term)}`;
      const r = await fetch(url, { headers: { Accept: "application/json" } });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const data = await r.json();
      setResults(data || []);
      setOpen(true);
    } catch (e) {
      toast.error("No se pudo buscar lugares.");
    } finally {
      setLoading(false);
    }
  }

  function onChange(e) {
    const v = e.target.value;
    setQ(v);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runSearch(v), 500);
  }

  function onSubmit(e) {
    e.preventDefault();
    clearTimeout(debounceRef.current);
    runSearch(q);
  }

  function placeMarker(map, lng, lat) {
    import("maplibre-gl").then((ml) => {
      if (!markerRef.current) {
        const el = document.createElement("div");
        el.className = "search-pin";
        markerRef.current = new ml.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
      } else {
        markerRef.current.setLngLat([lng, lat]);
      }
    });
  }

  function pick(r) {
    const map = getMap();
    if (!map) return;
    setOpen(false);
    const lng = Number(r.lon);
    const lat = Number(r.lat);
    if (Array.isArray(r.boundingbox) && r.boundingbox.length === 4) {
      const [south, north, west, east] = r.boundingbox.map(Number);
      if ([south, north, west, east].every(isFinite)) {
        map.fitBounds([[west, south], [east, north]], { padding: 60, maxZoom: 16 });
      } else {
        map.flyTo({ center: [lng, lat], zoom: 13 });
      }
    } else {
      map.flyTo({ center: [lng, lat], zoom: 13 });
    }
    placeMarker(map, lng, lat);
  }

  useEffect(() => {
    function onDoc(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div className="searchbar" ref={boxRef}>
      <form onSubmit={onSubmit} className="searchbar-input">
        <IconSearch size={16} />
        <input
          placeholder="Buscar lugares..."
          value={q}
          onChange={onChange}
          onFocus={() => results.length && setOpen(true)}
          aria-label="Buscar lugares"
        />
        {loading ? (
          <IconLoader2 size={16} className="spin" />
        ) : q ? (
          <button type="button" className="searchbar-clear" onClick={() => { setQ(""); setResults([]); setOpen(false); }} aria-label="Limpiar">
            <IconX size={15} />
          </button>
        ) : null}
      </form>

      {open && results.length > 0 && (
        <ul className="searchbar-results">
          {results.map((r, i) => (
            <li key={r.place_id || i}>
              <button type="button" className="searchbar-item" onClick={() => pick(r)}>
                <IconMapPin size={15} />
                <span>
                  <span className="searchbar-name">{r.display_name?.split(",")[0]}</span>
                  <span className="searchbar-sub">{r.display_name?.split(",").slice(1).join(",").trim()}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && !loading && results.length === 0 && q.trim() && (
        <div className="searchbar-empty">Sin resultados.</div>
      )}
    </div>
  );
}
