import { canHandleMessages } from "@local/session";
import type { SessionView } from "@/lib/auth/store";
import { OsErreur } from "@/lib/os/http";
import { textePublic } from "@/lib/ads-prompt-context";

export { textePublic };

/** Même droit d’écriture que dans l’éditeur de campagne. La visibilité du client est vérifiée séparément. */
export function peutEditer(s: SessionView) {
  return s.role === "admin" && s.isActive && (s.teamStatus ?? "active") === "active" && canHandleMessages(s);
}

export function exigerEdition(s: SessionView) {
  if (!peutEditer(s)) throw new OsErreur(403, "Tu peux consulter cette créative en lecture seule.");
}

export function sansSecrets<T>(objet: T): T {
  return JSON.parse(JSON.stringify(objet, (k, v) => {
    if (/^(?:(?:access|refresh|api|auth|private|client|session|bearer)[_-]?)?(?:key|password|secret|token|authorization|cookie|signed[_-]?url)$/i.test(k)) return undefined;
    return typeof v === "string" ? textePublic(v) : v;
  }));
}
