// Porta d'ingresso: senza un codice di invito valido risponde solo la pagina «Entra». I codici ammessi stanno in ../comune/inviti.js.
import { BISCOTTO, leggi, pulisci, valido } from "../comune/inviti.js";

const ANNO = 60 * 60 * 24 * 365;
const COMUNI = { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow", "x-frame-options": "DENY", "referrer-policy": "no-referrer" };

const biscotto = (valore, durata = ANNO) => `${BISCOTTO}=${valore}; Path=/; Max-Age=${durata}; Secure; HttpOnly; SameSite=Lax`;

function risposta(corpo, stato, tipo, cookie) {
  return new Response(corpo, { status: stato, headers: { ...COMUNI, "content-type": tipo + "; charset=utf-8", ...(cookie && { "set-cookie": cookie }) } });
}
const json = (o, stato = 200, cookie) => risposta(JSON.stringify(o), stato, "application/json", cookie);

async function azione(req, nome) {
  if (req.method !== "POST" || req.headers.get("origin") !== new URL(req.url).origin) return json({ errore: "Richiesta non valida." }, 403);
  if (nome === "esci") return json({ ok: true }, 200, biscotto("", 0));
  if (nome !== "entra") return json({ errore: "Richiesta non valida." }, 404);
  let codice;
  try { codice = pulisci((await req.json()).codice); } catch { return json({ errore: "Richiesta non valida." }, 400); }
  return (await valido(codice)) ? json({ ok: true }, 200, biscotto(codice)) : json({ errore: "Codice non valido. Controllalo o chiedine uno nuovo a chi ti ha invitato." }, 401);
}

export default async (req, context) => {
  const percorso = new URL(req.url).pathname;
  if (percorso.startsWith("/accesso/")) return azione(req, percorso.slice(9));
  if (percorso === "/accesso") return risposta(PAGINA, 200, "text/html");
  const codice = leggi(req);
  if (!(await valido(codice))) return risposta(PAGINA, 401, "text/html", codice ? biscotto("", 0) : undefined);
  const r = await context.next(), h = new Headers(r.headers);
  h.set("cache-control", "private, no-cache");
  h.append("set-cookie", biscotto(codice));
  return new Response(r.body, { status: r.status, headers: h });
};

export const config = { path: "/*", excludedPath: ["/manifest.webmanifest", "/sw.js", "/icon-180.png", "/icon-192.png", "/icon-512.png"] };

const PAGINA = `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><title>Entra in Netto in divisa</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#12326b"><meta name="robots" content="noindex,nofollow">
<meta name="apple-mobile-web-app-title" content="Netto in divisa"><link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials"><link rel="apple-touch-icon" href="/icon-180.png">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#0c1424);--ink:light-dark(#14203a,#eaf0fb);--soft:light-dark(#56617a,#a9b5cc);--line:light-dark(#d9dfeb,#2a3650);--field:light-dark(#eef2fa,#18233a);--band:light-dark(#12326b,#0a2352);--red:light-dark(#a6192e,#ff8a98)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
header{background:var(--band);color:#fff;padding:28px 0}.w{max-width:440px;margin:auto;padding-inline:16px}h1{font-size:26px;line-height:1.2;margin:0}header p{margin:6px 0 0;color:#d3def5}
main{padding-block:24px 48px}label{display:block;font-weight:600;margin-bottom:14px}input{display:block;width:100%;margin-top:4px;font:inherit;font-weight:400;min-height:48px;border:1px solid var(--line);border-radius:9px;background:var(--field);color:var(--ink);padding:0 12px}
button{font:inherit;font-weight:600;min-height:48px;border:0;border-radius:10px}#ok{width:100%;background:var(--band);color:#fff}#ok:disabled{opacity:.6}
.s{color:var(--soft);font-size:14px}#msg{min-height:24px;margin:12px 0;color:var(--red)}:focus-visible{outline:3px solid var(--red);outline-offset:2px}[hidden]{display:none!important}
</style></head><body><header><div class="w"><h1>Entra</h1><p>L'app è riservata a chi è stato invitato.</p></div></header>
<main class="w"><form id="f"><label>Codice di invito<input id="c" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" required></label>
<button id="ok">Entra</button><p id="msg" role="status"></p></form>
<p class="s">Conserva il codice: quando apri l'app dalla schermata Home per la prima volta può chiedertelo di nuovo. È personale, non passarlo ad altri.</p>
<p class="s">Non ti chiediamo né nome né email. Profilo e turni sono salvati sul telefono e in un archivio online cifrato, che si apre con il tuo codice: usalo anche su un telefono nuovo per ritrovarli.</p></main>
<script>{
const $=i=>document.getElementById(i);$("c").value=new URLSearchParams(location.hash.slice(1)).get("invito")||"";
$("f").onsubmit=async e=>{e.preventDefault();$("ok").disabled=true;$("msg").textContent="";
try{const r=await fetch("/accesso/entra",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({codice:$("c").value})});
if(r.ok)return location.replace("/");$("msg").textContent=(await r.json()).errore}catch{$("msg").textContent="Connessione assente. Riprova."}$("ok").disabled=false}
}</script></body></html>`;
