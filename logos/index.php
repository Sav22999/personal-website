<?php
$current_page = 'logos';
$title = 'Name and logo';
$description = 'How to use the name and logo of Saverio Morelli: what you can do without asking, what you cannot, and the files to download. In Italian and English.';
$canonical = '/logos/';
$root = dirname(__DIR__);

/* the rules, in the two languages; the brand sheet below them is images/brand/sheet-<lang>.html */
$texts = [
    'it' => [
        'label' => 'Italiano',
        'h1' => 'Uso del nome e del logo',
        'updated' => 'Ultimo aggiornamento: 6 dicembre 2026',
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
    ],
    'en' => [
        'label' => 'English',
        'h1' => 'Using the name and logo',
        'updated' => 'Last updated: 6 December 2026',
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
