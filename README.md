# Netto in divisa

App web che stima lo stipendio netto mensile del personale non dirigente della Polizia di Stato. Funziona su iPhone e Android, si aggiunge alla schermata Home e salva i dati solo sul telefono. È una stima non ufficiale: fa fede il cedolino NoiPA.

- `index.html`: tutta l'app. Gli importi stanno nel blocco `T`: a ogni rinnovo di contratto o legge di bilancio si aggiorna solo quello.
- Turni: il calendario ripete la quinta (sera, pomeriggio, mattina, notte, riposo) e porta straordinario e indennità di ogni mese nel cedolino di due mesi dopo (`T.ritardo`). Regole nel blocco `CALENDARIO`.
- `sw.js`: fa funzionare l'app senza internet.
- `manifest.webmanifest` e `icon-*.png`: nome e icona per la schermata Home.

Per provarla serve un indirizzo `https`: basta pubblicare questi file così come sono.

Non caricare qui cedolini o dati personali.
