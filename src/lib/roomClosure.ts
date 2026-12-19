/** Public terminal result written by Stop through the existing atomic finish command. */
export const ROOM_CLOSURE = { closed: true } as const;

export function isRoomClosed(value: unknown): boolean {
  return !!value && typeof value === "object" && "closed" in value && value.closed === true;
}

export const generateRoomCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
};

/** A reset command has one destination, including after a lost response. */
export function resetDestination(id: string) {
  if (!/^[a-f0-9]{32}$/.test(id)) throw new Error("Invalid reset identity");
  return id.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5");
}

export function successorRoom(value: unknown): string | null {
  if (!isRoomClosed(value) || !value || typeof value !== "object" || !("successor" in value)) return null;
  const id = value.successor;
  return typeof id === "string" && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) ? id : null;
}
