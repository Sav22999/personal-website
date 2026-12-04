/* Fischietto · Match simulation: before the match.
 *
 * Two exercises, with the contents in prematch-data.js (window.SimPrematchData):
 *  - Protocollo di gara: the official pre-match protocol, step by step on a countdown clock. Three ways to practise it:
 *    "Ripasso" (the whole timeline, with an animated clock), "Verifica" (at every step: what happens now?) and
 *    "Tempo reale" (the clock runs for real, each step pops up at its minute: to rehearse it before a match).
 *  - Controlli pre-gara: documents and field (omologa, CAMP3, CAMPRISOC, TEC1, ATL2, DIR1, scorer card...): a
 *    document is shown and the user decides whether it is in order and what to do.
 * Answers are recorded in the simulation statistics (category "pregara") through the record hook.
 */
(function () {
    'use strict';

    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    let hooks = {record: () => null, whistle: () => null, refs: {}, openModal: () => null, closeModal: () => null};
    let timer = null, tick = null;

    const shuffle = a => {
        a = a.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    };
    const D = () => window.SimPrematchData || {protocol: [], checks: [], docs: {}};

    /** "-17:00" -> seconds before the start (positive). */
    const secs = t => {
        const m = /^-?(\d+):(\d\d)$/.exec(String(t).trim());
        return m ? (+m[1]) * 60 + (+m[2]) : 0;
    };
    const tt = t => String(t).replace(/^-/, '−');
    const clock = s => (s > 0 ? '−' : '') + Math.floor(Math.abs(s) / 60) + ':' + String(Math.abs(s) % 60).padStart(2, '0');

    function refsHtml(codes) {
        if (!codes || !codes.length) return '';
        return '<div class="pm-refs">' + codes.map(code => {
            const r = hooks.refs[code];
            return '<details class="fb-ref"><summary><span class="code">' + esc(code) + '</span><span>' + esc(r ? r['ref-title'] : '') + '</span></summary>' +
                (r ? '<p>' + esc(r['ref-full-text'] || r['ref-text']) + '</p>' : '') + '</details>';
        }).join('') + '</div>';
    }

    function stop() {
        clearInterval(timer);
        clearTimeout(tick);
        timer = tick = null;
    }

    function open(title, html) {
        stop();
        $('pm-title').textContent = title;
        $('pm-body').innerHTML = html;
        $('pm-body').scrollTop = 0;
        hooks.openModal('pm-modal');
    }

    function close() {
        stop();
        hooks.closeModal('pm-modal');
    }

    // ======================================================================================
    // Protocollo di gara
    // ======================================================================================
    function openProtocol() {
        const d = D();
        open('Protocollo di gara', '<p class="modal-text">' + esc(d.protocolIntro || '') + '</p>' +
            '<div class="pm-modes">' +
            '<button class="pm-mode" data-m="review" type="button"><strong>Ripasso</strong><span>Tutta la sequenza, con l’orologio che scorre: chi fa che cosa e quando.</span></button>' +
            '<button class="pm-mode" data-m="quiz" type="button"><strong>Verifica</strong><span>A ogni minuto: che cosa succede adesso? Alla fine vedi gli errori.</span></button>' +
            '<button class="pm-mode" data-m="live" type="button"><strong>Tempo reale</strong><span>L’orologio scorre davvero: ogni passaggio compare al suo minuto, per ripeterlo prima di una gara.</span></button>' +
            '</div>' + (d.protocolNote ? '<p class="form-hint">' + esc(d.protocolNote) + '</p>' : ''));
        $('pm-body').querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => {
            if (b.dataset.m === 'review') protocolReview();
            else if (b.dataset.m === 'quiz') protocolQuiz();
            else protocolLive();
        }));
    }

    function stepHtml(st, on) {
        return '<li class="pm-step' + (on ? ' on' : '') + '"><span class="pm-time">' + esc(st.pre ? 'prima' : tt(st.t)) + '</span><div><strong>' + esc(st.who) + '</strong> ' + esc(st.action) +
            (st.signal ? '<small class="pm-sig">' + esc(st.signal) + '</small>' : '') + (st.note ? '<small>' + esc(st.note) + '</small>' : '') + '</div></li>';
    }

    function protocolReview() {
        const P = D().protocol;
        open('Protocollo di gara · Ripasso', '<div class="pm-clock" id="pm-clock">' + esc(P[0] ? (P[0].pre ? P[0].when || 'Prima del protocollo' : tt(P[0].t)) : '') + '</div>' +
            '<ol class="pm-steps" id="pm-steps">' + P.map((s, i) => stepHtml(s, i === 0)).join('') + '</ol>' +
            '<div class="pm-actions"><button class="btn btn-ghost btn-sm" id="pm-back" type="button">‹ Indietro</button>' +
            '<button class="btn btn-ghost btn-sm" id="pm-prev" type="button">‹ Passaggio precedente</button>' +
            '<button class="btn btn-primary btn-sm" id="pm-next" type="button">Passaggio successivo ›</button></div>' +
            refsHtml(D().protocolRefs));
        let i = 0;
        const show = k => {
            i = Math.max(0, Math.min(P.length - 1, k));
            $('pm-clock').textContent = P[i].pre ? P[i].when || 'Prima del protocollo' : tt(P[i].t);
            $('pm-steps').querySelectorAll('.pm-step').forEach((li, j) => li.classList.toggle('on', j === i));
            const on = $('pm-steps').children[i];
            if (on) on.scrollIntoView({block: 'nearest'});
            if (P[i].whistle) hooks.whistle();
        };
        $('pm-prev').addEventListener('click', () => show(i - 1));
        $('pm-next').addEventListener('click', () => show(i + 1));
        $('pm-back').addEventListener('click', openProtocol);
    }

    /** At every step: the right action among three wrong ones (actions of other steps). */
    function protocolQuiz() {
        const P = D().protocol.filter(s => !s.noQuiz);
        let i = 0, ok = 0;
        const wrong = [];
        const ask = () => {
            if (i >= P.length) return done();
            const st = P[i];
            // Distractors: never another step before the protocol when this is one of them (they have no exact minute)
            const others = shuffle(D().protocol.filter(s => s !== st && s.action !== st.action && !(st.pre && s.pre))).slice(0, 3);
            const opts = shuffle([st].concat(others));
            open('Protocollo di gara · Verifica', '<div class="pm-clock">' + esc(st.pre ? st.when || 'Prima del protocollo' : tt(st.t)) + '</div><p class="pm-q">' + esc(st.ask || 'Che cosa succede adesso?') +
                '</p><div class="dec-grid pm-opts">' + opts.map((o, k) => '<button class="dec-btn" data-k="' + k + '" type="button">' + esc(o.who + ': ' + o.action) + '</button>').join('') +
                '</div><p class="form-hint">Passaggio ' + (i + 1) + ' di ' + P.length + '</p>');
            $('pm-body').querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => {
                const pickd = opts[+b.dataset.k];
                const right = pickd === st;
                if (right) ok++; else wrong.push({st, pickd});
                hooks.record(st.sit || 'pre_protocol', right);
                if (st.whistle && right) hooks.whistle();
                $('pm-body').querySelectorAll('[data-k]').forEach(x => {
                    x.disabled = true;
                    const o = opts[+x.dataset.k];
                    if (o === st) x.classList.add('right');
                    else if (x === b) x.classList.add('wrong');
                });
                const fb = document.createElement('div');
                fb.className = 'pm-fb ' + (right ? 'ok' : 'ko');
                fb.innerHTML = '<strong>' + (right ? 'Giusto' : 'Non è questo il passaggio') + '</strong> ' + esc(st.who + ': ' + st.action) +
                    (st.signal ? ' <small class="pm-sig">' + esc(st.signal) + '</small>' : '') + (st.note ? '<small>' + esc(st.note) + '</small>' : '') + refsHtml(st.refs) +
                    '<div class="pm-actions"><button class="btn btn-primary btn-sm" id="pm-go" type="button">' + (i + 1 < P.length ? 'Avanti ›' : 'Risultato') + '</button></div>';
                $('pm-body').appendChild(fb);
                $('pm-go').addEventListener('click', () => {
                    i++;
                    ask();
                });
            }));
        };
        const done = () => {
            open('Protocollo di gara · Risultato', '<p class="pm-score">' + ok + ' su ' + P.length + '</p>' +
                (wrong.length ? '<h4>Da ripassare</h4><ol class="pm-steps">' + wrong.map(w => stepHtml(w.st, false)).join('') + '</ol>' : '<p>Protocollo perfetto.</p>') +
                '<div class="pm-actions"><button class="btn btn-ghost btn-sm" id="pm-back" type="button">‹ Esercizi</button><button class="btn btn-primary btn-sm" id="pm-again" type="button">Ripeti la verifica</button></div>');
            $('pm-back').addEventListener('click', openProtocol);
            $('pm-again').addEventListener('click', protocolQuiz);
        };
        ask();
    }

    /** The clock runs in real time from the first step to the start of the match (it can be sped up). */
    function protocolLive() {
        // From the official start of the protocol (the steps before it have no fixed minute)
        const P = D().protocol.filter(s => !s.pre);
        const start = P.length ? secs(P[0].t) : 0;
        open('Protocollo di gara · Tempo reale', '<div class="pm-clock big" id="pm-clock">' + clock(start) + '</div>' +
            '<div class="pm-now" id="pm-now"></div>' +
            '<div class="pm-actions"><button class="btn btn-ghost btn-sm" id="pm-back" type="button">‹ Esercizi</button>' +
            '<div class="segmented" id="pm-speed"><button class="active" data-v="1" type="button">Tempo reale</button><button data-v="10" type="button">×10</button><button data-v="60" type="button">×60</button></div>' +
            '<button class="btn btn-ghost btn-sm" id="pm-pause" type="button">❚❚ Pausa</button></div>' +
            '<ol class="pm-steps" id="pm-steps">' + P.map(s => stepHtml(s, false)).join('') + '</ol>');
        let left = start, speed = 1, paused = false, last = Date.now(), shown = -1;
        const upd = () => {
            const now = Date.now(), dt = (now - last) / 1000;
            last = now;
            if (!paused) left = Math.max(0, left - dt * speed);
            $('pm-clock').textContent = clock(Math.ceil(left));
            // The current step: the last one whose time has come
            let k = -1;
            P.forEach((s, j) => {
                if (secs(s.t) >= left - 0.001) k = j;
            });
            if (k !== shown && k >= 0) {
                shown = k;
                const st = P[k];
                $('pm-now').innerHTML = '<span class="pm-time">' + esc(tt(st.t)) + '</span><div><strong>' + esc(st.who) + '</strong> ' + esc(st.action) +
                    (st.signal ? '<small class="pm-sig">' + esc(st.signal) + '</small>' : '') + '</div>';
                $('pm-steps').querySelectorAll('.pm-step').forEach((li, j) => li.classList.toggle('on', j === k));
                if (st.whistle) hooks.whistle();
            }
            if (left <= 0) {
                stop();
                $('pm-now').innerHTML += '<p class="pm-fb ok"><strong>Si comincia!</strong> Protocollo completato.</p>';
            }
        };
        timer = setInterval(upd, 250);
        upd();
        $('pm-speed').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
            speed = +b.dataset.v;
            $('pm-speed').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
        }));
        $('pm-pause').addEventListener('click', e => {
            paused = !paused;
            last = Date.now();
            e.currentTarget.textContent = paused ? '▶ Riprendi' : '❚❚ Pausa';
        });
        $('pm-back').addEventListener('click', openProtocol);
    }

    // ======================================================================================
    // Controlli pre-gara (documents and field)
    // ======================================================================================
    function openChecks() {
        const d = D();
        const docs = d.docs || {};
        const counts = {};
        (d.checks || []).forEach(c => {
            counts[c.doc] = (counts[c.doc] || 0) + 1;
        });
        open('Controlli pre-gara', '<p class="modal-text">' + esc(d.checksIntro || '') + '</p>' +
            '<div class="pm-modes">' +
            '<button class="pm-mode" data-doc="*" type="button"><strong>Tutti i controlli</strong><span>Casi misti, in ordine casuale.</span></button>' +
            Object.keys(docs).filter(k => counts[k]).map(k => '<button class="pm-mode" data-doc="' + esc(k) + '" type="button"><strong>' + esc(docs[k].name) + '</strong><span>' + esc(docs[k].what) + ' · ' + counts[k] + ' casi</span></button>').join('') +
            '</div>');
        $('pm-body').querySelectorAll('[data-doc]').forEach(b => b.addEventListener('click', () => checksRun(b.dataset.doc)));
    }

    /** A document drawn as a simple form: title, rows of label / value, an optional highlighted row. */
    function docHtml(c) {
        const doc = (D().docs || {})[c.doc] || {name: c.doc};
        const rows = c.card || [];
        return '<div class="pm-doc"><div class="pm-doc-head"><strong>' + esc(doc.name) + '</strong>' + (doc.full ? '<span>' + esc(doc.full) + '</span>' : '') + '</div>' +
            (rows.length ? '<table>' + rows.map(r => '<tr' + (r.mark ? ' class="mark"' : '') + '><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>').join('') + '</table>' : '') +
            (c.scene ? '<p class="pm-scene">' + esc(c.scene) + '</p>' : '') + '</div>';
    }

    function checksRun(filter) {
        const all = (D().checks || []).filter(c => filter === '*' || c.doc === filter);
        const list = shuffle(all).slice(0, filter === '*' ? 12 : all.length);
        let i = 0, ok = 0;
        const wrong = [];
        const ask = () => {
            if (i >= list.length) return done();
            const c = list[i];
            const keys = Object.keys(c.options);
            open('Controlli pre-gara · ' + ((D().docs || {})[c.doc] || {name: c.doc}).name, docHtml(c) +
                '<p class="pm-q">' + esc(c.question || 'È tutto regolare? Che cosa fai?') + '</p><div class="dec-grid pm-opts">' +
                shuffle(keys).map(k => '<button class="dec-btn" data-k="' + esc(k) + '" type="button">' + esc(c.options[k]) + '</button>').join('') +
                '</div><p class="form-hint">Caso ' + (i + 1) + ' di ' + list.length + '</p>');
            $('pm-body').querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => {
                const right = b.dataset.k === c.expected;
                if (right) ok++; else wrong.push(c);
                hooks.record(c.sit || 'pre_' + c.doc, right);
                $('pm-body').querySelectorAll('[data-k]').forEach(x => {
                    x.disabled = true;
                    if (x.dataset.k === c.expected) x.classList.add('right');
                    else if (x === b) x.classList.add('wrong');
                });
                const fb = document.createElement('div');
                fb.className = 'pm-fb ' + (right ? 'ok' : 'ko');
                fb.innerHTML = '<strong>' + (right ? 'Giusto' : 'Da rivedere') + '</strong> ' + esc(c.solution) + refsHtml(c.refs) +
                    '<div class="pm-actions"><button class="btn btn-primary btn-sm" id="pm-go" type="button">' + (i + 1 < list.length ? 'Avanti ›' : 'Risultato') + '</button></div>';
                $('pm-body').appendChild(fb);
                fb.scrollIntoView({block: 'nearest'});
                $('pm-go').addEventListener('click', () => {
                    i++;
                    ask();
                });
            }));
        };
        const done = () => {
            open('Controlli pre-gara · Risultato', '<p class="pm-score">' + ok + ' su ' + list.length + '</p>' +
                (wrong.length ? '<h4>Da ripassare</h4><ul class="pm-wrong">' + wrong.map(c => '<li><strong>' + esc(c.title) + '</strong> ' + esc(c.solution) + '</li>').join('') + '</ul>' : '<p>Tutti i controlli corretti.</p>') +
                '<div class="pm-actions"><button class="btn btn-ghost btn-sm" id="pm-back" type="button">‹ Controlli</button><button class="btn btn-primary btn-sm" id="pm-again" type="button">Altri casi</button></div>');
            $('pm-back').addEventListener('click', openChecks);
            $('pm-again').addEventListener('click', () => checksRun(filter));
        };
        ask();
    }

    function init(h) {
        hooks = Object.assign(hooks, h || {});
        $('pm-close').addEventListener('click', close);
        $('pm-modal').addEventListener('click', e => {
            if (e.target === $('pm-modal')) close();
        });
        // The exercises count in the statistics as situations of the category "pregara"
        const S = window.SimSituations && window.SimSituations.S, data = D();
        if (S) {
            (data.protocol || []).forEach(st => {
                const id = st.sit || 'pre_protocol';
                if (!S[id]) S[id] = {title: 'Protocollo di gara', cat: 'pregara', help: '', solution: '', refs: data.protocolRefs || []};
            });
            (data.checks || []).forEach(c => {
                const id = c.sit || 'pre_' + c.doc;
                if (!S[id]) S[id] = {title: ((data.docs || {})[c.doc] || {name: c.doc}).name, cat: 'pregara', help: '', solution: '', refs: c.refs || []};
            });
        }
        if (window.SimSituations && window.SimSituations.CATS) window.SimSituations.CATS.pregara = 'Prima della gara';
    }

    window.SimPrematch = {init, openProtocol, openChecks, close, isOpen: () => !$('pm-modal').hidden};
})();
