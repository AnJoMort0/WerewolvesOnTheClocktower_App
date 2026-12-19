/** Public terminal result written by Stop through the existing atomic finish command. */
export const ROOM_CLOSURE = { closed: true } as const;

export function isRoomClosed(value: unknown): boolean {
  return !!value && typeof value === "object" && "closed" in value && value.closed === true;
}
