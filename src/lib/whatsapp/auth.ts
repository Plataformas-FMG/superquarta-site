import "server-only";
import { timingSafeEqual } from "node:crypto";

/** Compara segredos em tempo constante (ignora espaço/quebra colados junto). */
export function sameSecret(got: string | null | undefined, expected: string | undefined) {
  const a = (got ?? "").trim();
  const b = (expected ?? "").trim();
  if (!a || !b || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
