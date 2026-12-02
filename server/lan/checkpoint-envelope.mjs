// Storage owns this envelope, not the application's roles, effects or gameplay schema.
// The app validates its own version and mechanics before using a recovered checkpoint.
const record = value => value !== null && typeof value === "object" && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value));

function safeJson(value, depth = 0) {
  if (depth > 64) return false;
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(item => safeJson(item, depth + 1));
  return record(value) && Object.entries(value).every(([key, item]) =>
    !["__proto__", "constructor", "prototype"].includes(key) && safeJson(item, depth + 1));
}

export function isCheckpointEnvelope(checkpoint) {
  if (!record(checkpoint) || Object.keys(checkpoint).length !== 2
    || !Number.isSafeInteger(checkpoint.version) || checkpoint.version < 1 || !record(checkpoint.state)) return false;
  try {
    return Buffer.byteLength(JSON.stringify(checkpoint), "utf8") <= 750000 && safeJson(checkpoint);
  } catch {
    return false;
  }
}
