import { defaultBaseLayers } from "./basemaps.js";

export function seedConfig() {
  return {
    version: "1.0.0",
    meta: {
      title: "Visor GeoServer",
      description: "Configurá tus fuentes y capas en /admin.",
    },
    map: {
      center: [-16.5, -68.15],
      zoom: 5,
      minZoom: 3,
      maxZoom: 19,
      crs: "EPSG:3857",
    },
    sources: [],

    baseLayers: defaultBaseLayers(),
    layers: [],
    tools: {
      layerControl: { enabled: true, options: { collapsed: false, groups: true, opacitySlider: true, zoomIndicator: true } },
      zoom: { enabled: true, options: { fullExtent: true } },
      scale: { enabled: true, options: { metric: true, imperial: false } },
      attribution: { enabled: true },
      coordinates: { enabled: true, options: { copyOnClick: true } },
      featureInfo: { enabled: true, options: { infoFormat: "application/json", maxFeatures: 5 } },
      legend: { enabled: true, options: { dynamic: true } },
      measure: { enabled: true, options: { primaryLengthUnit: "kilometers", primaryAreaUnit: "hectares" } },
      draw: { enabled: true, options: { shapes: ["point", "polyline", "polygon"] } },
      search: { enabled: true, options: { provider: "nominatim" } },
      geolocation: { enabled: true },
      fullscreen: { enabled: true },
      export: { enabled: true, options: { formats: ["png", "pdf"] } },
      print: { enabled: false },
      brightness: { enabled: true },
      cqlFilter: { enabled: true },
      share: { enabled: true, options: { viaUrl: true } },
      theme: { enabled: true, options: { default: "light" } },
      sidebar: { enabled: true, options: { collapsible: true, defaultOpen: true } },
    },
  };
}
