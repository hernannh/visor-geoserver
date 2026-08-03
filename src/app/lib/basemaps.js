export const BASEMAP_CATEGORIES = [
  { id: "callejero", label: "Callejero" },
  { id: "satelital", label: "Satélite" },
  { id: "topografico", label: "Topográfico" },
  { id: "relieve", label: "Relieve" },
  { id: "datos", label: "Fondo para datos" },
  { id: "tematico", label: "Temático" },
  { id: "nacional", label: "Nacional" },
  { id: "otros", label: "Otros" },
];

const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const USGS = "https://basemap.nationalmap.gov/arcgis/rest/services";

const esri = (path) => `${ESRI}/${path}/MapServer/tile/{z}/{y}/{x}`;
const usgs = (path) => `${USGS}/${path}/MapServer/tile/{z}/{y}/{x}`;

const IGN_GWC = "https://wms.ign.gob.ar/geoserver/gwc/service/tms/1.0.0";
const ignTms = (layer) => `${IGN_GWC}/${layer}@EPSG:3857@png/{z}/{x}/{y}.png`;

const ATTR_OSM = "© OpenStreetMap";
const ATTR_ESRI = "© Esri";
const ATTR_USGS = "USGS The National Map";

export const BASEMAPS = [
  { id: "osm", name: "OpenStreetMap", category: "callejero", type: "osm",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", subdomains: "abc",
    attribution: ATTR_OSM, maxZoom: 19 },
  { id: "osm-hot", name: "OSM Humanitario", category: "callejero", type: "tile",
    url: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png", subdomains: "abc",
    attribution: `${ATTR_OSM}, Humanitarian OSM Team`, maxZoom: 20 },
  { id: "cyclosm", name: "CyclOSM (ciclovías)", category: "callejero", type: "tile",
    url: "https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png", subdomains: "abc",
    attribution: `${ATTR_OSM}, CyclOSM`, maxZoom: 20 },
  { id: "esri-street", name: "Esri Calles", category: "callejero", type: "tile",
    url: esri("World_Street_Map"), attribution: ATTR_ESRI, maxZoom: 19 },
  { id: "google-roadmap", name: "Google Maps", category: "callejero", type: "google",
    googleType: "roadmap", attribution: "© Google", maxZoom: 20 },

  { id: "esri-imagery", name: "Esri Satélite (World Imagery)", category: "satelital", type: "tile",
    url: esri("World_Imagery"), attribution: "© Esri, Maxar, Earthstar Geographics", maxZoom: 19 },
  { id: "google-satellite", name: "Google Satélite", category: "satelital", type: "google",
    googleType: "satellite", attribution: "© Google", maxZoom: 20 },
  { id: "google-hybrid", name: "Google Híbrido", category: "satelital", type: "google",
    googleType: "hybrid", attribution: "© Google", maxZoom: 20 },
  { id: "usgs-imagery", name: "USGS Satélite (EE.UU.)", category: "satelital", type: "tile",
    url: usgs("USGSImageryOnly"), attribution: ATTR_USGS, maxZoom: 20 },

  { id: "opentopomap", name: "OpenTopoMap", category: "topografico", type: "tile",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", subdomains: "abc",
    attribution: "© OpenTopoMap (CC-BY-SA)", maxZoom: 17 },
  { id: "esri-topo", name: "Esri Topográfico", category: "topografico", type: "tile",
    url: esri("World_Topo_Map"), attribution: ATTR_ESRI, maxZoom: 19 },
  { id: "usgs-topo", name: "USGS Topográfico (EE.UU.)", category: "topografico", type: "tile",
    url: usgs("USGSTopo"), attribution: ATTR_USGS, maxZoom: 20 },
  { id: "usgs-imagery-topo", name: "USGS Satélite + Topo (EE.UU.)", category: "topografico", type: "tile",
    url: usgs("USGSImageryTopo"), attribution: ATTR_USGS, maxZoom: 20 },

  { id: "esri-terrain", name: "Esri Terreno", category: "relieve", type: "tile",
    url: esri("World_Terrain_Base"), attribution: ATTR_ESRI, maxZoom: 13 },
  { id: "esri-relief", name: "Esri Relieve sombreado", category: "relieve", type: "tile",
    url: esri("World_Shaded_Relief"), attribution: ATTR_ESRI, maxZoom: 13 },
  { id: "google-terrain", name: "Google Terreno", category: "relieve", type: "google",
    googleType: "terrain", attribution: "© Google", maxZoom: 20 },
  { id: "usgs-relief", name: "USGS Relieve sombreado (EE.UU.)", category: "relieve", type: "tile",
    url: usgs("USGSShadedReliefOnly"), attribution: ATTR_USGS, maxZoom: 20 },
  { id: "esri-physical", name: "Esri Físico", category: "relieve", type: "tile",
    url: esri("World_Physical_Map"), attribution: ATTR_ESRI, maxZoom: 8 },

  { id: "carto-light", name: "CartoDB Light", category: "datos", type: "cartodb",
    cartoType: "positron", attribution: `${ATTR_OSM}, © CARTO`, maxZoom: 19 },
  { id: "carto-dark", name: "CartoDB Dark", category: "datos", type: "cartodb",
    cartoType: "darkmatter", attribution: `${ATTR_OSM}, © CARTO`, maxZoom: 19 },
  { id: "carto-voyager", name: "CartoDB Voyager", category: "datos", type: "cartodb",
    cartoType: "voyager", attribution: `${ATTR_OSM}, © CARTO`, maxZoom: 19 },
  { id: "esri-gray-light", name: "Esri Gris claro", category: "datos", type: "tile",
    url: esri("Canvas/World_Light_Gray_Base"), attribution: ATTR_ESRI, maxZoom: 20 },
  { id: "esri-gray-dark", name: "Esri Gris oscuro", category: "datos", type: "tile",
    url: esri("Canvas/World_Dark_Gray_Base"), attribution: ATTR_ESRI, maxZoom: 20 },

  { id: "esri-natgeo", name: "Esri National Geographic", category: "tematico", type: "tile",
    url: esri("NatGeo_World_Map"), attribution: "© Esri, National Geographic", maxZoom: 16 },
  { id: "esri-ocean", name: "Esri Océanos", category: "tematico", type: "tile",
    url: esri("Ocean/World_Ocean_Base"), attribution: "© Esri, GEBCO, NOAA", maxZoom: 16 },
  { id: "usgs-hydro", name: "USGS Hidrografía (EE.UU.)", category: "tematico", type: "tile",
    url: usgs("USGSHydroCached"), attribution: ATTR_USGS, maxZoom: 20 },

  { id: "ign-argenmap", name: "IGN Argenmap", category: "nacional", type: "tile",
    url: ignTms("capabaseargenmap"), tms: true,
    attribution: "© IGN Argentina - Argenmap", maxZoom: 20 },
  { id: "ign-argenmap-gris", name: "IGN Argenmap gris", category: "nacional", type: "tile",
    url: ignTms("mapabase_gris"), tms: true,
    attribution: "© IGN Argentina - Argenmap", maxZoom: 20 },
  { id: "ign-argenmap-topo", name: "IGN Argenmap topográfico", category: "nacional", type: "tile",
    url: ignTms("mapabase_topo"), tms: true,
    attribution: "© IGN Argentina - Argenmap", maxZoom: 13 },
  { id: "ign-argenmap-oscuro", name: "IGN Argenmap oscuro", category: "nacional", type: "tile",
    url: ignTms("argenmap_oscuro"), tms: true,
    attribution: "© IGN Argentina - Argenmap", maxZoom: 20 },
  { id: "ign-argenmap-hibrido", name: "IGN Argenmap híbrido", category: "nacional", type: "tile",
    url: ignTms("mapabase_hibrido"), tms: true,
    attribution: "© IGN Argentina - Argenmap", maxZoom: 20 },
];

const BY_ID = new Map(BASEMAPS.map((b) => [b.id, b]));
const ORDER = new Map(BASEMAPS.map((b, i) => [b.id, i]));

export function basemapById(id) {
  return BY_ID.get(id);
}

export function catalogRank(id) {
  const i = ORDER.get(id);
  return i === undefined ? Number.MAX_SAFE_INTEGER : i;
}

export function categoryOf(baseLayer) {
  if (baseLayer?.category) return baseLayer.category;
  return BY_ID.get(baseLayer?.id)?.category || "otros";
}

export function toConfigEntry(entry, { active = false } = {}) {
  const { category, ...rest } = entry;
  return active ? { ...rest, active: true } : { ...rest };
}

export function defaultBaseLayers() {
  return BASEMAPS.map((b) => toConfigEntry(b, { active: b.id === "osm" }));
}
