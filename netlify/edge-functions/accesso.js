// Accesso a inviti. Fa passare solo chi ha un account Netlify Identity (registrazione "Invite only").
// Controlla la sessione a ogni apertura: chi viene tolto dagli utenti non entra più.
const ANNO = 60 * 60 * 24 * 365;
const TOKEN = "__Host-netto-token", RINNOVO = "__Host-netto-rinnovo";
const COMUNI = { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow", "x-frame-options": "DENY", "referrer-policy": "no-referrer" };

const biscotto = (nome, valore, durata = ANNO) => `${nome}=${valore}; Path=/; Max-Age=${durata}; Secure; HttpOnly; SameSite=Lax`;
const leggi = (req, nome) => (req.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(nome + "="))?.slice(nome.length + 1);
const sessione = (t) => [biscotto(TOKEN, t.access_token), biscotto(RINNOVO, t.refresh_token)];
const CHIUSA = [biscotto(TOKEN, "", 0), biscotto(RINNOVO, "", 0)];

function risposta(corpo, stato, tipo, biscotti = []) {
  const h = new Headers({ ...COMUNI, "content-type": tipo });
  for (const b of biscotti) h.append("set-cookie", b);
  return new Response(corpo, { status: stato, headers: h });
}
const json = (o, stato = 200, biscotti) => risposta(JSON.stringify(o), stato, "application/json; charset=utf-8", biscotti);
const pagina = (stato, biscotti) => risposta(PAGINA, stato, "text/html; charset=utf-8", biscotti);

// Identity risponde sullo stesso dominio dell'app
const servizio = (req) => {
  const base = new URL("/.netlify/identity", req.url).href;
  return (percorso, opzioni = {}) => fetch(base + percorso, opzioni);
};
const conJson = (metodo, dati, token) => ({ method: metodo, headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(dati) });
const chiedeToken = (chiama, dati) => chiama("/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(dati).toString() });

// Restituisce { ok, biscotti }. Se il servizio non risponde lancia un errore: nel dubbio non si entra.
async function controlla(req, chiama) {
  const token = leggi(req, TOKEN), rinnovo = leggi(req, RINNOVO);
  const utente = (t) => chiama("/user", { headers: { authorization: `Bearer ${t}` } });
  if (token) {
    const r = await utente(token);
    if (r.ok) return { ok: true, biscotti: [] };
    if (r.status >= 500) throw new Error("Identity non disponibile");
  }
  if (!rinnovo) return { ok: false, biscotti: [] };
  const r = await chiedeToken(chiama, { grant_type: "refresh_token", refresh_token: rinnovo });
  if (r.status >= 500 || r.status === 429) throw new Error("Identity non disponibile");
  if (!r.ok) return { ok: false, biscotti: CHIUSA };
  const nuovo = await r.json(), u = await utente(nuovo.access_token);
  if (u.status >= 500) throw new Error("Identity non disponibile");
  return u.ok ? { ok: true, biscotti: sessione(nuovo) } : { ok: false, biscotti: CHIUSA };
}

async function azione(req, chiama, nome) {
  if (req.method !== "POST" || req.headers.get("origin") !== new URL(req.url).origin) return json({ errore: "Richiesta non valida." }, 403);
  if (nome === "esci") {
    const token = leggi(req, TOKEN);
    if (token) await chiama("/logout", { method: "POST", headers: { authorization: `Bearer ${token}` } }).catch(() => {});
    return json({ ok: true }, 200, CHIUSA);
  }
  let d;
  try { d = await req.json(); } catch { return json({ errore: "Richiesta non valida." }, 400); }
  const email = String(d.email || "").trim().toLowerCase(), password = String(d.password || ""), codice = String(d.codice || "");
  if (nome === "entra") {
    const r = await chiedeToken(chiama, { grant_type: "password", username: email, password });
    if (r.ok) return json({ ok: true }, 200, sessione(await r.json()));
    return r.status === 429 || r.status >= 500 ? json({ errore: "Servizio occupato. Riprova tra qualche minuto." }, 503) : json({ errore: "Email o password non corrette." }, 401);
  }
  if (nome === "dimenticata") {
    const r = await chiama("/recover", conJson("POST", { email }));
    if (r.status === 429) return json({ errore: "Hai già chiesto un'email da poco. Riprova tra 15 minuti." }, 429);
    if (r.status >= 500) return json({ errore: "Servizio occupato. Riprova tra qualche minuto." }, 503);
    // stessa risposta anche se l'email non esiste, per non rivelare chi è iscritto
    return json({ ok: true });
  }
  if (nome === "invito" || nome === "nuova") {
    if (password.length < 10) return json({ errore: "La password deve avere almeno 10 caratteri." }, 400);
    const scaduto = json({ errore: "Il link è scaduto o è già stato usato. Se hai già una password, entra con quella; altrimenti chiedi un nuovo link." }, 400);
    const r = await chiama("/verify", conJson("POST", nome === "invito" ? { token: codice, password, type: "signup" } : { token: codice, type: "recovery" }));
    if (!r.ok) return scaduto;
    const t = await r.json();
    if (nome === "nuova" && !(await chiama("/user", conJson("PUT", { password }, t.access_token))).ok) return json({ errore: "Password non cambiata. Chiedi un nuovo link." }, 400);
    return json({ ok: true }, 200, sessione(t));
  }
  return json({ errore: "Richiesta non valida." }, 404);
}

export default async (req, context) => {
  const chiama = servizio(req), percorso = new URL(req.url).pathname;
  try {
    if (percorso.startsWith("/accesso/")) return await azione(req, chiama, percorso.slice(9));
    if (percorso === "/accesso") return pagina(200);
    const { ok, biscotti } = await controlla(req, chiama);
    if (!ok) return pagina(401, biscotti);
    const r = await context.next(), h = new Headers(r.headers);
    h.set("cache-control", "private, no-cache");
    for (const b of biscotti) h.append("set-cookie", b);
    return new Response(r.body, { status: r.status, headers: h });
  } catch (e) {
    console.error("accesso:", e.message);
    return percorso.startsWith("/accesso/") ? json({ errore: "Servizio non disponibile. Riprova tra poco." }, 503) : pagina(503);
  }
};

export const config = { path: "/*", excludedPath: ["/.netlify/*", "/manifest.webmanifest", "/sw.js", "/icon-180.png", "/icon-192.png", "/icon-512.png"] };

const PAGINA = `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><title>Entra in Netto in divisa</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#12326b"><meta name="robots" content="noindex,nofollow">
<meta name="apple-mobile-web-app-title" content="Netto in divisa"><link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials"><link rel="apple-touch-icon" href="/icon-180.png">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#0c1424);--ink:light-dark(#14203a,#eaf0fb);--soft:light-dark(#56617a,#a9b5cc);--line:light-dark(#d9dfeb,#2a3650);--field:light-dark(#eef2fa,#18233a);--band:light-dark(#12326b,#0a2352);--red:light-dark(#a6192e,#ff8a98)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
header{background:var(--band);color:#fff;padding:28px 0}.w{max-width:440px;margin:auto;padding-inline:16px}h1{font-size:26px;line-height:1.2;margin:0}header p{margin:6px 0 0;color:#d3def5}
main{padding-block:24px 48px}label{display:block;font-weight:600;margin-bottom:14px}input{display:block;width:100%;margin-top:4px;font:inherit;font-weight:400;min-height:48px;border:1px solid var(--line);border-radius:9px;background:var(--field);color:var(--ink);padding:0 12px}
button{font:inherit;font-weight:600;min-height:48px;border:0;border-radius:10px}#ok{width:100%;background:var(--band);color:#fff}#ok:disabled{opacity:.6}#altro{background:none;color:var(--red);padding:0;margin-top:8px}
.s{color:var(--soft);font-size:14px}#msg{min-height:24px;margin:12px 0;color:var(--red)}#msg.bene{color:var(--ink)}:focus-visible{outline:3px solid var(--red);outline-offset:2px}[hidden]{display:none!important}
</style></head><body><header><div class="w"><h1 id="t">Entra</h1><p id="st"></p></div></header>
<main class="w"><form id="f"><label id="le">Email<input id="e" type="email" autocomplete="username" autocapitalize="none" required></label>
<label id="lp"><span id="np">Password</span><input id="p" type="password" required></label><button id="ok">Entra</button><p id="msg" role="status"></p></form>
<button id="altro" type="button">Password dimenticata</button>
<p class="s">Per farti entrare si conservano sui server di Netlify solo la tua email e i dati del tuo accesso. Profilo, turni e stipendio restano sul tuo telefono.</p></main>
<script>{
const $=i=>document.getElementById(i),q=new URLSearchParams(location.hash.slice(1)),invito=q.get("invite_token"),recupero=q.get("recovery_token"),codice=invito||recupero;
const T={entra:["Entra","L'app è riservata a chi è stato invitato.","Entra","Password dimenticata"],dimenticata:["Password dimenticata","Ti mandiamo un'email con il link per sceglierne una nuova.","Manda l'email","Torna all'accesso"],
invito:["Benvenuto","Scegli una password di almeno 10 caratteri per attivare il tuo accesso.","Attiva l'accesso","Ho già una password"],nuova:["Nuova password","Scegline una di almeno 10 caratteri.","Salva ed entra","Torna all'accesso"]};
let m;const mostra=x=>{m=x;const[t,s,b,a]=T[x];$("t").textContent=t;$("st").textContent=s;$("ok").textContent=b;$("altro").textContent=a;const n=x==="invito"||x==="nuova";
$("le").hidden=n;$("e").required=!n;$("lp").hidden=x==="dimenticata";$("p").required=x!=="dimenticata";$("p").minLength=n?10:0;$("p").autocomplete=n?"new-password":"current-password";$("np").textContent=n?"Nuova password":"Password";$("p").value="";$("msg").textContent=""};
mostra(invito?"invito":recupero?"nuova":"entra");
$("altro").onclick=()=>mostra(m==="entra"?"dimenticata":"entra");
$("f").onsubmit=async e=>{e.preventDefault();$("ok").disabled=true;$("msg").className="";$("msg").textContent="";
try{const r=await fetch("/accesso/"+m,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:$("e").value,password:$("p").value,codice})}),d=await r.json();
if(!r.ok)$("msg").textContent=d.errore;else if(m==="dimenticata"){$("msg").className="bene";$("msg").textContent="Se l'email è tra quelle invitate, riceverai il link tra poco. Controlla anche lo spam."}else return location.replace("/")}
catch{$("msg").textContent="Connessione assente. Riprova."}$("ok").disabled=false}
}</script></body></html>`;
