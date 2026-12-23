#!/usr/bin/env node
// Sube los parches del juego a R2 (sin costo de descarga). Lo llama tools/release_pc.sh del cliente.
//   node scripts/subir-parches.mjs VERSION archivo.pck [archivo.pck…]
// Los archivos iguales (misma huella) se suben una sola vez. Imprime una línea JSON por la
// salida: { "<archivo>": "<dirección pública>" }. Los avisos van por stderr. Cualquier falla → código 1.
//   node scripts/subir-parches.mjs --limpiar VERSION   borra de R2 los parches viejos
//                                                      (deja esa versión y las 2 anteriores)
// Credenciales en .env: R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.
import { createHash } from "node:crypto";
import { createReadStream, readFileSync, statSync } from "node:fs";
import { request } from "node:https";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DeleteObjectsCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const BUCKET = "neotcg-game", PREFIX = "updates/", PUBLIC = "https://play.neotcg.cl/";
const KEY_RE = /^updates\/(\d+)\.(\d+)\.(\d+)-[0-9a-f]{16}\.pck$/;   // lo único que este script crea o borra
const env = Object.fromEntries(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", ".env"), "utf8")
  .split("\n").map((l) => l.match(/^\s*(R2_\w+)\s*=\s*"?([^"\r]*?)"?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
const need = ["R2_ENDPOINT", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"].filter((k) => !env[k]);
const die = (m) => { console.error("❌ " + m); process.exit(1); };
if (need.length) die(`Falta en .env: ${need.join(", ")}`);
const s3 = new S3Client({ region: "auto", endpoint: env.R2_ENDPOINT, credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY } });

const digest = (file, alg) => new Promise((ok, bad) => {
  const h = createHash(alg);
  createReadStream(file).on("data", (d) => h.update(d)).on("end", () => ok(h.digest("hex"))).on("error", bad);
});
const head = (url) => new Promise((ok, bad) => request(url, { method: "HEAD" }, (r) => { r.resume(); ok(r); }).on("error", bad).end());
const num = (key) => { const m = key.match(KEY_RE); return m ? m[1] * 1e6 + m[2] * 1e3 + +m[3] : null; };

async function upload(version, files) {
  const out = {}, done = {};
  for (const f of files) {
    const sha = await digest(f, "sha256");
    if (!done[sha]) {
      const key = `${PREFIX}${version}-${sha.slice(0, 16)}.pck`, size = statSync(f).size;
      console.error(`  ☁️  ${basename(f)} → R2 (${Math.round(size / 1048576)} MB)`);
      await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: createReadStream(f), ContentLength: size,
        ContentType: "application/octet-stream", CacheControl: "public, max-age=31536000, immutable" }));
      // Lo que verán los jugadores: mismo tamaño y misma huella que el archivo local
      const r = await head(PUBLIC + key);
      const etag = (r.headers.etag || "").replace(/W\/|"/g, "");
      if (r.statusCode !== 200 || +r.headers["content-length"] !== size || etag !== await digest(f, "md5")) die(`${PUBLIC + key} no coincide con el archivo local`);
      done[sha] = PUBLIC + key;
    }
    out[basename(f)] = done[sha];
  }
  console.log(JSON.stringify(out));
}

async function clean(version) {
  const top = num(`${PREFIX}${version}-${"0".repeat(16)}.pck`);
  if (top === null) die("Versión inválida");
  const keys = []; let token;
  do {
    const r = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: PREFIX, ContinuationToken: token }));
    keys.push(...(r.Contents || []).map((o) => o.Key)); token = r.NextContinuationToken;
  } while (token);
  const mine = keys.filter((k) => num(k) !== null && num(k) <= top);
  const keep = new Set([...new Set(mine.map(num))].sort((a, b) => b - a).slice(0, 3));
  const old = mine.filter((k) => !keep.has(num(k)));
  if (old.length) await s3.send(new DeleteObjectsCommand({ Bucket: BUCKET, Delete: { Objects: old.map((Key) => ({ Key })) } }));
  console.error(`  🧹 R2: ${old.length} parche(s) viejo(s) fuera, ${mine.length - old.length} guardado(s)`);
}

const [a, ...rest] = process.argv.slice(2);
try {
  if (a === "--limpiar" && rest.length === 1) await clean(rest[0]);
  else if (/^\d+\.\d+\.\d+$/.test(a || "") && rest.length) await upload(a, rest);
  else die("Uso: subir-parches.mjs VERSION archivo.pck… | --limpiar VERSION");
} catch (e) { die(`R2: ${e.name}: ${e.message}`); }
