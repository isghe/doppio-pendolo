# Doppio pendolo

Simulatore interattivo di due masse puntiformi collegate da aste rigide prive di massa. Il supporto è fisso, la gravità è uniforme e l'attrito è regolabile separatamente per ciascun giunto.

[![Apri il simulatore del doppio pendolo. Due traiettorie a confronto dopo 13,25 s con uno scarto iniziale di 0,01°.](simulatore.png)](https://isghe.github.io/doppio-pendolo/)

<https://isghe.github.io/doppio-pendolo/>

## Live

Il pendolo attende con entrambe le masse ferme sotto il perno. Trascinare la massa blu verso destra e trattenerla. La massa arancione oscilla già durante il gesto. Premere **Ripristina** e ripetere tirando la massa arancione per osservare la risposta del primo giunto. Una trazione esattamente verticale dal punto più basso può lasciare il sistema in equilibrio.

- Il movimento parte al primo trascinamento. Un semplice tocco lascia il pendolo fermo. Il cerchio evidenzia la massa afferrata e un segmento tratteggiato indica la direzione della presa quando la massa resta indietro.
- Al rilascio, o premendo Esc, il pendolo continua a muoversi con le velocità acquisite. Si può riafferrare una massa in movimento. **Pausa** sgancia la presa e congela il moto. Per ripartire, trascinare una massa o premere **Riprendi**.
- Da tastiera usare Tab per raggiungere θ₁ o θ₂ e tenere premute le frecce. Due frecce insieme permettono un gesto diagonale. Lasciare l'ultima freccia o spostare il focus per sganciare la presa.
- La velocità di riproduzione rallenta il tempo simulato anche durante la presa. **Applica parametri** e **Ripristina** riportano entrambe le masse al minimo.
- Live usa un solo pendolo. Tornando a **Preparazione** si ritrovano gli angoli iniziali, i parametri e l'eventuale confronto salvati all'ingresso in Live.

## Preparazione

- Trascinare una massa con il mouse o il dito, oppure fare un primo tocco sulla massa e un secondo nella direzione voluta. Il cerchio tratteggiato indica il vincolo imposto dall'asta. La massa blu ruota attorno al perno e porta con sé quella arancione conservando l'inclinazione assoluta della seconda asta. La massa arancione ruota attorno a quella blu.
- Per usare la tastiera, raggiungere θ₁ o θ₂ con Tab e premere le frecce. Ogni pressione varia l'angolo di 1°, oppure di 10° con Maiusc. Esc annulla una selezione o un trascinamento in corso.
- Il rilascio dopo uno spostamento definisce una nuova posizione iniziale con velocità nulle. Per cambiare masse, lunghezze o gravità premere **Applica parametri**. Premere **Avvia** per partire da fermo. **Ripristina** recupera questa posizione anche dopo una simulazione. **Predefiniti** ripristina la configurazione originale.
- Premere **Confronta** e poi **Avvia**. Con i valori predefiniti A parte da 120° e −10°, B da 120° e −9,99°. La distanza tra le masse terminali passa da circa 0,17 mm a 0,61 m dopo 8 s e a 1,90 m dopo 9 s. La distanza può anche diminuire.
- Per confrontare due piccole oscillazioni, premere **Predefiniti** e tenere premuto Maiusc. Su θ₁ premere 11 volte la freccia sinistra e su θ₂ due volte la freccia destra. Entrambi gli angoli indicano 10°. Premere **Confronta** e poi **Avvia**. Con lo stesso scarto di 0,01°, dopo 9 s la separazione resta inferiore a 1 mm.
- Impostare lo scarto a zero e premere **Applica parametri** per sovrapporre esattamente i due moti.
- Lo scarto può essere zero oppure avere un valore assoluto compreso tra 0,000000001° e 180°, estremi inclusi. Uno scarto troppo piccolo viene segnalato senza modificare l'esperimento. Il campo e la legenda conservano le cifre quando si riapre il confronto o si torna da Live. Una distanza positiva che arrotondata apparirebbe nulla viene indicata con `<0,01 mm`.

## Pausa e ripresa

Durante il moto, un clic o un tocco sul disegno mette in pausa la simulazione, anche in Confronta. **Riprendi** continua dalla posizione raggiunta, con le stesse velocità e scie.

Se il calcolo di un passo fallisce, compare un avviso e la simulazione si mette in pausa all'ultimo passo completato. In Live la presa si sgancia. In Confronta entrambi i pendoli restano allo stesso istante. Premere **Riprendi** per riprovare o **Ripristina** per tornare alla posizione iniziale.

## Attrito perni

Per il **Perno superiore** e la **Cerniera centrale** si regolano separatamente due tipi di attrito.

- **Attrito viscoso** regola una resistenza proporzionale alla velocità di rotazione del giunto.
- **Attrito secco** regola insieme la resistenza costante allo scorrimento e la soglia di distacco da fermo.

Tutti e quattro i cursori partono da **0%**. Si può usare un solo tipo di attrito lasciando l'altro a zero, oppure combinarli. Con entrambi i cursori a zero il giunto ruota liberamente. Tra **1% e 99%** ogni cursore regola l'intensità del proprio contributo. Una regolazione del 50% non equivale a perdere metà dell'energia a ogni oscillazione.

Al **100%** uno qualsiasi dei due cursori blocca il giunto nella posa raggiunta. Compare un lucchetto. Per sbloccare il giunto occorre che entrambi i suoi cursori siano sotto il 100%. In Preparazione si può sempre scegliere la posa iniziale. In Confronta il vincolo si applica separatamente alla posizione corrente di ciascun pendolo.

I quattro cursori agiscono subito, anche durante il moto. Tempo, posizione, scia ed eventuale pausa si conservano. Le modifiche agli altri campi restano in attesa di **Applica parametri**. **Ripristina** recupera la posa iniziale e rivaluta l'aderenza con le regolazioni scelte. **Predefiniti** azzera i quattro cursori.

| Giunto bloccato | Effetto |
|---|---|
| Perno superiore | La massa blu rimane ferma e la massa arancione può oscillare attorno a essa. In Live si può afferrare solo la massa arancione. |
| Cerniera centrale | Le aste ruotano insieme conservando l'angolo tra loro. In Live si può tirare una qualsiasi delle due masse. |
| Entrambi | Moto, tempo e scie restano fermi. Se la simulazione era attiva, sbloccando un giunto riprende dalla posa raggiunta, con velocità inizialmente nulle. Se era in pausa, resta in pausa. |

### Attrito viscoso del perno superiore

In **Preparazione** premere **Predefiniti** e lasciare gli altri tre cursori a zero. Dalla posa predefinita provare il 25%, il 50% e il 60%, premendo **Ripristina** prima di ogni avvio. Ripetere al 99% per osservare la lenta discesa della prima asta. Al 100% l'asta rimane fissa.

Per osservare la massa arancione, premere **Predefiniti** e tenere premuto Maiusc. Su θ₁ premere 12 volte la freccia sinistra e su θ₂ 7 volte la freccia destra. Dalla stessa posa di 0° e 60° provare il 90%, il 98%, il 99% e il 100%, premendo **Ripristina** tra le prove.

In questo intervallo, aumentando l'attrito, la prima asta si muove sempre meno e il perno dissipa meno energia. La massa arancione oscilla più a lungo. Fra il 99% e il 100% cambia anche il ritmo delle oscillazioni. Con il passare del tempo, al 99% la seconda asta attraversa la verticale sempre più in anticipo rispetto alla prova al 100%.

### Attrito viscoso della cerniera centrale

Ripetere la prova da 0° e 60° lasciando a zero entrambi gli attriti del perno superiore e l'attrito secco della cerniera. Regolare solo l'attrito viscoso della cerniera e osservare come cambia la differenza fra θ₂ e θ₁.

Con i parametri predefiniti, dopo 10 s la differenza fra gli angoli è circa 43° al 98% e 51° al 99%. Al 100% resta di 60° per tutto il moto. Le due aste oscillano insieme attorno al perno superiore.

### Attrito secco

Con l'attrito secco un giunto può fermarsi anche con l'asta inclinata. La gravità, il movimento dell'altra asta o la presa in Live possono farlo ripartire. La soglia cresce sempre più rapidamente verso il 100%. Con un solo giunto mobile, il **92%** è sufficiente a tenerlo fermo in qualsiasi posa sotto la sola azione della gravità. Con gravità debole o masse leggere può bastare una percentuale inferiore. Se il giunto è già in moto, può ancora scorrere prima di fermarsi. Solo il **100%** lo blocca all'istante.

In Live la presa è limitata a 60 N. Con un giunto bloccato e l'altro al **99%**, la mano non riesce a staccare il giunto fermo, anche con gravità debole o masse leggere. Se lo si sta già trascinando quando si passa al 99%, il giunto frena fino a fermarsi anche continuando a tirare. Con entrambi i giunti al 99% e le aste ferme, per ripartire occorre ridurre l'attrito secco. Con gravità debole la differenza fra 98% e 99% può quindi essere molto visibile.

Quando tutti i giunti mobili aderiscono, compare **In quiete**. Il tempo e il campionamento delle scie continuano e in Live si può ancora tirare. In Confronta le regolazioni sono comuni, ma ciascun pendolo può fermarsi in una posa diversa. La quiete viene indicata quando entrambi sono fermi.

Per provare la soglia con masse da 1 kg, aste da 1 m e gravità di 9,81 m/s², in **Preparazione** procedere così.

1. Premere **Predefiniti**, impostare l'attrito viscoso del perno superiore al 100% e portare entrambi i cursori della cerniera al 50%.
2. Su θ₂ premere Maiusc e freccia destra, poi freccia destra per passare da −10° a 1°.
3. Premere **Confronta**, impostare lo scarto a +2°, premere **Applica parametri** e poi **Avvia**. A resta a 1°, mentre B parte da 3°. La soglia è circa 2,866° dalla verticale inferiore.
4. Premere **Ripristina**, portare a 0% solo l'attrito secco della cerniera e avviare di nuovo. Partono entrambi.

**Prova di frenata.** In Preparazione premere **Predefiniti** e bloccare il perno superiore portando il suo attrito secco al 100%. Su θ₂ premere dieci volte Maiusc e freccia destra per arrivare a 90°. Lasciare a zero i due viscosi e provare l'attrito secco della cerniera al 75%, al 90% e al 92%. Premere **Avvia** per ogni prova e **Ripristina** tra le prove. Al 75% la massa arancione si ferma dopo circa 4,25 s, al 90% dopo 1,27 s. Al 92% rimane orizzontale fin dall'inizio. Riportare il cursore al 90% durante la quiete per vederla partire.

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

Per i giunti mobili, con `p₁` e `p₂` pari alle percentuali di attrito viscoso divise per 100, i coefficienti viscosi in N·m·s/rad sono

```text
k₁ = 4 (m₁ + m₂) L₁² p₁² / (1 − p₁)
k₂ = 4 m₂ L₂² p₂² / (1 − p₂)
```

Ogni coefficiente cresce senza limite quando il rispettivo cursore si avvicina al 100%. Al 100% si applica direttamente il vincolo. Al primo giunto conta la velocità rispetto al supporto, al secondo la velocità relativa tra le aste. Durante il moto libero con il solo attrito viscoso si ha `dE/dt = −k₁ u² − k₂ (v − u)²`. Se le aste ruotano insieme, la cerniera centrale non dissipa energia.

Per l'attrito secco, il momento di riferimento `R` di ciascun giunto è il maggiore fra il massimo momento della gravità e quello di una forza di 9 N applicata al braccio massimo. Con `M = m₁ + m₂` e `s₁`, `s₂` pari alle percentuali di attrito secco divise per 100, i riferimenti, le coppie statiche massime `S` e i moduli delle coppie dinamiche `D` in N·m sono

```text
R₁ = max(g (M L₁ + m₂ L₂), 9 N · (L₁ + L₂))
R₂ = max(g m₂ L₂, 9 N · L₂)
Sᵢ = 0,10 sᵢ² / (1 − sᵢ) · Rᵢ
Dᵢ = 0,80 Sᵢ
```

Queste formule valgono per i giunti mobili. Il fattore `0,10 s² / (1 − s)` vale 0,05 al 50%, 0,81 al 90% e 9,801 al 99%. Raggiunge 1 a circa il 91,61% e cresce senza limite. Al 100% si applica direttamente il vincolo.

Il minimo di 9 N permette di frenare anche quando la gravità aiuta la presa. Al 99% la coppia dinamica vale `7,8408 R`. Sottraendo il massimo momento della gravità resta almeno `6,8408 R`, cioè almeno 61,56 N per il braccio massimo, più dei 60 N della presa sullo stesso braccio. Con l'altro giunto bloccato questo garantisce l'arresto.

Il riferimento vale anche in Preparazione e in Confronta. Quando interviene il minimo, cambiando la gravità possono variare sia il percorso di frenata sia l’angolo di tenuta da fermo. Per esempio, con masse da 1 kg, aste da 1 m e perno bloccato, al 50% la cerniera tiene fino a circa 16,1° dalla verticale inferiore con gravità di 1,62 m/s², contro 2,866° a 9,81 m/s².

Le velocità dei giunti sono `w₁ = u` e `w₂ = v − u`. In scorrimento si aggiunge la coppia `−Dᵢ sign(wᵢ)`. A velocità nulla si risolve il sistema nelle coordinate `a` e `b − a`, imponendo accelerazione relativa nulla ai giunti in aderenza. La posizione si mantiene finché il modulo della reazione richiesta è minore o uguale a `Sᵢ`. Le due reazioni si calcolano insieme, includendo la presa in Live. Nella [prova della soglia di distacco](#attrito-secco) `S₂ = 0,4905 N·m`. Con le aste verticali, tirando orizzontalmente la seconda massa, uno spostamento del bersaglio di 2 mm produce 0,40 N e la cerniera tiene. A 3 mm la forza raggiunge 0,60 N e la cerniera cede.

In assenza di presa o di nuovi blocchi, il bilancio diventa `dE/dt = −k₁ w₁² − k₂ w₂² − D₁ |w₁| − D₂ |w₂|`. L'aderenza non compie lavoro. Con forte smorzamento e gravità debole il moto può avvicinarsi molto lentamente alla quiete. Una velocità piccola da sola non determina l'arresto.

Con il primo perno bloccato resta un pendolo semplice di lunghezza L₂. Con la cerniera centrale bloccata il sistema ruota con un solo grado di libertà e momento d'inerzia `I = (m₁ + m₂) L₁² + m₂ L₂² + 2 m₂ L₁ L₂ cos(b − a)`. Il blocco istantaneo conserva il momento angolare rispetto al punto attorno al quale il sistema può ancora ruotare. Lo sblocco non restituisce l'energia persa.

`simulation.js` conta intervalli di 1/240 s. Ogni intervallo usa due sottopassi Runge-Kutta del quarto ordine da 1/480 s per limitare la deriva energetica. Con forte attrito viscoso il calcolo suddivide ulteriormente il sottopasso in base alle inerzie, all'angolo tra le aste e allo smorzamento dei giunti e della presa. Quando le aste sono piegate possono bastare meno suddivisioni rispetto alla posa allineata.

In presenza di attrito secco, il calcolo localizza arresti e distacchi, rivaluta i vincoli e completa il tempo residuo. Le velocità di riproduzione cambiano solo il tempo accumulato. La scia contiene al più 300 posizioni, campionate a 60 Hz. Il tempo trascorso con la scheda nascosta viene escluso.

Se il browser o il computer si sospende, al ritorno il simulatore recupera al massimo 250 ms per aggiornamento e scarta il ritardo restante. La soglia si applica ai fotogrammi e agli eventi dell'interfaccia, prima del fattore di velocità. Le chiamate dirette a `advance` integrano sempre l'intero intervallo richiesto.

Si possono scegliere masse da 0,5 a 2 kg, lunghezze da 0,75 a 1,5 m e gravità da 1 a 12 m/s². La verifica numerica dell'energia riguarda i primi 10 s con gli angoli dell'esperimento di riferimento. Nel regime caotico anche piccoli errori di integrazione possono amplificarsi nel tempo.

## Avvio locale

Dalla cartella che contiene `index.html`, con Python 3 disponibile, eseguire

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Aprire [il simulatore](http://127.0.0.1:8000/) e scegliere **Preparazione** o **Live**. Il browser carica i moduli JavaScript via HTTP. Non occorrono installazione di pacchetti o compilazione.

## Test e distribuzione

Con Node.js 24 dalla stessa cartella eseguire

```sh
node --test
```

I test verificano geometria, simmetria, energia, indipendenza dalla frequenza di disegno, campionamento delle scie e confronto fra traiettorie. In Live verificano anche la risposta di entrambe le masse, la continuità al rilascio, i gesti brevi, i limiti di forza e il ritorno in Preparazione.

Le prove sull'attrito includono il bilancio di energia, l'equivalenza con il modello originale a 0%, i vincoli a 100% per 60 secondi simulati e 25 combinazioni dei cursori agli estremi dei parametri fisici, con e senza attrito secco. Altre prove isolano i quattro contributi alla dissipazione e verificano l'aderenza con attrito viscoso nullo. A sottopassi di 1/480 s e 1/960 s, con i parametri della [prova della soglia di distacco](#attrito-secco) e θ₂ iniziale di 10°, la cerniera si ferma dopo circa 1,0605 s a −0,3734°. Con entrambi i cursori del perno superiore al 50%, cerniera libera e angoli iniziali di 0° e 90°, il perno superiore si stacca dopo circa 0,10105 s. Le prove verificano anche la tenuta a 90° dal 92%, la frenata al 99% e l'aderenza della cerniera dopo un lancio in Live a 30, 60 e 120 Hz.

### Prove dell'interfaccia

Per eseguire le prove su Chromium e Firefox, installare le dipendenze di sviluppo e i browser di Playwright al primo utilizzo.

```sh
npm ci
npx playwright install chromium firefox
npm run test:ui
```

Le esecuzioni successive richiedono solo `npm run test:ui`. Per usare Edge già installato al posto di Chromium, impostare la variabile di ambiente `PLAYWRIGHT_CHROMIUM_CHANNEL` a `msedge`.

La suite avvia un server locale su una porta libera e lo chiude al termine. Verifica gli scarti piccoli, il cambio di modalità, la pausa con clic e tocco, la ripresa dopo una sospensione, i gesti con mouse e tastiera e i blocchi dei perni. Per entrambi i tipi di attrito ripete la sequenza 98% → 99% → 100% → 99% in moto e in pausa.

### Distribuzione

Per pubblicare il sito su un server statico copiare insieme `index.html`, `mark.svg`, `style.css`, `app.js`, `canvas.js`, `physics.js` e `simulation.js`. I percorsi sono relativi e funzionano anche in una sottocartella.
