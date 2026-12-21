import { AsyncLocalStorage } from "node:async_hooks";
import { Pool, types, type PoolClient } from "pg";

// Mêmes formes de valeurs que l'API historique : nombres et dates ISO, pas d'objets Date.
types.setTypeParser(1700, (v: string) => parseFloat(v)); // numeric
types.setTypeParser(20, (v: string) => Number(v)); // int8
// une date « infinity » en base (reprise suspendue d'une tâche) faisait tomber toute la page qui la lisait (« Invalid time value »).
// Elle devient une date très lointaine ; une valeur illisible est rendue telle quelle plutôt que de lever.
export const DATE_INFINIE = "9999-12-31T23:59:59.999Z", DATE_MOINS_INFINIE = "0001-01-01T00:00:00.000Z";
export function dateIso(v: string): string {
  if (v === "infinity") return DATE_INFINIE;
  if (v === "-infinity") return DATE_MOINS_INFINIE;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toISOString();
}
types.setTypeParser(1184, dateIso); // timestamptz
types.setTypeParser(1114, (v: string) => v.replace(" ", "T")); // timestamp
types.setTypeParser(1082, (v: string) => v); // date

const state = globalThis as typeof globalThis & { __usinePool?: Pool };

export function isPostgresMode() {
  return process.env.USINE_BASE === "postgres";
}

function sslFor(url: string) {
  if (process.env.DATABASE_SSL === "1") return { rejectUnauthorized: false };
  try {
    return /\.proxy\.rlwy\.net$/.test(new URL(url).hostname) ? { rejectUnauthorized: false } : undefined;
  } catch {
    return undefined;
  }
}

const entier = (valeur: string | undefined, defaut: number) => {
  const n = valeur === undefined || valeur.trim() === "" ? NaN : Number(valeur);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : defaut;
};

/** Vrai dans le serveur web de Next, faux dans les scripts, les workers et les tests. `process.env.NEXT_RUNTIME` est écrit en toutes
 * lettres : Next le remplace par sa valeur à la construction, il n'existe pas comme variable au lancement. */
const SERVEUR_WEB = process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build";

/**
 * Réglages du pool. Le serveur web garde ses connexions cinq minutes, et toujours deux ouvertes ; un keepalive TCP évite qu'un relais les
 * coupe en silence. Les scripts et les tests gardent 30 secondes et aucune connexion gardée (ils doivent pouvoir se terminer).
 * Variables : `DATABASE_POOL_MAX` (10), `DATABASE_POOL_MIN`, `DATABASE_POOL_IDLE_MS`.
 */
export function reglagesPool(env: Record<string, string | undefined> = process.env, serveurWeb = SERVEUR_WEB) {
  const max = Math.max(1, entier(env.DATABASE_POOL_MAX, 10));
  return {
    max,
    min: Math.min(max, entier(env.DATABASE_POOL_MIN, serveurWeb ? 2 : 0)),
    idleTimeoutMillis: entier(env.DATABASE_POOL_IDLE_MS, serveurWeb ? 300_000 : 30_000),
    connectionTimeoutMillis: 10_000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
  };
}

export function getPool(): Pool {
  if (state.__usinePool) return state.__usinePool;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manquante.");
  const pool = new Pool({
    connectionString: url,
    ssl: sslFor(url),
    ...reglagesPool(),
  });
  // Une connexion inactive coupée ne doit pas faire tomber le serveur.
  pool.on("error", (error) => console.error("[db] connexion perdue :", error.message));
  state.__usinePool = pool;
  return pool;
}

const transaction = new AsyncLocalStorage<PoolClient>();

export async function sql<T extends Record<string, any> = any>(text: string, params: unknown[] = []): Promise<T[]> {
  const { rows } = await (transaction.getStore() ?? getPool()).query(text, params as any[]);
  return rows as T[];
}

/** Tout ou rien : chaque `sql()` appelé pendant `run` passe par la même connexion. Les messages s'envoient après, jamais dedans. */
export async function withTransaction<T>(run: () => Promise<T>): Promise<T> {
  if (transaction.getStore()) return run();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await transaction.run(client, run);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/** Pour les tests : ferme le pool courant. */
export async function closePool() {
  const pool = state.__usinePool;
  state.__usinePool = undefined;
  if (pool) await pool.end();
}
