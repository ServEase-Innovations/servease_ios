export function toProfileInputString(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "";
}

export function normalizeHousekeepingRoles(value: unknown): string[] {
  const roles = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];

  return roles
    .map((role) => {
      if (role && typeof role === "object") {
        const roleRecord = role as Record<string, unknown>;
        role = roleRecord.role ?? roleRecord.housekeepingRole ?? roleRecord.serviceType;
      }
      return toProfileInputString(role).trim().toUpperCase();
    })
    .filter(Boolean);
}
