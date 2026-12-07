# guidocostalonga.github.io

Homepage-vetrina che raccoglie guide, mappe e strumenti pubblicati su GitHub Pages.

Ogni progetto vive nel suo repository e viene servito in una sottocartella del
dominio (`/english-quest/`, `/interventi-famiglia-fvg/`, ...). Qui dentro stanno
solo la homepage, `roveredo-in-piano/`, `riunione-pc/` e `trame/`, che non hanno
un repository proprio, e `atlante/`, copia pubblicata dell'Atlante dei dati il cui
sorgente sta nel repository `open-data` (vedi `atlante/LEGGIMI.md`). Le istruzioni di `trame/` (fornitori di dati e di
percorso, limiti, verifiche) stanno in `trame/README.md`.

In `meteo-android/` c'è invece l'app Android della pagina
[costalonga.org/meteo](https://costalonga.org/meteo/), con il widget animato per
la schermata iniziale del telefono: non è una pagina del sito, è codice che
GitHub compila da solo e da cui esce l'APK da installare. Le istruzioni stanno
in `meteo-android/README.md`.

In `fatti-del-giorno/` c'è **Fatti del Giorno**, l'app Android che per la data
di oggi, o per qualunque data scelta dal calendario, propone fatti, ricorrenze e
anniversari verificabili del Friuli Venezia Giulia, dell'Italia e del mondo, con
le fonti, e li trasforma in bozze per i social e in prompt per l'intelligenza
artificiale. Istruzioni, fonti e verifiche stanno in `fatti-del-giorno/README.md`,
`fatti-del-giorno/FONTI.md` e `fatti-del-giorno/VERIFICHE.md`; l'APK sta in
`fatti-del-giorno/apk/`.

In `sport-tv/` c'è **Sport in TV Italia**, l'app Android che mostra gli eventi
sportivi trasmessi legalmente in Italia oggi e nei 14 giorni successivi, con il
suo servizio dati gratuito su GitHub Actions. Istruzioni, fonti e verifiche
stanno in `sport-tv/README.md`, `sport-tv/FONTI.md` e `sport-tv/VERIFICHE.md`.

In `pc-check/` c'è **PC Check**, il programma per Windows 10 e 11 che controlla
Microsoft Defender, prestazioni, programmi all'avvio e file temporanei, spiegando
ogni intervento prima di farlo. È codice C# (.NET 8) che GitHub compila da solo e
da cui esce l'eseguibile portatile. Le istruzioni stanno in `pc-check/README.md`.

In `pandino/` c'è **Pandino**, il rompicapo a zone con i panda: una sola pagina HTML senza
dipendenze, copiata da `dist/index.html` del repository `GuidoCostalonga/Pandino`,
dove stanno sorgenti, catalogo dei livelli e verifiche. Le modifiche si fanno lì.
La pagina è volutamente **non indicizzata**: ha il meta tag `noindex, nofollow`,
non sta in `sitemap.xml` e non è collegata da nessuna pagina del sito. Non va
bloccata in `robots.txt`, altrimenti i motori non leggerebbero il `noindex`.

Per collegare un dominio personalizzato basta aggiungere un file `CNAME` con
dentro il dominio, e impostarlo in Settings → Pages.

@ginopizza

In `studio-insieme/` c'è la copia pubblicata di **StudioInsieme**, l'app web installabile per lo
studio di studenti con DSA (disturbi specifici dell'apprendimento) e per i tutor, servita su
[costalonga.org/studio-insieme](https://costalonga.org/studio-insieme/). Sono solo file compilati:
sorgenti, prove e documentazione stanno nella cartella `studio-insieme/` del repository
`GuidoCostalonga/Servizio`. La pagina è volutamente **non indicizzata**. Dettagli in
`studio-insieme/LEGGIMI.md`.

In `cosmic-colony/` c'è la copia pubblicata di **Cosmic Colony**, il rompicapo spaziale di blocchi
e unioni con 200 livelli, servita su [costalonga.org/cosmic-colony](https://costalonga.org/cosmic-colony/).
Sono solo i file del gioco: sorgenti, prove, contenitore Android e APK stanno nella cartella
`cosmic-colony/` del repository `GuidoCostalonga/Servizio`. La pagina è volutamente **non indicizzata**:
ha il meta tag `noindex, nofollow`, non sta in `sitemap.xml` e non è collegata da nessuna pagina del sito.
