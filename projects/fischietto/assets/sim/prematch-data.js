/* Fischietto · Match simulation: contents of the exercises before the match (protocol, pre-match checks).
 * From the official documents of the portal: Normative federali 2026/27 (3.3.1, 1.1, 1.2, 1.4, 4.8), Vademecum
 * 2026/27, Indicazioni tecniche 4.1, Regole di gioco, Casistica. Only what the documents state clearly is used.
 * The texts are user-facing and stay in Italian.
 *
 * protocol: steps of the Serie B protocol, which applies also to regional and territorial championships.
 *   t: time before the start ("-17:00"); pre: before the official protocol (not in the real-time mode);
 *   whistle: the 1st referee whistles (the exercise plays the whistle).
 * checks: { doc, title, card (rows of the document shown), scene, question, options, expected, solution, refs }.
 */
window.SimPrematchData = {
    protocolIntro: 'Il protocollo ufficiale della gara secondo le Normative federali 2026/27 (Serie B, valido anche per i campionati regionali e territoriali): dal controllo della rete, 17 minuti prima, al fischio del primo servizio.',
    protocolNote: 'Serie A: a −18′ il 1° arbitro fischia l’inizio del protocollo; al sorteggio non servono firme; le formazioni arrivano via tablet; a −2′30″ gli arbitri vengono presentati al centro; la presentazione dei giocatori è obbligatoria. Se è previsto l’inno, tutte le fasi fino alla presentazione si anticipano di un minuto. Con il riscaldamento separato (5′ per squadra) si riscalda prima la squadra che serve per prima e il 1° arbitro fischia inizio e fine dei 5′ di ciascuna.',
    protocolRefs: ['NF-3.3.1', 'NF-3.3.2', 'NF-4.8', 'IT-4.1'],
    protocol: [
        {
            t: '-60:00', pre: true, when: 'All’arrivo degli arbitri', who: '1° e 2° arbitro, con il dirigente addetto agli arbitri',
            action: 'Controllano campo e attrezzature confrontandoli con il verbale di omologazione: zona libera e ostacoli, protezione del seggiolone, rete, antenne, asta graduata, manometro, palloni, defibrillatore (DAE) e suo addetto.',
            note: 'All’arrivo degli arbitri. In Serie C e D il dirigente addetto agli arbitri deve essere presente un’ora prima. Le carenze vanno comunicate subito al dirigente addetto perché siano sistemate.',
            refs: ['NF-1.2.1', 'NF-1.2.2', 'NF-1.10', 'VAD-13']
        },
        {
            t: '-30:00', pre: true, when: 'Almeno 30′ prima della gara', who: 'Squadre (dirigente o capitano)',
            action: 'Consegnano agli arbitri il CAMP3 firmato (con ATL2, TEC1, DIR1 per eventuali aggiunte a mano); la squadra di casa anche il verbale di omologa e il CAMPRISOC.',
            note: 'Almeno 30 minuti prima dell’orario della gara. La società dichiara chi è presente o arriverà: gli altri vanno cancellati.',
            refs: ['NF-1.1.1', 'NF-1.1.2', 'VAD-5.1', 'VAD-5.2', 'VAD-4']
        },
        {
            t: '-20:00', pre: true, when: 'Prima di entrare in campo', who: '1° e 2° arbitro',
            action: 'Riconoscimento dei partecipanti, nello spogliatoio arbitrale o nelle sue immediate vicinanze, prima di entrare sul terreno di gioco.',
            note: 'Orario indicativo: le Normative non fissano un minuto preciso. Gli arbitri entrano nell’area di controllo qualche minuto prima del protocollo.',
            refs: ['NF-3.3.1', 'VAD-6.1']
        },
        {
            t: '-17:00', who: '1° e 2° arbitro',
            action: 'Controllo della rete: misurano l’altezza al centro, poi alla banda laterale lato 1° arbitro (non oltre 2 cm in più) e lato 2° arbitro (uguale all’altro lato); verificano tensione, antenne e bande laterali.',
            signal: 'Il 1° arbitro, con gesti delle braccia e se necessario con il fischio, fa liberare le zone d’attacco e sospendere i servizi. Il 2° regge l’asta, il 1° legge la misura da circa due metri.',
            ask: 'Inizia il protocollo: che cosa fanno gli arbitri?',
            refs: ['NF-3.3.1', 'NF-1.2.2', 'RG-2.1.1']
        },
        {
            t: '-16:00', who: '1° arbitro (con accanto il 2°) e capitani',
            action: 'Sorteggio con la moneta davanti al tavolo del segnapunti: chi vince sceglie servizio, ricezione o campo. I capitani dicono se vogliono il riscaldamento separato (basta che lo chieda uno).',
            note: 'Il 1° arbitro comunica al segnapunti chi serve per primo e il campo scelto: «A» è la squadra che gioca il 1° set alla sinistra del segnapunti, «B» quella alla sua destra (non dipende da chi serve). I capitani non devono essere per forza in divisa; se il riscaldamento si fa nei campi opposti, le squadre cambiano subito campo senza formalità.',
            refs: ['NF-3.3.1', 'RG-7.1', 'RG-7.1.1']
        },
        {
            t: '-15:00', who: '1° arbitro', whistle: true,
            action: 'Fischia l’inizio del riscaldamento ufficiale indicando con le dita i minuti: 10′ insieme, oppure 5′ per ciascuna squadra se separato.',
            signal: 'Fischio e minuti indicati con le dita; il 2° arbitro non ripete il gesto.',
            refs: ['NF-3.3.1', 'IT-4.1', 'RG-7.2.1']
        },
        {
            t: '-14:00', who: '1° e 2° arbitro',
            action: 'Durante il riscaldamento ricontrollano palloni di gara, panchine, referto o strumentazione del referto elettronico, rete e antenne di riserva, divise; poi si dispongono, il 1° dalla parte della squadra A e il 2° da quella della squadra B.',
            note: 'Orario indicativo: durante il riscaldamento ufficiale. Possono parteciparvi solo gli iscritti nel CAMP3, escluso il dirigente addetto agli arbitri.',
            refs: ['NF-3.3.1']
        },
        {
            t: '-12:00', who: 'Allenatori e 2° arbitro',
            action: 'Formazioni iniziali: il 2° arbitro riceve da ogni allenatore il tagliando firmato (prima la squadra che servirà per prima) e li consegna insieme al segnapunti.',
            note: 'Anche con il riscaldamento separato.',
            refs: ['NF-3.3.1', 'RG-7.3.2']
        },
        {
            t: '-8:00', who: '1° arbitro', whistle: true,
            action: 'Fischia l’inizio dei servizi della squadra A: negli ultimi tre minuti del riscaldamento le squadre fanno solo servizi, alternandosi.',
            signal: 'Fischio. La squadra che non serve resta fuori dalla zona libera, senza toccare palloni.',
            note: 'Dal 7° minuto all’8° e 30 secondi servizi della squadra A (riscaldamento congiunto di 10′).',
            refs: ['NF-4.8', 'NF-PR.3']
        },
        {
            t: '-6:30', who: '1° arbitro', whistle: true,
            action: 'Fischia di nuovo: tocca ai servizi della squadra B fino alla fine del riscaldamento.',
            signal: 'Fischio.',
            note: 'Dall’8° minuto e 30 secondi al 10° minuto.',
            refs: ['NF-4.8', 'NF-PR.3']
        },
        {
            t: '-5:00', who: '1° arbitro', whistle: true,
            action: 'Fischia la fine del riscaldamento ufficiale: i giocatori lasciano subito l’area di gioco e vanno in panchina (eventuali cambi di maglia fuori dall’area di gioco).',
            signal: 'Fischio; il 2° arbitro non ripete.',
            refs: ['NF-3.3.1', 'IT-4.1']
        },
        {
            t: '-4:00', who: 'Arbitri e squadre',
            action: 'Presentazione: gli arbitri dalla linea laterale (il 1° dalla parte della squadra A, il 2° della B) vanno con le squadre al centro, accanto e perpendicolari alla rete; capitano per primo sulla linea d’attacco, poi L1, L2 ultimo. Lo speaker annuncia gara e arbitri.',
            note: 'A e B come assegnate dopo il sorteggio (A alla sinistra del segnapunti nel 1° set). All’annuncio del proprio nome ogni arbitro saluta con un leggero inchino, solo verso il tavolo del segnapunti o l’unica tribuna. Tutti in divisa ufficiale.',
            refs: ['NF-3.3.1']
        },
        {
            t: '-3:00', who: '1° arbitro', whistle: true,
            action: 'Saluto iniziale: dal lato della squadra A (il 2° dal lato della B) fischia arretrando verso il seggiolone insieme al 2°, invitando le squadre a salutarsi vicino alla rete e a tornare in panchina; poi sale sul seggiolone.',
            signal: 'Fischio; il 2° arbitro non ripete.',
            note: 'Al saluto contano le squadre A e B, non chi serve: la posizione dal lato della squadra in ricezione riguarda il 2° arbitro durante il gioco, a ogni servizio.',
            refs: ['NF-3.3.1', 'IT-4.1']
        },
        {
            t: '-1:00', who: '1° arbitro', whistle: true,
            action: 'Ingresso in campo: avuta conferma dal 2° arbitro e dal segnapunti che le formazioni sono trascritte, fischia senza alcun gesto e i sei di ogni squadra entrano dalle panchine.',
            signal: 'Fischio, senza gesti.',
            refs: ['NF-3.3.1']
        },
        {
            t: '-0:30', who: '2° arbitro',
            action: 'Controlla le formazioni in campo con i tagliandi (prima la squadra al servizio), autorizza l’ingresso del Libero e consegna la palla al giocatore al servizio.',
            note: 'Orario indicativo, dopo l’ingresso in campo. L’ordine di rotazione del tagliando non si cambia; a 0-0 sono possibili sostituzioni.',
            refs: ['NF-3.3.1', 'RG-24.3.1', 'RG-7.3.5']
        },
        {
            t: '0:00', who: '1° arbitro', whistle: true,
            action: 'Esattamente all’orario previsto, dopo che segnapunti e 2° arbitro hanno alzato le braccia, fischia l’autorizzazione del primo servizio.',
            signal: 'Segnapunti e 2° arbitro: braccia alzate. 1° arbitro: fischio e gesto di autorizzazione al servizio.',
            note: 'Se si inizia in ritardo, si annotano orario effettivo e motivo nelle Osservazioni.',
            refs: ['NF-3.3.2', 'IT-4.2.1']
        },
    ],

    checksIntro: 'Prima della gara: campo e attrezzature, elenco dei partecipanti (CAMP3), riconoscimento, documenti per le aggiunte a mano (ATL2, TEC1, DIR1), segnapunti, primo soccorso (CAMPRISOC e defibrillatore). Gara di esempio: sabato 12 dicembre 2026, ore 18:00.',
    docs: {
        campo: {name: 'Campo e attrezzature', full: 'Regolarità del terreno di gioco', what: 'Rete, antenne, seggiolone, palloni, zona libera'},
        omologa: {name: 'Omologa del campo', full: 'Verbale di omologazione', what: 'Il verbale presentato dalla squadra di casa'},
        camp3: {name: 'CAMP3', full: 'Elenco dei partecipanti alla gara', what: 'Data, firme, aggiunte, Libero'},
        riconoscimento: {name: 'Riconoscimento', full: 'Documenti di identità', what: 'Documenti validi, dati che coincidono'},
        atl2: {name: 'ATL2', full: 'Modulo atleti tesserati', what: 'Atleti aggiunti a mano e certificato medico'},
        tec1: {name: 'TEC1', full: 'Modulo allenatori tesserati', what: 'Allenatori aggiunti a mano, allievi praticanti'},
        dir1: {name: 'DIR1', full: 'Modulo dirigenti tesserati', what: 'Dirigente accompagnatore e addetto agli arbitri'},
        sanitari: {name: 'Medico e fisioterapista', full: 'Tesseramento dello staff sanitario', what: 'Cartellino, modulo N'},
        segnapunti: {name: 'Segnapunti', full: 'SEG1 o cartellino personale', what: 'Tesserino del segnapunti, assenza del segnapunti'},
        camprisoc: {name: 'CAMPRISOC e DAE', full: 'Primo soccorso e defibrillatore', what: 'Firma del modulo, addetto al DAE'},
        posizioni: {name: 'Posizioni degli arbitri', full: 'Protocollo di gara', what: 'Squadra A e B, servizio e ricezione'},
    },
    checks: [
        // ---------- Posizioni degli arbitri nel protocollo ----------
        {
            doc: 'posizioni', title: 'Chi è la squadra A',
            scene: 'Dopo il sorteggio il segnapunti deve assegnare le lettere A e B alle squadre.',
            question: 'Quale squadra è la «A»?',
            options: {left: 'Quella che gioca il 1° set alla sinistra del segnapunti', home: 'La squadra di casa', serve: 'La squadra che serve per prima', toss: 'La squadra che ha vinto il sorteggio'},
            expected: 'left',
            solution: 'Il 1° arbitro comunica al segnapunti chi serve per primo e il campo scelto da ciascuna squadra: «A» è la squadra che disputa il 1° set alla sinistra del segnapunti, «B» quella alla sua destra (Manuale del segnapunti, sorteggio). Non dipende da chi è di casa né da chi serve.',
            refs: ['RG-7.1']
        },
        {
            doc: 'posizioni', title: 'Saluto iniziale',
            scene: 'A −3′ il 1° arbitro fischia per invitare le squadre al saluto iniziale.',
            question: 'Da quale lato della rete si trova il 1° arbitro quando fischia?',
            options: {a: 'Dal lato della squadra A (il 2° dal lato della B)', serve: 'Dal lato della squadra al servizio', recv: 'Dal lato della squadra in ricezione', home: 'Dal lato della squadra di casa'},
            expected: 'a',
            solution: 'Alla presentazione e al saluto iniziale il 1° arbitro sta dal lato della squadra A rispetto alla rete e fischia; il 2°, dal lato della squadra B, non ripete il gesto.',
            refs: ['IT-4.1', 'NF-3.3.1']
        },
        {
            doc: 'posizioni', title: 'Presentazione',
            scene: 'A −4′ inizia la presentazione delle squadre.',
            question: 'Dove si dispongono gli arbitri?',
            options: {ab: 'Sulla linea laterale lato panchine, il 1° dalla parte della squadra A e il 2° della B', sr: 'Il 1° dalla parte della squadra al servizio e il 2° della ricezione', chair: 'Il 1° già sul seggiolone, il 2° al tavolo del segnapunti', center: 'Entrambi al centro, sulla linea di fondo'},
            expected: 'ab',
            solution: 'Gli arbitri si dispongono sulla linea laterale, lato panchine, il 1° dalla parte della squadra A e il 2° da quella della squadra B; poi con le squadre vanno al centro, accanto e perpendicolari alla rete.',
            refs: ['NF-3.3.1']
        },
        {
            doc: 'posizioni', title: 'Durante il riscaldamento',
            scene: 'Durante il riscaldamento ufficiale gli arbitri hanno finito di ricontrollare palloni, panchine, referto e divise.',
            question: 'Dove si dispongono?',
            options: {ab: 'Indicativamente il 1° dalla parte della squadra A e il 2° dalla parte della B', sr: 'Il 2° dal lato della squadra che sarà in ricezione', table: 'Entrambi al tavolo del segnapunti', chair: 'Il 1° sale subito sul seggiolone'},
            expected: 'ab',
            solution: 'Terminati i controlli durante il riscaldamento ufficiale, gli arbitri si dispongono indicativamente il 1° dalla parte della squadra A e il 2° da quella della squadra B.',
            refs: ['NF-3.3.1']
        },
        {
            doc: 'posizioni', title: 'Il 2° arbitro al primo servizio',
            scene: 'Il protocollo è finito: il 1° arbitro sta per autorizzare il primo servizio.',
            question: 'Da quale lato si trova il 2° arbitro?',
            options: {recv: 'Dal lato della squadra in ricezione', b: 'Dal lato della squadra B', serve: 'Dal lato della squadra al servizio', post: 'Al palo dal lato del segnapunti, al centro'},
            expected: 'recv',
            solution: 'Durante il gioco, a ogni servizio, il 2° arbitro si posiziona dal lato della squadra in ricezione e non esegue gesti: qui conta servizio/ricezione, mentre nel protocollo (presentazione e saluto) contano le squadre A e B.',
            refs: ['IT-4.2.1']
        },
        // ---------- Campo e attrezzature ----------
        {
            doc: 'campo', title: 'Seggiolone senza protezione',
            scene: 'Il seggiolone arbitrale non ha alcuna imbottitura nella parte che sporge verso il terreno di gioco. La società non ha materiale per proteggerlo.',
            options: {play_report: 'Si gioca: va segnalato nel rapporto di gara', no_match: 'La gara non può iniziare', obs: 'Si gioca: basta annotarlo nelle Osservazioni del referto'},
            expected: 'play_report',
            solution: 'Il seggiolone deve essere protetto nella parte verso il campo; se la protezione manca si segnala nel rapporto di gara, Sezione 1 «Segnalazione eventuali rilievi».',
            refs: ['VAD-2']
        },
        {
            doc: 'campo', title: 'Manca l’asta graduata',
            scene: 'Al controllo della rete la società non ha l’asta graduata per misurarne l’altezza.',
            options: {decide_report: 'Gli arbitri stabiliscono l’altezza e segnalano la mancanza dell’asta', no_match: 'Senza asta la gara non può iniziare', team: 'L’altezza la decidono i capitani'},
            expected: 'decide_report',
            solution: 'Se manca l’asta graduata, l’altezza della rete viene stabilita dagli arbitri prima della gara e la mancanza va segnalata.',
            refs: ['NF-1.2.2']
        },
        {
            doc: 'campo', title: 'Rete con maglie rotte',
            scene: 'La rete ha alcune maglie rotte e altre non più quadrate.',
            options: {fix: 'Non è ammessa così: va riparata o sostituita', ok: 'È regolare, basta che sia tesa', report: 'Si gioca segnalandolo nel rapporto'},
            expected: 'fix',
            solution: 'Una rete con maglie rotte o non quadrate non è ammessa finché non viene sistemata (o sostituita con quella di riserva).',
            refs: ['CAS-2.1']
        },
        {
            doc: 'campo', title: 'Rete a maglie da 4,5 cm',
            scene: 'Gara regionale: la rete ha maglie quadrate da 4,5 × 4,5 cm.',
            options: {ok: 'Regolare, senza bisogno di autorizzazioni', auth: 'Serve un’autorizzazione preventiva', no: 'Non è regolare'},
            expected: 'ok',
            solution: 'La rete (anche brandizzata) con quadrati di 4,5 × 4,5 cm si può usare senza alcuna autorizzazione preventiva.',
            refs: ['VAD-3']
        },
        {
            doc: 'campo', title: 'Antenne mancanti',
            scene: 'Le antenne non ci sono e non è possibile procurarle prima dell’inizio.',
            options: {play: 'Si gioca senza; se arrivano si montano al primo tempo di riposo o intervallo', no_match: 'La gara non può iniziare', sub: 'Si gioca ma il risultato non è valido'},
            expected: 'play',
            solution: 'Se le antenne mancano e non si possono sostituire si gioca ugualmente e la gara è regolare; se vengono reperite si montano alla prima interruzione utile (tempo di riposo o intervallo).',
            refs: ['CAS-2.3']
        },
        {
            doc: 'campo', title: 'Palloni di modelli diversi',
            scene: 'La squadra di casa presenta come palloni di gara tre Mikasa omologati FIVB, ma di due modelli diversi.',
            options: {no: 'Non sono regolari: i palloni di gara devono essere identici', ok: 'Regolari: sono tutti omologati', report: 'Si gioca segnalandolo nel rapporto'},
            expected: 'no',
            solution: 'I palloni di gara devono essere identici per marca, modello, colore e pressione, oltre che omologati. Se la squadra di casa non li fornisce regolari la gara non può essere disputata.',
            refs: ['VAD-9', 'RG-3.1']
        },
        {
            doc: 'campo', title: 'Palloni non omologati',
            scene: 'La squadra di casa ha solo palloni di una marca non compresa tra quelli omologati e non può procurarne altri.',
            options: {no_match: 'La gara non può essere disputata', play_report: 'Si gioca e lo si segnala nel rapporto', guest: 'Si gioca con i palloni della squadra ospite, se ne ha'},
            expected: 'no_match',
            solution: 'Se la società ospitante non fornisce palloni regolari la gara non può essere disputata e la squadra di casa è sanzionata con la perdita della gara.',
            refs: ['VAD-9']
        },
        {
            doc: 'campo', title: 'Zona libera delimitata solo da una linea',
            scene: 'La zona libera è indicata soltanto da una linea dipinta sul pavimento. Al servizio un giocatore si posiziona oltre quella linea.',
            options: {ok: 'Regolare: il limite è dato dagli ostacoli, non dalla linea', fault: 'Fallo: il giocatore è fuori dalla zona libera', no_match: 'La zona libera non è regolare: niente gara'},
            expected: 'ok',
            solution: 'Il limite della zona libera è dato dagli ostacoli, non da una linea dipinta: il giocatore al servizio può andare oltre quella linea.',
            refs: ['CAS-1.3']
        },
        {
            doc: 'campo', title: 'Canestro nella zona libera',
            scene: 'Un canestro da basket mobile è nella zona libera e non è indicato nel verbale di omologazione.',
            options: {move: 'Si chiede per tempo di spostarlo', ok: 'Si gioca così: la palla che lo tocca si rigioca', no_match: 'La gara non può iniziare'},
            expected: 'move',
            solution: 'L’arbitro chiede in tempo utile di spostarlo. Se è indicato nel verbale o non si può spostare, la palla che lo tocca è fuori (fine dell’azione); se copre la vista al servizio, i capitani vanno informati prima della gara.',
            refs: ['CAS-1.2']
        },
        {
            doc: 'campo', title: 'Tiranti tra rete e palo',
            scene: 'La rete è tesa con alcuni tiranti tra la rete e il palo, fuori dallo spazio di passaggio.',
            options: {ok_out: 'Regolari; la palla che li tocca è fuori', no: 'Non regolari: vanno tolti', ok_play: 'Regolari; la palla che li tocca resta in gioco'},
            expected: 'ok_out',
            solution: 'I tiranti tra rete e palo sono ammessi; la palla che li tocca è «fuori».',
            refs: ['CAS-2.4']
        },
        // ---------- Omologa ----------
        {
            doc: 'omologa', title: 'Verbale di omologa non presentato',
            card: [['Squadra di casa', 'Pallavolo Esempio'], ['Verbale di omologazione', 'non presentato (dimenticato in sede)']],
            scene: 'Il campo sembra in ordine: misurando, la zona libera rispetta le misure minime.',
            options: {measure: 'Si gioca se il 1° arbitro, misurando, ritiene l’area di gioco omologabile', no_match: 'Senza verbale la gara non si gioca mai', ok: 'Si gioca senza nessuna verifica'},
            expected: 'measure',
            solution: 'Senza verbale il 1° arbitro fa disputare la gara solo se, dopo aver misurato con strumenti adeguati, ritiene l’area di gioco omologabile. Non può però omologare un campo in deroga: se le misure sono sotto il minimo la gara non si gioca.',
            refs: ['CAS-1.1', 'RG-23.3.1']
        },
        {
            doc: 'omologa', title: 'Zona libera sotto il minimo, senza verbale',
            card: [['Categoria', 'Serie D'], ['Verbale di omologazione', 'non presentato'], ['Zona libera laterale misurata', '2,40 m']],
            options: {no_match: 'La gara non si gioca: l’arbitro non può omologare in deroga', play_report: 'Si gioca e lo si segnala nel rapporto', play: 'Si gioca: basta che le squadre siano d’accordo'},
            expected: 'no_match',
            solution: 'Senza verbale, se la zona libera è sotto il minimo (in C e D 3 m, con tolleranza del 5%: Guida pratica 2026/27) la gara non può essere disputata: non rientra nelle prerogative dell’arbitro omologare il campo in deroga.',
            refs: ['CAS-1.1']
        },
        {
            doc: 'omologa', title: 'Zona libera nella tolleranza',
            card: [['Categoria', 'Serie C'], ['Zona libera laterale prevista', '3,00 m (tolleranza 5%)'], ['Zona libera laterale misurata', '2,90 m']],
            options: {ok: 'Regolare: è dentro la tolleranza', no_match: 'Non regolare: la gara non si gioca', report: 'Si gioca ma va segnalato come irregolare'},
            expected: 'ok',
            solution: 'In Serie C e D la zona libera minima è di 3 m con una tolleranza del 5% (fino a 2,85 m): 2,90 m è regolare (Guida pratica 2026/27, misure minime per l’omologazione dei campi).',
            refs: []
        },
        {
            doc: 'omologa', title: 'Campo diventato impraticabile',
            scene: 'Gara regionale: un’ora prima dell’inizio un guasto rende il campo impraticabile e non riparabile.',
            options: {other: 'La società di casa ha tempo per trovare un altro campo, con inizio entro 2 ore', wait30: 'Si aspettano 30 minuti, poi la gara non si gioca', play: 'Si gioca lo stesso, segnalando il problema'},
            expected: 'other',
            solution: 'Se prima dell’inizio il campo diventa impraticabile per un evento non rimediabile, la società ospitante ha tempo per reperire un altro impianto, con inizio entro due ore; altrimenti, dopo il riconoscimento e la compilazione del referto, la gara viene chiusa.',
            refs: ['NF-1.2.4', 'VAD-14.2']
        },
        // ---------- CAMP3 ----------
        {
            doc: 'camp3', title: 'CAMP3 stampato 10 giorni prima',
            card: [['Gara', 'Serie D femminile · sabato 12 dicembre 2026'], ['Data di stampa', '2 dicembre 2026'], ['Firma del capitano', 'presente (maggiorenne)']],
            options: {valid_report: 'Valido, ma va segnalato nel rapporto di gara', invalid: 'Non valido: va ristampato', valid: 'Valido, senza segnalazioni'},
            expected: 'valid_report',
            solution: 'Il CAMP3 non può essere stampato più di 7 giorni prima della gara; se lo è, resta comunque valido ma il fatto va segnalato nel rapporto di gara.',
            refs: ['VAD-5.5']
        },
        {
            doc: 'camp3', title: 'Firmato solo dal capitano minorenne',
            card: [['Capitano', 'n. 7, nata il 3 aprile 2010 (16 anni)'], ['Firme', 'solo quella del capitano'], ['Dirigente accompagnatore', 'n. 1 iscritto, presente']],
            options: {add_adult: 'Non basta: serve anche la firma di un tesserato maggiorenne, prima di tutto il dirigente accompagnatore', ok: 'Basta la firma del capitano', coach_only: 'Deve firmare solo l’allenatore, al posto del capitano'},
            expected: 'add_adult',
            solution: 'Il CAMP3 va firmato dal capitano; se è minorenne serve anche la firma di un tesserato maggiorenne, prioritariamente il dirigente accompagnatore (se manca, un allenatore o un altro maggiorenne presente sul CAMP3).',
            refs: ['VAD-5.6']
        },
        {
            doc: 'camp3', title: 'Atleta aggiunta a penna senza ATL2',
            card: [['Atleti stampati', '11'], ['Aggiunta a penna', 'n. 15 Rossi Giulia'], ['Modulo ATL2', 'non presentato']],
            options: {no: 'La n. 15 non è ammessa', ok_report: 'È ammessa, segnalandolo nel rapporto', ok: 'È ammessa: basta un documento d’identità'},
            expected: 'no',
            solution: 'Per chi è aggiunto a mano sul CAMP3 servono i controlli sui moduli previsti (per gli atleti l’ATL2 con la scadenza del certificato medico), pena l’impossibilità di partecipare alla gara.',
            refs: ['VAD-5.10', 'NF-1.1.2']
        },
        {
            doc: 'camp3', title: 'Giocatrice arrivata dopo la consegna',
            scene: 'Il CAMP3 è già stato consegnato. Poco prima del protocollo arriva una giocatrice non inserita nell’elenco e il dirigente chiede di aggiungerla.',
            options: {no: 'Non si può: dopo la consegna il CAMP3 non si modifica', ok_atl2: 'Si può, presentando l’ATL2', ok: 'Si può, purché prima del sorteggio'},
            expected: 'no',
            solution: 'La consegna del CAMP3 equivale alla trascrizione a referto: dopo, l’elenco non può più essere modificato e chi non vi è iscritto non può prendere parte alla gara. Un iscritto in ritardo invece può giocare dopo il riconoscimento.',
            refs: ['NF-1.1.1', 'RG-4.1.3']
        },
        {
            doc: 'camp3', title: '13 atleti e nessun Libero',
            card: [['Atleti iscritti', '13'], ['Libero', 'nessuno indicato']],
            options: {modify: 'La squadra deve modificare il CAMP3, altrimenti la gara non può iniziare', ok: 'Regolare: il Libero è facoltativo', report: 'Si gioca e lo si segnala'},
            expected: 'modify',
            solution: 'Con più di 12 atleti uno deve essere Libero (sperimentazione FIPAV 2026/27). Gli arbitri obbligano la squadra a modificare il CAMP3; se non lo fa, la gara non può avere inizio.',
            refs: ['VAD-5.8.1', 'NF-4.4']
        },
        {
            doc: 'camp3', title: '12 atleti e nessun Libero',
            card: [['Atleti iscritti', '12'], ['Libero', 'nessuno indicato']],
            options: {ok: 'Regolare', modify: 'Deve indicare un Libero', no_match: 'La gara non può iniziare'},
            expected: 'ok',
            solution: 'L’obbligo del Libero vale solo con più di 12 atleti: con 12 o meno la norma non si applica.',
            refs: ['VAD-5.8']
        },
        {
            doc: 'camp3', title: 'Libero che arriverà a gara iniziata',
            card: [['Atleti iscritti', '12 + 2 Libero'], ['Dichiarazione', 'il L2 arriverà a gara iniziata']],
            options: {start_fine: 'La gara inizia; il Giudice sportivo può multare la società', no_match: 'La gara non può iniziare', remove: 'Il L2 va cancellato dal CAMP3'},
            expected: 'start_fine',
            solution: 'Con un CAMP3 di più di 12 atleti formalmente corretto ma con un Libero che arriverà a gara iniziata, l’incontro inizia ugualmente; il Giudice sportivo, in sede di omologa, sanzionerà la società con una multa.',
            refs: ['VAD-5.8']
        },
        {
            doc: 'camp3', title: 'Iscritti non presenti',
            scene: 'Il CAMP3 riporta 14 atleti; due non sono presenti e non arriveranno.',
            options: {cross: 'Vanno cancellati: a referto solo quelli non cancellati', keep: 'Restano, segnati come assenti', ok: 'Non serve fare nulla'},
            expected: 'cross',
            solution: 'La società dichiara chi è presente o arriverà; tutti gli altri presenti sul CAMP3 vanno cancellati e a referto si riportano solo quelli non cancellati.',
            refs: ['VAD-5.2', 'VAD-5.3']
        },
        {
            doc: 'camp3', title: 'Giocatrice con le stampelle',
            scene: 'Una giocatrice iscritta al CAMP3 si presenta con le stampelle e un gesso rigido, e vuole sedere in panchina.',
            options: {no: 'Non può giocare né sedere in panchina', bench: 'Può sedere in panchina ma non giocare', ok: 'Può restare in panchina e anche entrare se si sente bene'},
            expected: 'no',
            solution: 'Un’atleta con stampelle o gesso rigido non può prendere parte alla gara né sedere in panchina.',
            refs: ['CAS-4.5']
        },
        {
            doc: 'camp3', title: 'CAMP3 non caricato nel referto elettronico',
            scene: 'La società non ha caricato il CAMP3 nel referto elettronico.',
            options: {report_f: 'Si segnala nel rapporto di gara (punto F): è prevista una sanzione', no_match: 'La gara non può iniziare', nothing: 'Nessuna conseguenza'},
            expected: 'report_f',
            solution: 'Le società devono caricare il CAMP3 nel referto elettronico; il mancato caricamento comporta una sanzione di 40 euro e va segnalato nel rapporto di gara al punto F.',
            refs: ['VAD-5.7']
        },
        {
            doc: 'camp3', title: 'Elenco su carta semplice',
            scene: 'La squadra non ha il CAMP3 e presenta un elenco scritto su un foglio con i dati della gara e dei tesserati.',
            options: {check_all: 'Si può accettare, controllando tutti con ATL2, TEC1, DIR1 e gli altri documenti', no_match: 'Senza CAMP3 la squadra non può giocare', ok: 'Si accetta senza altri controlli'},
            expected: 'check_all',
            solution: 'Se l’elenco è compilato a mano o su carta semplice, per tutti i partecipanti vanno controllati i documenti previsti (ATL2, TEC1, DIR1, cartellini dello staff, SEG1), pena l’impossibilità di partecipare.',
            refs: ['VAD-5.10', 'NF-1.1.2']
        },
        // ---------- Riconoscimento ----------
        {
            doc: 'riconoscimento', title: 'Carta d’identità scaduta',
            card: [['Documento', 'Carta d’identità'], ['Scadenza', '15 marzo 2024'], ['Foto', 'riconoscibile']],
            options: {ok: 'Valida: anche scaduto, il documento con foto riconoscibile va bene', no: 'Non valida perché scaduta', autoc: 'Serve un’autocertificazione'},
            expected: 'ok',
            solution: 'Sono validi i documenti originali rilasciati da un’autorità, anche scaduti, purché con fotografia che consenta il riconoscimento.',
            refs: ['VAD-6.1']
        },
        {
            doc: 'riconoscimento', title: 'Data di nascita diversa',
            card: [['CAMP3', 'Bianchi Marta · 12 maggio 2004'], ['Carta d’identità', 'Bianchi Marta · 21 maggio 2004']],
            options: {no: 'Non è autorizzata a partecipare', ok: 'Ammessa: è un errore di battitura', report: 'Ammessa, segnalandolo nelle Osservazioni'},
            expected: 'no',
            solution: 'Nome, cognome e data di nascita sul CAMP3 devono coincidere esattamente con il documento; in caso contrario gli arbitri non autorizzano la partecipazione.',
            refs: ['VAD-6.6']
        },
        {
            doc: 'riconoscimento', title: 'Dieresi e accenti',
            card: [['CAMP3', 'Mueller Nicolo’'], ['Documento', 'Müller Nicolò']],
            options: {ok: 'Coincidono: le differenze su dieresi e accenti sono ammesse', no: 'Non coincidono: non è ammesso', autoc: 'Serve un’autocertificazione'},
            expected: 'ok',
            solution: 'Sono ammesse le differenze dovute a lettere accentate (anche scritte con l’apostrofo), dieresi (ü = ue o u) e caratteri speciali che la piattaforma non gestisce.',
            refs: ['VAD-6.6']
        },
        {
            doc: 'riconoscimento', title: 'Autocertificazione senza foto',
            card: [['Documento', 'autocertificazione su carta semplice'], ['Dati', 'nome, cognome, data e luogo di nascita, firma'], ['Fotografia', 'assente']],
            options: {no: 'Non valida: serve la fotografia', ok: 'Valida', ok_report: 'Valida, segnalandola nel rapporto'},
            expected: 'no',
            solution: 'L’autocertificazione è valida solo con fotografia, dati anagrafici e firma dell’interessato (di un genitore se minorenne); l’arbitro la ritira.',
            refs: ['VAD-6.3']
        },
        {
            doc: 'riconoscimento', title: 'Giocatore conosciuto dall’arbitro',
            scene: 'Un giocatore ha dimenticato il documento. Il 1° arbitro lo conosce personalmente.',
            options: {direct: 'Riconoscimento diretto dell’arbitro, con dichiarazione scritta', no: 'Senza documento non può giocare', later: 'Gioca e porta il documento entro una settimana'},
            expected: 'direct',
            solution: 'È ammessa la conoscenza diretta da parte di uno degli arbitri, con dichiarazione scritta nelle Osservazioni, sul retro del referto o sul CAMP3.',
            refs: ['VAD-6.4']
        },
        {
            doc: 'riconoscimento', title: 'Patente nell’app IO',
            scene: 'Una giocatrice mostra la patente digitale nell’app IO.',
            options: {ok: 'Valida', no: 'Non valida: serve il documento fisico', copy: 'Valida solo se accompagnata da una fotocopia'},
            expected: 'ok',
            solution: 'Tra i documenti validi c’è la patente digitale nell’app IO.',
            refs: ['VAD-6.2']
        },
        {
            doc: 'riconoscimento', title: 'Iscritto che arriva nel 2° set',
            scene: 'Un giocatore iscritto al CAMP3 arriva durante il secondo set.',
            options: {after_rally: 'Riconoscimento al termine dell’azione in corso, poi può giocare; si annota nelle Osservazioni', no: 'Non può più giocare in questa gara', next_set: 'Può giocare solo dal set successivo'},
            expected: 'after_rally',
            solution: 'Un iscritto che arriva a gara iniziata viene riconosciuto al termine dell’azione in corso e può partecipare subito; il fatto va annotato nelle Osservazioni con set, punteggio e orario.',
            refs: ['CAS-4.1']
        },
        // ---------- ATL2 ----------
        {
            doc: 'atl2', title: 'Certificato medico scaduto',
            card: [['Atleta aggiunta a mano', 'n. 18 Verdi Sara'], ['ATL2 · scadenza certificato medico', '11 dicembre 2026']],
            options: {no: 'Non è ammessa alla gara', ok_report: 'Ammessa, segnalandolo nel rapporto', ok: 'Ammessa: è scaduto solo ieri'},
            expected: 'no',
            solution: 'Per gli atleti aggiunti a mano gli arbitri controllano nell’ATL2 (ultima colonna) la scadenza del certificato medico: se è scaduto l’atleta non può essere ammessa.',
            refs: ['VAD-5.4']
        },
        {
            doc: 'atl2', title: 'ATL2 regolare',
            card: [['Atleta aggiunta a mano', 'n. 18 Verdi Sara'], ['ATL2 · scadenza certificato medico', '30 giugno 2027'], ['Dati anagrafici', 'coincidono con il documento']],
            options: {ok: 'Ammessa', no: 'Non ammessa: le aggiunte a mano non sono mai valide', report_only: 'Ammessa solo se lo firma anche l’allenatore'},
            expected: 'ok',
            solution: 'Con l’ATL2 che riporta un certificato medico valido e dati che coincidono, l’atleta aggiunta a mano è ammessa (alla società può arrivare una multa per l’aggiunta a mano).',
            refs: ['VAD-5.10', 'VAD-5.4']
        },
        {
            doc: 'atl2', title: 'Certificato rinnovato ma non aggiornato',
            scene: 'Il sistema non ha stampato sul CAMP3 un’atleta perché il certificato risulta scaduto. La società dice di averlo rinnovato ieri, non ancora aggiornato online, e la aggiunge a penna. L’ATL2 riporta il certificato scaduto.',
            options: {no: 'Non è ammessa', ok_paper: 'È ammessa se mostra il nuovo certificato cartaceo', ok: 'È ammessa: è colpa del sistema'},
            expected: 'no',
            solution: 'Fa fede la scadenza riportata nell’ATL2: se il certificato risulta scaduto l’atleta non può essere ammessa alla gara.',
            refs: ['VAD-5.4']
        },
        // ---------- TEC1 ----------
        {
            doc: 'tec1', title: 'Allenatore aggiunto a penna senza documenti',
            card: [['Allenatore', 'aggiunto a penna'], ['TEC1 o certificazione di tesseramento', 'non presentati']],
            options: {no: 'Non può partecipare', ok_report: 'Ammesso, segnalandolo nel rapporto', ok: 'Ammesso con un documento d’identità'},
            expected: 'no',
            solution: 'Per l’allenatore aggiunto a mano serve il modulo TEC1 (o la certificazione di avvenuto tesseramento), pena l’impossibilità di partecipare.',
            refs: ['VAD-5.10']
        },
        {
            doc: 'tec1', title: 'Allenatore aggiunto a penna con TEC1',
            card: [['Allenatore', 'aggiunto a penna'], ['TEC1', 'presente, con la serie di campionato'], ['Documento', 'valido']],
            options: {ok_report: 'Ammesso; il 1° arbitro lo riporta nel rapporto', no: 'Non ammesso', ok: 'Ammesso senza segnalazioni'},
            expected: 'ok_report',
            solution: 'Con il TEC1 (o la certificazione di tesseramento) l’allenatore aggiunto a mano è ammesso alla gara e il 1° arbitro lo riporta nel rapporto.',
            refs: ['NF-1.1.2', 'VAD-5.10']
        },
        {
            doc: 'tec1', title: 'Allievo praticante scritto a mano',
            card: [['Gara', 'Under 16 femminile'], ['Allievo allenatore praticante (AP)', 'scritto a mano sul CAMP3']],
            options: {no: 'Non va accettato: l’AP deve essere stampato sul CAMP3', ok: 'Accettato con il TEC1', ok_obs: 'Accettato, annotandolo nelle Osservazioni'},
            expected: 'no',
            solution: 'L’allievo allenatore praticante deve essere stampato sul CAMP3: se è scritto a mano non va accettato.',
            refs: ['VAD-7']
        },
        {
            doc: 'tec1', title: 'Allievo praticante in Serie B',
            card: [['Gara', 'Serie B2 femminile'], ['Allievo allenatore praticante', 'stampato sul CAMP3']],
            options: {no: 'Non è ammesso nei campionati nazionali', ok: 'Ammesso in panchina, senza poteri di conduzione', ok_first: 'Ammesso come primo allenatore'},
            expected: 'no',
            solution: 'La figura dell’allievo allenatore praticante non è ammessa nei campionati nazionali.',
            refs: ['NF-1.3.2']
        },
        {
            doc: 'tec1', title: 'Allenatore assente, assistente non abilitato',
            scene: 'Serie D: l’allenatore abilitato non c’è; in panchina c’è solo un assistente senza la qualifica.',
            options: {no_instr: 'Nessuno può dare indicazioni tecniche (solo incitare); gli arbitri lo ricordano al riconoscimento', ok: 'L’assistente fa l’allenatore', no_match: 'La gara non può iniziare'},
            expected: 'no_instr',
            solution: 'Senza un allenatore abilitato nessuno in panchina può dare indicazioni tecniche alle atlete, ma solo incitarle; gli arbitri lo ricordano al momento del riconoscimento.',
            refs: ['NF-1.9']
        },
        // ---------- DIR1 ----------
        {
            doc: 'dir1', title: 'Dirigente accompagnatore aggiunto senza DIR1',
            card: [['Dirigente accompagnatore', 'aggiunto a penna'], ['DIR1', 'non presentato']],
            options: {no: 'Non può partecipare', ok: 'Ammesso con un documento d’identità', ok_report: 'Ammesso, segnalandolo nel rapporto'},
            expected: 'no',
            solution: 'Per il dirigente accompagnatore (o addetto agli arbitri) aggiunto a mano serve il modulo DIR1, pena l’impossibilità di partecipare.',
            refs: ['VAD-5.10']
        },
        {
            doc: 'dir1', title: 'Addetto agli arbitri e segnapunti',
            scene: 'Serie D: la società indica la stessa persona come dirigente addetto agli arbitri e come segnapunti associato.',
            options: {no: 'Non è ammesso: i due ruoli non si possono cumulare', ok: 'È ammesso', ok_obs: 'È ammesso annotandolo nelle Osservazioni'},
            expected: 'no',
            solution: 'Il dirigente addetto agli arbitri non può essere anche il segnapunti associato.',
            refs: ['NF-1.10', 'VAD-5.11']
        },
        {
            doc: 'dir1', title: 'Addetto agli arbitri al riscaldamento',
            scene: 'Durante il riscaldamento ufficiale il dirigente addetto agli arbitri, iscritto al CAMP3, raccoglie i palloni in campo.',
            options: {no: 'Non può: al riscaldamento ufficiale partecipano gli iscritti al CAMP3 tranne lui', ok: 'Può, essendo iscritto al CAMP3', ok_out: 'Può, ma solo dall’esterno dell’area di gioco'},
            expected: 'no',
            solution: 'Al riscaldamento ufficiale, anche dall’esterno dell’area di gioco, partecipano solo gli iscritti nel CAMP3, eccetto il dirigente addetto agli arbitri.',
            refs: ['NF-3.3.1']
        },
        // ---------- Medico e fisioterapista ----------
        {
            doc: 'sanitari', title: 'Fisioterapista con cartellino di maggio',
            card: [['Fisioterapista', 'aggiunto a penna'], ['Cartellino', 'rilasciato il 20 maggio 2026']],
            options: {no: 'Non ammesso: serve un cartellino rilasciato dopo il 1° luglio 2026', ok: 'Ammesso', ok_report: 'Ammesso, segnalandolo nel rapporto'},
            expected: 'no',
            solution: 'Per medico e fisioterapista aggiunti a mano serve la certificazione di tesseramento, un cartellino con data di rilascio successiva al 1° luglio 2026 o la copia del modulo N per il primo tesseramento.',
            refs: ['VAD-5.10']
        },
        {
            doc: 'sanitari', title: 'Primo tesseramento con modulo N',
            card: [['Medico', 'aggiunto a penna, primo tesseramento'], ['Documento', 'copia del modulo N']],
            options: {ok: 'Ammesso', no: 'Non ammesso: serve il cartellino', ok_report: 'Ammesso solo con segnalazione nel rapporto'},
            expected: 'ok',
            solution: 'In caso di primo tesseramento è sufficiente la copia del modulo N.',
            refs: ['VAD-5.10']
        },
        // ---------- Segnapunti ----------
        {
            doc: 'segnapunti', title: 'Segnapunti con cartellino di giugno',
            card: [['Segnapunti associato', 'aggiunto a penna'], ['Cartellino personale', 'rilasciato il 15 giugno 2026']],
            options: {no: 'Non valido: serve SEG1 o un cartellino rilasciato dopo il 1° luglio 2026', ok: 'Valido', ok_report: 'Valido, segnalandolo nel rapporto'},
            expected: 'no',
            solution: 'Per il segnapunti aggiunto a mano servono il modulo SEG1 oppure il cartellino personale stampato (anche su carta semplice) con data di rilascio successiva al 1° luglio 2026.',
            refs: ['VAD-5.10']
        },
        {
            doc: 'segnapunti', title: 'Segnapunti di un’altra società',
            card: [['Segnapunti associato', 'stampato sul CAMP3 della squadra di casa'], ['Tesseramento', 'per un’altra società']],
            options: {ok: 'Regolare', no: 'Non regolare: deve essere tesserato per la squadra di casa', report: 'Si accetta segnalandolo nel rapporto'},
            expected: 'ok',
            solution: 'Il segnapunti associato può essere inserito nel CAMP3 anche se tesserato per un’altra società.',
            refs: ['NF-1.1.2']
        },
        {
            doc: 'segnapunti', title: 'Segnapunti assente',
            scene: 'Serie B2: all’orario di inizio il segnapunti associato non c’è.',
            options: {replace: 'Il 1° arbitro lo sostituisce con un’altra persona idonea, annotandolo nelle Osservazioni', wait: 'Si aspettano 30 minuti, poi la gara non si gioca', second: 'Il 2° arbitro fa subito anche il segnapunti'},
            expected: 'replace',
            solution: 'Il 1° arbitro sostituisce il segnapunti con un altro reperito sul posto (in ultima analisi anche un arbitro) o con una persona idonea anche non tesserata: in questo caso informa le squadre, che possono affiancare un loro tesserato, e annota il fatto. Solo se non trova nessuno il ruolo passa al 2° arbitro.',
            refs: ['NF-1.4.6']
        },
        // ---------- CAMPRISOC e DAE ----------
        {
            doc: 'camprisoc', title: 'Nessun maggiorenne firma il CAMPRISOC',
            card: [['CAMPRISOC', 'compilato, non firmato'], ['Squadra di casa', 'Under 16: tutti i tesserati presenti sono minorenni']],
            options: {no_match: 'La gara non può avere inizio', ok: 'Lo firma il capitano, anche minorenne', ok_report: 'Si gioca segnalandolo nel rapporto'},
            expected: 'no_match',
            solution: 'Il CAMPRISOC deve essere firmato da un atleta o tesserato maggiorenne della società ospitante iscritto nel CAMP3: in mancanza, la gara non può avere inizio. Il modulo va ritirato e allegato al rapporto di gara.',
            refs: ['VAD-4', 'VAD-13.2']
        },
        {
            doc: 'camprisoc', title: 'Defibrillatore assente al protocollo',
            scene: 'A −17′ il defibrillatore non c’è: la società dice che sta arrivando.',
            options: {partial: 'Controllo rete e sorteggio sì, ma il riscaldamento ufficiale non può iniziare', no_match: 'La gara non si gioca', play: 'Si gioca lo stesso, segnalandolo'},
            expected: 'partial',
            solution: 'Senza DAE e addetto non si può dare inizio al riscaldamento ufficiale (controllo della rete e sorteggio sì). L’inizio può essere ritardato di mezz’ora, al massimo un’ora, in base alle motivazioni; altrimenti la gara non si disputa.',
            refs: ['VAD-13', 'VAD-13.3']
        },
        {
            doc: 'camprisoc', title: 'Abilitazione BLSD «illimitata»',
            card: [['Addetto al DAE', 'dirigente della squadra di casa'], ['Abilitazione BLSD', 'rilasciata nel 2023, «scadenza illimitata»'], ['Retraining', 'mai effettuato']],
            options: {no: 'Non valida: l’abilitazione per i non sanitari dura due anni', ok: 'Valida: c’è scritto illimitata', ok_copy: 'Valida se ne presenta una fotocopia'},
            expected: 'no',
            solution: 'Il retraining ogni due anni è obbligatorio: l’abilitazione all’uso del DAE per il personale non sanitario ha durata biennale, anche se riporta «scadenza illimitata».',
            refs: ['VAD-13.2']
        },
        {
            doc: 'camprisoc', title: 'Il 2° arbitro come addetto al DAE',
            scene: 'La società propone come addetto al defibrillatore il 2° arbitro, che ha l’abilitazione BLSD.',
            options: {no: 'Non è ammesso: l’addetto non può essere un ufficiale di gara designato', ok: 'È ammesso', ok_report: 'È ammesso segnalandolo nel rapporto'},
            expected: 'no',
            solution: 'L’addetto al DAE non può essere uno degli ufficiali di gara designati per l’incontro (può essere invece l’arbitro associato).',
            refs: ['VAD-13.2']
        },
        {
            doc: 'camprisoc', title: 'Ambulanza nell’impianto',
            scene: 'Nell’impianto c’è un’ambulanza con defibrillatore e personale di servizio; la società non ha un proprio DAE.',
            options: {ok: 'L’obbligo è soddisfatto', no: 'Non basta: serve il DAE della società', report: 'Si gioca segnalandolo nel rapporto'},
            expected: 'ok',
            solution: 'La presenza di un’ambulanza con defibrillatore e del relativo personale soddisfa l’obbligo; gli operatori devono stare all’interno dell’impianto, in un posto che faciliti l’intervento.',
            refs: ['VAD-13.2']
        },
        {
            doc: 'camprisoc', title: 'L’addetto al DAE se ne va',
            scene: 'Durante il secondo set viene comunicato al 1° arbitro che l’addetto al defibrillatore ha lasciato l’impianto.',
            options: {stop30: 'Interrompe la gara: la società ha 30 minuti per trovarne un altro', go_on: 'Si continua e lo si segnala', end: 'La gara è subito chiusa'},
            expected: 'stop30',
            solution: 'Se l’addetto al DAE si allontana, l’arbitro interrompe l’incontro; la società ospitante ha in tutto 30 minuti per sostituirlo, altrimenti la gara è sospesa definitivamente e segnalata.',
            refs: ['VAD-13.3']
        },
    ],
};
