/**
 * Tour payloads can carry scripted-stop fields (from the scriptwriter) that
 * are not part of the VisitPlanStop type. These helpers read such a field
 * without asserting a shape.
 */

function readField(source: unknown, key: string): unknown {
  if (typeof source !== "object" || source === null) return undefined;
  return key in source ? (source as Record<string, unknown>)[key] : undefined;
}

/** Read an optional string field; non-strings are treated as absent. */
export function readStringField(source: unknown, key: string): string | undefined {
  const value = readField(source, key);
  return typeof value === "string" ? value : undefined;
}

/** Read an optional finite number field; anything else is treated as absent. */
export function readNumberField(source: unknown, key: string): number | undefined {
  const value = readField(source, key);
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** Read a nested object field (e.g. `stop.narrative`) for further reads. */
export function readObjectField(source: unknown, key: string): object | undefined {
  const value = readField(source, key);
  return typeof value === "object" && value !== null ? value : undefined;
}
