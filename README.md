# Netto in divisa

App web che stima lo stipendio netto mensile del personale non dirigente della Polizia di Stato. Funziona su iPhone e Android, si aggiunge alla schermata Home e salva i dati solo sul telefono. È una stima non ufficiale: fa fede il cedolino NoiPA.

- `index.html`: tutta l'app. Gli importi stanno nel blocco `T`: a ogni rinnovo di contratto o legge di bilancio si aggiorna solo quello.
- Turni: il calendario ripete la quinta (sera, pomeriggio, mattina, notte, riposo) e porta straordinario e indennità di ogni mese nel cedolino di due mesi dopo (`T.ritardo`). Regole nel blocco `CALENDARIO`.
- `netlify/edge-functions/accesso.js`: accesso con codici di invito personali. Senza un codice valido risponde solo la pagina di accesso. Contiene le impronte, mai i codici.
- `sw.js`: fa funzionare l'app senza internet.
- `manifest.webmanifest` e `icon-*.png`: nome e icona per la schermata Home.

Per usarla fuori da Claude si pubblica su Netlify (`netlify.toml`): a ogni invio su `main` il sito si aggiorna, se il progetto è collegato al repository.

Non caricare qui cedolini o dati personali.
