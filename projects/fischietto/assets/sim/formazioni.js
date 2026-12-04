/* Fischietto · Match simulation: formations and back-row players.
 *
 * Two exercises to learn to know at every moment who is a front-row and who a back-row player, while the teams rotate
 * and switch places after the service, and so to recognise the back-row attack fault:
 *  - "Impara passo passo" (learning): short lessons, each one a trick explained and then tried at once on a court.
 *  - "Allenamento rilevazione formazione" (training): a team at the service (only the numbers on court), then the
 *    players switch to their playing positions and someone attacks: is he a back-row player? Is it a fault?
 *    Afterwards the reasoning is laid out step by step with the same tricks.
 * The court is drawn as an SVG seen from the team's own half, net at the top (positions IV III II / V VI I).
 * Answers are recorded in the simulation statistics (category "formazioni") through the record hook.
 */
(function () {
    'use strict';

    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    let hooks = {record: () => null, whistle: () => null, refs: {}, openModal: () => null, closeModal: () => null};
    let timer = null;

    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    const pick = a => a[Math.floor(Math.random() * a.length)];
    const shuffle = a => {
        a = a.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    };

    const ROMAN = {1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V', 6: 'VI'};
    const DIAG = {1: 4, 2: 5, 3: 6, 4: 1, 5: 2, 6: 3};
    const isFront = p => p >= 2 && p <= 4;
    /** Italian role names and letters (as in the «Schema» of the match): P palleggiatore, O opposto, S schiacciatore, C centrale, L Libero. */
    const ROLE = {S: 'palleggiatore', O: 'opposto', OH: 'schiacciatore', M: 'centrale', L: 'Libero'};
    const LETTER = {S: 'P', O: 'O', OH: 'S', M: 'C', L: 'L'};
    /** Rotation order of a 5-1 system from the setter: setter, outside hitter, middle, opposite, outside hitter, middle. */
    const RING = ['S', 'OH1', 'M1', 'O', 'OH2', 'M2'];
    const roleOf = id => id.replace(/\d$/, '');
    /** The team of the lessons: always the same numbers, so the examples can be compared. */
    const LESSON_NUMS = {S: 7, OH1: 10, M1: 3, O: 11, OH2: 5, M2: 9, L: 6};
    const TEAM_COLOR = '#2f6fd0';

    // ======================================================================================
    // Team model
    // ======================================================================================
    /**
     * A team in a rotation: setterPos is the position (1-6) of the setter (rotation P1-P6). Players in rotation order:
     * position p holds RING[(p - setterPos) mod 6]. The Libero replaces the back-row middle blocker, unless that one is
     * at the service (the Libero cannot serve).
     */
    function makeTeam(setterPos, opt) {
        opt = opt || {};
        const nums = opt.nums || LESSON_NUMS;
        const serving = !!opt.serving;
        const players = [];
        for (let p = 1; p <= 6; p++) {
            const id = RING[(p - setterPos + 6) % 6];
            players.push({id, role: roleOf(id), num: nums[id], orig: nums[id], pos: p, front: isFront(p), lib: false, forNum: null});
        }
        let liberoFor = null;
        if (opt.libero !== false) {
            const m = players.find(x => x.role === 'M' && !x.front);
            if (m && !(serving && m.pos === 1)) {
                liberoFor = m.num;
                m.forNum = m.num;
                m.num = nums.L;
                m.lib = true;
                m.role = 'L';
            }
        }
        return {setterPos, serving, players, liberoNum: nums.L, liberoFor, nums};
    }

    const byPos = (T, p) => T.players.find(x => x.pos === p);
    const byId = (T, id) => T.players.find(x => x.id === id);
    const setterOf = T => byId(T, 'S');
    const nList = a => a.map(x => 'n.&nbsp;' + x.num).join(', ').replace(/, ([^,]*)$/, ' e $1');

    /** Where each player stands at the service: the centre of his zone (the server behind the end line). */
    const ZONE = {1: [7.5, 6.2], 2: [7.5, 1.6], 3: [4.5, 1.6], 4: [1.5, 1.6], 5: [1.5, 6.2], 6: [4.5, 6.2]};

    /**
     * Where each player stands at the service. The receiving team must be in its rotation order (each in his zone);
     * the serving team may stand anywhere on its court (Rule 7.4, experimental rule 2026/27): here it is already
     * close to its playing positions, with the setter at the net even when he is a back-row player.
     */
    function servePoint(T, x) {
        if (!T.serving) return ZONE[x.pos];
        if (x.pos === 1) return [7.5, 9.85];
        const r = x.role;
        if (r === 'S') return x.front ? [6.5, 0.9] : [6.1, 2.3];
        if (r === 'OH') return x.front ? [1.3, 1.0] : [4.5, 6.6];
        if (r === 'O') return x.front ? [7.8, 1.0] : [7.7, 6.3];
        return x.front ? [4.3, 0.9] : [1.7, 6.4];
    }

    /** The order of service (rotation order) from the server: pos I, II ... VI, with the numbers of the line-up. */
    const serveOrder = T => [1, 2, 3, 4, 5, 6].map(p => byPos(T, p).orig);

    /** Where a player is in the rotation, said as a referee says it for that team. */
    const whereTxt = (T, x) => T.serving ? 'nell’ordine di rotazione è in posizione ' + ROMAN[x.pos] : 'al servizio era in zona ' + ROMAN[x.pos];

    /** Where each player goes after the service, when the team attacks: by role, no longer by zone (the switch). */
    function playPoint(T, x) {
        const r = x.role;
        if (r === 'S') return [6.6, 0.9];
        if (r === 'OH') return x.front ? [0.9, 3.7] : [4.5, 6.9];
        if (r === 'O') return x.front ? [8.2, 3.7] : [7.9, 6.8];
        // Middle blocker in the front row, or the back-row middle / Libero defending on the left
        return x.front ? [3.4, 2.6] : [1.6, 6.8];
    }

    // ======================================================================================
    // Drawing: the court from the team's own half (net at the top) and the side view of an attack
    // ======================================================================================
    const U = 36; // pixels per metre

    /**
     * cfg: {team, phase: 'serve'|'play', roles: 'all'|'known'|'none', known: [num], roman, zones, hl: [num],
     *       tap: true, at: {num: [x, y]} (positions overriding the phase), mark: [x, y] (take-off point)}
     */
    function courtSvg(cfg) {
        const T = cfg.team;
        const W = 9 * U;
        let s = '<svg class="fz-court" viewBox="-22 -34 ' + (W + 44) + ' ' + (W + 34 + 58) + '" role="img" aria-label="Campo della squadra, rete in alto">';
        s += '<rect class="fz-floor" x="0" y="0" width="' + W + '" height="' + W + '"/>';
        s += '<rect class="fz-front" x="0" y="0" width="' + W + '" height="' + 3 * U + '"/>';
        if (cfg.zones && !T.serving) {
            s += '<path class="fz-zl" d="M' + 3 * U + ' 0V' + W + 'M' + 6 * U + ' 0V' + W + 'M0 ' + 6 * U + 'H' + W + '"/>';
        }
        s += '<line class="fz-line" x1="0" y1="' + 3 * U + '" x2="' + W + '" y2="' + 3 * U + '"/>';
        s += '<text class="fz-lbl" x="' + (W - 4) + '" y="' + (3 * U + 14) + '" text-anchor="end">linea d’attacco (3 m)</text>';
        s += '<rect class="fz-border" x="0" y="0" width="' + W + '" height="' + W + '"/>';
        s += '<rect class="fz-net" x="-14" y="-7" width="' + (W + 28) + '" height="7" rx="2"/>';
        s += '<text class="fz-lbl fz-netl" x="' + W / 2 + '" y="-14" text-anchor="middle">RETE</text>';
        s += '<text class="fz-lbl" x="6" y="' + (W - 6) + '">zona di difesa</text>';
        s += '<text class="fz-lbl" x="6" y="14">zona d’attacco</text>';
        if (cfg.roman && !T.serving) {
            [1, 2, 3, 4, 5, 6].forEach(p => {
                const z = ZONE[p];
                s += '<text class="fz-roman" x="' + (z[0] * U + 1.25 * U) + '" y="' + (z[1] * U + (isFront(p) ? 1.15 : -1.2) * U) + '" text-anchor="end">' + ROMAN[p] + '</text>';
            });
        }
        if (cfg.mark) {
            const mx = cfg.mark[0] * U, my = cfg.mark[1] * U;
            s += '<g class="fz-mark"><circle cx="' + mx + '" cy="' + my + '" r="21"/><path d="M' + (mx - 6) + ' ' + (my - 6) + 'l12 12M' + (mx + 6) + ' ' + (my - 6) + 'l-12 12"/></g>';
        }
        const known = cfg.known || [];
        T.players.forEach(x => {
            const pt = (cfg.at && cfg.at[x.num]) || (cfg.phase === 'play' ? playPoint(T, x) : servePoint(T, x));
            const showRole = cfg.roles === 'all' || (cfg.roles === 'known' && known.indexOf(x.num) >= 0) || x.lib;
            const cls = 'fz-p' + (x.lib ? ' lib' : '') + ((cfg.hl || []).indexOf(x.num) >= 0 ? ' hl' : '') + (cfg.tap ? ' tap' : '');
            s += '<g class="' + cls + '" data-num="' + x.num + '" style="transform:translate(' + pt[0] * U + 'px,' + pt[1] * U + 'px)"' +
                (cfg.tap ? ' role="button" tabindex="0" aria-label="Giocatore numero ' + x.num + '"' : '') + '>' +
                '<circle class="fz-ring" r="21"/><circle class="fz-body" r="15"/>' +
                '<text class="fz-num" y="5" text-anchor="middle">' + x.num + '</text>' +
                (cfg.roman && T.serving ? '<text class="fz-roman fz-postag" x="18" y="-11">' + ROMAN[x.pos] + '</text>' : '') +
                (showRole ? '<text class="fz-role" y="31" text-anchor="middle">' + (x.lib ? 'Libero' : ROLE[x.role]) + '</text>' : '') +
                (T.serving && x.pos === 1 && cfg.phase !== 'play' ? '<circle class="fz-ball" cx="-19" cy="-12" r="6"/>' : '') + '</g>';
        });
        s += '</svg>';
        return s;
    }

    /** Moves the players of a drawn court to the positions of another phase (CSS transition on the transform). */
    function moveTo(host, T, phase, at) {
        host.querySelectorAll('.fz-p').forEach(g => {
            const x = T.players.find(p => String(p.num) === g.dataset.num);
            if (!x) return;
            const pt = (at && at[x.num]) || (phase === 'play' ? playPoint(T, x) : servePoint(T, x));
            g.style.transform = 'translate(' + pt[0] * U + 'px,' + pt[1] * U + 'px)';
        });
    }

    // ======================================================================================
    // The court as a controller: the drawing from above (SVG) and the 3D views of the match (render3d.js),
    // from the 1st referee's stand or from the 2nd referee's place by the scorer's table
    // ======================================================================================
    const VIEW_KEY = 'fz-view';
    const VIEW_LABEL = {top: 'Dall’alto', first: '1° arbitro', second: '2° arbitro'};
    const VIEW_TITLE = {top: 'Il campo visto dall’alto, rete in alto', first: 'Vista 3D dal seggiolone del 1° arbitro', second: 'Vista 3D del 2° arbitro, dal lato del segnapunti'};
    let viewPref = (() => {
        try {
            return localStorage.getItem(VIEW_KEY) || 'top';
        } catch (e) {
            return 'top';
        }
    })();
    let court = null; // the court on screen
    const CLS_COLOR = {hl: 'rgba(229,72,77,.6)', sel: 'rgba(47,111,208,.65)', ok: 'rgba(46,158,91,.75)', ko: 'rgba(229,72,77,.65)'};
    const has3d = () => !!(window.SimRender && window.SimRender.Renderer);

    /** The court markup: the view switch, the drawing from above and the canvas of the 3D views. */
    function courtBox(cfg) {
        const views = has3d() ? ['top', 'first', 'second'] : ['top'];
        return '<div class="fz-court-wrap" id="fz-court">' +
            (views.length > 1 ? '<div class="segmented fz-views" role="group" aria-label="Vista del campo">' + views.map(v =>
                '<button data-view="' + v + '" title="' + VIEW_TITLE[v] + '" type="button"' + (v === viewPref ? ' class="active"' : '') + '>' + VIEW_LABEL[v] + '</button>').join('') + '</div>' : '') +
            '<div class="fz-2d">' + courtSvg(cfg) + '</div>' +
            '<div class="fz-3d" hidden><canvas aria-label="Campo in 3D"></canvas><small class="fz-3d-note"></small></div></div>';
    }

    /** Team coordinates (x across 0-9 from the left, d from the net) to the match world: the team plays at x > 0. */
    const world = pt => ({x: pt[1], y: pt[0] - 4.5});

    function Court(host, cfg) {
        this.host = host;
        this.cfg = cfg;
        this.T = cfg.team;
        this.phase = cfg.phase || 'serve';
        this.at = null;
        this.cls = {};
        (cfg.hl || []).forEach(n => this.cls[n] = 'hl');
        this.mark = cfg.mark || null;
        this.plain = false;   // during the rally: no zones, no role names (only the Libero's colour)
        this.ball = null;
        this.tapFn = null;
        this.pos = {};        // 3D: where each player is now (moving towards his target)
        this.T.players.forEach(x => {
            const w = world(this.target(x));
            this.pos[x.num] = {x: w.x, y: w.y, z: 0};
        });
        host.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => this.setView(b.dataset.view)));
        host.querySelectorAll('.fz-2d .fz-p').forEach(g => {
            g.addEventListener('click', () => this.tapFn && this.tapFn(+g.dataset.num));
            g.addEventListener('keydown', e => {
                if ((e.key === 'Enter' || e.key === ' ') && this.tapFn) {
                    e.preventDefault();
                    this.tapFn(+g.dataset.num);
                }
            });
        });
        this.canvas = host.querySelector('.fz-3d canvas');
        this.canvas.addEventListener('click', e => {
            if (!this.tapFn || !this.r) return;
            const b = this.canvas.getBoundingClientRect();
            const id = this.r.hitTest(e.clientX - b.left, e.clientY - b.top);
            if (id) this.tapFn(+String(id).slice(1));
        });
        this.setView(has3d() ? viewPref : 'top', true);
    }

    Court.prototype.target = function (x) {
        return (this.at && this.at[x.num]) || (this.phase === 'play' ? playPoint(this.T, x) : servePoint(this.T, x));
    };

    Court.prototype.setView = function (v, first) {
        this.view = v;
        if (!first) {
            viewPref = v;
            try {
                localStorage.setItem(VIEW_KEY, v);
            } catch (e) {
            }
        }
        this.host.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === v));
        this.host.querySelector('.fz-2d').hidden = v !== 'top';
        this.host.querySelector('.fz-3d').hidden = v === 'top';
        this.host.classList.toggle('is3d', v !== 'top');
        this.host.querySelector('.fz-3d-note').textContent = v === 'first' ? 'Dal seggiolone, girato verso la squadra: la squadra è alla tua destra, la rete alla tua sinistra.' :
            v === 'second' ? 'Dal lato del segnapunti, verso la squadra: la squadra è alla tua sinistra, la rete alla tua destra.' : '';
        if (v === 'top') return;
        if (!this.r) {
            this.r = new window.SimRender.Renderer(this.canvas);
            this.r.setQuality('high');
        }
        this.r.resize();
        this.r.setView(v);
        // The referee turns towards this team: the 2nd walks along the side line towards it
        this.r.look = v === 'first' ? 3.2 : 0;
        this.r.setRefX(v === 'second' ? 1.4 : 0.6);
        this.loop();
    };

    /** 3D drawing: players walk to their targets (about a second), the attacker jumps at the take-off point. */
    Court.prototype.loop = function () {
        if (this.raf) return;
        let last = performance.now();
        const step = now => {
            this.raf = null;
            if (!document.body.contains(this.canvas) || this.view === 'top' || court !== this) return;
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            const people = [];
            this.T.players.forEach(x => {
                const w = world(this.target(x)), p = this.pos[x.num];
                const dx = w.x - p.x, dy = w.y - p.y, dist = Math.hypot(dx, dy), sp = Math.max(3.2, dist * 2.2) * dt;
                if (dist > sp) {
                    p.x += dx / dist * sp;
                    p.y += dy / dist * sp;
                } else {
                    p.x = w.x;
                    p.y = w.y;
                }
                const moving = dist > 0.05;
                const jumps = !moving && this.ball && this.ball.num === x.num;
                p.z = jumps ? 0.62 : 0;
                const roleShown = !this.plain && (this.cfg.roles === 'all' || (this.cfg.roles === 'known' && (this.cfg.known || []).indexOf(x.num) >= 0));
                const label = [this.cfg.roman && !this.plain && this.phase === 'serve' && !this.at ? ROMAN[x.pos] : '', roleShown ? ROLE[x.role] : x.lib ? 'Libero' : ''].filter(Boolean).join(' · ');
                people.push({
                    id: 'n' + x.num, x: p.x, y: p.y, z: p.z, pose: moving ? 'walk' : jumps ? 'attack' : 'ready', number: x.num,
                    jersey: x.lib ? '#ffd54f' : TEAM_COLOR, numberColor: x.lib ? '#14264a' : '#fff', shorts: '#14264a', trim: x.lib ? null : '#ffffff',
                    hair: '#3b2a1f', skin: (x.num * 7) % 4, h: 1.82 + ((x.num * 13) % 9) / 50, hairStyle: (x.num * 5) % 3,
                    label: label || undefined, highlight: CLS_COLOR[this.cls[x.num]], lookX: 0,
                });
            });
            let ball = null;
            if (this.ball) {
                const p = this.pos[this.ball.num], netH = (window.SimEngine && window.SimEngine.NET_H) || 2.24;
                ball = {x: Math.max(0.35, p.x - 0.45), y: p.y, z: this.ball.above ? netH + 0.42 : netH - 0.06};
            } else if (this.T.serving && this.phase === 'serve' && !this.plain) {
                const sv = byPos(this.T, 1), p = this.pos[sv.num];
                ball = {x: p.x - 0.35, y: p.y - 0.25, z: 1.05};
            }
            const markers = this.mark ? [(m => ({x: m.x, y: m.y, r: 0.5, color: '#c8412f', fill: 'rgba(200,65,47,.25)'}))(world(this.mark))] : [];
            this.r.render({people, ball, netHeight: (window.SimEngine && window.SimEngine.NET_H) || 2.24, markers});
            this.raf = requestAnimationFrame(step);
        };
        this.raf = requestAnimationFrame(step);
    };

    /** Players to the positions of a phase ('serve' or 'play'), at: positions overriding it for some players. */
    Court.prototype.go = function (phase, at) {
        this.phase = phase;
        this.at = at || null;
        moveTo(this.host.querySelector('.fz-2d'), this.T, phase, at);
    };

    /** The rally is on: zones, position numbers, role names and the server's ball go away. */
    Court.prototype.strip = function (keepRoles) {
        this.plain = !keepRoles;
        const svg = this.host.querySelector('.fz-2d svg');
        svg.querySelectorAll('.fz-roman, .fz-zl, .fz-ball').forEach(n => n.remove());
        if (!keepRoles) svg.querySelectorAll('.fz-role').forEach(n => {
            if (!n.parentNode.classList.contains('lib')) n.remove();
        });
    };

    Court.prototype.setCls = function (num, c) {
        if (c) this.cls[num] = c; else delete this.cls[num];
        const g = this.host.querySelector('.fz-2d .fz-p[data-num="' + num + '"]');
        if (g) ['hl', 'sel', 'ok', 'ko'].forEach(k => g.classList.toggle(k, k === c));
    };

    Court.prototype.setMark = function (pt) {
        this.mark = pt;
        const svg = this.host.querySelector('.fz-2d svg');
        svg.querySelectorAll('.fz-mark').forEach(n => n.remove());
        if (!pt) return;
        const mk = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        mk.setAttribute('class', 'fz-mark');
        mk.innerHTML = '<circle cx="' + pt[0] * U + '" cy="' + pt[1] * U + '" r="23"/>';
        svg.insertBefore(mk, svg.querySelector('.fz-p'));
    };

    /** The attacker in the air with the ball (3D only: the side view shows the height in the questions). */
    Court.prototype.attack = function (num, above) {
        this.ball = num == null ? null : {num, above};
    };

    function mountCourt(cfg) {
        if (court && court.raf) cancelAnimationFrame(court.raf);
        court = new Court($('fz-court'), cfg);
        return court;
    }

    /**
     * The attack seen from the side: net on the left, the attack line at 3 m, the take-off foot and the ball at the
     * hit, entirely above the top of the net or partly below it. d: distance of the take-off from the net (m).
     */
    function sideSvg(d, above, label) {
        const X = m => 34 + m * 34, floor = 132, top = 46;
        const tk = X(d), hit = X(Math.max(0.45, d - 0.75));
        const by = above ? top - 12 : top + 4;
        let s = '<svg class="fz-side" viewBox="0 0 360 172" role="img" aria-label="L’attacco visto di lato">';
        s += '<line class="fz-sfloor" x1="10" y1="' + floor + '" x2="350" y2="' + floor + '"/>';
        s += '<line class="fz-snet" x1="34" y1="' + floor + '" x2="34" y2="' + top + '"/>';
        s += '<line class="fz-stop" x1="22" y1="' + top + '" x2="46" y2="' + top + '"/>';
        s += '<line class="fz-sguide" x1="34" y1="' + top + '" x2="350" y2="' + top + '"/>';
        s += '<text class="fz-lbl" x="52" y="' + (top - 26) + '">bordo superiore della rete</text>';
        s += '<rect class="fz-sline" x="' + (X(3) - 2) + '" y="' + (floor - 3) + '" width="4" height="6"/>';
        s += '<text class="fz-lbl" x="' + X(3) + '" y="' + (floor + 18) + '" text-anchor="middle">linea d’attacco</text>';
        s += '<text class="fz-lbl" x="40" y="' + (floor + 18) + '">rete</text>';
        // Take-off foot and the jump towards the net
        s += '<path class="fz-sarc" d="M' + tk + ' ' + (floor - 4) + ' Q' + ((tk + hit) / 2) + ' ' + (top + 20) + ' ' + (hit + 8) + ' ' + (top + 34) + '"/>';
        s += '<rect class="fz-sfoot" x="' + (tk - 7) + '" y="' + (floor - 5) + '" width="14" height="5" rx="2"/>';
        s += '<text class="fz-lbl fz-sk" x="' + tk + '" y="' + (floor + 32) + '" text-anchor="middle">' + esc(label || 'stacco') + '</text>';
        // The player at the top of the jump: head, body, hitting arm
        const px = hit + 12, py = top + 30;
        s += '<g class="fz-sman"><circle cx="' + px + '" cy="' + (py - 14) + '" r="7"/><path d="M' + px + ' ' + (py - 7) + 'v26M' + px + ' ' + (py - 2) + 'L' + (hit + 2) + ' ' + (by + 6) + 'M' + px + ' ' + (py + 19) + 'l-6 16M' + px + ' ' + (py + 19) + 'l7 15"/></g>';
        s += '<circle class="fz-sball" cx="' + (hit - 3) + '" cy="' + by + '" r="8"/>';
        s += '</svg>';
        return s;
    }

    function refsHtml(codes) {
        if (!codes || !codes.length) return '';
        return '<div class="pm-refs">' + codes.map(code => {
            const r = hooks.refs[code];
            return '<details class="fb-ref"><summary><span class="code">' + esc(code) + '</span><span>' + esc(r ? r['ref-title'] : '') + '</span></summary>' +
                (r ? '<p>' + esc(r['ref-full-text'] || r['ref-text']) + '</p>' : '') + '</details>';
        }).join('') + '</div>';
    }

    // ======================================================================================
    // The tricks, as the reasoning of a referee (used by the lessons, the hints and the corrections)
    // ======================================================================================
    function reasoning(T) {
        const S = setterOf(T);
        const steps = [];
        if (T.serving) {
            // Serving team: where they stand says nothing, the order of service says everything
            const o = serveOrder(T);
            steps.push('<b>Squadra al servizio: non guardare dove sono, usa l’ordine di servizio.</b> Può posizionarsi come vuole, quindi conta solo l’ordine di rotazione. Batte il n.&nbsp;' + o[0] +
                ' (posizione I, difensore). I tre che batteranno dopo di lui, n.&nbsp;' + o[1] + ', ' + o[2] + ' e ' + o[3] + ', sono <b>avanti</b> (II, III, IV); i due che hanno battuto prima, n.&nbsp;' + o[5] + ' e ' + o[4] +
                ', sono <b>difensori</b> (VI, V).');
            steps.push('<b>Trova il palleggiatore.</b> Il n.&nbsp;' + S.num + ' nell’ordine di rotazione è in posizione ' + ROMAN[S.pos] + (S.front || S.pos === 1 ? '' : ', anche se lo vedi già vicino alla rete') + ': la squadra è in <b>P' + S.pos + '</b>.');
        } else {
            steps.push('<b>Trova il palleggiatore.</b> Al servizio il n.&nbsp;' + S.num + ' è in zona ' + ROMAN[S.pos] + ': la squadra è in <b>P' + S.pos + '</b>.');
        }
        const front = T.players.filter(x => x.front && x.role !== 'S');
        const pipe = T.players.find(x => x.role === 'OH' && !x.front);
        if (!S.front) {
            steps.push('<b>Palleggiatore in seconda linea → tre attaccanti davanti</b>: ' + nList(front) + '. Di seconda linea può attaccare solo il n.&nbsp;' + pipe.num +
                ' (pipe da zona VI), e attenzione al palleggiatore se attacca di seconda intenzione.');
        } else {
            const O = byId(T, 'O');
            steps.push('<b>Palleggiatore in prima linea → solo due attaccanti davanti</b>: ' + nList(front) + '. L’opposto n.&nbsp;' + O.num + ' è in diagonale, in ' + (T.serving ? 'posizione ' : 'zona ') + ROMAN[O.pos] +
                ': è in <b>seconda linea</b>, come il n.&nbsp;' + pipe.num + ' (pipe). Sono loro i due da guardare.');
        }
        if (T.liberoFor) {
            const other = T.players.find(x => x.role === 'M');
            steps.push('<b>Il Libero indica la seconda linea.</b> Il Libero n.&nbsp;' + T.liberoNum + ' è in campo al posto del centrale n.&nbsp;' + T.liberoFor +
                ': l’altro centrale, il n.&nbsp;' + other.num + ', è in prima linea.');
        } else {
            const ms = T.players.filter(x => x.role === 'M' && !x.front)[0];
            if (ms) steps.push('<b>Il Libero non c’è</b>: il centrale di seconda linea, n.&nbsp;' + ms.num + ', è al servizio e il Libero non può servire. Il n.&nbsp;' + ms.num + ' resta un difensore per tutta l’azione.');
        }
        return steps;
    }

    const stepsHtml = (steps, cls) => '<ol class="fz-steps' + (cls ? ' ' + cls : '') + '">' + steps.map(t => '<li>' + t + '</li>').join('') + '</ol>';

    // ======================================================================================
    // Window
    // ======================================================================================
    function stop() {
        clearInterval(timer);
        clearTimeout(timer);
        timer = null;
    }

    function open(title, html) {
        stop();
        $('fz-title').textContent = title;
        $('fz-body').innerHTML = html;
        $('fz-body').scrollTop = 0;
        if ($('fz-modal').hidden) hooks.openModal('fz-modal');
    }

    function close() {
        stop();
        if (court && court.raf) cancelAnimationFrame(court.raf);
        court = null;
        hooks.closeModal('fz-modal');
    }

    function appendFb(right, html) {
        const fb = document.createElement('div');
        fb.className = 'pm-fb ' + (right ? 'ok' : 'ko');
        fb.innerHTML = html;
        $('fz-body').appendChild(fb);
        fb.scrollIntoView({block: 'nearest', behavior: 'smooth'});
        return fb;
    }

    /** Buttons of a question: marks the right one (and the wrong pick) and disables them. */
    function choice(host, opts, onPick) {
        host.innerHTML = '<div class="dec-grid pm-opts fz-opts">' + opts.map((o, k) => '<button class="dec-btn" data-k="' + k + '" type="button">' + o.html + '</button>').join('') + '</div>';
        host.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => {
            const o = opts[+b.dataset.k];
            host.querySelectorAll('[data-k]').forEach(x => {
                x.disabled = true;
                if (opts[+x.dataset.k].right) x.classList.add('right');
                else if (x === b) x.classList.add('wrong');
            });
            onPick(!!o.right, o);
        }));
    }

    // ======================================================================================
    // Learning: lessons
    // ======================================================================================
    /** Every lesson: a trick (text), then one or more exercises on a court. */
    function lessons() {
        const P1 = makeTeam(1, {libero: false}), P3s = makeTeam(3, {serving: true, libero: false});
        return [
            {
                title: 'Le sei posizioni',
                text: 'Ogni squadra ha tre <b>avanti</b> (prima linea), nelle posizioni <b>IV, III, II</b> da sinistra a destra, e tre <b>difensori</b> (seconda linea), nelle posizioni <b>V, VI, I</b>. Le posizioni vengono dall’<b>ordine di rotazione</b> (la formazione iniziale, che ruota). Al colpo di servizio la <b>squadra in ricezione</b> deve stare in campo in quest’ordine: guardando dalla propria metà, con la rete davanti, la I è a destra in fondo. La <b>squadra al servizio</b> invece può mettersi dove vuole (lo vediamo tra poco). Essere avanti o difensore dipende <b>solo dalla posizione nell’ordine di rotazione</b>, non dal ruolo né da dove si trova il giocatore.',
                refs: ['RG-7.4', 'RG-7.4.1'],
                ex: [{
                    court: {team: P1, phase: 'serve', roles: 'none', roman: true, zones: true, tap: true},
                    type: 'tap', q: 'La squadra è in ricezione. Tocca i tre giocatori in seconda linea.',
                    answer: [1, 5, 6].map(p => byPos(P1, p).num),
                    why: 'I difensori sono quelli nelle posizioni V, VI e I: i n. ' + [5, 6, 1].map(p => byPos(P1, p).num).join(', ') + '. Sono la riga più lontana dalla rete.'
                }]
            },
            {
                title: 'Chi batte è un difensore',
                text: 'Il primo punto fermo è il giocatore al servizio: è in posizione <b>I</b>, quindi è <b>sempre in seconda linea</b> per tutta l’azione. È anche il punto di partenza per capire tutta la squadra al servizio, come nel prossimo trucco.',
                refs: ['RG-7.4.1', 'RG-7.6.2'],
                ex: [{
                    court: {team: P3s, phase: 'serve', roles: 'none', roman: true},
                    type: 'choice', q: 'Il n.&nbsp;' + byPos(P3s, 1).num + ', al servizio, durante l’azione è…',
                    opts: [{html: 'In prima linea'}, {html: 'In seconda linea', right: true}],
                    why: 'Chi batte è in posizione I: è un difensore. Anche se dopo il servizio corre a rete, non può fare muro effettivo né attaccare sopra la rete dalla zona d’attacco.'
                }]
            },
            {
                title: 'La squadra al servizio si mette dove vuole',
                text: 'Al colpo di servizio solo la <b>squadra in ricezione</b> deve rispettare l’ordine di rotazione. La <b>squadra al servizio</b> può stare in qualsiasi posizione nel proprio campo (Regola 7.4, sperimentazione 2026/27): spesso è già «scambiata», con il palleggiatore a rete e gli attaccanti al loro posto. Quindi <b>non guardare dove sono</b>: usa l’<b>ordine di servizio</b> (dal tagliando della formazione o dal referto). Chi batte è in I; i <b>tre che batteranno dopo</b> di lui sono gli <b>avanti</b> (II, III, IV); i <b>due che hanno battuto prima</b> sono difensori (VI e V), insieme a chi batte.',
                refs: ['RG-7.4', 'RG-7.6.1'],
                ex: [{
                    court: {team: makeTeam(6, {serving: true, libero: false}), phase: 'serve', roles: 'known', known: [7]},
                    type: 'choice', q: 'Batte il n.&nbsp;10. L’ordine di servizio è 7 · 10 · 3 · 11 · 5 · 9. Il palleggiatore n.&nbsp;7, che vedi già vicino alla rete, è…',
                    opts: [{html: 'In prima linea'}, {html: 'In seconda linea', right: true}],
                    why: 'Dopo il n.&nbsp;10 batteranno il 3, l’11 e il 5: sono loro gli avanti. Il 9 e il 7 hanno battuto prima del 10: sono difensori (V e VI). Il palleggiatore è a rete solo perché la squadra al servizio può posizionarsi come vuole.'
                }, {
                    court: {team: makeTeam(6, {serving: true, libero: false}), phase: 'serve', roles: 'none', tap: true},
                    type: 'tap', q: 'Stessa squadra (batte il n.&nbsp;10, ordine 7 · 10 · 3 · 11 · 5 · 9). Tocca i tre avanti.',
                    answer: [3, 11, 5],
                    why: 'Gli avanti sono i tre che batteranno dopo il n.&nbsp;10: il 3 (II), l’11 (III) e il 5 (IV). Non conta dove si trovano adesso.'
                }]
            },
            {
                title: 'Trova il palleggiatore: la rotazione',
                text: 'Non serve ricordare sei numeri: basta il <b>palleggiatore</b>. La rotazione si indica con la sua posizione: <b>P1</b> se è in I, <b>P6</b> se è in VI e così via. Impara a riconoscerlo nel riscaldamento (numero, mano, corporatura) e a ogni servizio guarda solo dove si trova lui: il resto della squadra si ricava.',
                refs: ['RG-7.6.1'],
                ex: [{
                    court: {team: makeTeam(4, {libero: false}), phase: 'serve', roles: 'all', roman: true},
                    type: 'choice', q: 'In che rotazione è la squadra?',
                    opts: [1, 2, 3, 4, 5, 6].map(k => ({html: 'P' + k, right: k === 4})),
                    why: 'Il palleggiatore n.&nbsp;7 è in posizione IV: la squadra è in P4.'
                }]
            },
            {
                title: 'Palleggiatore dietro o davanti',
                text: 'È il trucco più utile. Se il palleggiatore è <b>in seconda linea</b> (P1, P6, P5) davanti ci sono <b>tre attaccanti</b>: in seconda linea resta solo lo schiacciatore della pipe. Se il palleggiatore è <b>in prima linea</b> (P4, P3, P2) davanti ci sono <b>solo due attaccanti</b>: l’opposto è dietro e attacca da zona I, ed è il primo giocatore da controllare.',
                refs: ['RG-13.2.2', 'RG-13.3.3'],
                ex: [{
                    court: {team: makeTeam(5, {libero: false}), phase: 'serve', roles: 'known', known: [7], roman: true},
                    type: 'choice', q: 'Il palleggiatore n.&nbsp;7 è in V. Quanti attaccanti ci sono in prima linea?',
                    opts: [{html: 'Due'}, {html: 'Tre', right: true}],
                    why: 'Palleggiatore in seconda linea (P5): i tre avanti sono tutti attaccanti, n. ' + nList(makeTeam(5).players.filter(x => x.front)).replace(/n\.&nbsp;/g, '') + '.'
                }, {
                    court: {team: makeTeam(2, {libero: false}), phase: 'serve', roles: 'known', known: [7], roman: true},
                    type: 'choice', q: 'Ora il palleggiatore n.&nbsp;7 è in II. Quanti attaccanti ci sono in prima linea?',
                    opts: [{html: 'Due', right: true}, {html: 'Tre'}],
                    why: 'Palleggiatore in prima linea (P2): oltre a lui davanti ci sono solo due attaccanti. Il terzo «attaccante», l’opposto, è in seconda linea.'
                }]
            },
            {
                title: 'L’opposto è in diagonale',
                text: 'L’opposto sta sempre nella posizione <b>diagonale</b> a quella del palleggiatore: I↔IV, II↔V, III↔VI. Quindi quando il palleggiatore è davanti l’opposto è dietro, e viceversa. Lo stesso vale per le altre coppie: i due schiacciatori sono diagonali tra loro, e così i due centrali.',
                refs: ['RG-7.4.1'],
                ex: [{
                    court: {team: makeTeam(2, {libero: false}), phase: 'serve', roles: 'known', known: [7], roman: true, tap: true},
                    type: 'tap', q: 'Il palleggiatore n.&nbsp;7 è in II. Tocca l’opposto.',
                    answer: [11],
                    why: 'La diagonale di II è V: l’opposto n.&nbsp;11 è in V, in seconda linea. Quando attaccherà da zona I dovrà staccare da dietro la linea d’attacco.'
                }]
            },
            {
                title: 'Il Libero indica la seconda linea',
                text: 'Il Libero (maglia di colore diverso) entra solo al posto di un <b>difensore</b>, di solito il centrale di seconda linea. Quindi: dov’è il Libero è seconda linea, e <b>l’altro centrale</b>, quello in campo, è in prima linea. Il Libero non può servire: se il centrale di seconda linea è al servizio, il Libero è fuori e rientra dopo.',
                refs: ['RG-19.3.1'],
                ex: [{
                    court: {team: makeTeam(1), phase: 'serve', roles: 'known', known: [7], roman: false},
                    type: 'choice', q: 'Il Libero n.&nbsp;6 è in campo al posto del centrale n.&nbsp;9. Il centrale n.&nbsp;3 è…',
                    opts: [{html: 'In prima linea', right: true}, {html: 'In seconda linea'}],
                    why: 'I due centrali sono in diagonale: se il Libero è al posto di uno (in seconda linea), l’altro, il n.&nbsp;3, è avanti.'
                }]
            },
            {
                title: 'Conta la posizione al servizio, non dove sono dopo',
                text: 'Per la <b>squadra in ricezione</b> la formazione al servizio ti dice tutto. Subito dopo il servizio i giocatori <b>si scambiano</b>: il palleggiatore va a rete in zona II-III anche se è in seconda linea (penetrazione), l’opposto va a destra, gli schiacciatori a sinistra, i centrali al centro. Le posizioni in campo cambiano, ma <b>chi era difensore al servizio resta difensore per tutta l’azione</b>. Fissa la formazione al servizio e portala con te nell’azione (per la squadra al servizio usa l’ordine di servizio).',
                refs: ['RG-7.4', 'RG-13.2.2'],
                ex: [{
                    court: {team: makeTeam(6), phase: 'serve', roles: 'known', known: [7], roman: true},
                    type: 'anim', q: 'Ora il n.&nbsp;7 è sotto rete. È…',
                    opts: [{html: 'In prima linea'}, {html: 'In seconda linea', right: true}],
                    hl: [7],
                    why: 'Al servizio il palleggiatore n.&nbsp;7 era in VI: è un difensore, anche se ora alza sotto rete. Se attacca di seconda intenzione con la palla sopra la rete è fallo.'
                }]
            },
            {
                title: 'Si ruota solo al cambio palla',
                text: 'Non serve ricalcolare tutto a ogni punto. Una squadra ruota <b>solo quando riconquista il servizio</b>: finché continua a fare punto mentre batte, la formazione resta uguale. Quando ruota, tutti si spostano di una posizione in senso orario (II→I, I→VI, VI→V…), quindi il palleggiatore passa da P1 a P6, poi P5, P4, P3, P2.',
                refs: ['RG-7.6.2'],
                ex: [{
                    court: {team: makeTeam(1, {serving: true, libero: false}), phase: 'serve', roles: 'known', known: [7], roman: true},
                    type: 'choice', q: 'La squadra batte in P1. Poi: punto suo, punto suo, punto avversario, punto avversario, punto suo. In che rotazione è adesso?',
                    opts: [{html: 'P1'}, {html: 'P2'}, {html: 'P6', right: true}, {html: 'P4'}],
                    why: 'I primi due punti li fa mentre batte: non ruota. Poi perde il servizio (non ruota lei, ruota l’avversaria). Con l’ultimo punto riconquista il servizio e ruota di una posizione: il palleggiatore va da I a VI, P6.'
                }]
            },
            {
                title: 'Il fallo: tre cose da guardare',
                text: 'Un difensore può attaccare a qualsiasi altezza se, al salto, <b>il piede non tocca né supera la linea d’attacco</b> (può ricadere davanti). È fallo solo se: <b>1</b> stacca dalla zona d’attacco (linea compresa), <b>2</b> al tocco la palla è <b>interamente sopra</b> il bordo superiore della rete, <b>3</b> l’attacco è <b>completato</b> (la palla supera interamente il piano della rete o tocca il muro avversario). Guarda prima i piedi allo stacco, poi la palla al tocco.',
                refs: ['RG-13.2.2', 'RG-13.2.3', 'RG-13.3.3'],
                ex: [{
                    side: [3.6, true, 'stacco dietro la linea'], type: 'choice',
                    q: 'L’opposto n.&nbsp;11, in seconda linea, stacca dietro la linea, colpisce sopra la rete e ricade nella zona d’attacco. L’attacco passa.',
                    opts: [{html: 'Fallo'}, {html: 'Regolare', right: true}],
                    why: 'Conta solo il piede allo stacco: era dietro la linea. Ricadere nella zona d’attacco è consentito.'
                }, {
                    side: [2.1, true, 'stacco davanti alla linea'], type: 'choice',
                    q: 'Il n.&nbsp;5, in seconda linea, stacca davanti alla linea e colpisce la palla interamente sopra la rete. L’attacco passa.',
                    opts: [{html: 'Fallo', right: true}, {html: 'Regolare'}],
                    why: 'Tutte e tre le condizioni: stacco nella zona d’attacco, palla interamente sopra il bordo, attacco completato. Fallo d’attacco del difensore.'
                }, {
                    side: [2.1, false, 'stacco davanti alla linea'], type: 'choice',
                    q: 'Il n.&nbsp;5, in seconda linea, stacca davanti alla linea ma colpisce la palla quando è in parte sotto il bordo superiore della rete.',
                    opts: [{html: 'Fallo'}, {html: 'Regolare', right: true}],
                    why: 'Se al tocco una parte della palla è sotto il bordo superiore della rete, il difensore può attaccare anche dalla zona d’attacco.'
                }, {
                    side: [3.0, true, 'piede sulla linea'], type: 'choice',
                    q: 'Il n.&nbsp;11, in seconda linea, stacca con il piede sulla linea d’attacco e colpisce sopra la rete. L’attacco passa.',
                    opts: [{html: 'Fallo', right: true}, {html: 'Regolare'}],
                    why: 'La linea d’attacco fa parte della zona d’attacco: al salto il piede non deve toccarla.'
                }]
            },
            {
                title: 'Il caso del Libero',
                text: 'Il Libero non può mai completare un attacco con la palla interamente sopra la rete, da nessuna posizione. In più: se il Libero alza <b>in palleggio</b> (con le dita) stando <b>nella zona d’attacco</b>, nessun compagno, nemmeno un avanti, può completare l’attacco con la palla interamente sopra la rete. In bagher, o in palleggio da dietro la linea, si può attaccare liberamente.',
                refs: ['RG-13.3.5', 'RG-13.3.6', 'RG-19.3.1'],
                ex: [{
                    type: 'choice', q: 'Il Libero alza in palleggio con i piedi nella zona d’attacco; lo schiacciatore n.&nbsp;10, in prima linea, attacca sopra la rete e l’attacco passa.',
                    opts: [{html: 'Fallo', right: true}, {html: 'Regolare'}],
                    why: 'Palleggio del Libero dalla zona d’attacco: l’attacco sopra la rete è irregolare anche per un avanti.'
                }, {
                    type: 'choice', q: 'Il Libero alza in bagher dalla zona d’attacco; il n.&nbsp;10, in prima linea, attacca sopra la rete.',
                    opts: [{html: 'Fallo'}, {html: 'Regolare', right: true}],
                    why: 'La limitazione vale solo per il palleggio (dita verso l’alto). In bagher l’alzata del Libero si può attaccare.'
                }, {
                    type: 'choice', q: 'Il Libero alza in palleggio da dietro la linea d’attacco; il n.&nbsp;10 attacca sopra la rete.',
                    opts: [{html: 'Fallo'}, {html: 'Regolare', right: true}],
                    why: 'Da dietro la zona d’attacco il palleggio del Libero si può attaccare liberamente. Conta dove si trova il Libero quando alza.'
                }]
            },
        ];
    }

    function openLearn(start) {
        const L = lessons();
        let li = Math.max(0, Math.min(L.length - 1, start || 0)), ei = 0;

        const nav = () => '<div class="fz-prog">' + L.map((l, k) => '<button class="fz-dot' + (k === li ? ' on' : k < li ? ' done' : '') + '" data-l="' + k + '" title="' + esc(l.title) + '" type="button">' + (k + 1) + '</button>').join('') + '</div>';

        const show = () => {
            const les = L[li], ex = les.ex[ei];
            const multi = les.ex.length > 1;
            let html = nav() + '<h4 class="fz-h">' + (li + 1) + '. ' + esc(les.title) + '</h4><div class="fz-trick"><span class="fz-trick-tag">Il trucco</span><p>' + les.text + '</p></div>';
            html += '<div class="fz-ex"><div class="fz-ex-head">Prova tu' + (multi ? ' · ' + (ei + 1) + ' di ' + les.ex.length : '') + '</div>';
            html += '<div class="fz-stage">';
            if (ex.court) html += courtBox(ex.court);
            if (ex.side) html += '<div class="fz-side-wrap">' + sideSvg(ex.side[0], ex.side[1], ex.side[2]) + '</div>';
            html += '<div class="fz-qa"><p class="pm-q">' + ex.q + '</p><div id="fz-ans"></div></div></div></div>';
            html += '<div id="fz-after"></div>';
            open('Formazioni · Impara passo passo', html);
            const C = ex.court ? mountCourt(ex.court) : null;
            $('fz-body').querySelectorAll('[data-l]').forEach(b => b.addEventListener('click', () => {
                li = +b.dataset.l;
                ei = 0;
                show();
            }));
            const done = right => {
                $('fz-after').innerHTML = '';
                const last = li === L.length - 1 && ei === les.ex.length - 1;
                const fb = appendFb(right, '<strong>' + (right ? 'Giusto.' : 'Non proprio.') + '</strong> ' + ex.why + (ei === les.ex.length - 1 ? refsHtml(les.refs) : '') +
                    '<div class="pm-actions">' + (right ? '' : '<button class="btn btn-ghost btn-sm" id="fz-retry" type="button">↻ Riprova</button>') +
                    '<button class="btn btn-primary btn-sm" id="fz-go" type="button">' + (last ? 'Fine del percorso' : ei < les.ex.length - 1 ? 'Prossimo esercizio ›' : 'Prossimo trucco ›') + '</button></div>');
                $('fz-after').appendChild(fb);
                if (!right) $('fz-retry').addEventListener('click', show);
                $('fz-go').addEventListener('click', () => {
                    if (last) return learnDone();
                    if (ei < les.ex.length - 1) ei++;
                    else {
                        li++;
                        ei = 0;
                    }
                    show();
                });
            };
            if (ex.type === 'tap') {
                const sel = new Set();
                $('fz-ans').innerHTML = '<p class="form-hint">Tocca i giocatori sul campo, poi controlla.</p><div class="pm-actions"><button class="btn btn-primary btn-sm" id="fz-check" type="button" disabled>Controlla</button></div>';
                C.tapFn = n => {
                    if ($('fz-check').dataset.done) return;
                    if (sel.has(n)) sel.delete(n); else sel.add(n);
                    C.setCls(n, sel.has(n) ? 'sel' : null);
                    $('fz-check').disabled = !sel.size;
                };
                $('fz-check').addEventListener('click', () => {
                    $('fz-check').dataset.done = '1';
                    $('fz-check').disabled = true;
                    const want = new Set(ex.answer);
                    const right = sel.size === want.size && [...sel].every(n => want.has(n));
                    C.tapFn = null;
                    C.T.players.forEach(x => {
                        if (want.has(x.num)) C.setCls(x.num, 'ok');
                        else if (sel.has(x.num)) C.setCls(x.num, 'ko');
                    });
                    done(right);
                });
            } else if (ex.type === 'anim') {
                $('fz-ans').innerHTML = '<p class="form-hint">Guarda la formazione al servizio, poi batti.</p><div class="pm-actions"><button class="btn btn-primary btn-sm" id="fz-serve" type="button">Batti il servizio ›</button></div>';
                $('fz-body').querySelector('.pm-q').hidden = true;
                $('fz-serve').addEventListener('click', () => {
                    C.strip(true);
                    C.go('play');
                    (ex.hl || []).forEach(n => C.setCls(n, 'hl'));
                    $('fz-body').querySelector('.pm-q').hidden = false;
                    choice($('fz-ans'), ex.opts, done);
                });
            } else {
                choice($('fz-ans'), ex.opts, done);
            }
        };

        const learnDone = () => {
            open('Formazioni · Impara passo passo', '<p class="pm-score">Percorso completato</p>' +
                '<p class="modal-text">Il ragionamento da fare a ogni servizio, in breve:</p>' +
                stepsHtml([
                    'Dov’è il <b>palleggiatore</b> nell’ordine di rotazione? Da lì la rotazione, P1–P6.',
                    'Palleggiatore <b>dietro</b> (P1, P6, P5): tre attaccanti davanti, guarda solo la pipe. Palleggiatore <b>davanti</b> (P4, P3, P2): l’<b>opposto</b>, in diagonale, è dietro.',
                    'Il <b>Libero</b> è al posto di un difensore: l’altro centrale è davanti. Chi <b>batte</b> è dietro.',
                    'Squadra <b>al servizio</b>: può stare dove vuole, quindi usa l’<b>ordine di servizio</b>: i tre che batteranno dopo chi batte sono gli avanti.',
                    'Squadra <b>in ricezione</b>: fissa le zone al servizio. Dopo si spostano, ma la linea resta quella. Ricalcola solo al <b>cambio palla</b>.',
                    'Se attacca un difensore: <b>piede allo stacco</b>, poi <b>palla al tocco</b>, poi <b>attacco completato</b>.'
                ]) +
                '<div class="pm-actions"><button class="btn btn-ghost btn-sm" id="fz-again" type="button">↻ Ricomincia</button><button class="btn btn-primary btn-sm" id="fz-train" type="button">Allenamento rilevazione formazione ›</button></div>');
            $('fz-again').addEventListener('click', () => openLearn(0));
            $('fz-train').addEventListener('click', () => openTrain());
        };

        show();
    }

    // ======================================================================================
    // Training: a team at the service, the switch, an attack
    // ======================================================================================
    const LEVELS = {
        guided: {name: 'Guidato', look: 0, roles: 'all', reason: true, askLine: true},
        normal: {name: 'Normale', look: 8, roles: 'known', reason: false, askLine: true},
        match: {name: 'Partita', look: 4, roles: 'setter', reason: false, askLine: false},
    };
    const ROUNDS = 10;

    function openTrain() {
        open('Allenamento rilevazione formazione', '<p class="modal-text">Vedi la squadra al momento del servizio, con i numeri in campo. Poi i giocatori si spostano nelle posizioni di gioco e uno attacca: devi sapere se è in prima o in seconda linea e decidere se l’attacco è regolare. ' + ROUNDS + ' azioni, poi il risultato.</p>' +
            '<div class="pm-modes">' +
            '<button class="pm-mode" data-lv="guided" type="button"><strong>Guidato</strong><span>Ruoli visibili e, a ogni servizio, il ragionamento passo passo con i trucchi. Tutto il tempo che vuoi.</span></button>' +
            '<button class="pm-mode" data-lv="normal" type="button"><strong>Normale</strong><span>In campo solo i numeri; conosci palleggiatore, opposto e Libero dal riscaldamento. 8 secondi per guardare, suggerimenti a richiesta.</span></button>' +
            '<button class="pm-mode" data-lv="match" type="button"><strong>Partita</strong><span>Come in gara: conosci solo il palleggiatore, 4 secondi per guardare, e decidi subito se fischiare.</span></button>' +
            '</div><div class="pm-actions"><button class="btn btn-ghost btn-sm" id="fz-tolearn" type="button">‹ Prima impara i trucchi</button></div>');
        $('fz-body').querySelectorAll('[data-lv]').forEach(b => b.addEventListener('click', () => trainRun(b.dataset.lv)));
        $('fz-tolearn').addEventListener('click', () => openLearn(0));
    }

    /** A random action: rotation, who serves, numbers, who attacks and how. */
    function makeAction() {
        const pool = shuffle([1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 21, 23]);
        const nums = {S: pool[0], OH1: pool[1], M1: pool[2], O: pool[3], OH2: pool[4], M2: pool[5], L: pick([6, 17, 19, 20])};
        const T = makeTeam(rnd(1, 6), {nums, serving: Math.random() < 0.4});
        const get = (role, front) => T.players.find(x => x.role === role && x.front === front);
        const S = setterOf(T), O = byId(T, 'O'), lib = T.players.find(x => x.lib);
        // Candidates: [weight, kind, player]
        const c = [];
        const ohF = get('OH', true), ohB = get('OH', false), mF = get('M', true);
        c.push([1.2, 'hit', ohF], [0.8, 'hit', mF]);
        if (O.front) c.push([1, 'hit', O]); else c.push([3, 'hit', O]);
        c.push([2.2, 'hit', ohB]);
        c.push([1.3, 'dump', S]);
        if (lib) c.push([1.2, 'libset', ohF], [0.35, 'libhit', lib]);
        let r = Math.random() * c.reduce((a, x) => a + x[0], 0), k = 0;
        while ((r -= c[k][0]) > 0) k++;
        const [, kind, who] = c[k];
        const A = {T, kind, who, at: {}, above: true, d: 1, zone: 'front'};
        if (kind === 'hit') {
            if (who.front) {
                A.d = who.role === 'M' ? 0.8 : 1.0;
                A.mark = [who.role === 'OH' ? 1.2 : who.role === 'M' ? 4.0 : 8.0, A.d];
            } else {
                A.zone = pick(['front', 'front', 'front', 'front', 'front', 'line', 'back', 'back', 'back', 'back']);
                A.d = {front: 2.1, line: 3.0, back: 3.6}[A.zone];
                A.above = Math.random() < 0.85;
                A.mark = [who.role === 'O' ? 7.6 : 4.5, A.d];
            }
        } else if (kind === 'dump') {
            A.d = 0.7;
            A.above = Math.random() < 0.8;
            A.mark = [6.6, 0.6];
        } else if (kind === 'libset') {
            A.fingers = Math.random() < 0.7;
            A.libFront = Math.random() < 0.65;
            A.d = 1.0;
            A.mark = [1.2, 1.0];
            A.at[lib.num] = A.libFront ? [3.6, 1.9] : [3.6, 4.1];
            A.at[S.num] = [6.4, 5.6]; // the setter played the first ball
        } else {
            A.zone = 'back';
            A.d = 3.7;
            A.mark = [1.8, 3.7];
        }
        A.at[who.num] = A.mark;
        // Is it a fault?
        if (kind === 'libhit') A.fault = A.above;
        else if (kind === 'libset') A.fault = A.fingers && A.libFront && A.above;
        else A.fault = !who.front && (A.zone === 'front' || A.zone === 'line') && A.above;
        return A;
    }

    const ZONE_TXT = {front: 'davanti alla linea d’attacco', line: 'con il piede sulla linea d’attacco', back: 'dietro la linea d’attacco'};

    function describe(A) {
        const w = A.who, ball = A.above ? 'con la palla interamente sopra il bordo superiore della rete' : 'con la palla in parte sotto il bordo superiore della rete';
        if (A.kind === 'libset') {
            const lib = A.T.players.find(x => x.lib);
            return 'Il Libero n.&nbsp;' + lib.num + ' alza ' + (A.fingers ? 'in palleggio, con le dita,' : 'in bagher') + ' stando ' + (A.libFront ? 'nella zona d’attacco' : 'dietro la linea d’attacco') +
                '; il n.&nbsp;' + w.num + ' attacca ' + ball + ' e la palla passa nel campo avversario.';
        }
        if (A.kind === 'libhit') return 'Il Libero n.&nbsp;' + w.num + ' stacca dietro la linea d’attacco e attacca ' + ball + '; la palla passa nel campo avversario.';
        if (A.kind === 'dump') return 'Il n.&nbsp;' + w.num + ', invece di alzare, attacca di seconda intenzione da sotto rete ' + ball + '; la palla passa nel campo avversario.';
        return 'Il n.&nbsp;' + w.num + ' stacca ' + ZONE_TXT[A.zone] + ' e attacca ' + ball + '; la palla passa nel campo avversario.';
    }

    /** The last steps of the correction: where the attacker was at the service, then the rule. */
    function verdict(A) {
        const w = A.who, T = A.T, out = [];
        if (A.kind === 'libhit') {
            out.push('<b>È il Libero</b>: non può mai completare un attacco con la palla interamente sopra il bordo della rete, nemmeno staccando da dietro la linea.');
            out.push(A.above ? '<b>Fallo</b>: attacco irregolare del Libero.' : '<b>Regolare</b>: la palla era in parte sotto il bordo della rete.');
            return out;
        }
        if (A.kind === 'libset') {
            out.push('Il n.&nbsp;' + w.num + ' è un avanti, ma conta l’alzata: ' + (A.fingers ? 'palleggio del Libero ' + (A.libFront ? '<b>dalla zona d’attacco</b>' : 'da <b>dietro</b> la linea d’attacco') : '<b>bagher</b> del Libero (la limitazione vale solo per il palleggio)') + '.');
            out.push(A.fault ? '<b>Fallo</b>: attacco sopra la rete su palleggio del Libero dalla zona d’attacco.' : '<b>Regolare</b>: si gioca.');
            return out;
        }
        const moved = !w.front && A.d < 3;
        out.push('<b>Il n.&nbsp;' + w.num + '</b> (' + ROLE[w.role] + ') ' + whereTxt(T, w) + ': <b>' + (w.front ? 'prima linea' : 'seconda linea') + '</b>' +
            (moved ? ', anche se ora attacca vicino alla rete' : '') + '.');
        if (w.front) out.push('<b>Regolare</b>: un avanti può attaccare da dove vuole, a qualsiasi altezza.');
        else if (A.zone === 'back') out.push('<b>Regolare</b>: è un difensore, ma stacca da dietro la linea d’attacco; può attaccare a qualsiasi altezza e ricadere davanti.');
        else if (!A.above) out.push('<b>Regolare</b>: stacca nella zona d’attacco, ma al tocco la palla era in parte sotto il bordo superiore della rete.');
        else out.push('<b>Fallo</b>: difensore che stacca ' + (A.zone === 'line' ? 'sulla linea (che fa parte della zona d’attacco)' : 'nella zona d’attacco') + ' e completa l’attacco con la palla interamente sopra la rete. Punto e servizio agli avversari.');
        return out;
    }

    const refsOf = A => A.kind === 'libhit' ? ['RG-13.3.5', 'RG-19.3.1'] : A.kind === 'libset' ? ['RG-13.3.6', 'RG-19.3.1'] : ['RG-13.2.2', 'RG-13.2.3', 'RG-13.3.3'];

    function trainRun(lv) {
        const LV = LEVELS[lv];
        let i = 0;
        const score = {line: 0, lineN: 0, call: 0, helped: 0};
        const wrong = [];

        const next = () => {
            if (i >= ROUNDS) return done();
            const A = makeAction(), T = A.T, S = setterOf(T), O = byId(T, 'O');
            const steps = reasoning(T);
            let helped = lv === 'guided';
            const known = LV.roles === 'known' ? [S.num, O.num] : [S.num];
            const courtCfg = {team: T, phase: 'serve', roles: LV.roles === 'all' ? 'all' : 'known', known, roman: lv === 'guided', zones: lv === 'guided'};
            // Serving team: the order of service as on the line-up slip (it starts from whoever was in I at the start of the set)
            const ord = serveOrder(T), k0 = rnd(0, 5), slip = ord.slice(k0).concat(ord.slice(0, k0));
            const info = (lv === 'guided' ? '' : '<div class="fz-know"><span>Dal riscaldamento sai che</span> palleggiatore n.&nbsp;<b>' + S.num + '</b>' +
                    (LV.roles === 'known' ? ' · opposto n.&nbsp;<b>' + O.num + '</b> · Libero n.&nbsp;<b>' + T.liberoNum + '</b>' : '') + '</div>') +
                (T.serving ? '<div class="fz-know"><span>Ordine di servizio (tagliando della formazione)</span> <b>' + slip.join(' · ') + '</b> · batte il n.&nbsp;<b>' + ord[0] + '</b></div>' : '');
            open('Allenamento · ' + LV.name + ' · azione ' + (i + 1) + ' di ' + ROUNDS,
                '<div class="fz-phase"><span class="fz-tag">Servizio</span> La squadra è ' + (T.serving ? '<b>al servizio</b>: può stare dove vuole, quindi ragiona sull’ordine di servizio.' : '<b>in ricezione</b>: è nell’ordine di rotazione, fissa chi è in prima e chi in seconda linea.') + '</div>' + info +
                '<div class="fz-stage">' + courtBox(courtCfg) +
                '<div class="fz-qa" id="fz-qa">' + (LV.reason ? '<div class="fz-reason"><span class="fz-trick-tag">Ragiona così</span>' + stepsHtml(steps) + '</div>' : '') +
                (LV.look ? '<div class="fz-timer"><i id="fz-bar"></i></div>' : '') +
                '<div class="pm-actions"><button class="btn btn-primary btn-sm" id="fz-serve" type="button">' + (LV.look ? 'Sono pronto, batti ›' : 'Batti il servizio ›') + '</button></div></div></div>');
            mountCourt(courtCfg);
            let go = false;
            const serve = () => {
                if (go) return;
                go = true;
                stop();
                play(A, steps, () => helped, v => {
                    helped = v || helped;
                });
            };
            $('fz-serve').addEventListener('click', serve);
            if (LV.look) {
                const t0 = Date.now();
                timer = setInterval(() => {
                    const f = (Date.now() - t0) / (LV.look * 1000);
                    if ($('fz-bar')) $('fz-bar').style.width = Math.max(0, 100 - f * 100) + '%';
                    if (f >= 1) serve();
                }, 60);
            }
        };

        /** After the service: the switch, then the questions. */
        const play = (A, steps, isHelped, setHelped) => {
            const C = court;
            // On court: only the numbers (and the Libero's colour), as during a real rally
            C.strip(false);
            C.go('play');
            $('fz-body').querySelector('.fz-phase').innerHTML = '<span class="fz-tag play">In gioco</span> Dopo il servizio i giocatori si sono spostati nelle posizioni di gioco.';
            const qa = $('fz-qa');
            qa.innerHTML = '<p class="form-hint">Si gioca…</p>';
            timer = setTimeout(() => {
                // The attacker goes to the take-off point
                C.go('play', A.at);
                C.setCls(A.who.num, 'hl');
                C.setMark(A.mark);
                C.attack(A.who.num, A.above);
                const askLine = LV.askLine && (A.kind === 'hit' || A.kind === 'dump');
                if (askLine) askLineQ(A, steps, isHelped, setHelped);
                else askCall(A, steps, isHelped, setHelped);
            }, 1000);
        };

        const hintBox = steps => {
            // Guided: the reasoning stays at hand, closed, during the questions
            if (LV.reason) return '<details class="fz-reason fz-keep"><summary class="fz-trick-tag">Ragiona così</summary>' + stepsHtml(steps) + '</details>';
            return '<div class="fz-hint" id="fz-hint"></div><button class="btn btn-ghost btn-sm" id="fz-hint-btn" type="button">Suggerimento</button>';
        };
        const wireHint = (steps, setHelped) => {
            const b = $('fz-hint-btn');
            if (!b) return;
            let k = 0;
            b.addEventListener('click', () => {
                setHelped(true);
                k++;
                $('fz-hint').innerHTML = stepsHtml(steps.slice(0, k), 'hint');
                if (k >= steps.length) b.hidden = true;
                else b.textContent = 'Altro suggerimento';
            });
        };

        const askLineQ = (A, steps, isHelped, setHelped) => {
            const qa = $('fz-qa');
            qa.innerHTML = '<div class="fz-phase"><span class="fz-tag hot">Attacco</span> Il n.&nbsp;<b>' + A.who.num + '</b> sta per attaccare.</div>' +
                '<p class="pm-q">Il n.&nbsp;' + A.who.num + ' è…</p><div id="fz-ans"></div>' + hintBox(steps);
            wireHint(steps, setHelped);
            choice($('fz-ans'), [{html: 'In prima linea', right: A.who.front}, {html: 'In seconda linea', right: !A.who.front}], right => {
                score.lineN++;
                if (right) score.line++;
                hooks.record('fz_line', right);
                if ($('fz-hint-btn')) $('fz-hint-btn').hidden = true;
                const fb = document.createElement('div');
                fb.className = 'pm-fb ' + (right ? 'ok' : 'ko');
                fb.innerHTML = '<strong>' + (right ? 'Giusto.' : 'No.') + '</strong> Il n.&nbsp;' + A.who.num + ' ' + whereTxt(A.T, A.who) + ': ' + (A.who.front ? 'prima' : 'seconda') + ' linea.' +
                    '<div class="pm-actions"><button class="btn btn-primary btn-sm" id="fz-go" type="button">Guarda l’attacco ›</button></div>';
                qa.appendChild(fb);
                if (!right) wrong.push({A, what: 'linea'});
                $('fz-go').addEventListener('click', () => askCall(A, steps, isHelped, setHelped));
            });
        };

        const askCall = (A, steps, isHelped, setHelped) => {
            const qa = $('fz-qa');
            const sideLbl = A.kind === 'libset' ? 'stacco dell’attaccante' : A.zone === 'line' ? 'piede sulla linea' : 'stacco';
            qa.innerHTML = '<div class="fz-phase"><span class="fz-tag hot">Attacco</span> ' + describe(A) + '</div>' +
                '<div class="fz-side-wrap">' + sideSvg(A.d, A.above, sideLbl) + '</div>' +
                '<p class="pm-q">Che cosa decidi?</p><div id="fz-ans"></div>' + (LV.askLine && !LV.reason ? '' : hintBox(steps));
            wireHint(steps, setHelped);
            choice($('fz-ans'), [{html: 'Fischio: attacco irregolare', right: A.fault}, {html: 'Regolare, si gioca', right: !A.fault}], right => {
                if (right) score.call++;
                if (isHelped()) score.helped++;
                hooks.record('fz_attack', right);
                if (A.fault && right) hooks.whistle();
                if (!right) wrong.push({A, what: 'decisione'});
                if ($('fz-hint-btn')) $('fz-hint-btn').hidden = true;
                const all = steps.concat(verdict(A));
                // The court goes back to the service, with the attacker highlighted: that is where the answer was
                court.attack(null);
                court.setMark(null);
                court.go('serve');
                const fb = document.createElement('div');
                fb.className = 'pm-fb ' + (right ? 'ok' : 'ko');
                fb.innerHTML = '<strong>' + (right ? 'Giusto' : 'Da rivedere') + ': ' + (A.fault ? 'attacco irregolare.' : 'attacco regolare.') + '</strong>' +
                    '<p class="fz-small">Il campo è tornato alla formazione del servizio. Il ragionamento, passo passo:</p>' + stepsHtml(all) + refsHtml(refsOf(A)) +
                    '<div class="pm-actions"><button class="btn btn-primary btn-sm" id="fz-go" type="button">' + (i + 1 < ROUNDS ? 'Prossima azione ›' : 'Risultato') + '</button></div>';
                qa.appendChild(fb);
                fb.scrollIntoView({block: 'nearest', behavior: 'smooth'});
                $('fz-go').addEventListener('click', () => {
                    i++;
                    next();
                });
            });
        };

        const done = () => {
            const items = wrong.map(w => '<li>' + (w.what === 'linea' ? 'Linea del n.&nbsp;' + w.A.who.num + ' (zona ' + ROMAN[w.A.who.pos] + ' al servizio, ' + (w.A.who.front ? 'prima' : 'seconda') + ' linea)' :
                'Decisione: ' + describe(w.A) + ' <b>' + (w.A.fault ? 'Fallo.' : 'Regolare.') + '</b>') + '</li>').join('');
            open('Allenamento · Risultato', '<p class="pm-score">' + score.call + ' decisioni giuste su ' + ROUNDS + '</p>' +
                (score.lineN ? '<p class="modal-text">Prima o seconda linea: ' + score.line + ' su ' + score.lineN + ' giuste.' + (lv !== 'guided' && score.helped ? ' Azioni con suggerimento: ' + score.helped + '.' : '') + '</p>' : '') +
                (wrong.length ? '<h4>Da ripassare</h4><ul class="pm-wrong">' + items + '</ul>' : '<p>Nessun errore.' + (lv === 'guided' ? ' Prova il livello Normale.' : lv === 'normal' ? ' Prova il livello Partita.' : '') + '</p>') +
                '<div class="pm-actions"><button class="btn btn-ghost btn-sm" id="fz-back" type="button">‹ Livelli</button><button class="btn btn-ghost btn-sm" id="fz-learn" type="button">Rivedi i trucchi</button>' +
                '<button class="btn btn-primary btn-sm" id="fz-again" type="button">Altre ' + ROUNDS + ' azioni</button></div>');
            $('fz-back').addEventListener('click', openTrain);
            $('fz-learn').addEventListener('click', () => openLearn(0));
            $('fz-again').addEventListener('click', () => trainRun(lv));
        };

        next();
    }

    function init(h) {
        hooks = Object.assign(hooks, h || {});
        $('fz-close').addEventListener('click', close);
        $('fz-modal').addEventListener('click', e => {
            if (e.target === $('fz-modal')) close();
        });
        // The answers count in the statistics as situations of the category "formazioni"
        const SS = window.SimSituations;
        if (SS && SS.S) {
            if (!SS.S.fz_line) SS.S.fz_line = {title: 'Prima o seconda linea', cat: 'formazioni', help: '', solution: '', refs: ['RG-7.4.1']};
            if (!SS.S.fz_attack) SS.S.fz_attack = {title: 'Attacco del difensore (allenamento)', cat: 'formazioni', help: '', solution: '', refs: ['RG-13.2.2', 'RG-13.3.3']};
        }
        if (SS && SS.CATS) SS.CATS.formazioni = 'Formazioni e seconda linea';
    }

    window.SimFormazioni = {init, openLearn, openTrain, close, isOpen: () => !$('fz-modal').hidden};
})();
