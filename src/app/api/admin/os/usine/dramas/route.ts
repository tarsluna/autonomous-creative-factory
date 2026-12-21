import { corps, garde, ok, tenter } from "@/lib/os/http";
import { creerDrama, liste, modelesDrama, moteursPlan } from "@/lib/usine/drama";

export const dynamic = "force-dynamic";
/** Les dramas, leurs modèles narratifs et les moteurs de plan. */
export async function GET() { const g = await garde(); if (g.refus) return g.refus; return tenter(async () => ok({ dramas: await liste(), modeles: await modelesDrama(), moteurs: moteursPlan() })); }
/** Écrire un drama à partir d'une big idea. */
export async function POST(req: Request) { const g = await garde(); if (g.refus) return g.refus; return tenter(async () => ok(await creerDrama(g.session, await corps(req)), { status: 201 })); }
