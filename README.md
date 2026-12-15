# Doppio pendolo

Simulatore interattivo di due masse puntiformi collegate da aste rigide prive di massa. Il perno è fisso, la gravità è uniforme e i giunti sono senza attrito.

## Avvio locale

Dalla cartella che contiene `index.html`, con Python 3 disponibile, eseguire

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Aprire [il simulatore](http://127.0.0.1:8000/) e premere **Avvia**. Il browser carica i moduli JavaScript via HTTP. Non occorrono installazione di pacchetti o compilazione.

## Esperimenti

- Trascinare una massa con il mouse o il dito, oppure fare un primo tocco sulla massa e un secondo nella direzione voluta. Il cerchio tratteggiato indica il vincolo imposto dall'asta. Spostando la massa blu si conserva l'inclinazione assoluta della seconda asta.
- Per usare la tastiera, raggiungere θ₁ o θ₂ con Tab e premere le frecce. Ogni pressione varia l'angolo di 1°, oppure di 10° con Maiusc. Esc annulla una selezione o un trascinamento in corso.
- Il rilascio dopo uno spostamento definisce una nuova posizione iniziale con velocità nulle. **Ripristina** recupera questa posizione anche dopo una simulazione. **Predefiniti** ripristina la configurazione originale.
- Premere **Confronta** e poi **Avvia**. Con i valori predefiniti A parte da 120° e −10°, B da 120° e −9,99°. La distanza tra le masse terminali passa da circa 0,17 mm a 0,61 m dopo 8 s e a 1,90 m dopo 9 s. La distanza può anche diminuire.
- Impostare lo scarto a zero e premere **Applica parametri** per sovrapporre esattamente i due moti. Nella guida si può provare anche il caso con entrambi gli angoli a 10°. A parità di scarto di 0,01°, dopo 9 s la separazione resta inferiore a 1 mm.

## Modello e integrazione

In `physics.js` lo stato è `[a, b, u, v]`, con angoli assoluti in radianti e velocità angolari in rad/s. Gli angoli partono dalla verticale verso il basso e crescono verso destra. Nel piano del disegno l'asse y è orientato verso il basso.

Con `r = m₂/(m₁ + m₂)`, `c = cos(a − b)` e `s = sin(a − b)`, le equazioni del moto sono

```text
a' = u
b' = v
L₁ u' + r c L₂ v' = −g sin(a) − r L₂ v² s
c L₁ u' + L₂ v'   = −g sin(b) + L₁ u² s
```

Il determinante del sistema nelle accelerazioni tangenziali è `1 − r c²`, positivo per masse positive. L'energia potenziale vale zero quando entrambe le masse sono all'altezza del perno.

`simulation.js` conta intervalli di 1/240 s. Ogni intervallo usa due sottopassi Runge-Kutta del quarto ordine da 1/480 s per limitare la deriva energetica. Le velocità di riproduzione cambiano solo il tempo accumulato. La scia contiene al più 300 posizioni, campionate a 60 Hz. Il tempo trascorso con la scheda nascosta viene escluso.

Si possono scegliere masse da 0,5 a 2 kg, lunghezze da 0,75 a 1,5 m e gravità da 1 a 12 m/s². La verifica numerica dell'energia riguarda i primi 10 s con gli angoli dell'esperimento di riferimento. Nel regime caotico anche piccoli errori di integrazione possono amplificarsi nel tempo.

## Test e distribuzione

Con Node.js 24 dalla stessa cartella eseguire

```sh
node --test
```

I test verificano geometria, simmetria, energia, indipendenza dalla frequenza di disegno, campionamento delle scie e confronto fra traiettorie.

Per pubblicare il sito su un server statico copiare insieme `index.html`, `mark.svg`, `style.css`, `app.js`, `canvas.js`, `physics.js` e `simulation.js`. I percorsi sono relativi e funzionano anche in una sottocartella.
