import path from "node:path";

export const BASE = process.env.TOUR_BASE || "http://localhost:4000";

// One output directory per script, overridable for CI or scratch runs.
export function captureDir(name) {
  return process.env.TOUR_CAPTURE_OUT || path.resolve("captures", name);
}

export function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} before running this capture script.`);
  return value;
}
