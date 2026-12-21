/** Aucune lecture du coffre de production. La clé Kie reste dans le processus local. */
export async function cleMoteur(env:string):Promise<string|null>{
 return env==='KIE_API_KEY'?(globalThis as any)[Symbol.for('usine.kie')]||null:process.env[env]||null
}
