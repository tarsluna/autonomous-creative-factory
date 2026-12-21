import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, open, readFile, rm, stat, writeFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { dirname, join, resolve } from "node:path";
import { sessionSecret } from "./auth/session-token";

/** Fichiers : bucket compatible S3 en production (variables BUCKET_*), disque local en développement.
 * Le bucket reste privé : on ne donne que des URL signées à durée courte. */
export type StoredObject = { key: string; size: number; contentType?: string };

export function hasBucket() {
  return Boolean(process.env.BUCKET_NAME && process.env.BUCKET_ACCESS_KEY_ID && process.env.BUCKET_SECRET_ACCESS_KEY);
}

async function s3() {
  const { S3Client } = await import("@aws-sdk/client-s3");
  return new S3Client({
    region: process.env.BUCKET_REGION || "auto",
    endpoint: process.env.BUCKET_ENDPOINT || undefined,
    forcePathStyle: process.env.BUCKET_FORCE_PATH_STYLE === "1",
    credentials: { accessKeyId: process.env.BUCKET_ACCESS_KEY_ID!, secretAccessKey: process.env.BUCKET_SECRET_ACCESS_KEY! },
    // Sinon le SDK signe la somme de contrôle d'un corps vide dans l'URL d'envoi direct, et le dépôt depuis le navigateur échoue.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

const bucket = () => process.env.BUCKET_NAME!;
const localRoot = () => resolve(process.env.USINE_FICHIERS || join(process.cwd(), ".local-data", "fichiers"));

export function safeObjectKey(key: string): string {
  const clean = key.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!clean || clean.split("/").some((part) => part === ".." || part === "." || part === "") || /[\u0000-\u001f]/.test(clean)) {
    throw new Error("Clé de fichier invalide");
  }
  return clean;
}

function localPath(key: string) {
  const root = localRoot();
  const path = resolve(root, safeObjectKey(key));
  if (!path.startsWith(`${root}/`)) throw new Error("Clé de fichier invalide");
  return path;
}

/** Clé rangée par client : `clients/<id>/<type>/<uuid>-<nom>`. */
export function objectKeyFor(parts: { clientId?: string | null; kind: string; fileName: string }) {
  const name = parts.fileName.normalize("NFKD").replace(/[^\w.\-]+/g, "_").slice(-120) || "fichier";
  return `${parts.clientId ? `clients/${parts.clientId}` : "equipe"}/${parts.kind.replace(/[^\w-]/g, "_")}/${randomUUID()}-${name}`;
}

export async function putObject(key: string, body: Buffer | Uint8Array, contentType?: string): Promise<StoredObject> {
  const clean = safeObjectKey(key);
  if (hasBucket()) {
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    await (await s3()).send(new PutObjectCommand({ Bucket: bucket(), Key: clean, Body: body, ContentType: contentType }));
  } else {
    const path = localPath(clean);
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    await writeFile(path, body, { mode: 0o600 });
  }
  return { key: clean, size: body.byteLength, contentType };
}

export async function getObject(key: string): Promise<Buffer> {
  const clean = safeObjectKey(key);
  if (hasBucket()) {
    const { GetObjectCommand } = await import("@aws-sdk/client-s3");
    const response = await (await s3()).send(new GetObjectCommand({ Bucket: bucket(), Key: clean }));
    return Buffer.from(await response.Body!.transformToByteArray());
  }
  return readFile(localPath(clean));
}

/** Le navigateur règle le débit et peut annuler le transfert. Le seuil de prélecture
 * est exprimé en octets, même pour les flux Node dont chaque bloc est un Buffer. */
export async function streamObject(key: string) {
  const clean = safeObjectKey(key);
  const convertir = (flux: Readable) => Readable.toWeb(flux, {
    strategy: { highWaterMark: 128 * 1024, size: bloc => bloc.byteLength },
  }) as ReadableStream<Uint8Array>;
  if (hasBucket()) {
    const { GetObjectCommand } = await import("@aws-sdk/client-s3");
    const { Body, ContentLength } = await (await s3()).send(new GetObjectCommand({ Bucket: bucket(), Key: clean }));
    if (!(Body instanceof Readable)) throw new Error("Flux du stockage indisponible.");
    return { body: convertir(Body), size: ContentLength };
  }
  const fichier = await open(localPath(clean), "r");
  try {
    const { size } = await fichier.stat();
    return { body: convertir(fichier.createReadStream()), size };
  } catch (e) {
    await fichier.close();
    throw e;
  }
}

/** La taille d'un objet et un de ses morceaux (octets `debut` à `fin` compris) : une vidéo se lit par morceaux, sans charger le fichier entier. */
export async function objectSize(key: string): Promise<number> {
  const clean = safeObjectKey(key);
  if (hasBucket()) {
    const { HeadObjectCommand } = await import("@aws-sdk/client-s3");
    return Number((await (await s3()).send(new HeadObjectCommand({ Bucket: bucket(), Key: clean }))).ContentLength ?? 0);
  }
  return (await stat(localPath(clean))).size;
}
export async function getObjectRange(key: string, debut: number, fin: number): Promise<Buffer> {
  const clean = safeObjectKey(key);
  if (hasBucket()) {
    const { GetObjectCommand } = await import("@aws-sdk/client-s3");
    const response = await (await s3()).send(new GetObjectCommand({ Bucket: bucket(), Key: clean, Range: `bytes=${debut}-${fin}` }));
    return Buffer.from(await response.Body!.transformToByteArray());
  }
  const fichier = await open(localPath(clean), "r");
  try {
    const morceau = Buffer.alloc(Math.max(0, fin - debut + 1));
    const { bytesRead } = await fichier.read(morceau, 0, morceau.length, debut);
    return morceau.subarray(0, bytesRead);
  } finally { await fichier.close(); }
}

export async function deleteObject(key: string): Promise<void> {
  const clean = safeObjectKey(key);
  if (hasBucket()) {
    const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
    await (await s3()).send(new DeleteObjectCommand({ Bucket: bucket(), Key: clean }));
    return;
  }
  await rm(localPath(clean), { force: true });
}

function signLocal(method: "GET" | "PUT", key: string, expires: number, size?: number | null) {
  return createHmac("sha256", sessionSecret()).update(`${method}\n${key}\n${expires}${size ? `\n${size}` : ""}`).digest("base64url");
}

export function verifyLocalSignature(method: "GET" | "PUT", key: string, expires: number, signature: string, size?: number | null) {
  if (!Number.isFinite(expires) || expires * 1000 <= Date.now()) return false;
  const expected = Buffer.from(signLocal(method, key, expires, size));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function localSignedPath(method: "GET" | "PUT", key: string, seconds: number, size?: number | null) {
  const expires = Math.floor(Date.now() / 1000) + seconds;
  return `/api/files/signed?key=${encodeURIComponent(key)}&expires=${expires}${size ? `&size=${size}` : ""}&sig=${signLocal(method, key, expires, size)}`;
}

/** Un nom avec accents reste intact : `filename*` pour les navigateurs, `filename` sans accent pour les autres. */
export function attachmentHeader(name: string) {
  const ascii = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7e]/g, "_").replace(/["\\;%]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)}`;
}

/** URL de lecture à durée limitée. */
export async function signedDownloadUrl(key: string, options: { expiresIn?: number; downloadName?: string } = {}): Promise<string> {
  const clean = safeObjectKey(key);
  const seconds = options.expiresIn ?? 600;
  if (hasBucket()) {
    const [{ GetObjectCommand }, { getSignedUrl }] = await Promise.all([import("@aws-sdk/client-s3"), import("@aws-sdk/s3-request-presigner")]);
    const disposition = options.downloadName ? attachmentHeader(options.downloadName) : undefined;
    return getSignedUrl(await s3(), new GetObjectCommand({ Bucket: bucket(), Key: clean, ResponseContentDisposition: disposition }), { expiresIn: seconds });
  }
  return localSignedPath("GET", clean, seconds);
}

/** URL d'envoi direct depuis le navigateur, à durée limitée. */
export async function signedUploadUrl(key: string, options: { expiresIn?: number; contentType?: string; sizeBytes?: number | null } = {}): Promise<string> {
  const clean = safeObjectKey(key);
  const seconds = options.expiresIn ?? 900;
  // La taille annoncée est signée : un objet plus gros que ce qui a été autorisé est refusé par le bucket.
  const size = options.sizeBytes && options.sizeBytes > 0 ? Math.floor(options.sizeBytes) : null;
  if (hasBucket()) {
    const [{ PutObjectCommand }, { getSignedUrl }] = await Promise.all([import("@aws-sdk/client-s3"), import("@aws-sdk/s3-request-presigner")]);
    return getSignedUrl(await s3(), new PutObjectCommand({ Bucket: bucket(), Key: clean, ContentType: options.contentType, ...(size ? { ContentLength: size } : {}) }), { expiresIn: seconds, ...(size ? { signableHeaders: new Set(["content-length"]) } : {}) });
  }
  return localSignedPath("PUT", clean, seconds, size);
}

/** Forme `client.storage.from(bucket)` attendue par le code existant. */
export function createFileApi() {
  const scoped = (name: string, path: string) => `${name}/${path}`;
  const wrap = async <T,>(run: () => Promise<T>) => {
    try { return { data: await run(), error: null }; }
    catch (error) { return { data: null, error: { message: error instanceof Error ? error.message : "Erreur de stockage" } }; }
  };
  return {
    from(name: string) {
      return {
        upload: (path: string, body: Buffer | Uint8Array, options?: { contentType?: string }) => wrap(() => putObject(scoped(name, path), body, options?.contentType)),
        download: (path: string) => wrap(async () => new Blob([new Uint8Array(await getObject(scoped(name, path)))])),
        remove: (paths: string[]) => wrap(async () => { await Promise.all(paths.map((path) => deleteObject(scoped(name, path)))); return paths; }),
        createSignedUrl: (path: string, expiresIn: number) => wrap(async () => ({ signedUrl: await signedDownloadUrl(scoped(name, path), { expiresIn }) })),
      };
    },
  };
}
