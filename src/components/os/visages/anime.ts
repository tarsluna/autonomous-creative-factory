/**
 * Le clignement des visages : UN seul minuteur pour toute la page, quel que soit le nombre de visages.
 * Il ne tourne que si au moins un visage est à l'écran, la fenêtre visible et le mouvement permis ; sinon il s'arrête
 * et repart au premier signe (visage qui entre à l'écran, fenêtre qui revient). Un visage hors de l'écran reçoit
 * `data-hors` : visages.css y met en pause ses animations d'état. Le reste du mouvement est en CSS (voir visages.css).
 */

const PAS = 1000; // ms entre deux tours du minuteur
type Fiche = { prochain: number; vu: boolean };
const fiches = new Map<HTMLElement, Fiche>();
let observateur: IntersectionObserver | null = null;
let reduit: MediaQueryList | null = null;
let minuteur: ReturnType<typeof setTimeout> | null = null;
let pret = false;

const entre = (a: number, b: number) => a + Math.random() * (b - a);
// Les états où les yeux sont fermés (fait : yeux rieurs, dort) ne clignent pas.
const SANS_CLIGNEMENT = new Set(["fait", "dort"]);

function preparer() {
  if (pret) return;
  pret = true;
  reduit = window.matchMedia?.("(prefers-reduced-motion: reduce)") ?? null;
  reduit?.addEventListener?.("change", relancer);
  document.addEventListener("visibilitychange", relancer);
  if ("IntersectionObserver" in window) {
    observateur = new IntersectionObserver((entrees) => {
      for (const e of entrees) {
        const f = fiches.get(e.target as HTMLElement);
        if (!f) continue;
        f.vu = e.isIntersecting;
        (e.target as HTMLElement).toggleAttribute("data-hors", !e.isIntersecting);
        // Un visage qui revient à l'écran ne cligne pas tout de suite (pas de salve au défilement).
        if (f.vu && f.prochain < performance.now() + 1200) f.prochain = performance.now() + entre(1200, 6000);
      }
      relancer();
    });
  }
}

const peutTourner = () => !document.hidden && !reduit?.matches;

function relancer() {
  if (minuteur !== null || !peutTourner()) return;
  for (const f of fiches.values()) if (f.vu) { minuteur = setTimeout(tour, PAS); return; }
}

function cligner(el: HTMLElement) {
  if (SANS_CLIGNEMENT.has(el.dataset.etat ?? "")) return;
  // Deux noms d'animation par sorte (1/2 simple, 3/4 double) : changer de nom relance l'animation sans relire la mise en page.
  const double = Math.random() < 0.14;
  const avant = el.dataset.cligne;
  el.dataset.cligne = double ? (avant === "3" ? "4" : "3") : (avant === "1" ? "2" : "1");
  // Les visages dus au même tour ne clignent pas ensemble : chacun part avec son petit retard.
  el.style.setProperty("--lvv-retard", `${Math.round(entre(0, PAS - 100))}ms`);
}

function tour() {
  minuteur = null;
  if (!peutTourner()) return;
  const maintenant = performance.now();
  let vus = 0;
  for (const [el, f] of fiches) {
    if (!f.vu) continue;
    vus++;
    if (maintenant >= f.prochain) {
      cligner(el);
      // Rare : un clignement toutes les 5 à 12 secondes par visage.
      f.prochain = maintenant + entre(5000, 12000);
    }
  }
  if (vus) minuteur = setTimeout(tour, PAS);
}

/** Inscrit un visage monté (côté navigateur seulement). Renvoie la fonction qui le désinscrit. */
export function inscrireVisage(el: HTMLElement): () => void {
  if (typeof window === "undefined") return () => {};
  preparer();
  // Sans IntersectionObserver (très vieux navigateur), on le tient pour visible.
  fiches.set(el, { prochain: performance.now() + entre(1500, 9000), vu: !observateur });
  if (observateur) observateur.observe(el);
  else relancer();
  return () => {
    fiches.delete(el);
    observateur?.unobserve(el);
    if (!fiches.size && minuteur !== null) { clearTimeout(minuteur); minuteur = null; }
  };
}

/** Pour les tests et la mesure : combien de visages sont inscrits, combien à l'écran, et si le minuteur tourne. */
export function etatAnimation() {
  let vus = 0;
  for (const f of fiches.values()) if (f.vu) vus++;
  return { inscrits: fiches.size, vus, minuteur: minuteur !== null };
}
