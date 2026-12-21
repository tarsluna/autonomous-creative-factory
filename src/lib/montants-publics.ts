// Une unité ou une fiscalité différente ne vaut jamais autorisation d'afficher ce prix.
export function montantsPublics(texte: string): string[] {
  const prix = /(?:(?:[€$£]|\b(?:eur(?:os?)?|usd|gbp|chf|ht|ttc))\s*\d+(?:[ \u00a0\u202f.,]\d{3})*(?:[.,]\d+)?(?:\s*(?:ht|ttc)\b)?|\d+(?:[ \u00a0\u202f.,]\d{3})*(?:[.,]\d+)?\s*(?:[kKmM]?[€$£%]|(?:eur(?:os?)?|usd|gbp|chf|ht|ttc)\b)(?:\s*(?:ht|ttc)\b)?)/gi;
  return (texte.match(prix) ?? []).map(x => x.toLowerCase().replace(/\s/g, "")
    .replace(/eur(?:os?)?/, "€").replace(",", ".").replace(/^([€$£]|usd|gbp|chf)([\d.]+)/, "$2$1"));
}
