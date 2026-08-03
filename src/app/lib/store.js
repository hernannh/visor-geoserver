import { readFileSync, writeFileSync, copyFileSync, mkdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { fullValidate } from "./validate.js";
import { seedConfig } from "./seed.js";

const DATA_DIR = resolve(process.cwd(), "data");
const CONFIG_PATH = resolve(DATA_DIR, "config.json");
const BACKUP_PATH = resolve(DATA_DIR, "config.backup.json");
const DEFAULT_PATH = resolve(DATA_DIR, "config.default.json");
mkdirSync(DATA_DIR, { recursive: true });

let cache = null;

export function load() {
  let mtimeMs;
  try {
    mtimeMs = statSync(CONFIG_PATH).mtimeMs;
  } catch (e) {
    if (e.code === "ENOENT") return ensureSeed();
    throw e;
  }
  if (cache && cache.mtimeMs === mtimeMs) return cache.cfg;

  const raw = readFileSync(CONFIG_PATH, "utf8");
  let cfg;
  try {
    cfg = JSON.parse(raw);
  } catch {
    try { copyFileSync(CONFIG_PATH, CONFIG_PATH + ".corrupt"); } catch {}
    return ensureSeed();
  }
  cache = { mtimeMs, cfg };
  return cfg;
}

function ensureSeed() {
  const base = defaultConfig() || seedConfig();
  writeFileSync(CONFIG_PATH, JSON.stringify(base, null, 2));
  return commit(base);
}

function defaultConfig() {
  try {
    const cfg = JSON.parse(readFileSync(DEFAULT_PATH, "utf8"));
    return fullValidate(cfg) ? null : cfg;
  } catch {
    return null;
  }
}

function commit(cfg) {
  try {
    cache = { mtimeMs: statSync(CONFIG_PATH).mtimeMs, cfg };
  } catch {
    cache = null;
  }
  return cfg;
}

export function save(cfg) {
  const err = fullValidate(cfg);
  if (err) {
    const e = new Error("Config inválido: " + err);
    e.code = "VALIDATION";
    throw e;
  }
  try { copyFileSync(CONFIG_PATH, BACKUP_PATH); } catch {}
  writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
  return commit(cfg);
}

export function mutate(fn) {
  const draft = structuredClone(load());
  fn(draft);
  return save(draft);
}

const SECRET_KEYS = ["password", "token"];

export function redact(cfg) {
  const c = structuredClone(cfg);
  for (const s of c.sources || []) {
    if (s.auth && s.auth.type && s.auth.type !== "none") s.auth = { type: s.auth.type };
  }
  return c;
}

export function redactAdmin(cfg) {
  const c = structuredClone(cfg);
  for (const s of c.sources || []) {
    if (!s.auth) continue;
    const auth = { ...s.auth };
    let hasSecret = false;
    for (const k of SECRET_KEYS) {
      if (auth[k]) hasSecret = true;
      delete auth[k];
    }
    auth.hasSecret = hasSecret;
    s.auth = auth;
  }
  return c;
}

export function mergeAuthSecrets(incoming, current) {
  const next = { ...(incoming || {}) };
  delete next.hasSecret;
  if (!current || next.type !== current.type) return next;
  for (const k of SECRET_KEYS) {
    if (!next[k] && current[k]) next[k] = current[k];
  }
  return next;
}

export function findSourceByUrl(rawUrl) {
  let target;
  try {
    target = new URL(rawUrl);
  } catch {
    return undefined;
  }
  if (target.protocol !== "http:" && target.protocol !== "https:") return undefined;
  return load().sources.find((s) => sameEndpoint(target, s.url));
}

function sameEndpoint(target, sourceUrl) {
  let base;
  try {
    base = new URL(sourceUrl);
  } catch {
    return false;
  }
  if (base.protocol !== target.protocol || base.host !== target.host) return false;
  const bp = trimSlash(base.pathname);
  const tp = trimSlash(target.pathname);

  return tp === bp || tp.startsWith(bp + "/");
}

const trimSlash = (p) => p.replace(/\/+$/, "");

export function buildAuthHeaders(auth) {
  if (!auth || auth.type === "none" || !auth.type) return {};
  if (auth.type === "basic") return { Authorization: `Basic ${Buffer.from(`${auth.username}:${auth.password}`).toString("base64")}` };
  if (auth.type === "bearer") return { Authorization: `Bearer ${auth.token}` };
  if (auth.type === "apikey") return { [auth.header || "X-API-Key"]: auth.token };
  return {};
}
