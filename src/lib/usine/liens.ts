/** Les campagnes, les pages publiées et l’éditeur client utilisent toujours les octets de la v1. */
export const fichierOriginal = (id: string, maj?: string) =>
  `/api/admin/os/usine/fichier/${id}?version=1${maj ? "&k=" + maj : ""}`;
export const vignetteOriginale = (id: string, maj?: string) => fichierOriginal(id, maj) + "&v=vignette";

/** Les anciennes cartes Meta ont déjà été enregistrées avec une URL sans version. */
export function imageAnnonce(url: string) {
  const ancienne = /^\/api\/admin\/os\/usine\/fichier\/([\da-f-]{36})\?v=vignette$/i.exec(url);
  return ancienne ? vignetteOriginale(ancienne[1]) : url;
}
