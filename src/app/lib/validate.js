import Ajv from "ajv";
import addFormats from "ajv-formats";
import schema from "./schema/config.schema.json";

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

function schemaErrors(cfg) {
  if (validateSchema(cfg)) return null;
  return validateSchema.errors.map((e) => `${e.instancePath || "(raíz)"} ${e.message}`).join("; ");
}

function extraChecks(cfg) {
  const errs = [];
  const sourceIds = new Set();
  for (const s of cfg.sources || []) {
    if (sourceIds.has(s.id)) errs.push(`source id duplicado: '${s.id}'`);
    sourceIds.add(s.id);
  }
  const layerIds = new Set();
  for (const l of cfg.layers || []) {
    if (layerIds.has(l.id)) errs.push(`layer id duplicado: '${l.id}'`);
    layerIds.add(l.id);
    if (!sourceIds.has(l.sourceId)) errs.push(`capa '${l.id}' -> sourceId inexistente: '${l.sourceId}'`);
  }
  const actives = (cfg.baseLayers || []).filter((b) => b.active);
  if (actives.length > 1) errs.push(`solo una capa base activa (hay ${actives.length})`);
  return errs.length ? errs.join("; ") : null;
}

export function fullValidate(cfg) {
  return schemaErrors(cfg) || extraChecks(cfg);
}
