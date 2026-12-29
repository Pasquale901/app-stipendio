// Archivio dei dati di ogni persona invitata. Il contenuto è cifrato con una chiave ricavata dal codice di invito,
// che non viene mai conservato: chi apre l'archivio dal pannello di Netlify vede solo dati illeggibili.
import { getStore } from "@netlify/blobs";
import { leggi, valido } from "../comune/inviti.js";

const MASSIMO = 500_000, testo = new TextEncoder();
const archivio = () => getStore({ name: "dati", region: "eu-central-1", consistency: "strong" });
const json = (o, stato = 200) => Response.json(o, { status: stato, headers: { "cache-control": "no-store" } });

async function ricava(codice, uso) {
  const base = await crypto.subtle.importKey("raw", testo.encode(codice), "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: testo.encode("netto-in-divisa"), info: testo.encode(uso) }, base, 256));
}
const esadecimale = (b) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const chiave = async (codice) => crypto.subtle.importKey("raw", await ricava(codice, "cifra"), "AES-GCM", false, ["encrypt", "decrypt"]);

async function apri(voce, codice) {
  const b = new Uint8Array(voce);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, await chiave(codice), b.slice(12))));
}
async function chiudi(dati, codice) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await chiave(codice), testo.encode(JSON.stringify(dati)));
  return new Uint8Array([...iv, ...new Uint8Array(c)]).buffer;
}

export default async (req) => {
  const codice = leggi(req);
  if (!(await valido(codice))) return json({ errore: "Codice non valido." }, 401);
  const nome = esadecimale(await ricava(codice, "nome")), chi = nome.slice(0, 12), a = archivio();
  if (req.method === "GET") {
    const v = await a.get(nome, { type: "arrayBuffer" });
    return json({ chi, voce: v ? await apri(v, codice) : null });
  }
  if (req.headers.get("origin") !== new URL(req.url).origin) return json({ errore: "Richiesta non valida." }, 403);
  const corpo = await req.text();
  if (corpo.length > MASSIMO) return json({ errore: "Troppi dati." }, 413);
  let x;
  try { x = JSON.parse(corpo); } catch { return json({ errore: "Richiesta non valida." }, 400); }
  if (!Number.isFinite(x?.agg) || !x.dati?.p) return json({ errore: "Richiesta non valida." }, 400);
  // si scrive solo sopra la versione che il telefono ha letto: se un altro telefono ha salvato nel frattempo, si riparte dalla lettura
  const v = await a.getWithMetadata(nome, { type: "arrayBuffer" }), prima = v ? (await apri(v.data, codice)).agg : null;
  if (prima !== (x.prima ?? null)) return json({ errore: "Dati cambiati nel frattempo." }, 409);
  const { modified } = await a.set(nome, await chiudi({ agg: x.agg, dati: x.dati }, codice), v ? { onlyIfMatch: v.etag } : { onlyIfNew: true });
  return modified ? json({ ok: true }) : json({ errore: "Dati cambiati nel frattempo." }, 409);
};

export const config = { path: "/dati", method: ["GET", "PUT"] };
