import type { Actor } from "@/lib/session";

/** ADMIN vê o time todo; COMERCIAL vê só os próprios registros. */
export function sellerScope(actor: Actor) {
  if (actor.role === "ADMIN") return {};
  return { OR: [...(actor.id ? [{ sellerId: actor.id }] : []), { sellerName: actor.name }] };
}

export function ownsRecord(actor: Actor, record: { sellerId?: string | null; sellerName?: string | null }) {
  return actor.role === "ADMIN" || (!!actor.id && record.sellerId === actor.id) || record.sellerName === actor.name;
}

export const CONVERSION_STATUSES = ["FOLLOW_UP", "CLOSED_SAME_DAY", "CLOSED_LATER", "LOST_EXPENSIVE", "LOST_NO_INDICATION", "LOST_OTHER"];
