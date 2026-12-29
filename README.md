# Netto in divisa

App web che stima lo stipendio netto mensile del personale non dirigente della Polizia di Stato. Funziona su iPhone e Android, si aggiunge alla schermata Home e salva i dati sul telefono e in un archivio online. È una stima non ufficiale: fa fede il cedolino NoiPA.

- `index.html`: tutta l'app. Gli importi stanno nel blocco `T`: a ogni rinnovo di contratto o legge di bilancio si aggiorna solo quello.
- Turni: il calendario ripete la quinta (sera, pomeriggio, mattina, notte, riposo) e porta straordinario e indennità di ogni mese nel cedolino di due mesi dopo (`T.ritardo`). Regole nel blocco `CALENDARIO`.
- `netlify/edge-functions/accesso.js`: accesso con codici di invito personali. Senza un codice valido risponde solo la pagina di accesso. 
- `netlify/comune/inviti.js`: le impronte dei codici ammessi, usate dall'ingresso e dall'archivio.
- `netlify/functions/dati.mjs`: archivio dei dati (Netlify Blobs, regione UE), cifrato con una chiave ricavata dal codice di invito. Se il codice cambia o si perde, quei dati non si aprono più. Nella versione dentro Claude l'archivio è quello dell'account Claude.
- `sw.js`: fa funzionare l'app senza internet.
- `manifest.webmanifest` e `icon-*.png`: nome e icona per la schermata Home.

Per usarla fuori da Claude si pubblica su Netlify (`netlify.toml`): il progetto è collegato al repository e segue `main`. Con il repository privato il piano gratuito di Netlify blocca gli invii di chi non è membro dell'account: serve un avvio a mano (Trigger deploy) o un repository pubblico.

Non caricare qui cedolini, dati personali o codici di invito.
