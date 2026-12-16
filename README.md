# Doppio pendolo

Simulatore interattivo di due masse puntiformi collegate da aste rigide prive di massa. Il supporto è fisso, la gravità è uniforme e l'attrito è regolabile separatamente per ciascun giunto.

## Avvio locale

Dalla cartella che contiene `index.html`, con Python 3 disponibile, eseguire

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Aprire [il simulatore](http://127.0.0.1:8000/) e scegliere **Preparazione** o **Live**. Il browser carica i moduli JavaScript via HTTP. Non occorrono installazione di pacchetti o compilazione.

Durante il moto, un clic o un tocco sul disegno mette in pausa la simulazione, anche in Confronta. **Riprendi** continua dalla posizione raggiunta, con le stesse velocità e scie.

## Live

Il pendolo attende con entrambe le masse ferme sotto il perno. Trascinare la massa blu verso destra e trattenerla. La massa arancione oscilla già durante il gesto. Premere **Ripristina** e ripetere tirando la massa arancione per osservare la risposta del primo giunto. Una trazione esattamente verticale dal punto più basso può lasciare il sistema in equilibrio.

- Il movimento parte al primo trascinamento. Un semplice tocco lascia il pendolo fermo. Il cerchio evidenzia la massa afferrata e un segmento tratteggiato indica la direzione della presa quando la massa resta indietro.
- Al rilascio, o premendo Esc, il pendolo continua a muoversi con le velocità acquisite. Si può riafferrare una massa in movimento. **Pausa** sgancia la presa e congela il moto. Per ripartire, trascinare una massa o premere **Riprendi**.
- Da tastiera usare Tab per raggiungere θ₁ o θ₂ e tenere premute le frecce. Due frecce insieme permettono un gesto diagonale. Lasciare l'ultima freccia o spostare il focus per sganciare la presa.
- La velocità di riproduzione rallenta il tempo simulato anche durante la presa. **Applica parametri** e **Ripristina** riportano entrambe le masse al minimo.
- Live usa un solo pendolo. Tornando a **Preparazione** si ritrovano gli angoli iniziali, i parametri e l'eventuale confronto salvati all'ingresso in Live.

## Preparazione

- Trascinare una massa con il mouse o il dito, oppure fare un primo tocco sulla massa e un secondo nella direzione voluta. Il cerchio tratteggiato indica il vincolo imposto dall'asta. Spostando la massa blu si conserva l'inclinazione assoluta della seconda asta.
- Per usare la tastiera, raggiungere θ₁ o θ₂ con Tab e premere le frecce. Ogni pressione varia l'angolo di 1°, oppure di 10° con Maiusc. Esc annulla una selezione o un trascinamento in corso.
- Il rilascio dopo uno spostamento definisce una nuova posizione iniziale con velocità nulle. **Ripristina** recupera questa posizione anche dopo una simulazione. **Predefiniti** ripristina la configurazione originale.
- Premere **Confronta** e poi **Avvia**. Con i valori predefiniti A parte da 120° e −10°, B da 120° e −9,99°. La distanza tra le masse terminali passa da circa 0,17 mm a 0,61 m dopo 8 s e a 1,90 m dopo 9 s. La distanza può anche diminuire.
- Impostare lo scarto a zero e premere **Applica parametri** per sovrapporre esattamente i due moti. Nella guida si può provare anche il caso con entrambi gli angoli a 10°. A parità di scarto di 0,01°, dopo 9 s la separazione resta inferiore a 1 mm.
- Lo scarto può essere zero oppure avere un valore assoluto compreso tra 0,000000001° e 180°, estremi inclusi. Uno scarto troppo piccolo viene segnalato senza modificare l'esperimento. Il campo e la legenda conservano le cifre quando si riapre il confronto o si torna da Live. Una distanza positiva che arrotondata apparirebbe nulla viene indicata con `<0,01 mm`.

## Attrito perni

La casella **Attrito secco (statico e dinamico)** e i due cursori **Perno superiore** e **Cerniera centrale** agiscono subito, anche durante il moto e in Confronta. Tempo, posizione, scia ed eventuale pausa si conservano. Le modifiche agli altri campi restano in attesa di **Applica parametri**. **Ripristina** riporta il pendolo alla posa iniziale e rivaluta l'aderenza con l'attrito scelto. **Predefiniti** disattiva la casella e riporta entrambi i cursori a zero.

- A **0%** il giunto ruota liberamente.
- Tra **1% e 99%** il giunto oppone resistenza alla rotazione. La percentuale regola lo smorzamento. Per esempio, 50% non equivale a perdere metà dell'energia a ogni oscillazione.
- Al **100%** il giunto si blocca nella posa raggiunta e compare un lucchetto. In Preparazione si può ancora scegliere la posa iniziale. In Confronta il vincolo si applica separatamente alla posizione corrente di ciascun pendolo.

| Giunto bloccato | Effetto |
|---|---|
| Perno superiore | La massa blu rimane ferma e la massa arancione può oscillare attorno a essa. In Live si può afferrare solo la massa arancione. |
| Cerniera centrale | Le aste ruotano insieme conservando l'angolo tra loro. In Live si può tirare una qualsiasi delle due masse. |
| Entrambi | Moto, tempo e scie restano fermi. Se la simulazione era attiva, sbloccando un giunto riprende dalla posa raggiunta, con velocità inizialmente nulle. Se era in pausa, resta in pausa. |

### Attrito secco

Di norma l'attrito è viscoso e diminuisce con la velocità. Attivando la casella, tra l'1% e il 99% si aggiungono una resistenza costante allo scorrimento e una soglia di distacco. Un giunto può fermarsi anche con l'asta inclinata. La gravità, il movimento dell'altra asta o la presa in Live possono farlo ripartire. Una trazione debole può lasciare il giunto fermo. Continuando a tirare si può superare la soglia anche al 99%.

Quando tutti i giunti mobili aderiscono, compare **In quiete**. Il tempo e il campionamento delle scie continuano e in Live si può ancora tirare. In Confronta le regolazioni sono comuni, ma ciascun pendolo può fermarsi in una posa diversa. La quiete viene indicata quando entrambi sono fermi.

Per provare la soglia con masse da 1 kg, aste da 1 m e gravità di 9,81 m/s², in **Preparazione** procedere così.

1. Premere **Predefiniti**, attivare **Attrito secco** e impostare il perno superiore al 100% e la cerniera al 50%.
2. Su θ₂ premere Maiusc e freccia destra, poi freccia destra per passare da −10° a 1°.
3. Premere **Confronta**, impostare lo scarto a +1°, premere **Applica parametri** e poi **Avvia**. A resta a 1°, mentre B parte da 2°. La soglia è circa 1,43254° dalla verticale inferiore.
4. Premere **Ripristina**, disattivare la casella e avviare di nuovo. Partono entrambi.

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

In Live il puntatore definisce un bersaglio in metri. Una molla smorzata esercita sulla massa afferrata la forza `F = 200 (bersaglio − posizione) − 24 velocità`, in unità SI, limitata a 60 N. Per `t(θ) = (cos θ, −sin θ)` il termine aggiunto alla prima equazione delle accelerazioni è `F · t(a) / (m₁ + m₂)`. Solo afferrando m₂ si aggiunge anche `F · t(b) / m₂` alla seconda. La forza viene ricalcolata a ogni valutazione di Runge-Kutta. Al rilascio la forza della presa cessa e l'attrito dei giunti resta attivo.

Per i giunti mobili, con `p₁` e `p₂` pari alle percentuali divise per 100, i coefficienti viscosi sono `k₁ = 4 (m₁ + m₂) L₁² p₁²` e `k₂ = 4 m₂ L₂² p₂²` in unità SI. Al primo giunto conta la velocità rispetto al supporto, al secondo la velocità relativa tra le aste. Durante il moto libero con il solo attrito viscoso si ha `dE/dt = −k₁ u² − k₂ (v − u)²`. Se le aste ruotano insieme, la cerniera centrale non dissipa energia.

Con l'attrito secco attivo, la taratura usa come riferimento i massimi momenti gravitazionali rispetto ai due perni. Con `M = m₁ + m₂` le coppie statiche massime `S` e i moduli delle coppie dinamiche `D` in N·m sono

```text
S₁ = 0,10 p₁² g (M L₁ + m₂ L₂)
S₂ = 0,10 p₂² g m₂ L₂
Dᵢ = 0,80 Sᵢ
```

Le velocità dei giunti sono `w₁ = u` e `w₂ = v − u`. In scorrimento si aggiunge la coppia `−Dᵢ sign(wᵢ)`. A velocità nulla si risolve il sistema nelle coordinate `a` e `b − a`, imponendo accelerazione relativa nulla ai giunti in aderenza. La posizione si mantiene finché il modulo della reazione richiesta è minore o uguale a `Sᵢ`. Le due reazioni si calcolano insieme, includendo la presa in Live. Nel caso della guida `S₂ = 0,24525 N·m`. Con le aste verticali, tirando orizzontalmente la seconda massa, uno spostamento del bersaglio di 1 mm produce 0,20 N e la cerniera tiene. A 1,5 mm la forza raggiunge 0,30 N e la cerniera cede.

In assenza di presa o di nuovi blocchi, il bilancio diventa `dE/dt = −k₁ w₁² − k₂ w₂² − D₁ |w₁| − D₂ |w₂|`. L'aderenza non compie lavoro. Con forte smorzamento e gravità debole il moto può avvicinarsi molto lentamente alla quiete. Una velocità piccola da sola non determina l'arresto.

Con il primo perno bloccato resta un pendolo semplice di lunghezza L₂. Con la cerniera centrale bloccata il sistema ruota con un solo grado di libertà e momento d'inerzia `I = (m₁ + m₂) L₁² + m₂ L₂² + 2 m₂ L₁ L₂ cos(b − a)`. Il blocco istantaneo conserva il momento angolare rispetto al punto attorno al quale il sistema può ancora ruotare. Lo sblocco non restituisce l'energia persa.

`simulation.js` conta intervalli di 1/240 s. Ogni intervallo usa due sottopassi Runge-Kutta del quarto ordine da 1/480 s per limitare la deriva energetica. In presenza di attrito secco, il calcolo suddivide il sottopasso per localizzare arresti e distacchi, rivaluta i vincoli e completa il tempo residuo. Le velocità di riproduzione cambiano solo il tempo accumulato. La scia contiene al più 300 posizioni, campionate a 60 Hz. Il tempo trascorso con la scheda nascosta viene escluso.

Se il browser o il computer si sospende, al ritorno il simulatore recupera al massimo 250 ms per aggiornamento e scarta il ritardo restante. La soglia si applica ai fotogrammi e agli eventi dell'interfaccia, prima del fattore di velocità. Le chiamate dirette a `advance` integrano sempre l'intero intervallo richiesto.

Si possono scegliere masse da 0,5 a 2 kg, lunghezze da 0,75 a 1,5 m e gravità da 1 a 12 m/s². La verifica numerica dell'energia riguarda i primi 10 s con gli angoli dell'esperimento di riferimento. Nel regime caotico anche piccoli errori di integrazione possono amplificarsi nel tempo.

## Test e distribuzione

Con Node.js 24 dalla stessa cartella eseguire

```sh
node --test
```

I test verificano geometria, simmetria, energia, indipendenza dalla frequenza di disegno, campionamento delle scie e confronto fra traiettorie. In Live verificano anche la risposta di entrambe le masse, la continuità al rilascio, i gesti brevi, i limiti di forza e il ritorno in Preparazione.

Le prove sull'attrito includono il bilancio di energia, l'equivalenza con il modello originale a 0%, i vincoli a 100% per 60 secondi simulati e 25 combinazioni dei cursori agli estremi dei parametri fisici, con e senza attrito secco. A sottopassi di 1/480 s e 1/960 s, con i parametri della guida e θ₂ iniziale di 10°, la cerniera si ferma dopo circa 2,034 s a 0,6734°. Con perno superiore al 50%, cerniera libera e angoli iniziali di 0° e 90°, il perno superiore si stacca dopo circa 0,07141 s.

### Prove dell'interfaccia

Per eseguire le prove su Chromium e Firefox, installare le dipendenze di sviluppo e i browser di Playwright al primo utilizzo.

```sh
npm ci
npx playwright install chromium firefox
npm run test:ui
```

Le esecuzioni successive richiedono solo `npm run test:ui`. Per usare Edge già installato al posto di Chromium, impostare la variabile di ambiente `PLAYWRIGHT_CHROMIUM_CHANNEL` a `msedge`.

La suite avvia un server locale su una porta libera e lo chiude al termine. Verifica gli scarti piccoli, il cambio di modalità, la pausa con clic e tocco, la ripresa dopo una sospensione, i gesti con mouse e tastiera e i blocchi dei perni.

### Distribuzione

Per pubblicare il sito su un server statico copiare insieme `index.html`, `mark.svg`, `style.css`, `app.js`, `canvas.js`, `physics.js` e `simulation.js`. I percorsi sono relativi e funzionano anche in una sottocartella.
