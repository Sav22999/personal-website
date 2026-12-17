<?php
$current_page = 'logos';
$title = 'Name and logo';
$description = 'How to use the name and logo of Saverio Morelli: what you can do without asking, what you cannot, how to write “Developed by Saverio Morelli”, and the files to download. In Italian and English.';
$canonical = '/logos/';
$root = dirname(__DIR__);

/* the rules, in the two languages; the brand sheet below them is images/brand/sheet-<lang>.html */
$texts = [
    'it' => [
        'label' => 'Italiano',
        'h1' => 'Uso del nome e del logo',
        'updated' => 'Ultimo aggiornamento: 10 dicembre 2026',
        'lede' => 'Il nome e il logo di Saverio Morelli (la «S» su un quadrato ruotato e la scritta «Saverio Morelli») identificano questo sito e chi lo cura. Ogni progetto ha il suo nome e il suo logo, con le sue regole, nella sua pagina dei loghi. Queste regole dicono come puoi usare il nome e il logo di Saverio Morelli.',
        'rules' => [
            ['Puoi, senza chiedere', [
                'Usarli per parlare di Saverio Morelli o dei suoi progetti: articoli, recensioni, guide, video, presentazioni, lezioni ed elenchi.',
                'Usarli per portare a questo sito o a un suo progetto.',
                'Usarli per dire che un progetto è di Saverio Morelli, con il nome o con il logo così com’è.',
                'Usare il logo così com’è, scaricandolo da questa pagina.',
            ]],
            ['Non puoi', [
                'Modificare il logo: colori, proporzioni, rotazione, ritagli, ombre o altri effetti, parti aggiunte o tolte.',
                'Usare il nome o il logo, o uno simile che possa confondere, per un tuo prodotto, servizio, account, app o dominio.',
                'Far credere che Saverio Morelli ti sostenga, ti approvi o collabori con te, se non è così.',
                'Usarli su oggetti da vendere (magliette, adesivi, gadget) o nella pubblicità, senza un permesso scritto.',
                'Usarli in contenuti illeciti, ingannevoli o offensivi.',
            ]],
            ['Altri usi', [
                'Per tutto ciò che queste regole non prevedono, scrivi prima dal <a href="/contact-me/">modulo di contatto</a>. Il permesso di usare il nome e il logo può essere revocato a chi non rispetta queste regole.',
            ]],
        ],
        'files' => ['I file pronti', 'In colonna', 'Le parole sopra il nome: per un piè di pagina, una schermata «Informazioni», un menu laterale.', 'In riga', 'Le parole a sinistra del nome, sulla stessa riga: per una barra o una riga bassa.', 'Sfondi chiari', 'Sfondi scuri', 'Italiano', 'English'],
        'credit' => ['«Sviluppato da Saverio Morelli»', 'Il caso più comune: dire chi ha fatto un’app, un sito o un progetto, nelle app e nei siti di Saverio Morelli e in quelli fatti per altri.', [
            ['Come si scrive', [
                'In italiano «Sviluppato da Saverio Morelli», in inglese «Developed by Saverio Morelli»: il nome per intero, con le due iniziali maiuscole, mai abbreviato («S. Morelli», «SM») né cambiato.',
                'Come testo normale, nel carattere della pagina o dell’app, di solito piccolo e in un colore tenue: nei piedi di pagina, nelle schermate «Informazioni», nei crediti, in fondo a un menu laterale.',
                'Se porta da qualche parte, il link va a <a href="https://www.saveriomorelli.com/">saveriomorelli.com</a> o alla pagina del progetto su questo sito.',
            ]],
            ['Con un logo', [
                'Se c’è posto per un logo, usa i file pronti qui sotto: «Sviluppato da» con il nome, senza l’icona, come nei progetti; in colonna o in riga, per sfondi chiari o scuri, in italiano o in inglese. Hanno già lo spazio libero giusto e le parole nel carattere del sito (Inter).',
                'Senza quei file, «Sviluppato da» resta testo e il nome diventa il file del solo nome: mai il nome riscritto a mano.',
                'Le misure minime e lo spazio libero indicati sotto valgono anche qui (il nome almeno 12 px di altezza; metà della sua altezza libera su ogni lato): il testo «Sviluppato da» sta fuori da quello spazio, sopra o a sinistra del nome.',
                'Accanto si può mettere il logo del progetto o della famiglia di progetti (per esempio Illerom): ogni logo con il suo spazio libero e le sue regole, separati, mai uniti in un logo nuovo.',
                'Testo alternativo: «Sviluppato da Saverio Morelli» sui file qui sotto, «Saverio Morelli» sul solo nome; se il nome è già scritto come testo, il logo accanto è decorativo (alt="").',
            ]],
            ['Non così', [
                'Non dentro il logo di un progetto né sopra un’icona: il credito sta accanto, con il suo spazio.',
                'Non modificare i file qui sotto: niente parole diverse, colori, proporzioni o parti spostate.',
                'Non per lavori che Saverio Morelli non ha sviluppato, né per far credere che sostenga un prodotto di altri: per una libreria usata, scrivi il suo nome e la sua licenza, non «Sviluppato da».',
                'Non con parole che cambiano il senso («in collaborazione con», «certificato da», «partner») se non è vero.',
            ]],
        ]],
    ],
    'en' => [
        'label' => 'English',
        'h1' => 'Using the name and logo',
        'updated' => 'Last updated: 10 December 2026',
        'lede' => 'The name and logo of Saverio Morelli (the “S” on a turned square and the words “Saverio Morelli”) identify this site and the person behind it. Each project has its own name and logo, with its own rules, on its own logos page. These rules say how you can use the name and logo of Saverio Morelli.',
        'rules' => [
            ['You can, without asking', [
                'Use them to talk about Saverio Morelli or the projects on this site: articles, reviews, guides, videos, presentations, lessons and lists.',
                'Use them to lead people to this site or one of its projects.',
                'Use them to say that a project is by Saverio Morelli, with the name or with the logo as it is.',
                'Use the logo as it is, downloading it from this page.',
            ]],
            ['You cannot', [
                'Change the logo: colours, proportions, rotation, cropping, shadows or other effects, parts added or removed.',
                'Use the name or the logo, or a confusingly similar one, for your own product, service, account, app or domain.',
                'Suggest that Saverio Morelli supports, endorses or works with you, when that is not so.',
                'Use them on goods for sale (T-shirts, stickers, gadgets) or in advertising without written permission.',
                'Use them in unlawful, misleading or offensive content.',
            ]],
            ['Other uses', [
                'For anything these rules do not cover, write first from the <a href="/contact-me/">contact form</a>. Permission to use the name and logo can be withdrawn from anyone who does not follow these rules.',
            ]],
        ],
        'files' => ['The ready files', 'Stacked', 'The words above the name: for a footer, an “About” screen, a side menu.', 'In a row', 'The words to the left of the name, on the same line: for a bar or a low row.', 'Light backgrounds', 'Dark backgrounds', 'Italiano', 'English'],
        'credit' => ['“Developed by Saverio Morelli”', 'The most common case: saying who made an app, a site or a project, in the apps and sites of Saverio Morelli and in those made for others.', [
            ['How to write it', [
                'In English “Developed by Saverio Morelli”, in Italian “Sviluppato da Saverio Morelli”: the full name, with both capitals, never shortened (“S. Morelli”, “SM”) or changed.',
                'As plain text, in the typeface of the page or app, usually small and in a soft colour: in footers, “About” screens, credits, at the bottom of a side menu.',
                'If it leads somewhere, the link goes to <a href="https://www.saveriomorelli.com/">saveriomorelli.com</a> or to the page of the project on this site.',
            ]],
            ['With a logo', [
                'When there is room for a logo, use the ready files below: “Developed by” with the name, without the icon, as in the projects; stacked or in a row, for light or dark backgrounds, in English or Italian. They already have the right free space and the words in the typeface of the site (Inter).',
                'Without those files, “Developed by” stays text and the name becomes the file of the name alone: never the name typed by hand.',
                'The minimum sizes and the free space given below apply here too (the name at least 12 px tall; half its height free on every side): the words “Developed by” stay outside that space, above or to the left of the name.',
                'The logo of the project or of the family of projects (for example Illerom) can stand next to it: each logo with its own free space and rules, apart, never joined into a new logo.',
                'Alternative text: “Developed by Saverio Morelli” on the files below, “Saverio Morelli” on the name alone; if the name is already written as text, the logo next to it is decorative (alt="").',
            ]],
            ['Not like this', [
                'Not inside the logo of a project or over an icon: the credit stands next to it, with its own space.',
                'Do not change the files below: no other words, colours, proportions or parts moved around.',
                'Not for work Saverio Morelli did not develop, nor to suggest he endorses someone else’s product: for a library you use, write its name and licence, not “Developed by”.',
                'Not with words that change the meaning (“in partnership with”, “certified by”, “partner”) when that is not true.',
            ]],
        ]],
    ],
];
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include_once($root . '/include/head.php'); ?>
    <style>
        .logos-page { max-width: 46rem; margin: 0 auto; padding: 0 1.25rem 4rem; line-height: 1.65; }
        .logos-page h2 { margin: 2rem 0 .5rem; font-size: 1.15rem; }
        .logos-page h3 { margin: 1.4rem 0 .4rem; font-size: 1rem; }
        .logos-page ul:not([class]) { padding-left: 1.2rem; }
        .logos-page li { margin: .3rem 0; }
        .logos-page .muted { color: var(--text-muted); }
        .lang-tabs { display: flex; gap: 4px; margin: 0 0 1.5rem; border-bottom: 1px solid rgba(255, 255, 255, .12); }
        .lang-tabs button { padding: .55rem 1rem; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; background: none; color: var(--text-secondary); font: inherit; font-weight: 500; cursor: pointer; }
        .lang-tabs button:hover { color: var(--text); }
        .lang-tabs button[aria-selected="true"] { color: var(--accent); border-bottom-color: var(--accent); }
        .lang-tabs button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 4px; }
        .lang-tabs[hidden] { display: none; }
        .lang-panel + .lang-panel { margin-top: 3.5rem; }
        .js .lang-panel + .lang-panel { margin-top: 0; }
    </style>
</head>
<body>

<?php include_once($root . '/include/nav.php'); ?>

<section class="page-header">
    <p class="section-label">Logo</p>
    <h1 id="logos-h1"><?= $texts['en']['h1'] ?></h1>
</section>

<main class="logos-page">
    <div class="lang-tabs" role="tablist" aria-label="Language / Lingua" hidden>
        <?php foreach ($texts as $l => $x): ?>
            <button type="button" role="tab" id="tab-<?= $l ?>" aria-controls="panel-<?= $l ?>" aria-selected="false" tabindex="-1" data-lang="<?= $l ?>" data-h1="<?= htmlspecialchars($x['h1']) ?>"><?= $x['label'] ?></button>
        <?php endforeach; ?>
    </div>

    <?php foreach ($texts as $l => $x): ?>
        <section class="lang-panel" id="panel-<?= $l ?>" role="tabpanel" aria-labelledby="tab-<?= $l ?>" lang="<?= $l ?>">
            <p class="muted"><?= $x['updated'] ?></p>
            <p><?= $x['lede'] ?></p>
            <?php foreach ($x['rules'] as [$h, $items]): ?>
                <h2><?= $h ?></h2>
                <ul>
                    <?php foreach ($items as $item): ?>
                        <li><?= $item ?></li>
                    <?php endforeach; ?>
                </ul>
            <?php endforeach; ?>
            <?php [$ch, $cl, $cparts] = $x['credit']; /* the usual credit line: how to write it, with a logo, what not to do */ ?>
            <h2 id="credit-<?= $l ?>"><?= $ch ?></h2>
            <p><?= $cl ?></p>
            <?php foreach ($cparts as [$h, $items]): ?>
                <h3><?= $h ?></h3>
                <ul>
                    <?php foreach ($items as $item): ?>
                        <li><?= $item ?></li>
                    <?php endforeach; ?>
                </ul>
            <?php endforeach; ?>
            <?php
            /* the ready files of the credit: stacked and in a row, light and dark, in the language of the panel and the other one */
            [$fh, $fstack, $fstack_t, $frow, $frow_t, $flight, $fdark] = $x['files'];
            $alt = ['it' => 'Sviluppato da Saverio Morelli', 'en' => 'Developed by Saverio Morelli'];
            /* the version in the address: browsers keep images for up to a year */
            $src = fn ($f) => '/images/brand/' . $f . '?v=' . filemtime($root . '/images/brand/' . $f);
            $dl = fn ($f) => '<a href="' . $src("$f.svg") . '" download="' . $f . '.svg">SVG</a> <a href="' . $src("$f.png") . '" download="' . $f . '.png">PNG</a>';
            ?>
            <div class="bk bk-credit">
                <h3><?= $fh ?></h3>
                <div class="bk-versions">
                    <?php foreach ([['credit', $fstack, $fstack_t], ['credit-row', $frow, $frow_t]] as [$kind, $kh, $kt]): ?>
                        <section class="bk-version bk-v-<?= $kind ?>">
                            <h4 class="bk-vh"><?= $kh ?></h4>
                            <p><?= $kt ?></p>
                            <?php foreach ([$l, $l === 'it' ? 'en' : 'it'] as $fl): ?>
                                <div class="bk-pair">
                                    <?php foreach (['' => [$flight, 'bk-light'], '-dark' => [$fdark, 'bk-dark']] as $suffix => [$bg, $cls]): $f = "saveriomorelli-$kind-$fl$suffix"; ?>
                                        <figure class="bk-tile <?= $cls ?>"><img src="<?= $src("$f.svg") ?>" alt="<?= $alt[$fl] ?>"><figcaption><?= $bg ?> · <span lang="<?= $fl ?>"><?= $fl === 'it' ? 'Italiano' : 'English' ?></span> · <?= $dl($f) ?></figcaption></figure>
                                    <?php endforeach; ?>
                                </div>
                            <?php endforeach; ?>
                        </section>
                    <?php endforeach; ?>
                </div>
            </div>
            <?php readfile($root . "/images/brand/sheet-$l.html"); ?>
        </section>
    <?php endforeach; ?>
</main>

<script>
    /* the two languages as tabs: #it or #en opens one, otherwise the language of the browser */
    (() => {
        const bar = document.querySelector('.lang-tabs');
        const tabs = [...bar.querySelectorAll('[role="tab"]')];
        const h1 = document.getElementById('logos-h1');
        document.documentElement.classList.add('js');
        bar.hidden = false;
        const show = (lang, focus) => {
            tabs.forEach((t) => {
                const on = t.dataset.lang === lang;
                t.setAttribute('aria-selected', on);
                t.tabIndex = on ? 0 : -1;
                document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
                if (on) {
                    h1.textContent = t.dataset.h1;
                    if (focus) t.focus();
                }
            });
            document.documentElement.lang = lang;
        };
        tabs.forEach((t, i) => {
            t.addEventListener('click', () => {
                show(t.dataset.lang);
                history.replaceState(null, '', '#' + t.dataset.lang);
            });
            t.addEventListener('keydown', (e) => {
                const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
                if (!k) return;
                const n = tabs[(i + k + tabs.length) % tabs.length];
                show(n.dataset.lang, true);
                history.replaceState(null, '', '#' + n.dataset.lang);
            });
        });
        const hash = location.hash.slice(1);
        show(hash === 'it' || hash === 'en' ? hash : (navigator.language || '').toLowerCase().startsWith('it') ? 'it' : 'en');
    })();
</script>

<?php include_once($root . '/include/footer.php'); ?>
</body>
</html>
