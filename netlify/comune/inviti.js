// Accesso a inviti. Ogni persona ha un codice personale; qui c'è solo l'impronta SHA-256, da cui il codice non si ricava.
// Per togliere una persona si cancella la sua riga: alla prossima apertura con internet non entra più.
// Non scrivere qui nomi o codici. Nuovo invito: codice casuale di 16 caratteri, impronta di "netto-in-divisa:" + codice.
const INVITI = new Set([
  "d58c1bea9086d2302a8a22f18684fe7ce8904bd706f7ade169ce809d6b320969", // 1, proprietario
  "eb9a3e3d281b5c3bb0245e09356d8303a46f7368b1312291b584117b0376a125", // 2
  "6302c47de553d24fd808b569ae25e7f74573c1da09c9a6cfe038e1c2efff4453", // 3
  "0dd7ddfa1408c4fd19327a03f829d14efa76b56fc8b88207dc14d140a77060ee", // 4
  "08d5bf374d44e3111efc510139fc9f425ec934d28800d7efd4fb2b8c7595cb3a", // 5
  "aca0b2b64a09835e4039d989c833e5c543300b6a0b736458decc52d69c5f8d95", // 6
]);
export const BISCOTTO = "__Host-netto-invito";
export const leggi = (req) => (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(BISCOTTO + "="))?.slice(BISCOTTO.length + 1) || "";
export const pulisci = (codice) => String(codice || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export async function valido(codice) {
  if (codice.length !== 16) return false;
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("netto-in-divisa:" + codice));
  return INVITI.has([...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join(""));
}
