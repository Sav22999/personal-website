/* Fischietto · Match simulation: game engine (no DOM).
 *
 * Keeps the match state (score, rotations, score sheet, sanctions), builds each rally as a timeline
 * (players' keyframes, ball flight, contacts) with situations from the rulebook injected into it,
 * and evaluates the referee's decisions against what really happened.
 *
 * Coordinates: see render3d.js. Each team works in local coordinates (d = distance from the centre line,
 * l = lateral position, positive towards the team's own left); w(team, d, l) converts to world.
 */
(function () {
    'use strict';

    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const chance = p => Math.random() < p;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const other = t => (t === 'A' ? 'B' : 'A');
    const smooth = u => u * u * (3 - 2 * u);

    const NET_H = 2.24;
    const BALL_R = 0.105;

    // ---------- Teams (5-1 system: setter, opposite, two outside hitters, two middle blockers) ----------
    const TEAM_DEF = {
        A: {
            label: 'Squadra A', short: 'A',
            jersey: '#2f6fd0', shorts: '#14264a', trim: '#ffffff', hair: '#3b2a1f',
            liberoJersey: '#ffd54f', liberoNumber: '#14264a',
            roster: [1, 2, 3, 5, 7, 8, 9, 10, 11, 13, 14, 16], libero: 6, libero2: 17, captain: 3,
            lineup: [7, 10, 3, 11, 5, 9],
            roles: {
                7: 'S',
                10: 'OH',
                3: 'M',
                11: 'O',
                5: 'OH',
                9: 'M',
                1: 'S',
                2: 'OH',
                8: 'M',
                13: 'O',
                14: 'OH',
                16: 'M'
            },
        },
        B: {
            label: 'Squadra B', short: 'B',
            jersey: '#e2552b', shorts: '#3b1a12', trim: '#ffd5c2', hair: '#1f1712',
            liberoJersey: '#1f8a5b', liberoNumber: '#ffffff',
            roster: [1, 2, 4, 5, 8, 10, 12, 13, 15, 17, 18, 20], libero: 7, libero2: 16, captain: 12,
            lineup: [4, 12, 8, 15, 1, 2],
            roles: {
                4: 'S',
                12: 'OH',
                8: 'M',
                15: 'O',
                1: 'OH',
                2: 'M',
                5: 'S',
                10: 'OH',
                13: 'M',
                17: 'O',
                18: 'OH',
                20: 'M'
            },
        },
    };

    /** Numbers that are not on either score sheet (used for irregular requests). */
    const NOT_ON_SHEET = {A: [4, 12, 15, 19, 22], B: [3, 6, 9, 11, 14]};

    /** Substitutions per set: 8 in the FIPAV 2026/27 season (Normative federali 4.3; Rule 15.1 says 6). */
    const MAX_SUBS = 8;

    // ---------- Decisions the referee can make ----------
    const DECISIONS = {
        in: {label: 'Palla dentro', group: 'Esito', team: true},
        out: {label: 'Palla fuori', group: 'Esito', team: true},
        touched_out: {label: 'Palla toccata', group: 'Esito', team: true},
        serve_foot: {label: 'Fallo del giocatore al servizio', group: 'Servizio', team: true},
        serve_8s: {label: 'Servizio oltre gli 8 secondi', group: 'Servizio', team: true},
        serve_net: {label: 'Servizio in rete', group: 'Servizio', team: true},
        serve_early: {label: 'Servizio prima del fischio: si ripete', group: 'Servizio', team: false},
        serve_toss: {label: 'Palla non lanciata o lasciata cadere al servizio', group: 'Servizio', team: true},
        screening: {label: 'Velo', group: 'Servizio', team: true},
        pos_fault: {label: 'Fallo di posizione', group: 'Posizione', team: true},
        four_hits: {label: 'Quattro tocchi', group: 'Tocco di palla', team: true},
        catch: {label: 'Palla trattenuta', group: 'Tocco di palla', team: true},
        double_contact: {label: 'Doppio tocco', group: 'Tocco di palla', team: true},
        net_touch: {label: 'Tocco della rete', group: 'Rete e linea', team: true},
        centre_line: {label: 'Invasione oltre la linea centrale', group: 'Rete e linea', team: true},
        back_attack: {label: 'Attacco irregolare di un difensore', group: 'Attacco', team: true},
        libero_attack: {label: 'Attacco irregolare del Libero', group: 'Attacco', team: true},
        libero_set: {label: 'Attacco su alzata del Libero in zona d’attacco', group: 'Attacco', team: true},
        attack_serve: {label: 'Attacco sul servizio avversario', group: 'Attacco', team: true},
        reach_beyond: {label: 'Invasione aerea: tocco nello spazio avversario', group: 'Rete e linea', team: true},
        under_net: {label: 'Palla passata sotto la rete', group: 'Rete e linea', team: true},
        antenna: {label: 'Palla sull’antenna', group: 'Rete e linea', team: true},
        block_serve: {label: 'Muro sul servizio avversario', group: 'Muro', team: true},
        back_block: {label: 'Muro di un difensore', group: 'Muro', team: true},
        double_fault: {label: 'Doppio fallo: si rigioca', group: 'Altro', team: false},
        injury: {label: 'Infortunio: interrompi, si rigioca', group: 'Altro', team: false},
        interference: {label: 'Interferenza esterna: si rigioca', group: 'Altro', team: false},
        no_fault: {label: 'Ho fischiato per errore: si ripete (doppio fallo)', group: 'Altro', team: false},
    };

    /** Who decides each fault: '1' first referee, '2' second referee, 'both'. */
    const COMPETENCE = {
        in: '1',
        out: '1',
        touched_out: '1',
        serve_foot: '1',
        serve_8s: '1',
        serve_net: '1',
        serve_early: '1',
        serve_toss: '1',
        screening: '1',
        injury: 'both',
        interference: 'both',
        pos_fault_serving: '1',
        pos_fault_receiving: '2',
        four_hits: '1',
        catch: '1',
        double_contact: '1',
        net_touch: 'both',
        centre_line: 'both',
        back_attack: 'both',
        libero_attack: 'both',
        libero_set: '1',
        attack_serve: 'both',
        reach_beyond: '1',
        under_net: '1',
        antenna: 'both',
        block_serve: 'both',
        back_block: 'both',
    };

    /** Decisions after which the rally is replayed (no point): the same team serves again. */
    const REPLAY_KEYS = ['serve_early', 'no_fault', 'double_fault', 'injury', 'interference'];

    /**
     * Basketball backboards hanging over the free zone behind the end lines (x = ±BOARD_X): an "object outside the
     * playing court" the ball can hit (Indicazioni tecniche 4.3.12). The renderer draws them at the same place.
     */
    const BOARD = {x: 11.6, z0: 2.9, z1: 3.95, w: 0.9};

    const REQUEST_DECISIONS = {
        authorize: 'Autorizza',
        reject_improper: 'Respingi: richiesta impropria',
        delay_warning: 'Respingi e sanziona: avvertimento per ritardo',
        delay_penalty: 'Respingi e sanziona: penalizzazione per ritardo',
    };

    const CONDUCT_DECISIONS = {
        none: 'Nessun provvedimento',
        verbal: 'Avvertimento verbale',
        yellow: 'Avvertimento ufficiale (giallo)',
        red: 'Penalizzazione (rosso)',
        expulsion: 'Espulsione (giallo e rosso insieme)',
        disqualification: 'Squalifica (giallo e rosso separati)',
    };

    // ======================================================================================
    // Match
    // ======================================================================================

    /**
     * opts: mode ('1' | '2' | 'solo'), aids (slow motion and impact mark for touches and lines),
     * freq (0..1, how often an irregular situation appears), target (points to win the set), libero (check Libero replacements)
     */
    function Match(opts) {
        this.opts = Object.assign({
            mode: '1',
            aids: true,
            freq: 0.45,
            target: 25,
            libero: true,
            fouls: 1,
            formations: 'easy',
            conduct: 'auto',
            roster: 'full'          // players on the score sheet: 'full' (12 + Libero), 'short' (8 + Libero), 'min' (6 + Libero)
        }, opts || {});
        this.pendingCases = [];
        // Values of the options set to "auto": they follow the referee (see adapt)
        this.autoConduct = 1;
        this.autoFouls = 1;
        this.autoFreq = 0.45;
        this.autoPro = false;
        this.posStreak = 0;
        this.score = {A: 0, B: 0};
        // Team "A" plays the 1st set on the scorer's left, "B" on the right (Manuale del segnapunti, sorteggio). The
        // scorer's table is at y > 0 facing the court, so his left is x > 0: from the 1st referee's chair A is on the right
        this.side = {A: 1, B: -1};
        this.serving = chance(0.5) ? 'A' : 'B';
        this.teams = {A: this.newTeam('A'), B: this.newTeam('B')};
        this.rallyNo = 0;
        this.completedRallies = 0;
        this.history = [];
        this.pos = {};
        this.lastSit = {};
        this.over = false;
        this.initPositions();
    }

    Match.prototype.newTeam = function (key) {
        const d = TEAM_DEF[key];
        // Fewer players on the score sheet: injuries and expulsions then lead to exceptional substitutions, the
        // recovery time and incomplete teams (Rule 15.7, 17.1.2, 6.4.3)
        let roster = d.roster.slice();
        if (this.opts.roster === 'short') {
            const extra = d.roster.filter(n => !d.lineup.includes(n));
            const keep = [extra.find(n => d.roles[n] === 'OH'), extra.find(n => d.roles[n] === 'M')].filter(n => n != null);
            roster = d.roster.filter(n => d.lineup.includes(n) || keep.includes(n));
        } else if (this.opts.roster === 'min') roster = d.lineup.slice();
        const reserves = roster.filter(n => !d.lineup.includes(n));
        return this.initTeam({
            key, def: d, roster,
            lineup: d.lineup.slice(),
            // inabile: the Libero can no longer play (injured, declared unable, expelled) and nobody replaced him yet;
            // former: Liberos who were re-designated (they keep the Libero jersey and cannot play again)
            // second: the other Libero on the score sheet (about half of the teams have two), who plays only when the
            // first one becomes unable to play (Rule 19.4.3); redesigned: Liberos replaced by a re-designation
            libero: {num: d.libero, second: chance(0.5) ? d.libero2 : null, on: null, lastRally: -99, log: [], inabile: false, former: [], redesigned: []},
            twoLiberos: false,
            injured: {},        // players injured and substituted exceptionally (out for the match)
            recovery: {},       // players who already had the 3' recovery time
            notes: [],          // what goes in the "Osservazioni" box of the score sheet
            liberoFor: null,    // injured back-row player the Libero is replacing (Casistica 19.8)
            subs: {count: 0, list: [], starterOut: {}, starterBack: {}, reserveIn: {}, reserveDone: {}},
            reserves,
            timeouts: 0,
            delays: 0,
            improper: 0,
            conduct: {verbal: false, yellow: false, members: {}},
            sanctions: [],
            out: {},            // expelled ('set') or disqualified ('match') members: in the locker room
        });
    };
    Match.prototype.initTeam = function (t) {
        t.twoLiberos = t.libero.second != null;
        return t;
    };

    Match.prototype.userRole = function () {
        return this.opts.mode;
    };
    /** Is the user responsible for a decision with this competence? */
    Match.prototype.userDecides = function (comp) {
        const m = this.opts.mode;
        if (m === 'solo') return true;
        if (comp === 'both') return true;
        return comp === m;
    };

    /** World position from a team's local coordinates. */
    Match.prototype.w = function (team, d, l) {
        const s = this.side[team];
        return [s * d, -s * l];
    };
    Match.prototype.local = function (team, x, y) {
        const s = this.side[team];
        return {d: x * s, l: -y * s};
    };

    /** Number shown on court in position index k (0 = position I), with the Libero replacing someone. */
    Match.prototype.onCourt = function (team, k) {
        const t = this.teams[team];
        const n = t.lineup[k];
        return t.libero.on === n ? t.libero.num : n;
    };
    Match.prototype.isFront = k => k === 1 || k === 2 || k === 3;
    /**
     * How "fault-prone" the players are: a multiplier of the faults during the play (0 = never, 1 = normal).
     */
    Match.prototype.foulLevel = function () {
        const f = this.opts.fouls;
        if (f === 'auto') return this.autoFouls;
        return typeof f === 'number' ? f : 1;
    };
    /** How often an irregular situation is prepared (0..1); with "auto" it follows the referee. */
    Match.prototype.freqLevel = function () {
        const f = this.opts.freq;
        return f === 'auto' ? this.autoFreq : typeof f === 'number' ? f : 0.45;
    };
    /** Realistic formations: chosen, or (with "auto") reached by judging the positions well. */
    Match.prototype.proForms = function () {
        return this.opts.formations === 'pro' || (this.opts.formations === 'auto' && this.autoPro);
    };
    /**
     * Misconduct (players and coaches): a multiplier like the one above. With 'auto' it follows the referee:
     * good decisions calm the teams down, mistakes raise their discontent and so their misconduct.
     */
    Match.prototype.conductLevel = function () {
        return this.opts.conduct === 'auto' ? this.autoConduct : this.opts.conduct;
    };
    /**
     * The options set to "auto" follow the referee after every decision:
     *  conduct: good decisions calm the teams down, mistakes raise their discontent (and their misconduct);
     *  fouls and situations: the more you decide well the more (and trickier) faults you get, mistakes lower them so
     *  you can focus;
     *  formations: simple at first, realistic after three positional decisions right in a row (and back to simple
     *  after a mistake on a position).
     */
    Match.prototype.adaptConduct = function (ok, sitId) {
        if (this.opts.conduct === 'auto') this.autoConduct = clamp(this.autoConduct + (ok ? -0.06 : 0.18), 0.35, 1.8);
        if (this.opts.fouls === 'auto') this.autoFouls = clamp(this.autoFouls + (ok ? 0.05 : -0.12), 0.4, 1.7);
        if (this.opts.freq === 'auto') this.autoFreq = clamp(this.autoFreq + (ok ? 0.012 : -0.035), 0.3, 0.65);
        if (this.opts.formations === 'auto' && (sitId === 'pos_receiving' || sitId === 'pos_serving')) {
            this.posStreak = ok ? this.posStreak + 1 : 0;
            if (this.posStreak >= 3) this.autoPro = true;
            if (!ok) this.autoPro = false;
        }
    };
    /**
     * Game captain (Rule 5.1.2): the team captain while on court; otherwise a player on court designated by the
     * coach (kept while still on court). Not marked on the jersey: the referee has to ask for it.
     */
    Match.prototype.gameCaptain = function (team) {
        const t = this.teams[team];
        const on = [0, 1, 2, 3, 4, 5].map(k => this.onCourt(team, k));
        if (on.includes(t.def.captain)) return t.def.captain;
        if (!t.gc || !on.includes(t.gc) || t.gc === t.libero.num) t.gc = pick(on.filter(n => n !== t.libero.num));
        return t.gc;
    };
    /** Wears the Libero jersey: the current Libero and the ones who were re-designated. */
    Match.prototype.isLibero = function (team, num) {
        const L = this.teams[team].libero;
        return num === L.num || num === L.second || L.former.includes(num);
    };
    Match.prototype.roleOf = function (team, num) {
        const t = this.teams[team];
        if (num === t.libero.num || num === t.libero.second) return 'L';
        return t.def.roles[num] || 'OH';
    };
    Match.prototype.indexOf = function (team, num) {
        const t = this.teams[team];
        const n = num === t.libero.num ? t.libero.on : num;
        return t.lineup.indexOf(n);
    };

    Match.prototype.initPositions = function () {
        ['A', 'B'].forEach(T => {
            const f = this.legalFormation(T, T === this.serving);
            for (let k = 0; k < 6; k++) {
                const n = this.onCourt(T, k);
                const p = this.w(T, f[k].d, f[k].l);
                this.pos[T + n] = {x: p[0], y: p[1]};
            }
        });
    };

    // ---------- Formations ----------
    /** Random legal positions for the 6 players (local coords, index = position - 1). */
    Match.prototype.legalFormation = function (team, serving) {
        if (this.proForms()) {
            const p = this.proFormation(team, serving);
            if (p) return p;
        }
        const f = [];
        const fd = [rnd(0.9, 2.4), rnd(0.7, 2.0), rnd(0.9, 2.4)];
        // Front row: II (right), III (centre), IV (left)
        f[1] = {d: fd[0], l: rnd(-3.9, -2.0)};
        f[2] = {d: fd[1], l: rnd(-0.9, 0.9)};
        f[3] = {d: fd[2], l: rnd(2.0, 3.9)};
        // Back row: I (right), VI (centre), V (left), each farther from the net than its front player
        f[0] = {d: clamp(f[1].d + rnd(1.6, 5.2), 3.6, 8.3), l: rnd(-3.9, -2.2)};
        f[5] = {d: clamp(f[2].d + rnd(2.2, 5.6), 4.0, 8.4), l: rnd(-0.9, 0.9)};
        f[4] = {d: clamp(f[3].d + rnd(1.6, 5.2), 3.6, 8.3), l: rnd(2.2, 3.9)};
        if (serving) f[0] = {d: rnd(9.5, 10.2), l: rnd(-3.6, 3.0), server: true};
        return f;
    };

    const PAIRS_DEPTH = [[0, 1], [5, 2], [4, 3]];        // [back, front]
    const ROWS = [[1, 2, 3], [0, 5, 4]];                // right → left in each row

    /** Positional fault check (Rule 7.4.3), server excluded. Returns the first violation or null. */
    Match.prototype.checkFormation = function (f, serving) {
        for (const [b, fr] of PAIRS_DEPTH) {
            if (serving && b === 0) continue;
            if (f[b].d < f[fr].d) return {kind: 'depth', back: b, front: fr};
        }
        for (const row of ROWS) {
            for (let i = 0; i < 2; i++) {
                const r = row[i], c = row[i + 1];
                if (serving && (r === 0 || c === 0)) continue;
                if (f[r].l > f[c].l) return {kind: 'lateral', right: r, left: c};
            }
        }
        return null;
    };

    /**
     * Realistic formations (5-1 system). Receiving: three-player reception (the two outside hitters and the
     * Libero / back-row middle), the setter hiding close to the net or behind the player in front, the opposite
     * and the front-row middle at the net; players stacked as close as the overlap rule allows. Serving: everyone
     * already near their blocking / defensive spots. Then made legal with the smallest moves (Rule 7.4.3).
     */
    Match.prototype.proFormation = function (team, serving) {
        const f = [], role = k => this.roleOf(team, this.onCourt(team, k));
        const zoneL = [-2.9, -2.9, 0, 2.9, 2.9, 0];
        const front = k => this.isFront(k);
        if (!serving) {
            // Receivers: the back-row outside hitter, the back-row middle (or Libero), the front-row outside hitter
            const recv = [0, 1, 2, 3, 4, 5].filter(k => role(k) === 'L' || (role(k) === 'OH') || (!front(k) && role(k) === 'M'));
            recv.sort((a, b) => zoneL[a] - zoneL[b] || (front(a) ? 1 : -1));
            const lanes = recv.length >= 3 ? [-2.7, 0, 2.7] : [-1.6, 1.6];
            recv.forEach((k, i) => {
                f[k] = {d: rnd(5.8, 7.0), l: (lanes[i] !== undefined ? lanes[i] : 0) + rnd(-0.4, 0.4)};
            });
            for (let k = 0; k < 6; k++) {
                if (f[k]) continue;
                const r = role(k);
                if (front(k)) f[k] = {d: rnd(0.5, 1.2), l: zoneL[k] * 0.8 + rnd(-0.6, 0.6)};            // at the net
                else if (r === 'S') f[k] = {d: rnd(1.4, 2.6), l: rnd(-2.4, -0.8)};                       // setter ready to penetrate
                else f[k] = {d: rnd(7.6, 8.5), l: zoneL[k] * 1.25 + rnd(-0.3, 0.3)};                     // opposite out of the reception
            }
        } else {
            for (let k = 0; k < 6; k++) {
                const r = role(k);
                // Front row close to the net, already a little towards their blocking spots; back row in defence
                if (front(k)) f[k] = {
                    d: rnd(0.6, 1.1),
                    l: zoneL[k] * 0.7 + (r === 'S' || r === 'O' ? -0.5 : r === 'OH' ? 0.5 : 0) + rnd(-0.3, 0.3)
                };
                else f[k] = {d: rnd(5.8, 7.2), l: zoneL[k] + rnd(-0.5, 0.5)};
            }
            f[0] = {d: rnd(9.5, 10.6), l: rnd(-3.6, 3.0), server: true};
        }
        // Smallest moves that make the formation legal, with players left as close to each other as the rule allows
        const gap = () => rnd(0.28, 0.5);
        for (let it = 0; it < 80; it++) {
            let changed = false;
            for (const [b, fr] of PAIRS_DEPTH) {
                if (serving && b === 0) continue;
                if (f[b].d < f[fr].d + 0.15) {
                    const need = f[fr].d + gap() - f[b].d;
                    // The front player steps towards the net only as far as it can, the back player goes behind
                    const mvF = Math.min(need * 0.5, f[fr].d - 0.45);
                    f[fr].d -= Math.max(0, mvF);
                    f[b].d = f[fr].d + gap();
                    changed = true;
                }
            }
            for (const row of ROWS) {
                for (let i = 0; i < 2; i++) {
                    const r = row[i], c = row[i + 1];
                    if (serving && (r === 0 || c === 0)) continue;
                    if (f[r].l > f[c].l - 0.15) {
                        const mid = (f[r].l + f[c].l) / 2, g = rnd(0.35, 0.65) / 2;
                        f[r].l = mid - g;
                        f[c].l = mid + g;
                        changed = true;
                    }
                }
            }
            if (!changed) break;
        }
        for (let k = 0; k < 6; k++) {
            if (f[k].server) continue;
            f[k].d = clamp(f[k].d, 0.35, 8.8);
            f[k].l = clamp(f[k].l, -4.3, 4.3);
        }
        return this.checkFormation(f, serving) ? null : f;
    };

    /**
     * Positions after the service in the realistic mode: the players switch to their specialist spots
     * (setter / opposite on the right, outside hitter on the left, middle in the centre; at the back the
     * setter or opposite in I, the outside hitter in VI, the Libero or middle in V).
     */
    Match.prototype.proBase = function (team, k) {
        const r = this.roleOf(team, this.onCourt(team, k));
        if (this.isFront(k)) return r === 'S' ? [0.9, -1.4] : r === 'O' ? [1.2, -3.0] : r === 'OH' ? [1.2, 3.0] : [1.0, 0];
        return r === 'S' || r === 'O' ? [6.4, -2.9] : r === 'OH' ? [7.0, 0] : [6.4, 2.9];
    };

    /** A formation with one clear positional fault (about half a metre, visible from the right angle). */
    Match.prototype.faultyFormation = function (team, serving) {
        const f = this.legalFormation(team, serving);
        const options = [];
        PAIRS_DEPTH.forEach(([b, fr]) => {
            if (!(serving && b === 0)) options.push({kind: 'depth', b, fr});
        });
        ROWS.forEach(row => {
            for (let i = 0; i < 2; i++) {
                if (serving && (row[i] === 0 || row[i + 1] === 0)) continue;
                options.push({kind: 'lateral', r: row[i], c: row[i + 1]});
            }
        });
        const o = pick(options);
        if (o.kind === 'depth') {
            f[o.fr].d = rnd(2.4, 3.2);
            f[o.b].d = f[o.fr].d - rnd(0.55, 0.9);
            f[o.b].l = f[o.fr].l + rnd(-0.6, 0.6);
        } else {
            // The right-hand player ends up to the left of the centre one (or the centre one to the left of the left one)
            const mid = (f[o.r].l + f[o.c].l) / 2;
            f[o.r].l = mid + rnd(0.35, 0.6);
            f[o.c].l = mid - rnd(0.35, 0.6);
            f[o.c].d = f[o.r].d + rnd(-0.3, 0.3);
            if (f[o.c].d < 0.6) f[o.c].d = 0.6;
        }
        const v = this.checkFormation(f, serving);
        return {f, violation: v};
    };

    Match.prototype.describeViolation = function (team, v) {
        const name = k => 'n. ' + this.onCourt(team, k) + ' (posizione ' + ['I', 'II', 'III', 'IV', 'V', 'VI'][k] + ')';
        if (!v) return '';
        if (v.kind === 'depth') return name(v.back) + ' è più vicino alla rete del suo avanti corrispondente, ' + name(v.front) + '.';
        return name(v.right) + ' è più a sinistra di ' + name(v.left) + ', che deve restare alla sua sinistra.';
    };

    // ======================================================================================
    // Between rallies: requests, Libero replacements, conduct
    // ======================================================================================

    /**
     * Builds the events of the break before the next rally. Each event:
     * { kind: 'timeout' | 'sub' | 'libero' | 'conduct', team, comp ('1' | '2'), user (bool),
     *   text, expected (decision key), sit (situation id), ... }
     */
    Match.prototype.betweenEvents = function () {
        const ev = [];
        if (this.over) return ev;
        const freq = this.freqLevel();
        // Cases left by the last rally (a player injured during it), before anything else
        while (this.pendingCases.length) {
            const c = this.pendingCases.shift();
            if (c) ev.push(c);
        }
        if (!ev.length && this.completedRallies > 2 && chance(0.05 + freq * 0.07)) {
            const c = this.randomCase(chance(0.5) ? 'A' : 'B');
            if (c) ev.push(c);
        }
        // Automatic (regular) Libero replacements required by the new rotation
        ['A', 'B'].forEach(T => {
            const r = this.liberoNeed(T);
            if (r) ev.push(r);
        });
        // Occasional requests and conduct
        if (this.completedRallies > 0 && chance(0.18 + freq * 0.25)) {
            const T = chance(0.5) ? 'A' : 'B';
            const roll = Math.random();
            let e = null;
            // Very fault-prone players: more misconduct
            if (this.conductLevel() > 1 && chance((this.conductLevel() - 1) * 0.35)) e = this.conductEvent(T);
            else if (roll < 0.28) e = this.timeoutRequest(T);
            else if (roll < 0.66) e = this.subRequest(T);
            else if (roll < 0.82 && this.opts.libero) e = this.liberoIrregular(T);
            else if (chance(Math.min(1, this.conductLevel()))) e = this.conductEvent(T);
            if (e) ev.push(e);
        }
        ev.forEach(e => {
            e.user = this.userDecides(e.comp) && !(e.kind === 'libero' && e.regular && !this.opts.libero);
        });
        return ev;
    };

    /** The Libero must leave when the replaced player reaches the front row (or must serve), and comes in for a back-row middle blocker. */
    Match.prototype.liberoNeed = function (T) {
        const t = this.teams[T];
        const L = t.libero;
        if (t.out[L.num] || L.inabile) return null;
        const serving = this.serving === T;
        if (L.on !== null) {
            const k = t.lineup.indexOf(L.on);
            if ((this.isFront(k) || (k === 0 && serving)) && t.liberoFor === L.on) return this.injuredBackCase(T);
            if (this.isFront(k) || (k === 0 && serving)) {
                return {
                    kind: 'libero',
                    team: T,
                    comp: '2',
                    out: L.num,
                    inn: L.on,
                    regular: true,
                    exit: true,
                    sit: 'libero_regular',
                    text: 'Rimpiazzo del Libero (' + t.def.label + '): esce il Libero n. ' + L.num + ', rientra il n. ' + L.on + '.'
                };
            }
            return null;
        }
        if (this.completedRallies - L.lastRally < 1) return null;
        const cand = [4, 5].concat(serving ? [] : [0]).map(k => t.lineup[k]).filter(n => this.roleOf(T, n) === 'M');
        if (!cand.length) return null;
        const n = cand[0];
        return {
            kind: 'libero', team: T, comp: '2', out: n, inn: L.num, regular: true, sit: 'libero_regular',
            text: 'Rimpiazzo del Libero (' + t.def.label + '): entra il Libero n. ' + L.num + ' al posto del n. ' + n + '.'
        };
    };

    /** Irregular Libero replacement: two replacements without a completed rally in between. */
    Match.prototype.liberoIrregular = function (T) {
        const t = this.teams[T];
        const L = t.libero;
        if (L.on === null || L.lastRally !== this.completedRallies) {
            // Only possible right after a replacement in this same break: build it from the current state
            if (L.on === null) return null;
        }
        const backOthers = [4, 5, 0].map(k => t.lineup[k]).filter(n => n !== L.on && this.roleOf(T, n) !== 'S');
        if (!backOthers.length) return null;
        const target = pick(backOthers);
        return {
            kind: 'libero',
            team: T,
            comp: '2',
            out: target,
            inn: L.num,
            regular: false,
            swap: L.on,
            sit: 'libero_no_rally',
            text: 'Rimpiazzo del Libero (' + t.def.label + '): il Libero n. ' + L.num + ' esce per il n. ' + L.on + ' e rientra subito al posto del n. ' + target + ', senza un’azione di gioco completata in mezzo.',
            expected: t.delays ? 'delay_penalty' : 'delay_warning'
        };
    };

    Match.prototype.timeoutRequest = function (T) {
        const t = this.teams[T];
        if (t.timeouts >= 2) {
            return {
                kind: 'timeout', team: T, comp: '2', sit: 'timeout_third',
                text: 'L’allenatore della ' + t.def.label + ' chiede un tempo di riposo.',
                expected: t.improper === 0 ? 'reject_improper' : (t.delays ? 'delay_penalty' : 'delay_warning')
            };
        }
        return {
            kind: 'timeout', team: T, comp: '2', sit: 'timeout_ok',
            text: 'L’allenatore della ' + t.def.label + ' chiede un tempo di riposo.', expected: 'authorize'
        };
    };

    /** Substitution request: regular most of the time, otherwise one of the irregular cases. */
    Match.prototype.subRequest = function (T) {
        const t = this.teams[T];
        const S = t.subs;
        const onCourt = [0, 1, 2, 3, 4, 5].map(k => t.lineup[k]).filter(n => n !== t.libero.on);
        const lbl = t.def.label;
        const delayExp = t.delays ? 'delay_penalty' : 'delay_warning';
        const irregular = chance(0.3 + this.freqLevel() * 0.4);
        if (S.count >= MAX_SUBS) {
            const out = pick(onCourt);
            const inn = pick(t.reserves.filter(n => !S.reserveIn[n] && !S.reserveDone[n] && !t.out[n]).concat([0])) || 0;
            if (inn) return {
                kind: 'sub', team: T, comp: '2', sit: 'sub_seventh', out, inn,
                text: lbl + ': il n. ' + inn + ' è nella zona di sostituzione per il n. ' + out + '.',
                expected: t.improper === 0 ? 'reject_improper' : delayExp
            };
        }
        if (irregular) {
            const cases = [];
            // Not on the score sheet
            cases.push(() => {
                const out = pick(onCourt.filter(n => !S.starterBack[n]));
                const inn = pick(NOT_ON_SHEET[T]);
                return {
                    sit: 'sub_not_on_sheet',
                    out,
                    inn,
                    text: lbl + ': il n. ' + inn + ' è nella zona di sostituzione per il n. ' + out + '.'
                };
            });
            // A starter who is out tries to come back for a different player
            const outStarters = Object.keys(S.starterOut).map(Number).filter(n => !S.starterBack[n]);
            if (outStarters.length) cases.push(() => {
                const x = pick(outStarters);
                const y = S.starterOut[x];
                const z = pick(onCourt.filter(n => n !== y));
                return {
                    sit: 'sub_wrong_reentry',
                    out: z,
                    inn: x,
                    text: lbl + ': il n. ' + x + ' è nella zona di sostituzione per il n. ' + z + '.'
                };
            });
            // A reserve who already entered and left tries to enter again
            const done = Object.keys(S.reserveDone).map(Number);
            if (done.length) cases.push(() => {
                const y = pick(done);
                const out = pick(onCourt.filter(n => !S.starterOut[n] && !S.starterBack[n]).concat(onCourt).slice(0, 6));
                return {
                    sit: 'sub_reserve_twice',
                    out,
                    inn: y,
                    text: lbl + ': il n. ' + y + ' è nella zona di sostituzione per il n. ' + out + '.'
                };
            });
            // A starter who already came back tries to leave again
            const back = Object.keys(S.starterBack).map(Number).filter(n => onCourt.includes(n));
            if (back.length) cases.push(() => {
                const x = pick(back);
                const inn = pick(t.reserves.filter(n => !S.reserveIn[n] && !S.reserveDone[n]).concat(NOT_ON_SHEET[T]).slice(0, 4));
                return {
                    sit: 'sub_starter_twice',
                    out: x,
                    inn,
                    text: lbl + ': il n. ' + inn + ' è nella zona di sostituzione per il n. ' + x + '.'
                };
            });
            const c = pick(cases)();
            return Object.assign({kind: 'sub', team: T, comp: '2', expected: delayExp}, c);
        }
        // Regular: a reserve goes back out for its starter, or a fresh reserve comes in for a starter
        const reserveOnCourt = Object.keys(S.reserveIn).map(Number).filter(n => onCourt.includes(n) && !t.out[S.reserveIn[n]]);
        if (reserveOnCourt.length && chance(0.5)) {
            const y = pick(reserveOnCourt);
            const x = S.reserveIn[y];
            return {
                kind: 'sub', team: T, comp: '2', sit: 'sub_ok', out: y, inn: x, expected: 'authorize',
                text: lbl + ': il n. ' + x + ' è nella zona di sostituzione per il n. ' + y + '.'
            };
        }
        const starters = onCourt.filter(n => !S.starterOut[n] && !S.starterBack[n] && !S.reserveIn[n] && this.roleOf(T, n) !== 'S');
        const fresh = t.reserves.filter(n => !S.reserveIn[n] && !S.reserveDone[n] && !t.out[n]);
        if (!starters.length || !fresh.length) return null;
        const out = pick(starters), inn = pick(fresh);
        return {
            kind: 'sub', team: T, comp: '2', sit: 'sub_ok', out, inn, expected: 'authorize',
            text: lbl + ': il n. ' + inn + ' è nella zona di sostituzione per il n. ' + out + '.'
        };
    };

    /** Misconduct: the expected decision follows the scale of sanctions. */
    /**
     * Misconduct cases, from the examples used by the referees' committees: minor misconduct (verbal warning, then
     * official warning), rude conduct (penalty), offensive conduct (expulsion), threats / aggression (disqualification).
     * `bench`: done by a member who is not on court (warm-up area / bench).
     */
    const CONDUCT_CASES = {
        minor: [
            {say: 'Loro possono invadere e noi no?'},
            {say: 'La reteeeeee!'},
            {act: 'alza il braccio agitando un dito, come a dire «no, non è possibile»'},
            {act: 'applaude ironicamente dopo il fischio'},
            {act: 'allarga le braccia e commenta a voce alta la decisione appena presa'},
            {
                act: 'esce dall’area di riscaldamento e si ferma nella zona libera durante un’azione per protestare contro una decisione',
                bench: true
            },
        ],
        rude: [
            {say: 'Ma ce li hai gli occhi?'},
            {say: 'Stai arbitrando col c…!'},
            {say: 'Ma che caz… fischi?'},
            {say: 'Ammettilo, caz…!'},
            {act: 'bestemmia ad alta voce'},
            {act: 'si muove con fare minaccioso verso un avversario, ma poi ci ripensa'},
            {act: 'calcia con rabbia il pallone verso la tribuna dopo il fischio'},
        ],
        offensive: [
            {say: 'Sei un pagliaccio!'},
            {say: 'Vaffan…!'},
            {act: 'rivolge al 1° arbitro un gesto offensivo'},
        ],
        aggression: [
            {say: 'Ti aspetto fuori!'},
        ],
    };

    Match.prototype.conductEvent = function (T) {
        const t = this.teams[T];
        const onCourt = [0, 1, 2, 3, 4, 5].map(k => this.onCourt(T, k));
        const bench = t.roster.filter(n => !onCourt.includes(n) && !t.out[n]);
        const roll = Math.random();
        const level = roll < 0.45 ? 'minor' : roll < 0.78 ? 'rude' : roll < 0.93 ? 'offensive' : 'aggression';
        const c = pick(CONDUCT_CASES[level]);
        const who = c.bench && bench.length ? pick(bench) : pick(onCourt);
        const m = t.conduct.members[who] || {rude: 0, offensive: 0};
        const text = 'Il n. ' + who + ' della ' + t.def.label + (c.bench ? ' (in panchina)' : '') +
            (c.say ? ', rivolto agli arbitri: «' + c.say + '»' : ' ' + c.act + '.');
        const base = {kind: 'conduct', team: T, comp: '1', who, level, text};
        if (level === 'minor') {
            // Phase 1 verbal warning, phase 2 official warning (yellow card); after that, rude conduct for the team
            // After the official warning, every further minor misconduct (of any member, also the same one) is a
            // penalty: it does not escalate to expulsion (Figure 9 «qualsiasi ripetizione», IT 3.3.1)
            if (t.conduct.yellow) return Object.assign(base, {sit: 'conduct_minor_repeat', expected: 'red'});
            return Object.assign(base, {
                sit: t.conduct.verbal ? 'conduct_minor_second' : 'conduct_minor_first',
                expected: t.conduct.verbal ? 'yellow' : 'verbal'
            });
        }
        // Rude conduct of the same member: penalty, then expulsion, then disqualification (Rule 21.3, 21.4.2)
        if (level === 'rude') return Object.assign(base, m.rude >= 2 ? {
                sit: 'conduct_rude_third',
                expected: 'disqualification'
            }
            : {sit: m.rude ? 'conduct_rude_second' : 'conduct_rude', expected: m.rude ? 'expulsion' : 'red'});
        // Offensive conduct: expulsion, then disqualification for the second one of the same member (Rule 21.3.3.3)
        if (level === 'offensive') return Object.assign(base, m.offensive ? {
            sit: 'conduct_offensive_second',
            expected: 'disqualification'
        } : {sit: 'conduct_offensive', expected: 'expulsion'});
        return Object.assign(base, {sit: 'conduct_aggression', expected: 'disqualification'});
    };

    /** An event prepared at the start of the break may no longer make sense (e.g. after a penalty rotated the team). */
    Match.prototype.stillValid = function (e) {
        const t = this.teams[e.team];
        if (e.kind === 'case') {
            if (e.check && !e.check(this)) return false;
            if (e.refresh) e.refresh(this);
            return true;
        }
        if (e.kind === 'libero' && e.regular && !e.exit) {
            const k = t.lineup.indexOf(e.out);
            return t.libero.on === null && k >= 0 && !this.isFront(k) && !(k === 0 && this.serving === e.team);
        }
        if (e.kind === 'libero' && e.regular && e.exit) return t.libero.on === e.inn;
        // A substitution cannot involve the player the Libero is replacing (he is not on court)
        if (e.kind === 'sub') return t.lineup.includes(e.out) && e.out !== t.libero.on;
        if (e.kind === 'libero') return t.lineup.includes(e.out) || e.out === t.libero.num;
        return true;
    };

    /** Applies a break event after the decision (always the correct one, so the match stays consistent). */
    Match.prototype.applyBetween = function (e) {
        if (e.kind === 'case') return this.applyCase(e);
        const t = this.teams[e.team];
        const exp = e.expected || (e.regular ? 'authorize' : null);
        const res = {point: null};
        if (exp === 'delay_warning') {
            t.delays++;
            t.sanctions.push('Avvertimento per ritardo');
        }
        if (exp === 'delay_penalty') {
            t.delays++;
            t.sanctions.push('Penalizzazione per ritardo');
            res.point = other(e.team);
        }
        if (exp === 'reject_improper') {
            t.improper++;
        }
        if (e.kind === 'timeout' && exp === 'authorize') t.timeouts++;
        if (e.kind === 'sub' && exp === 'authorize') this.doSub(e.team, e.out, e.inn);
        if (e.kind === 'libero') {
            if (e.regular) {
                if (e.exit) t.libero.on = null; else t.libero.on = e.out;
                t.libero.lastRally = this.completedRallies;
                t.libero.log.push(e.exit ? 'L' + t.libero.num + ' → ' + e.inn : e.out + ' → L' + t.libero.num);
                this.swapPos(e.team, e.exit ? t.libero.num : e.out, e.exit ? e.inn : t.libero.num);
            } else {
                t.libero.log.push('Rimpiazzo irregolare respinto');
            }
        }
        if (e.kind === 'conduct') {
            const m = t.conduct.members[e.who] || (t.conduct.members[e.who] = {rude: 0, offensive: 0});
            // The count of rude / offensive conduct of the member drives the scale of sanctions
            if (e.level === 'rude' && (exp === 'red' || exp === 'expulsion' || exp === 'disqualification')) m.rude++;
            if (e.level === 'offensive' && (exp === 'expulsion' || exp === 'disqualification')) m.offensive = (m.offensive || 0) + 1;
            if (exp === 'verbal') {
                t.conduct.verbal = true;
                t.sanctions.push('Avvertimento verbale (n. ' + e.who + ')');
            }
            if (exp === 'yellow') {
                t.conduct.yellow = true;
                t.sanctions.push('Cartellino giallo (n. ' + e.who + ')');
            }
            if (exp === 'red') {
                t.sanctions.push('Penalizzazione (n. ' + e.who + ')');
                res.point = other(e.team);
            }
            // Expelled (for the set) or disqualified (for the match): to the locker room; on court he must be
            // substituted straight away (done by forcedSub, after the card has been shown)
            if (exp === 'expulsion') {
                t.sanctions.push('Espulsione (n. ' + e.who + ')');
                res.expelled = e.who;
                res.outFor = 'set';
            }
            if (exp === 'disqualification') {
                t.sanctions.push('Squalifica (n. ' + e.who + ')');
                res.expelled = e.who;
                res.outFor = 'match';
            }
        }
        if (res.point) {
            this.addPoint(res.point);
            // A penalty can rotate a team and bring the Libero to the front row: he is replaced straight away (Rule 19.3.2)
            res.followUp = ['A', 'B'].map(T => this.liberoNeed(T)).filter(x => x && x.exit);
            res.followUp.forEach(x => {
                x.user = this.userDecides(x.comp) && this.opts.libero;
            });
        }
        return res;
    };

    /**
     * Substitution of an expelled or disqualified member (Rule 15.8, 21.3.2.1, 21.3.3.1; Casistica 15.5):
     * a legal substitution if possible, otherwise an exceptional one (any bench player but the Libero and the
     * player he replaces), otherwise the team is incomplete. Returns what happened.
     */
    Match.prototype.forcedSub = function (T, who, outFor) {
        const t = this.teams[T], S = t.subs, L = t.libero;
        t.out[who] = outFor || 'set';
        // The Libero: the player he was replacing goes back on court; the Libero no longer plays
        if (who === L.num) {
            const back = L.on;
            if (L.second != null) {
                // Two Liberos: the second one replaces him directly (Rule 19.5)
                const sec = L.second;
                if (back != null) this.swapPos(T, L.num, sec);
                L.former.push(L.num);
                L.num = sec;
                L.second = null;
                L.lastRally = this.completedRallies;
                return back != null ? {kind: 'libero2', inn: sec} : {kind: 'libero2bench', inn: sec};
            }
            if (back != null) this.swapPos(T, L.num, back);
            L.on = null;
            L.inabile = true;
            return back != null ? {kind: 'libero', inn: back} : {kind: 'bench'};
        }
        const k = t.lineup.indexOf(who);
        if (k < 0) return {kind: 'bench'};              // a member not on court just leaves
        if (L.on === who) L.on = null;                     // he was off court, replaced by the Libero: the Libero leaves too
        const onCourt = t.lineup.slice();
        let inn = null, kind = 'regular';
        if (S.count < MAX_SUBS) {
            if (S.reserveIn[who] !== undefined && !t.out[S.reserveIn[who]]) inn = S.reserveIn[who];
            else if (TEAM_DEF[T].lineup.includes(who) && !S.starterOut[who] && !S.starterBack[who]) {
                const fresh = t.reserves.filter(n => !S.reserveIn[n] && !S.reserveDone[n] && !t.out[n] && !onCourt.includes(n));
                // The coach sends in a reserve of the same role when there is one
                const same = fresh.filter(n => this.roleOf(T, n) === this.roleOf(T, who));
                inn = same.length ? pick(same) : fresh.length ? pick(fresh) : null;
            }
        }
        if (inn != null) {
            this.doSub(T, who, inn);
            return {kind, inn};
        }
        // Exceptional substitution: any player on the bench, except the Libero and the player he replaces
        const benchPl = t.roster.filter(n => !onCourt.includes(n) && !t.out[n] && !t.injured[n] && n !== L.num && n !== L.on && !L.former.includes(n));
        if (benchPl.length) {
            inn = pick(benchPl);
            t.lineup[k] = inn;
            S.list.push(inn + ' ⇄ ' + who + ' (eccezionale)');
            S.exceptional = (S.exceptional || 0) + 1;
            this.swapPos(T, who, inn);
            return {kind: 'exceptional', inn};
        }
        // No substitution possible: the team is incomplete for the set (Rule 6.4.3)
        this.incomplete(T);
        return {kind: 'incomplete'};
    };

    // ======================================================================================
    // Injuries and Libero re-designation (cases decided between two rallies)
    // ======================================================================================

    const INJURY_OPTIONS = {
        regular: 'Sostituzione regolare',
        exceptional: 'Sostituzione eccezionale',
        libero_in: 'Entra il Libero al posto dell’infortunato',
        recovery: 'Tempo di recupero di 3 minuti',
        incomplete: 'Squadra incompleta: perde il set',
    };
    const REDESIGN_OPTIONS = {authorize: 'Autorizza la ridesignazione', reject: 'Respingi: non è consentita'};

    const scoreTxt = M => 'sul punteggio di ' + M.score.A + '–' + M.score.B;

    /** Bench players who can come in (not the Libero, the player he replaces, the injured or the expelled ones). */
    Match.prototype.benchPlayers = function (T) {
        const t = this.teams[T], L = t.libero;
        return t.roster.filter(n => !t.lineup.includes(n) && !t.out[n] && !t.injured[n] && n !== L.num && n !== L.on && !L.former.includes(n));
    };

    /** The regular substitute of a player (Rule 15.6), or null when a regular substitution is not possible. */
    Match.prototype.regularPartner = function (T, who) {
        const t = this.teams[T], S = t.subs;
        if (S.count >= MAX_SUBS) return null;
        if (S.reserveIn[who] !== undefined) {
            const st = S.reserveIn[who];
            return !t.out[st] && !t.injured[st] ? st : null;
        }
        if (TEAM_DEF[T].lineup.includes(who) && !S.starterOut[who] && !S.starterBack[who]) {
            const fresh = t.reserves.filter(n => !S.reserveIn[n] && !S.reserveDone[n] && !t.out[n] && !t.injured[n] && !t.lineup.includes(n) && n !== t.libero.num);
            const same = fresh.filter(n => this.roleOf(T, n) === this.roleOf(T, who));
            return same[0] || fresh[0] || null;
        }
        return null;
    };

    /**
     * A player on court is injured and cannot go on (Rule 15.7, 17.1.2): regular substitution if possible, otherwise
     * exceptional, otherwise the 3' recovery time (once per player), otherwise the team is incomplete (Rule 6.4.3).
     */
    Match.prototype.injuryCase = function (T, who, lead) {
        const t = this.teams[T], L = t.libero, lbl = t.def.label;
        if (who === L.num) return this.liberoInjuryCase(T);
        if (!t.lineup.includes(who)) return null;
        const c = {
            kind: 'case', type: 'injury', team: T, who, title: 'Giocatore infortunato', options: INJURY_OPTIONS,
            lead: lead || 'Il n. ' + who + ' della ' + lbl + ' è infortunato e non può continuare a giocare. ',
            check: M => M.teams[T].lineup.includes(who),
        };
        // The right answer depends on the substitutions, the bench and the recovery time at the moment of the
        // decision: worked out again just before the case is shown (stillValid)
        c.refresh = M => {
            const tt = M.teams[T], S = tt.subs;
            const partner = M.regularPartner(T, who), bench = M.benchPlayers(T);
            // Nobody on the bench, a back-row player and the Libero on the bench: the Libero may replace him
            // (Casistica 19.8); he must leave again when he reaches the front row
            const LL = tt.libero, k = tt.lineup.indexOf(who);
            const liberoIn = k >= 0 && !M.isFront(k) && !(k === 0 && M.serving === T) && LL.on === null && !LL.inabile && !tt.out[LL.num];
            const exp = partner != null ? 'regular' : bench.length ? 'exceptional' : liberoIn ? 'libero_in' : !tt.recovery[who] ? 'recovery' : 'incomplete';
            Object.assign(c, {
                expected: exp, partner, bench, comp: exp === 'incomplete' ? '1' : '2', sit: 'injury_' + exp,
                text: c.lead + 'È in posizione ' + ['I', 'II', 'III', 'IV', 'V', 'VI'][k] + (M.isFront(k) ? ' (zona d’attacco)' : ' (zona di difesa)') +
                    '; il Libero n. ' + LL.num + (LL.on === null ? ' è in panchina' : ' è in campo') + '. Sostituzioni della ' + lbl + ' nel set: ' + S.count + ' su ' + MAX_SUBS +
                    (bench.length ? '; in panchina: ' + bench.join(', ') : '; nessun giocatore disponibile in panchina') +
                    (tt.recovery[who] ? '; il n. ' + who + ' ha già avuto il tempo di recupero.' : '.'),
            });
            c.user = M.userDecides(c.comp);
        };
        c.refresh(this);
        return c;
    };

    /**
     * The Libero who replaced an injured back-row player has to leave the court (Casistica 19.8): the injured player
     * comes back if he has recovered, otherwise the team is declared incomplete at once.
     */
    Match.prototype.injuredBackCase = function (T) {
        const t = this.teams[T], L = t.libero, who = t.liberoFor, lbl = t.def.label;
        const ok = chance(0.55);
        return {
            kind: 'case', type: 'injured_back', team: T, who, exit: true, comp: ok ? '2' : '1', sit: 'injury_libero_exit',
            title: 'Il Libero deve uscire',
            text: 'Con la rotazione il Libero n. ' + L.num + ' della ' + lbl + ', entrato al posto del n. ' + who + ' infortunato, deve lasciare il campo. In panchina non c’è nessuno che possa sostituire; il n. ' + who +
                (ok ? ' dice di essersi ripreso e di poter giocare.' : ' non si è ripreso e non può giocare.'),
            options: {back: 'Rientra il n. ' + who + ' al posto del Libero', recovery: 'Tempo di recupero di 3 minuti', incomplete: 'Squadra incompleta: perde il set'},
            expected: ok ? 'back' : 'incomplete',
            check: M => M.teams[T].libero.on === who,
        };
    };

    /**
     * The Libero is injured (Rule 19.4.1). On court, the player he replaced comes back at once, even without a
     * completed rally in between (Rule 19.3.2.1, Casistica 19.12); then the coach may re-designate a new Libero.
     */
    Match.prototype.liberoInjuryCase = function (T) {
        const t = this.teams[T], L = t.libero, lbl = t.def.label;
        if (L.inabile || t.out[L.num]) return null;
        if (L.second != null) return this.secondLiberoCase(T, L.on !== null ? 'court' : 'bench');
        if (L.on === null) return this.redesignCase(T, 'declared');
        const back = L.on;
        // Since the Libero came in there may have been no completed rally (the one stopped for the injury is replayed)
        const noRally = L.lastRally === this.completedRallies;
        return {
            kind: 'case', type: 'libero_injured', team: T, who: L.num, back, comp: '2', sit: 'libero_injured_court',
            title: 'Libero infortunato',
            text: 'Il Libero n. ' + L.num + ' della ' + lbl + ' si è infortunato e non può continuare; è in campo al posto del n. ' + back + '.' +
                (noRally ? ' Da quando è entrato non c’è stata un’azione di gioco completata.' : ''),
            options: {
                back: 'Rientra subito il n. ' + back + ' (rimpiazzo)',
                wait: 'Il rimpiazzo non è possibile: serve prima un’azione completata',
                exceptional: 'Sostituzione eccezionale con un giocatore in panchina',
            },
            expected: 'back',
            check: M => M.teams[T].libero.on === back && !M.teams[T].libero.inabile,
        };
    };

    /**
     * Team with two Liberos (Rule 19.4.3, 19.5; Casistica 19.14) whose active Libero becomes unable to play:
     *  court: he is on court; the second Libero comes in directly in his place (allowed);
     *  bench / expelled: the coach asks to re-designate a new Libero (not allowed: the team plays with the other one).
     */
    Match.prototype.secondLiberoCase = function (T, where, reason) {
        const t = this.teams[T], L = t.libero, lbl = t.def.label;
        if (L.second == null) return null;
        const base = {kind: 'case', team: T, comp: '2', title: 'Squadra con due Libero', options: REDESIGN_OPTIONS};
        if (where === 'court') {
            const back = L.on;
            return Object.assign(base, {
                type: 'libero2_in', sit: 'libero2_replaces', expected: 'authorize', back, who: L.num,
                options: {authorize: 'Autorizza: entra il secondo Libero', reject: 'Respingi: deve rientrare il n. ' + back},
                text: 'Il Libero n. ' + L.num + ' della ' + lbl + ' si è infortunato ed è in campo al posto del n. ' + back + '. La ' + lbl + ' ha a referto due Libero: il secondo Libero, n. ' + L.second + ', si presenta nella zona di rimpiazzo per entrare direttamente al suo posto.',
                check: M => M.teams[T].libero.on === back && M.teams[T].libero.second != null,
            });
        }
        const fresh = t.reserves.filter(n => !t.lineup.includes(n) && !t.out[n] && !t.injured[n]);
        const cand = pick(fresh.length ? fresh : t.roster.filter(n => !t.lineup.includes(n)));
        if (cand == null) return null;
        const why = reason || (where === 'expelled' ? 'è stato espulso' : chance(0.5) ? 'si è infortunato' : 'è dichiarato dall’allenatore inabile a giocare');
        return Object.assign(base, {
            type: 'libero2_switch', sit: 'libero2_no_redesign', expected: 'reject', cand, who: L.num,
            text: 'Il Libero n. ' + L.num + ' della ' + lbl + ' ' + why + ' ed è in panchina. La ' + lbl + ' ha a referto due Libero (l’altro è il n. ' + L.second + '), ma l’allenatore chiede di ridesignare come Libero il n. ' + cand + ', che è in panchina.',
            check: M => M.teams[T].libero.second != null && M.teams[T].libero.on === null,
        });
    };

    /**
     * Request to re-designate a new Libero (Rule 19.4.2, 19.5): allowed for any player not on court except the one
     * replaced by the Libero, when the only Libero is (or is declared) unable to play. Variants:
     *  declared / injured / expelled: the coach names a bench player (allowed);
     *  court: the coach names a player who is on court (not allowed);
     *  return: the former Libero, recovered, asks to play again (not allowed).
     */
    Match.prototype.redesignCase = function (T, why) {
        const t = this.teams[T], L = t.libero, lbl = t.def.label, S = t.subs;
        const fresh = t.reserves.filter(n => !S.reserveIn[n] && !S.reserveDone[n] && !t.out[n] && !t.injured[n] && !t.lineup.includes(n) && !L.former.includes(n) && n !== L.num);
        const on = t.lineup.filter(n => n !== L.on);
        const base = {kind: 'case', type: 'redesign', team: T, comp: '2', title: 'Ridesignazione del Libero', options: REDESIGN_OPTIONS};
        if (why === 'return') {
            const old = L.redesigned[L.redesigned.length - 1];
            if (old == null) return null;
            return Object.assign(base, {
                sit: 'libero_return', expected: 'reject', old,
                text: 'L’allenatore della ' + lbl + ' comunica al 2° arbitro che il n. ' + old + ', il Libero sostituito con la ridesignazione, si è ripreso: chiede che torni a giocare come Libero al posto del n. ' + L.num + '.',
            });
        }
        if (why === 'court') {
            const cand = pick(on.filter(n => n !== t.def.captain || chance(0.5)));
            if (cand == null) return null;
            return Object.assign(base, {
                sit: 'libero_redesign_court', expected: 'reject', cand, why,
                text: 'Il Libero n. ' + L.num + ' della ' + lbl + ' non può più giocare. L’allenatore chiede al 2° arbitro di ridesignare come nuovo Libero il n. ' + cand + ', che in questo momento è in campo.',
                check: M => M.teams[T].lineup.includes(cand),
            });
        }
        if (!fresh.length) return null;
        const cand = pick(fresh);
        const reason = why === 'expelled' ? 'è stato espulso' : why === 'injured' ? 'si è infortunato' : 'è dichiarato dall’allenatore inabile a giocare';
        // A team that had two Liberos and has now lost the second one too may re-designate (Casistica 19.14)
        const both = t.twoLiberos && L.second == null;
        return Object.assign(base, {
            sit: both ? 'libero2_both' : why === 'declared' ? 'libero_declared' : 'libero_redesign_ok', expected: 'authorize', cand, why,
            text: 'Il Libero n. ' + L.num + ' della ' + lbl + ' ' + reason + ' ed è in panchina. ' +
                (both ? 'La squadra aveva a referto due Libero, ma anche l’altro (n. ' + L.former.filter(n => n !== L.num).join(', ') + ') non può più giocare' : 'La squadra ha a referto un solo Libero') +
                ': l’allenatore chiede al 2° arbitro di ridesignare come nuovo Libero il n. ' + cand + ', che è in panchina.',
            check: M => !M.teams[T].lineup.includes(cand) && M.teams[T].libero.on === null,
        });
    };

    /** An injury reported at a stop, or a Libero case, for the occasional events between two rallies. */
    Match.prototype.randomCase = function (T) {
        const t = this.teams[T], L = t.libero;
        const r = Math.random();
        // Libero cases: only with an active Libero, or a re-designated one
        if (r < 0.15 && L.on === null && !L.inabile && !t.out[L.num]) return L.second != null ? this.secondLiberoCase(T, 'bench') : this.redesignCase(T, chance(0.6) ? 'declared' : 'court');
        if (r < 0.22 && L.redesigned.length && !L.inabile) return this.redesignCase(T, 'return');
        if (r < 0.32 && L.on !== null && !L.inabile) {
            return this.liberoInjuryCase(T);
        }
        const on = t.lineup.filter(n => n !== L.on);
        const who = pick(on);
        return this.injuryCase(T, who, 'A gioco fermo il n. ' + who + ' della ' + t.def.label + ' zoppica vistosamente e chiede di uscire per infortunio. ');
    };

    /** Applies a case (always its correct outcome, so the match stays consistent). */
    Match.prototype.applyCase = function (e) {
        const T = e.team, t = this.teams[T], L = t.libero, S = t.subs;
        const res = {point: null};
        const exp = e.expected;
        if (e.type === 'injury') {
            t.notes.push('Infortunio del n. ' + e.who + ' (' + scoreTxt(this) + ')');
            if (exp === 'regular') {
                this.doSub(T, e.who, e.partner);
                S.list[S.list.length - 1] += ' (infortunio)';
                res.text = 'Sostituzione regolare per infortunio: entra il n. ' + e.partner + ', esce il n. ' + e.who + '.';
                res.sub = {inn: e.partner, out: e.who};
            } else if (exp === 'exceptional') {
                const same = e.bench.filter(n => this.roleOf(T, n) === this.roleOf(T, e.who));
                const inn = same[0] || e.bench[0];
                const k = t.lineup.indexOf(e.who);
                t.lineup[k] = inn;
                t.injured[e.who] = true;
                S.list.push(inn + ' ⇄ ' + e.who + ' (eccezionale, infortunio)');
                S.exceptional = (S.exceptional || 0) + 1;
                this.swapPos(T, e.who, inn);
                t.notes.push('Sostituzione eccezionale: il n. ' + e.who + ' non può più rientrare');
                res.text = 'Sostituzione eccezionale: entra il n. ' + inn + ', il n. ' + e.who + ' non può più prendere parte alla gara.';
                res.sub = {inn, out: e.who};
            } else if (exp === 'libero_in') {
                // The Libero replaces the injured back-row player (Casistica 19.8)
                L.on = e.who;
                L.lastRally = this.completedRallies;
                L.log.push(e.who + ' → L' + L.num + ' (infortunio)');
                this.swapPos(T, e.who, L.num);
                t.liberoFor = e.who;
                res.text = 'Il Libero n. ' + L.num + ' entra al posto del n. ' + e.who + '. Quando arriverà in zona d’attacco dovrà rientrare il n. ' + e.who + ', se si è ripreso; altrimenti la squadra sarà incompleta.';
            } else if (exp === 'recovery') {
                t.recovery[e.who] = true;
                res.recovery = true;
                res.recovered = chance(0.6);
                if (res.recovered) res.text = 'Tempo di recupero di 3 minuti: poi il n. ' + e.who + ' riprende a giocare.';
                else {
                    res.text = 'Tempo di recupero di 3 minuti: il n. ' + e.who + ' non è in grado di riprendere, la ' + t.def.label + ' è incompleta e perde il set.';
                    this.incomplete(T);
                }
            } else {
                res.text = 'La ' + t.def.label + ' non può schierare sei giocatori: è dichiarata incompleta e perde il set.';
                this.incomplete(T);
            }
        }
        if (e.type === 'injured_back') {
            if (exp === 'back') {
                this.swapPos(T, L.num, e.who);
                L.on = null;
                L.lastRally = this.completedRallies;
                L.log.push('L' + L.num + ' → ' + e.who);
                t.liberoFor = null;
                res.text = 'Il n. ' + e.who + ' rientra al posto del Libero.';
            } else {
                res.text = 'Il n. ' + e.who + ' non può rientrare: la ' + t.def.label + ' è incompleta e perde il set.';
                this.incomplete(T);
            }
        }
        if (e.type === 'libero_injured') {
            this.swapPos(T, L.num, e.back);
            L.on = null;
            L.inabile = true;
            L.lastRally = this.completedRallies;
            L.log.push('L' + L.num + ' → ' + e.back + ' (infortunio)');
            t.notes.push('Infortunio del Libero n. ' + L.num + ' (' + scoreTxt(this) + ')');
            res.text = 'Il n. ' + e.back + ' rientra subito al posto del Libero infortunato.';
            // The coach does not have to re-designate at once (Casistica 19.2), but usually does
            if (chance(0.75)) res.followUp = [this.redesignCase(T, chance(0.75) ? 'injured' : 'court')].filter(Boolean);
        }
        if (e.type === 'libero2_in') {
            // The second Libero replaces the injured one directly; the team now has one Libero (Rule 19.4.3.1)
            const old = L.num;
            this.swapPos(T, old, L.second);
            L.former.push(old);
            L.num = L.second;
            L.second = null;
            L.lastRally = this.completedRallies;
            L.log.push('L' + old + ' → L' + L.num + ' (infortunio)');
            t.notes.push('Infortunio del Libero n. ' + old + ' (' + scoreTxt(this) + ')');
            res.text = 'Il secondo Libero n. ' + L.num + ' entra al posto del n. ' + old + ': da ora la ' + t.def.label + ' gioca con un solo Libero.';
            if (chance(0.3)) {
                const fresh = t.reserves.filter(n => !t.lineup.includes(n) && !t.out[n] && !t.injured[n]);
                if (fresh.length) res.followUp = [{
                    kind: 'case', type: 'libero2_switch', team: T, comp: '2', title: 'Squadra con due Libero', options: REDESIGN_OPTIONS,
                    sit: 'libero2_no_redesign', expected: 'reject', cand: pick(fresh), keep: true, who: old,
                    text: 'Dopo l’ingresso del secondo Libero n. ' + L.num + ', l’allenatore della ' + t.def.label + ' chiede di ridesignare un nuovo Libero al posto del n. ' + old + ' infortunato, per avere di nuovo due Libero.',
                }];
            }
        }
        if (e.type === 'libero2_switch') {
            // Re-designation refused: the team goes on with the remaining Libero
            if (!e.keep && L.second != null) {
                L.former.push(L.num);
                L.log.push('Libero n. ' + L.num + ' inabile: resta il n. ' + L.second);
                t.notes.push('Libero n. ' + L.num + ' inabile a giocare (' + scoreTxt(this) + ')');
                L.num = L.second;
                L.second = null;
                L.inabile = false;
            }
            res.text = 'Ridesignazione respinta: la ' + t.def.label + ' gioca con il Libero rimanente, n. ' + L.num + '.';
        }
        if (e.type === 'redesign' && exp === 'authorize') {
            if (!L.former.includes(L.num)) L.former.push(L.num);
            L.redesigned.push(L.num);
            const old = L.num;
            L.num = e.cand;
            L.on = null;
            L.inabile = false;
            // The re-designated Libero may come in at the next break (Rule 19.4.2.2)
            L.lastRally = this.completedRallies - 1;
            t.reserves = t.reserves.filter(n => n !== e.cand);
            L.log.push('Ridesignazione: Libero n. ' + e.cand + ' (al posto del n. ' + old + ')');
            t.notes.push('Ridesignazione del Libero: n. ' + e.cand + ' al posto del n. ' + old + ' (' + scoreTxt(this) + ')');
            res.text = 'Il n. ' + e.cand + ' è il nuovo Libero della ' + t.def.label + ' per il resto della gara: va registrato nelle Osservazioni del referto.';
        }
        if (e.type === 'redesign' && exp === 'reject') {
            res.text = e.sit === 'libero_return' ? 'Il n. ' + e.old + ' non può più rientrare in gioco.' : 'Ridesignazione respinta: il n. ' + e.cand + ' è in campo.';
            // A team whose Libero cannot play and that named a player on court may then name a bench player
            if (e.sit === 'libero_redesign_court' && chance(0.6)) res.followUp = [this.redesignCase(T, L.inabile ? 'injured' : 'declared')].filter(Boolean);
        }
        if (e.type === 'redesign' && e.why === 'declared' && exp === 'authorize') t.notes.push('Libero dichiarato inabile dall’allenatore');
        (res.followUp || []).forEach(x => {
            x.user = this.userDecides(x.comp);
        });
        return res;
    };

    /** The team cannot field six players: it is incomplete and loses the set (Rule 6.4.3). */
    Match.prototype.incomplete = function (T) {
        const O = other(T);
        this.score[O] = Math.max(this.opts.target, this.score[T] + 2, this.score[O]);
        this.teams[T].incomplete = true;
        this.over = true;
    };

    Match.prototype.doSub = function (T, out, inn) {
        const t = this.teams[T];
        const S = t.subs;
        const k = t.lineup.indexOf(out);
        if (k < 0) return;
        t.lineup[k] = inn;
        S.count++;
        S.list.push(inn + ' ⇄ ' + out);
        const starter = TEAM_DEF[T].lineup.includes(out);
        if (starter && !S.starterOut[out]) {
            S.starterOut[out] = inn;
            S.reserveIn[inn] = out;
        } else if (S.reserveIn[out] !== undefined && S.reserveIn[out] === inn) {
            S.starterBack[inn] = true;
            S.reserveDone[out] = true;
            delete S.reserveIn[out];
        }
        this.swapPos(T, out, inn);
    };

    Match.prototype.swapPos = function (T, outNum, inNum) {
        const p = this.pos[T + outNum];
        if (p) {
            this.pos[T + inNum] = {x: p.x, y: p.y};
            delete this.pos[T + outNum];
        }
    };

    // ======================================================================================
    // Points and rotation
    // ======================================================================================

    /** Decisive set (Rule 18.2.2): the teams change courts once, when the leading team reaches 8 points. */
    Match.prototype.needsCourtChange = function () {
        return !!this.opts.decisive && !this.courtsChanged && !this.over && Math.max(this.score.A, this.score.B) >= 8;
    };

    /**
     * Change of courts: the teams swap halves keeping the same positions (local coordinates), so every position
     * is mirrored through the centre of the court. Returns the positions before and after.
     */
    Match.prototype.changeCourts = function () {
        const from = {}, to = {};
        this.courtsChanged = true;
        this.side = {A: -this.side.A, B: -this.side.B};
        Object.keys(this.pos).forEach(k => {
            const p = this.pos[k];
            from[k] = {x: p.x, y: p.y};
            this.pos[k] = to[k] = {x: -p.x, y: -p.y};
        });
        return {from, to};
    };

    Match.prototype.addPoint = function (T) {
        this.score[T]++;
        if (this.serving !== T) {
            this.serving = T;
            const t = this.teams[T];
            t.lineup = t.lineup.slice(1).concat(t.lineup.slice(0, 1));
        }
        const a = this.score.A, b = this.score.B, tg = this.opts.target;
        if ((a >= tg || b >= tg) && Math.abs(a - b) >= 2) this.over = true;
    };

    // ======================================================================================
    // Rally construction
    // ======================================================================================

    /** Chooses what will happen in the next rally. */
    Match.prototype.planRally = function () {
        const o = this.opts;
        const sits = [];
        const add = (id, w) => sits.push([id, w]);
        add('pos_serving', 1);
        add('pos_receiving', 1);
        add('serve_foot', 0.7);
        add('serve_8s', 0.6);
        add('serve_net', 0.5);
        if (o.mode !== '2') add('serve_early', 0.5);
        add('four_hits', 0.8);
        add('block_plus_three', 0.6);
        add('net_touch', 1);
        add('centre_line', 0.8);
        add('back_attack', 0.7);
        add('libero_attack', 0.6);
        add('libero_set', 0.6);
        add('no_fault_close', 0.8);
        add('reach_beyond', 0.6);
        add('back_block', 0.5);
        add('back_block_try', 0.35);
        add('under_net', 0.4);
        add('antenna', 0.5);
        add('attack_serve', 0.4);
        add('block_serve', 0.4);
        add('serve_toss', 0.45);
        add('screening', 0.4);
        add('backboard', 0.45);
        add('injury', 0.4);
        add('interference', 0.35);
        if (o.aids) {
            add('catch', 0.8);
            add('double_contact', 0.8);
            add('double_first', 0.6);
            add('touched_out', 0.9);
        }
        // Faults (and errors that end the rally) follow the players' fault-proneness; tricky legal situations do not
        const legal = ['pos_serving', 'block_plus_three', 'double_first', 'no_fault_close', 'touched_out', 'back_block_try', 'backboard', 'injury', 'interference'];
        const m = this.foulLevel();
        sits.forEach(x => {
            if (!legal.includes(x[0])) x[1] *= m;
        });
        let sit = null;
        if (chance(Math.min(0.9, this.freqLevel() * (0.55 + 0.45 * Math.min(m, 1.6))))) {
            // Avoid repeating the same situation too often
            const total = sits.reduce((s, x) => s + x[1] / (1 + (this.lastSit[x[0]] || 0)), 0);
            let r = Math.random() * total;
            for (const [id, wt] of sits) {
                r -= wt / (1 + (this.lastSit[id] || 0));
                if (r <= 0) {
                    sit = id;
                    break;
                }
            }
            if (sit) this.lastSit[sit] = (this.lastSit[sit] || 0) + 1;
        }
        return {sit};
    };

    /**
     * Builds the rally timeline. t = 0 is the service authorisation (or, for a service before the whistle,
     * the moment the server hits). Returns an object read by sample() and evaluate().
     */
    Match.prototype.buildRally = function (plan) {
        const M = this;
        const sv = this.serving, rc = other(sv);
        const R = {
            plan, serving: sv, receiving: rc, keys: {}, moves: {}, ball: [], events: [], faults: [], slow: [],
            formations: {}, natural: null, endT: 0, holder: null, label: {},
            // Sides of the teams during this rally (they change at the 8th point of the decisive set: replays of
            // earlier rallies keep the sides they were played with)
            side: {A: this.side.A, B: this.side.B},
        };
        let sit = plan.sit;
        // Libero situations need the receiving team's Libero on court
        const rcTeam = this.teams[rc];
        if ((sit === 'libero_attack' || sit === 'libero_set') && rcTeam.libero.on === null) sit = plan.sit = null;
        this.rallyNo++;

        // ---- Formations at the moment of the service ----
        const forms = {};
        [sv, rc].forEach(T => {
            const serving = T === sv;
            const wantFault = (sit === 'pos_serving' && serving) || (sit === 'pos_receiving' && !serving);
            if (wantFault) {
                const ff = M.faultyFormation(T, serving);
                forms[T] = ff.f;
                R.posFault = {team: T, violation: ff.violation, text: M.describeViolation(T, ff.violation)};
            } else {
                let f, tries = 0;
                do {
                    f = M.legalFormation(T, serving);
                    tries++;
                } while (M.checkFormation(f, serving) && tries < 20);
                forms[T] = f;
            }
        });
        R.formations = forms;

        // ---- Keyframe helpers ----
        const keyOf = (T, n) => T + n;
        const track = key => (R.moves[key] = R.moves[key] || {p: [], z: [], pose: []});
        const at = (T, n, t, d, l, pose) => {
            const k = keyOf(T, n);
            const p = M.w(T, d, l);
            const tr = track(k);
            tr.p.push({t, x: p[0], y: p[1]});
            if (pose) tr.pose.push({t, pose});
            R.keys[k] = {team: T, num: n};
        };
        const atW = (T, n, t, x, y, pose) => {
            const k = keyOf(T, n);
            const tr = track(k);
            tr.p.push({t, x, y});
            if (pose) tr.pose.push({t, pose});
            R.keys[k] = {team: T, num: n};
        };
        const jump = (T, n, t, h, dur) => {
            const tr = track(keyOf(T, n));
            dur = dur || 0.75;
            tr.z.push({t: t - dur * 0.45, z: 0}, {t, z: h}, {t: t + dur * 0.55, z: 0});
        };
        const pose = (T, n, t, p) => track(keyOf(T, n)).pose.push({t, pose: p});
        /** The latest position keyframe of a player (where they stand from then on). */
        const lastKey = (T, n) => track(keyOf(T, n)).p.reduce((a, q) => (q.t > a.t ? q : a), {t: -1, x: 0, y: 0});
        /**
         * Attack run-up: the hitter backs off to the start of the approach, waits, runs in (a little from outside for
         * the wings), plants at the take-off and drifts forward in the air to the hit at t2 (jump peak).
         */
        const approach = (T, n, t2, aD, aL, middle) => {
            const run = middle ? 1.6 : 2.4, tTake = t2 - 0.38;
            const lS = clamp(aL + (Math.abs(aL) > 2 ? Math.sign(aL) * 0.5 : 0), -4.4, 4.4);
            const lk = lastKey(T, n);
            const tRun = Math.min(Math.max(tTake - (0.45 + run * 0.13), lk.t + 0.35), tTake - 0.3);
            const tReady = Math.max(tRun - 0.3, lk.t + 0.3);
            if (tReady < tRun - 0.08) at(T, n, tReady, aD + run, lS, 'ready');
            at(T, n, tRun, aD + run, lS, 'walk');
            at(T, n, tTake, aD + 0.3, aL, 'attack');
            at(T, n, t2 - 0.05, aD, aL, 'attack');
        };
        /**
         * Blocker: waits where they are and reads the set, then moves along the net (earlier if the way is long), plants
         * at the block spot a moment before the jump, so the squat and the take-off are visible.
         */
        const blockMove = (T, n, t2, l, setEnd) => {
            const lk = lastKey(T, n), dest = M.w(T, 0.35, l);
            const dist = Math.hypot(dest[0] - lk.x, dest[1] - lk.y);
            const tArr = t2 - 0.5;
            const tGo = Math.max(lk.t + 0.05, Math.min(setEnd + 0.05, tArr - 0.25 - dist / 4.5));
            if (lk.t >= 0 && tGo < tArr - 0.12) atW(T, n, tGo, lk.x, lk.y);
            at(T, n, tArr, 0.35, l, 'block');
        };
        const ball = (t0, t1, p0, p1, h, under) => {
            h = h || 0;
            // A flight that crosses the net always clears it (by at least 25 cm), unless it is meant to pass under it
            if (!under && p0[0] !== 0 && p1[0] !== 0 && Math.sign(p0[0]) !== Math.sign(p1[0])) {
                const u = p0[0] / (p0[0] - p1[0]);
                const line = p0[2] + (p1[2] - p0[2]) * u;
                const need = (NET_H + 0.25 - line) / (4 * u * (1 - u));
                if (need > h) h = need;
            }
            R.ball.push({t0, t1, p0, p1, h});
        };
        const ev = e => R.events.push(e);
        const fault = f => R.faults.push(f);

        // Initial positions: everyone in formation at t = 0
        const players = {};
        [sv, rc].forEach(T => {
            players[T] = [];
            for (let k = 0; k < 6; k++) {
                const n = M.onCourt(T, k);
                players[T].push(n);
                at(T, n, 0, forms[T][k].d, forms[T][k].l, k === 0 && T === sv ? 'stand' : 'ready');
            }
        });
        const server = M.onCourt(sv, 0);
        R.server = {team: sv, num: server};

        // Base defensive/attacking positions after the service
        const base = (T, k) => M.proForms() ? M.proBase(T, k) : [[6.6, -2.9], [1.1, -2.9], [1.1, 0], [1.1, 2.9], [6.6, 2.9], [7.0, 0]][k];
        const nAt = (T, k) => M.onCourt(T, k);
        const kOf = (T, n) => players[T].indexOf(n);

        // ---- Service ----
        let tHit = rnd(2.0, 4.2);
        if (sit === 'serve_8s') tHit = rnd(9.2, 9.8);
        if (sit === 'serve_early') tHit = rnd(1.2, 1.8);
        R.tHit = tHit;
        const sPos = forms[sv][0];
        const sl = clamp(sPos.l, -3.6, 3.6);
        let sd = sPos.d;
        if (sit === 'serve_foot') sd = 9.0 - rnd(0.02, 0.12); // on the end line / inside the court at the hit
        // Server walks to the service spot and bounces the ball
        at(sv, server, 0, sPos.d, sl, 'stand');
        at(sv, server, tHit - 0.9, sd + 0.45, sl, 'stand');
        at(sv, server, tHit - 0.05, sd, sl, 'serve');
        jump(sv, server, tHit, 0.35, 0.6);
        const hand = M.w(sv, sd - 0.25, sl - 0.25);
        const handP = [hand[0], hand[1], 2.75];
        R.holder = {team: sv, num: server, until: tHit - 0.75};
        if (sit === 'serve_toss' && chance(0.5)) {
            // The ball is tossed but not hit: it falls to the floor next to the server (Indicazioni tecniche 4.3.4)
            const tr = track(keyOf(sv, server));
            tr.pose = tr.pose.filter(q => q.t < tHit - 0.1);
            tr.z = [];
            pose(sv, server, tHit - 0.1, 'stand');
            const fl = M.w(sv, sd - 0.55, sl - 0.35);
            const tFloor = tHit + 0.45;
            ball(tHit - 0.75, tFloor, [hand[0], hand[1], 1.3], [fl[0], fl[1], BALL_R], 1.65);
            ev({t: tFloor, kind: 'land', x: fl[0], y: fl[1]});
            fault({
                t: tFloor, key: 'serve_toss', team: sv, comp: '1', sit,
                text: 'Il n. ' + server + ' lancia la palla per il servizio, poi non la colpisce e la lascia cadere a terra.'
            });
            R.tossDrop = true;
            R.endT = tFloor + 1.0;
            return this.finishRally(R);
        }
        if (sit === 'serve_toss') {
            // Served straight from the hand: the ball is never tossed or released (Rule 12.4.1)
            R.holder = {team: sv, num: server, until: tHit};
            ball(tHit - 0.05, tHit, [hand[0], hand[1], 1.35], [hand[0], hand[1], 1.45], 0);
            fault({
                t: tHit, key: 'serve_toss', team: sv, comp: '1', sit,
                text: 'Il n. ' + server + ' colpisce la palla tenendola in mano, senza lanciarla né lasciarla.'
            });
        } else {
            // Toss
            ball(tHit - 0.75, tHit, [hand[0], hand[1], 1.3], handP, 1.3);
        }
        ev({t: tHit, kind: 'contact', team: sv, num: server, what: 'serve'});
        if (sit === 'serve_8s') fault({
            t: 8.0,
            key: 'serve_8s',
            team: sv,
            comp: '1',
            sit,
            text: 'Il n. ' + server + ' ha colpito la palla dopo più di 8 secondi dal fischio.'
        });
        if (sit === 'serve_foot') fault({
            t: tHit,
            key: 'serve_foot',
            team: sv,
            comp: '1',
            sit,
            text: 'Al colpo di servizio il n. ' + server + ' tocca la linea di fondo.'
        });
        if (sit === 'serve_early') fault({
            t: tHit,
            key: 'serve_early',
            team: null,
            comp: '1',
            sit,
            text: 'Il n. ' + server + ' ha servito prima del fischio di autorizzazione.'
        });
        if (sit === 'screening') {
            // Screening (Rule 12.5.2): the serving team hides both the hit and the flight of the ball.
            //  individual: one player near the net, on the line of the service, waves his arms, moves sideways and
            //  jumps during the service (raising the hands above the head is forbidden, Rule 12.5.3);
            //  group: two or three players stand grouped shoulder to shoulder on that line (even without moving)
            const fr = [1, 2, 3].map(k => nAt(sv, k)).filter(n => n !== server);
            const individual = chance(0.5);
            const lbl = M.teams[sv].def.label;
            let nums;
            if (individual) {
                const n = fr[Math.floor(Math.random() * fr.length)];
                const l = clamp(sl * 0.85, -4.0, 4.0);
                at(sv, n, tHit - 1.6, 1.1, l, 'walk');
                at(sv, n, tHit - 1.0, 1.1, l - 0.4, 'block');
                at(sv, n, tHit - 0.55, 1.1, l + 0.4, 'block');
                at(sv, n, tHit - 0.1, 1.1, l - 0.2, 'block');
                at(sv, n, tHit + 0.2, 1.1, l + 0.3, 'block');
                jump(sv, n, tHit - 0.65, 0.3, 0.5);
                jump(sv, n, tHit - 0.05, 0.4, 0.6);
                nums = [n];
                fault({
                    t: tHit, key: 'screening', team: sv, comp: '1', sit: 'screening_individual',
                    text: 'Al servizio il n. ' + n + ' della ' + lbl + ', davanti al giocatore al servizio vicino alla rete, agita le braccia sopra la testa, si sposta lateralmente e salta: nasconde sia il colpo sia la traiettoria della palla (velo individuale).'
                });
            } else {
                nums = fr.slice(0, chance(0.6) ? 3 : 2);
                const l0 = clamp(sl * 0.8, -3.6, 3.6);
                nums.forEach((n, i) => {
                    const l = clamp(l0 + (i - (nums.length - 1) / 2) * 0.42, -4.2, 4.2);
                    at(sv, n, tHit - 1.8, 2.2, l, 'walk');
                    at(sv, n, tHit - 1.2, 2.2, l, 'stand');
                    at(sv, n, tHit + 0.15, 2.2, l, 'stand');
                });
                fault({
                    t: tHit, key: 'screening', team: sv, comp: '1', sit: 'screening_group',
                    text: 'Al servizio i n. ' + nums.join(', ') + ' della ' + lbl + ' stanno raggruppati, spalla a spalla, sulla linea tra il giocatore al servizio e la rete: insieme nascondono sia il colpo sia la traiettoria della palla (velo collettivo).'
                });
            }
            R.screen = {team: sv, nums, kind: individual ? 'individual' : 'group'};
            R.slow.push(tHit - 0.2);
        }
        if (R.posFault) {
            const pf = R.posFault;
            if (pf.team === sv) {
                // FIPAV 2026/27 experiment (Normative federali 4.2): the serving team may take any position at the service hit
                R.trap = {
                    sit: 'pos_serving',
                    team: sv,
                    text: 'Al colpo di servizio la ' + M.teams[sv].def.label + ' (al servizio) non rispetta l’ordine di rotazione: ' + pf.text + ' Con la sperimentazione 2026/27 la squadra al servizio è libera di posizionarsi come vuole.'
                };
            } else {
                fault({t: tHit, key: 'pos_fault', team: pf.team, comp: '2', sit: 'pos_receiving', text: pf.text});
            }
        }

        // After the hit, everyone may move to the base positions
        [sv, rc].forEach(T => {
            for (let k = 0; k < 6; k++) {
                const n = nAt(T, k);
                if (T === sv && k === 0) {
                    const b = base(T, 0);
                    at(T, n, tHit + 0.5, sd - 0.6, sl, 'walk');
                    at(T, n, tHit + 1.6, b[0], b[1], 'ready');
                    continue;
                }
                const b = base(T, k);
                if (!(R.screen && R.screen.team === T && R.screen.nums.includes(n))) at(T, n, tHit + 0.25, forms[T][k].d, forms[T][k].l, 'ready');
                at(T, n, tHit + 1.4, T === rc && !M.isFront(k) ? forms[T][k].d * 0.4 + b[0] * 0.6 : b[0], T === rc && !M.isFront(k) ? forms[T][k].l * 0.5 + b[1] * 0.5 : b[1], 'ready');
            }
        });

        // ---- Service outcome ----
        const serveFaulty = sit === 'serve_net';
        const serveOut = !sit && chance(0.06);
        const ace = !sit && !serveOut && chance(0.05);
        // Receiver: a back-row non-setter (or the Libero), close to where the serve lands
        const recvCands = [0, 4, 5].map(k => nAt(rc, k)).filter(n => M.roleOf(rc, n) !== 'S' && !(M.proForms() && M.roleOf(rc, n) === 'O') && !((sit === 'libero_attack' || sit === 'libero_set') && M.roleOf(rc, n) === 'L'));
        let receiver = pick(recvCands.length ? recvCands : [0, 4, 5].map(k => nAt(rc, k)).filter(n => M.roleOf(rc, n) !== 'S'));
        // If only the Libero can receive, the Libero situations give way to a normal rally
        if ((sit === 'libero_attack' || sit === 'libero_set') && M.roleOf(rc, receiver) === 'L') sit = plan.sit = null;
        const rk = kOf(rc, receiver);
        const rPoint = {
            d: clamp(forms[rc][rk].d + rnd(-0.5, 0.5), 4.5, 8.2),
            l: clamp(forms[rc][rk].l + rnd(-0.8, 0.8), -4.0, 4.0)
        };

        let t = tHit;
        const flight = rnd(1.05, 1.35);
        if (serveFaulty) {
            // Into the net, falls back on the serving side
            const netP = [0, -M.side[sv] * sl * 0.6, NET_H - 0.35];
            ball(t, t + 0.75, handP, netP, 0.6);
            const back = M.w(sv, rnd(0.6, 1.4), sl * 0.6);
            ball(t + 0.75, t + 1.3, netP, [back[0], back[1], BALL_R], 0.15);
            ev({t: t + 0.75, kind: 'net', y: netP[1], strong: true, amp: -M.side[sv] * 0.20});
            fault({t: t + 0.75, key: 'serve_net', team: sv, comp: '1', sit, text: 'Il servizio non supera la rete.'});
            R.natural = {t: t + 1.3, key: 'serve_net', team: sv, noWhistle: true};
            R.endT = t + 1.3;
            return this.finishRally(R);
        }
        if (sit === 'attack_serve' || sit === 'block_serve') {
            // A short, high service attacked (or blocked) by a front-row player of the receiving team above the net
            const blk = sit === 'block_serve';
            const fr = [1, 2, 3].map(k => nAt(rc, k)).filter(n => n !== M.teams[rc].libero.num);
            const who = pick(fr);
            const k0 = kOf(rc, who);
            const yl = clamp(forms[rc][k0].l + rnd(-0.6, 0.6), -3.6, 3.6);
            const dC = blk ? 0.3 : 0.9;
            const hitP = (() => {
                const w = M.w(rc, dC, yl);
                return [w[0], w[1], NET_H + (blk ? 0.3 : 0.45)];
            })();
            const tC = t + rnd(0.95, 1.1);
            // The player goes straight to the net: drop the generic moves after the service
            const tr = track(keyOf(rc, who));
            tr.p = tr.p.filter(q => q.t <= tHit + 0.3);
            tr.pose = tr.pose.filter(q => q.t <= tHit + 0.3);
            ball(t, tC, handP, hitP, 1.0);
            at(rc, who, tC - 0.45, dC + (blk ? 0 : 0.8), yl, blk ? 'block' : 'walk');
            at(rc, who, tC - 0.05, dC, yl, blk ? 'block' : 'attack');
            jump(rc, who, tC, blk ? 0.5 : 0.35, 0.8);
            at(rc, who, tC + 0.7, dC + 0.4, yl, 'ready');
            ev({t: tC, kind: 'contact', team: rc, num: who, what: blk ? 'block' : 'attack'});
            const lp = M.w(sv, blk ? rnd(0.8, 2.5) : rnd(2, 6), rnd(-3.5, 3.5));
            const tl = tC + (blk ? 0.6 : 0.45);
            ball(tC, tl, hitP, [lp[0], lp[1], BALL_R], blk ? 0.25 : 0.05);
            ev({t: tl, kind: 'land', x: lp[0], y: lp[1]});
            fault({
                t: tC, key: sit, team: rc, comp: 'both', sit, text: blk
                    ? 'Il n. ' + who + ' mura il servizio della squadra avversaria.'
                    : 'Il n. ' + who + ' attacca la palla di servizio avversaria nella zona d’attacco, quando è interamente sopra il bordo superiore della rete.'
            });
            R.slow.push(tC - 0.05);
            R.natural = {t: tl, key: 'in', team: sv, land: lp};
            R.endT = tl + 0.2;
            return this.finishRally(R);
        }
        if (serveOut || ace) {
            const land = serveOut ? this.outPoint(rc) : {d: rnd(4, 8.3), l: rnd(-4, 4)};
            const lp = M.w(rc, land.d, land.l);
            ball(t, t + flight, handP, [lp[0], lp[1], BALL_R], 1.6);
            ev({t: t + flight, kind: 'land', x: lp[0], y: lp[1]});
            // team: for 'in' the court where the ball landed, for 'out' the team that sent it
            R.natural = {
                t: t + flight,
                key: serveOut ? 'out' : 'in',
                team: serveOut ? sv : rc,
                borderline: !!land.borderline,
                land: lp,
                noWhistle: true
            };
            R.endT = t + flight;
            return this.finishRally(R);
        }
        const rp = M.w(rc, rPoint.d, rPoint.l);
        t += flight;
        ball(tHit, t, sit === 'serve_toss' ? [hand[0], hand[1], 1.45] : handP, [rp[0], rp[1], 0.75], sit === 'serve_toss' ? 2.3 : 1.7);
        at(rc, receiver, t - 0.15, rPoint.d, rPoint.l, 'pass');
        at(rc, receiver, t + 0.3, rPoint.d, rPoint.l, 'pass');
        ev({t, kind: 'contact', team: rc, num: receiver, what: 'reception'});

        // ---- Possessions ----
        let T = rc;
        let touchT = t, touchP = [rp[0], rp[1], 0.75], firstBy = receiver;
        let exchanges = sit ? 1 : (chance(0.55) ? 1 : chance(0.6) ? 2 : 3);
        if (sit === 'block_plus_three' || sit === 'touched_out') exchanges = Math.max(exchanges, 1);
        let blockTouchedBefore = false;
        for (let ex = 0; ex < 6; ex++) {
            const isLast = ex >= exchanges - 1;
            const injectHere = ex === 0; // situations are placed in the first possession
            const s = sit;
            const front = [1, 2, 3].map(k => nAt(T, k));
            const back = [0, 4, 5].map(k => nAt(T, k));
            const setter = players[T].find(n => M.roleOf(T, n) === 'S');
            const L = M.teams[T].libero.num;
            // --- First touch ---
            if (injectHere && s === 'double_first' && T === rc) {
                // Two contacts in the same action at the first team hit: legal (Rule 9.2.3.2)
                ev({t: touchT + 0.07, kind: 'contact', team: T, num: firstBy, what: 'double-first'});
                R.slow.push(touchT);
                R.trap = {
                    sit: 'double_first',
                    team: T,
                    text: 'Il n. ' + firstBy + ' tocca la palla due volte in ricezione, nella stessa azione.'
                };
            }
            if (injectHere && s === 'backboard' && T === rc) {
                // The reception goes out of the court and hits a basketball backboard. Behind the receiving team's own
                // end line the last touch is of the team on that side: ball touched; over the net, behind the servers'
                // end line, the last touch is of the team on the other side: ball out (Indicazioni tecniche 4.3.12)
                const over = chance(0.5);
                const side = M.side[over ? sv : rc];
                const bp = [side * (BOARD.x - 0.05), rnd(-BOARD.w * 0.7, BOARD.w * 0.7), rnd(BOARD.z0 + 0.2, BOARD.z1 - 0.15)];
                const tB = touchT + rnd(1.1, 1.4);
                ball(touchT, tB, touchP, bp, over ? 2.6 : 2.2);
                const fl = [side * (BOARD.x - rnd(0.6, 1.2)), bp[1] + rnd(-0.6, 0.6), BALL_R];
                ball(tB, tB + 0.7, bp, fl, 0.15);
                ev({t: tB, kind: 'object', x: bp[0], y: bp[1], z: bp[2]});
                ev({t: tB + 0.7, kind: 'land', x: fl[0], y: fl[1]});
                R.natural = {t: tB, key: over ? 'out' : 'touched_out', team: rc, board: true, over};
                R.endT = tB + 1.1;
                return this.finishRally(R);
            }
            if (injectHere && s === 'under_net') {
                // The first touch sends the ball completely under the net, into the opponents' court
                const O = other(T);
                const ul = clamp(M.local(T, touchP[0], touchP[1]).l + rnd(-1, 1), -3.5, 3.5);
                const pass = M.w(O, rnd(1.5, 3), ul);
                const tU = touchT + rnd(1.0, 1.2);
                ball(touchT, tU, touchP, [pass[0], pass[1], BALL_R], 0.2, true);
                ev({t: tU, kind: 'land', x: pass[0], y: pass[1]});
                const uC = touchP[0] / (touchP[0] - pass[0]);
                fault({
                    t: touchT + (tU - touchT) * uC + 0.05,
                    key: 'under_net',
                    team: T,
                    comp: '1',
                    sit: s,
                    text: 'Il tocco del n. ' + firstBy + ' manda la palla completamente sotto la rete, nel campo avversario.'
                });
                R.slow.push(touchT + (tU - touchT) * uC - 0.1);
                R.natural = {t: tU, key: 'in', team: O, land: pass};
                R.endT = tU + 0.3;
                return this.finishRally(R);
            }
            // --- Set ---
            let setBy = setter;
            if (firstBy === setter) setBy = front.find(n => n !== setter) || front[0];
            if (injectHere && s === 'libero_set' && back.includes(L) === false && players[T].includes(L) === false) { /* Libero not on court */
            }
            let liberoSets = false;
            if (injectHere && s === 'libero_set' && players[T].includes(L) && firstBy !== L) {
                setBy = L;
                liberoSets = true;
            }
            const setD = liberoSets ? rnd(1.6, 2.6) : 0.8, setL = -1.1;
            const setP3 = (() => {
                const w = M.w(T, setD, setL);
                return [w[0], w[1], liberoSets ? 2.2 : 2.45];
            })();
            const t1 = touchT + rnd(1.0, 1.25);
            ball(touchT, t1, touchP, setP3, 2.2);
            at(T, setBy, t1 - 0.2, setD + 0.15, setL, 'set');
            at(T, setBy, t1 + 0.3, setD + 0.15, setL, 'set');
            pose(T, setBy, t1 + 0.6, 'ready');
            ev({t: t1, kind: 'contact', team: T, num: setBy, what: liberoSets ? 'libero-set' : 'set'});
            let setEnd = t1, setStart = setP3;
            if (injectHere && s === 'catch') {
                R.holdUntil = {t0: t1, t1: t1 + 0.42, p: setP3};
                setEnd = t1 + 0.42;
                fault({
                    t: t1 + 0.42,
                    key: 'catch',
                    team: T,
                    comp: '1',
                    sit: s,
                    text: 'Il palleggio del n. ' + setBy + ' ferma la palla prima di rilanciarla.'
                });
                R.slow.push(t1);
            }
            if (injectHere && s === 'double_contact') {
                // The ball comes off one hand and slips away from the net, a little higher, to the other hand
                const w2 = M.w(T, setD + 0.3, setL), p2 = [w2[0], w2[1], setP3[2] + 0.12];
                ball(t1, t1 + 0.22, setP3, p2, 0.1);
                setStart = p2;
                setEnd = t1 + 0.22;
                ev({t: setEnd, kind: 'contact', team: T, num: setBy, what: 'second-touch'});
                fault({
                    t: setEnd,
                    key: 'double_contact',
                    team: T,
                    comp: '1',
                    sit: s,
                    text: 'Il n. ' + setBy + ' tocca la palla due volte di seguito in palleggio.'
                });
                R.slow.push(t1);
            }

            // --- Attack (or free ball / fourth touch) ---
            const fourHits = injectHere && s === 'four_hits';
            let attacker, aD, aL, aZ;
            const backAttack = injectHere && s === 'back_attack';
            const liberoAttack = injectHere && s === 'libero_attack' && players[T].includes(L);
            if (liberoAttack) {
                attacker = L;
                aD = rnd(1.4, 2.6);
                aL = rnd(-1.5, 1.5);
                aZ = NET_H + rnd(0.25, 0.45);
            } else if (backAttack) {
                const bk = back.filter(n => n !== L && n !== setBy && M.roleOf(T, n) !== 'S');
                attacker = bk.length ? pick(bk) : back[0];
                aD = rnd(1.7, 2.3);
                aL = rnd(-1.2, 1.2);
                aZ = NET_H + rnd(0.5, 0.8);
            } else {
                const opts = front.filter(n => n !== setBy && n !== L);
                attacker = pick(opts.length ? opts : front);
                const k = kOf(T, attacker);
                aD = 0.7;
                aL = k === 1 ? -3.3 : k === 3 ? 3.3 : 0.4;
                aZ = 3.0;
                if (k === 2) {
                    aD = 0.6;
                    aZ = 2.9;
                }
            }
            let t2 = setEnd + (Math.abs(aL - setL) > 2.5 ? rnd(1.0, 1.2) : rnd(0.55, 0.75));
            const aP = (() => {
                const w = M.w(T, aD, aL);
                return [w[0], w[1], aZ];
            })();
            if (fourHits) {
                // Third touch is a high pass to a teammate, who sends the ball over with a fourth touch
                const helper = back.find(n => n !== setBy && n !== firstBy) || back[0];
                const hp = M.w(T, 3.2, rnd(-1, 1));
                const third = [hp[0], hp[1], 1.2];
                ball(setEnd, t2, setStart, third, 2.0);
                at(T, helper, t2 - 0.25, 3.2, M.local(T, hp[0], hp[1]).l, 'pass');
                ev({t: t2, kind: 'contact', team: T, num: helper, what: 'third'});
                const t3 = t2 + rnd(0.9, 1.1);
                const fourth = front.find(n => n !== setBy) || front[0];
                const fp = M.w(T, 1.4, rnd(-1.5, 1.5));
                ball(t2, t3, third, [fp[0], fp[1], 2.4], 1.6);
                at(T, fourth, t3 - 0.2, 1.4, M.local(T, fp[0], fp[1]).l, 'set');
                ev({t: t3, kind: 'contact', team: T, num: fourth, what: 'fourth'});
                fault({
                    t: t3,
                    key: 'four_hits',
                    team: T,
                    comp: '1',
                    sit: s,
                    text: 'La ' + M.teams[T].def.label + ' tocca la palla quattro volte prima di rinviarla.'
                });
                // Free ball over the net and caught by the opponents' reception
                const O = other(T);
                const dp = {d: rnd(4.5, 7), l: rnd(-3, 3)};
                const dw = M.w(O, dp.d, dp.l);
                const t4 = t3 + 1.3;
                ball(t3, t4, [fp[0], fp[1], 2.4], [dw[0], dw[1], 0.75], 2.2);
                const dg = [0, 4, 5].map(k => nAt(O, k))[0];
                at(O, dg, t4 - 0.2, dp.d, dp.l, 'pass');
                R.natural = {t: t4 + 0.6, key: 'four_hits', team: T};
                R.endT = t4 + 0.6;
                return this.finishRally(R);
            }
            if (injectHere && s === 'reach_beyond') {
                // Tight set on the net: an opponent blocker touches the ball in the attackers' space before the attack hit
                const O = other(T);
                const tp = (() => {
                    const w = M.w(T, 0.25, aL);
                    return [w[0], w[1], NET_H + 0.3];
                })();
                ball(setEnd, t2, setStart, tp, 1.4);
                approach(T, attacker, t2 + 0.1, 0.7, aL, kOf(T, attacker) === 2);
                jump(T, attacker, t2 + 0.1, 0.6, 0.85);
                pose(T, attacker, t2 + 0.6, 'ready');
                const oF = [1, 2, 3].map(k => nAt(O, k)).filter(n => n !== M.teams[O].libero.num);
                const who = oF.slice().sort((a, b) => Math.abs((M.pos[O + a] || {y: 0}).y - tp[1]) - Math.abs((M.pos[O + b] || {y: 0}).y - tp[1]))[0];
                const lo = clamp(M.local(O, 0, tp[1]).l, -4.2, 4.2);
                at(O, who, t2 - 0.35, 0.3, lo, 'block');
                jump(O, who, t2, 0.75, 0.8);
                pose(O, who, t2 + 0.7, 'ready');
                ev({t: t2, kind: 'contact', team: O, num: who, what: 'block'});
                const lp = M.w(T, rnd(1, 3), clamp(aL + rnd(-1, 1), -4, 4));
                ball(t2, t2 + 0.45, tp, [lp[0], lp[1], BALL_R], 0.05);
                ev({t: t2 + 0.45, kind: 'land', x: lp[0], y: lp[1]});
                fault({
                    t: t2,
                    key: 'reach_beyond',
                    team: O,
                    comp: '1',
                    sit: s,
                    text: 'Il n. ' + who + ' a muro tocca la palla nello spazio avversario prima che il n. ' + attacker + ' possa attaccarla.'
                });
                R.slow.push(t2 - 0.08);
                R.natural = {t: t2 + 0.45, key: 'in', team: T, land: lp};
                R.endT = t2 + 0.65;
                return this.finishRally(R);
            }
            ball(setEnd, t2, setStart, aP, liberoSets ? 2.4 : 1.9);
            if (backAttack) {
                // The back-row player runs in from the back zone, crosses the attack line and takes off clearly inside the
                // front zone (Rule 13.2.3, 13.3.3): the take-off point is well in front of the 3 m line
                at(T, attacker, t2 - 1.05, 4.6, aL, 'walk');
                at(T, attacker, t2 - 0.45, aD + 0.15, aL, 'walk');
                at(T, attacker, t2 - 0.05, aD, aL, 'attack');
            } else approach(T, attacker, t2, aD, aL, kOf(T, attacker) === 2 && !liberoAttack);
            // Jump: the hitting hand (about 2.45 m standing, arm up) meets the ball at the top of the jump
            jump(T, attacker, t2, clamp(aZ - 2.45, 0.3, 0.8), 0.85);
            pose(T, attacker, t2 + 0.5, 'ready');
            ev({t: t2, kind: 'contact', team: T, num: attacker, what: 'attack'});
            if (liberoAttack) fault({
                t: t2 + 0.12,
                key: 'libero_attack',
                team: T,
                comp: 'both',
                sit: s,
                text: 'Il Libero n. ' + L + ' completa un attacco con la palla interamente sopra il bordo superiore della rete.'
            });
            if (backAttack) fault({
                t: t2 + 0.12,
                key: 'back_attack',
                team: T,
                comp: 'both',
                sit: s,
                text: 'Il difensore n. ' + attacker + ' (in seconda linea) stacca davanti alla linea d’attacco, dentro la zona d’attacco, e colpisce la palla interamente sopra il bordo superiore della rete.'
            });
            if (liberoSets) {
                if (aZ > NET_H + 0.2) fault({
                    t: t2 + 0.12,
                    key: 'libero_set',
                    team: T,
                    comp: '1',
                    sit: s,
                    text: 'Il n. ' + attacker + ' attacca sopra la rete una palla alzata in palleggio dal Libero n. ' + L + ' che si trova nella zona d’attacco.'
                });
            }

            if (injectHere && s === 'antenna') {
                // The attack hits the antenna, then falls outside the court
                const sideL = aL >= 0 ? 4.5 : -4.5;
                const ap = M.w(T, 0, sideL);
                const hitA = [0, ap[1], NET_H + 0.45];
                ball(t2, t2 + 0.28, aP, hitA, 0, true);
                ev({t: t2 + 0.28, kind: 'net', y: hitA[1], strong: true, amp: -M.side[T] * 0.24});
                const fall = [rnd(-1.2, 1.2), ap[1] + Math.sign(ap[1]) * rnd(0.9, 1.6), BALL_R];
                ball(t2 + 0.28, t2 + 0.95, hitA, fall, 0.25, true);
                ev({t: t2 + 0.95, kind: 'land', x: fall[0], y: fall[1]});
                fault({
                    t: t2 + 0.28,
                    key: 'antenna',
                    team: T,
                    comp: hitA[1] > 0 ? 'both' : '1',
                    sit: s,
                    text: 'L’attacco del n. ' + attacker + ' colpisce l’antenna.'
                });
                R.slow.push(t2 + 0.2);
                R.natural = {t: t2 + 0.95, key: 'out', team: T, land: fall};
                R.endT = t2 + 1.1;
                return this.finishRally(R);
            }
            // --- Block ---
            const O = other(T);
            const oFront = [1, 2, 3].map(k => nAt(O, k)).filter(n => n !== M.teams[O].libero.num);
            const bY = aP[1];
            const blockers = oFront.slice().sort((a, b) => Math.abs((M.pos[O + a] || {y: 0}).y - bY) - Math.abs((M.pos[O + b] || {y: 0}).y - bY)).slice(0, chance(0.5) ? 2 : 1);
            const backBlockSit = injectHere && (s === 'back_block' || s === 'back_block_try');
            if (!backBlockSit) blockers.forEach((n, i) => {
                const l = M.local(O, 0.35, bY + (i ? (i % 2 ? 0.55 : -0.55) : 0)).l;
                blockMove(O, n, t2, clamp(l, -4.2, 4.2), setEnd);
                jump(O, n, t2 + 0.02, 0.7, 0.8);
                pose(O, n, t2 + 0.7, 'ready');
            });
            if (backBlockSit) {
                // A back-row player runs from the back zone to the net and blocks alone (the front-row players stay down)
                const oBack = [0, 4, 5].map(k => nAt(O, k)).filter(n => n !== M.teams[O].libero.num);
                const bb = pick(oBack);
                const bl = clamp(M.local(O, 0, bY).l, -4.2, 4.2);
                at(O, bb, t2 - 1.1, 4.5, bl, 'walk');
                at(O, bb, t2 - 0.35, 0.35, bl, 'block');
                jump(O, bb, t2 + 0.02, 0.75, 0.8);
                pose(O, bb, t2 + 0.7, 'ready');
                R.backBlocker = bb;
                if (s === 'back_block_try') {
                    // Block attempt without touching the ball: legal (Rule 14.1.3, 14.6.2)
                    R.trap = {
                        sit: 'back_block_try',
                        team: O,
                        text: 'Il difensore n. ' + bb + ' salta a muro ma la palla non lo tocca: è solo un tentativo di muro, non è fallo.'
                    };
                    blockTouchedBefore = false;
                }
            }
            if (injectHere && s === 'back_block') {
                const bb = R.backBlocker;
                const bp = [0, bY, NET_H + 0.3];
                ball(t2, t2 + 0.08, aP, bp, 0);
                ev({t: t2 + 0.08, kind: 'block-touch', team: O, num: bb});
                const lp = M.w(T, rnd(1, 3.5), clamp(aL + rnd(-1.5, 1.5), -4, 4));
                ball(t2 + 0.08, t2 + 0.75, bp, [lp[0], lp[1], BALL_R], 0.4);
                ev({t: t2 + 0.75, kind: 'land', x: lp[0], y: lp[1]});
                fault({
                    t: t2 + 0.08,
                    key: 'back_block',
                    team: O,
                    comp: 'both',
                    sit: s,
                    text: 'Il difensore n. ' + bb + ' (in seconda linea) salta a muro a rete e tocca la palla: muro effettivo di un difensore.'
                });
                R.slow.push(t2);
                R.natural = {t: t2 + 0.75, key: 'in', team: T, land: lp};
                R.endT = t2 + 0.9;
                return this.finishRally(R);
            }
            // Net touch or centre line during this action
            if (injectHere && (s === 'net_touch' || s === 'centre_line')) {
                const byBlock = chance(0.55);
                const tm = byBlock ? O : T, who = byBlock ? blockers[0] : attacker;
                const wy = byBlock ? bY : aP[1];
                const lw = clamp(M.local(tm, 0, wy).l, -4.2, 4.2);
                const dir = -M.side[tm];
                if (s === 'net_touch') {
                    // Touch occurs right as the player reaches the net at the peak of the block/attack
                    const tTouch = byBlock ? t2 + 0.02 : t2 + 0.04;
                    at(tm, who, tTouch, 0.02, lw, byBlock ? 'block' : 'attack');
                    at(tm, who, t2 + 0.35, 0.06, lw, byBlock ? 'block' : 'attack');
                    at(tm, who, t2 + 1.0, 0.9, lw, 'ready');
                    ev({t: tTouch, kind: 'net', y: wy, strong: true, amp: dir * 0.28});
                    fault({
                        t: tTouch,
                        key: 'net_touch',
                        team: tm,
                        comp: 'both',
                        sit: s,
                        text: 'Il n. ' + who + ' tocca la rete tra le antenne durante l’azione di ' + (byBlock ? 'muro' : 'attacco') + '.'
                    });
                    R.slow.push(tTouch - 0.08);
                } else {
                    // Lands with the whole foot beyond the centre line
                    // ...while the ball is still in play: landing over the line after the rally has ended is not a fault (Rule 11.2.3)
                    // Player penetrates the net plane as they descend, contacting the net before landing
                    const tNetTouch = byBlock ? t2 + 0.12 : t2 + 0.16;
                    at(tm, who, t2, byBlock ? 0.25 : aD, lw, byBlock ? 'block' : 'attack');
                    at(tm, who, tNetTouch, 0.02, lw, byBlock ? 'block' : 'attack');
                    const pIn = M.w(tm, -rnd(0.24, 0.38), lw);
                    atW(tm, who, t2 + 0.36, pIn[0], pIn[1], 'stand');
                    ev({t: tNetTouch, kind: 'net', y: pIn[1], strong: true, amp: dir * 0.28});
                    atW(tm, who, t2 + 0.85, pIn[0] * 0.7, pIn[1], 'stand');
                    at(tm, who, t2 + 1.5, 1.0, lw, 'ready');
                    fault({
                        t: tNetTouch,
                        key: 'centre_line',
                        team: tm,
                        comp: 'both',
                        sit: s,
                        text: 'Il n. ' + who + ' ricade con il piede interamente oltre la linea centrale mentre la palla è ancora in gioco.'
                    });
                    R.slow.push(tNetTouch - 0.08);
                    R.minLand = t2 + 0.9;
                }
            }

            // --- Outcome of the attack ---
            const tLand = Math.max(t2 + rnd(0.45, 0.7), R.minLand || 0);
            if (injectHere && s === 'block_plus_three') {
                // Block touch: the ball stays on the attackers' side, who then use three more touches (legal: Rule 14.4.1)
                const bp = [0, bY, NET_H + 0.35];
                ball(t2, t2 + 0.1, aP, bp, 0);
                ev({t: t2 + 0.1, kind: 'block-touch', team: O, num: blockers[0]});
                const cover = M.w(T, rnd(2.5, 4), rnd(-2, 2));
                const coverBy = back.find(n => n !== setBy) || back[0];
                const tc = t2 + 0.8;
                ball(t2 + 0.1, tc, bp, [cover[0], cover[1], 0.7], 0.8);
                at(T, coverBy, tc - 0.15, M.local(T, cover[0], cover[1]).d, M.local(T, cover[0], cover[1]).l, 'pass');
                ev({t: tc, kind: 'contact', team: T, num: coverBy, what: 'cover'});
                R.trap = {
                    sit: 'block_plus_three',
                    team: T,
                    text: 'Dopo il tocco del muro, la ' + M.teams[T].def.label + ' gioca altri tre tocchi: il tocco di muro non conta.'
                };
                blockTouchedBefore = true;
                touchT = tc;
                touchP = [cover[0], cover[1], 0.7];
                firstBy = coverBy;
                exchanges = ex + 2;
                continue;
            }
            if (injectHere && s === 'touched_out') {
                const bp = [0, bY + rnd(-0.2, 0.2), NET_H + 0.3];
                ball(t2, t2 + 0.1, aP, bp, 0);
                ev({t: t2 + 0.1, kind: 'block-touch', team: O, num: blockers[0]});
                R.slow.push(t2 + 0.05);
                // Realistic deflection ("mani-out"): off the blockers' hands the ball flies out close to the block,
                // over the nearer side line of the blockers' court or long behind them, not across the whole court
                const bl = M.local(O, 0, bp[1]).l, sg = Math.sign(bl) || (chance(0.5) ? 1 : -1);
                const land = chance(0.65) ? {d: rnd(0.8, 5.0), l: sg * rnd(4.9, 6.4)} : {
                    d: rnd(9.4, 11.2),
                    l: clamp(bl + rnd(-1.8, 1.8), -4.2, 4.2)
                };
                const lp = M.w(O, land.d, land.l);
                const dist = Math.hypot(lp[0] - bp[0], lp[1] - bp[1]);
                const tl = t2 + 0.1 + clamp(dist / 8.5, 0.55, 1.3);
                ball(t2 + 0.1, tl, bp, [lp[0], lp[1], BALL_R], clamp(dist * 0.18, 0.5, 1.6));
                ev({t: tl, kind: 'land', x: lp[0], y: lp[1]});
                R.natural = {t: tl, key: 'touched_out', team: O, land: lp};
                R.endT = tl;
                return this.finishRally(R);
            }
            if (!isLast) {
                // Dig by the opponents: the rally goes on
                const dCands = [0, 4, 5].map(k => nAt(O, k));
                const digger = pick(dCands);
                const dp = {d: rnd(4.5, 7.2), l: rnd(-3.2, 3.2)};
                const dw = M.w(O, dp.d, dp.l);
                ball(t2, tLand, aP, [dw[0], dw[1], 0.7], 0.15);
                at(O, digger, tLand - 0.3, dp.d, dp.l, 'pass');
                at(O, digger, tLand + 0.4, dp.d, dp.l, 'pass');
                ev({t: tLand, kind: 'contact', team: O, num: digger, what: 'dig'});
                T = O;
                touchT = tLand;
                touchP = [dw[0], dw[1], 0.7];
                firstBy = digger;
                continue;
            }
            // Last attack: kill, out, or close to the line
            let key, land;
            const close = sit === 'no_fault_close' || (!sit && chance(0.2));
            if (close) land = this.closePoint(O);
            else if (chance(0.22)) land = this.outPoint(O);
            else land = {d: rnd(1.5, 8.3), l: rnd(-4.1, 4.1), in: true};
            const lp = M.w(O, land.d, land.l);
            ball(t2, tLand, aP, [lp[0], lp[1], BALL_R], 0.15);
            ev({t: tLand, kind: 'land', x: lp[0], y: lp[1]});
            key = land.in ? 'in' : 'out';
            R.natural = {
                t: tLand,
                key,
                team: land.in ? O : T,
                borderline: !!land.borderline,
                land: lp,
                dist: land.dist
            };
            if (land.borderline) R.slow.push(tLand - 0.1);
            R.endT = tLand;
            return this.finishRally(R);
        }
        return this.finishRally(R);
    };

    /**
     * Injury during the rally (Rule 17.1.1): a player who no longer touches the ball falls and stays on the floor.
     * The referee must stop the game at once; the rally is replayed.
     */
    Match.prototype.addInjury = function (R) {
        const rec = R.events.find(e => e.kind === 'contact' && e.what === 'reception');
        if (!rec) return;
        const end = R.natural ? R.natural.t : R.endT;
        const t0 = rec.t + 0.5, t1 = Math.min(end - 0.6, rec.t + 2.6);
        if (t1 <= t0) return;
        const tF = rnd(t0, t1);
        const cands = Object.keys(R.keys).filter(k => {
            const {team, num} = R.keys[k];
            if (team === R.server.team && num === R.server.num) return false;
            return !R.events.some(e => e.kind === 'contact' && e.team === team && e.num === num && e.t > tF - 0.4);
        });
        if (!cands.length) return;
        const key = pick(cands), who = R.keys[key];
        const at = this.playerAt(R, key, tF);
        const tr = R.moves[key];
        tr.p = tr.p.filter(q => q.t < tF).concat([{t: tF, x: at.x, y: at.y}]);
        tr.pose = tr.pose.filter(q => q.t < tF).concat([{t: tF, pose: 'walk'}, {t: tF + 0.25, pose: 'hurt'}]);
        tr.z = tr.z.filter(q => q.t < tF - 0.5);
        R.injury = {team: who.team, num: who.num, t: tF + 0.25};
        const lib = who.num === this.teams[who.team].libero.num;
        R.faults.push({
            t: tF + 0.3, key: 'injury', team: who.team, comp: 'both', sit: 'injury',
            text: (lib ? 'Il Libero n. ' : 'Il n. ') + who.num + ' della ' + this.teams[who.team].def.label + ' si fa male, cade e resta a terra mentre la palla è ancora in gioco.'
        });
        R.slow.push(tF);
    };

    /** Interference from outside (Rule 17.2): a ball from another court rolls into the playing court during the rally. */
    Match.prototype.addInterference = function (R) {
        const rec = R.events.find(e => e.kind === 'contact' && e.what === 'reception');
        if (!rec) return;
        const end = R.natural ? R.natural.t : R.endT;
        const tIn = rnd(rec.t + 0.6, Math.max(rec.t + 0.7, Math.min(end - 0.4, rec.t + 2.4)));
        const sy = chance(0.5) ? 1 : -1, x = rnd(-7, 7), x2 = x + rnd(-2, 2);
        const p0 = [x - rnd(-1, 1), sy * 7.2, BALL_R], p1 = [x, sy * 4.5, BALL_R], p2 = [x2, sy * rnd(0.5, 2.5), BALL_R];
        R.extra = [{t0: tIn - 1.1, t1: tIn, p0, p1, h: 0.25}, {t0: tIn, t1: tIn + 1.4, p0: p1, p1: p2, h: 0}];
        R.faults.push({
            t: tIn, key: 'interference', team: null, comp: 'both', sit: 'interference',
            text: 'Durante l’azione un pallone proveniente da un altro campo entra nel terreno di gioco.'
        });
    };

    /** The ball from outside (interference) at time t, or null. */
    Match.prototype.extraBallAt = function (R, t) {
        const segs = R.extra;
        if (!segs || !segs.length || t < segs[0].t0) return null;
        let seg = segs.find(q => t >= q.t0 && t <= q.t1);
        let u = seg ? (t - seg.t0) / Math.max(1e-6, seg.t1 - seg.t0) : 1;
        if (!seg) seg = segs[segs.length - 1];
        return {
            x: seg.p0[0] + (seg.p1[0] - seg.p0[0]) * u,
            y: seg.p0[1] + (seg.p1[1] - seg.p0[1]) * u,
            z: seg.p0[2] + (seg.p1[2] - seg.p0[2]) * u + 4 * seg.h * u * (1 - u),
            spin: t * 8,
            color: '#e9edf3'
        };
    };

    /** A landing point outside the court of `team` (behind the end line or beyond a side line). */
    Match.prototype.outPoint = function (team, wide) {
        if (chance(0.5) || wide) {
            const side = chance(0.5) ? 1 : -1;
            return {d: rnd(2, 8.5), l: side * (4.5 + BALL_R + rnd(0.4, 2.0)), in: false};
        }
        return {d: 9 + BALL_R + rnd(0.4, 1.8), l: rnd(-4, 4), in: false};
    };

    /**
     * A landing point within a few centimetres of a line. The ball is "in" if any part of it touches the line:
     * with a radius of about 10.5 cm, the centre may be up to that far outside the line.
     */
    Match.prototype.closePoint = function (team) {
        const isIn = chance(0.55);
        // Distance of the ball's centre outside the line (negative = inside)
        const dist = isIn ? rnd(-0.12, BALL_R - 0.02) : rnd(BALL_R + 0.03, BALL_R + 0.16);
        if (chance(0.5)) {
            const side = chance(0.5) ? 1 : -1;
            return {d: rnd(2, 8.3), l: side * (4.5 + dist), in: isIn, borderline: true, dist};
        }
        return {d: 9 + dist, l: rnd(-3.8, 3.8), in: isIn, borderline: true, dist};
    };

    Match.prototype.finishRally = function (R) {
        if (R.plan.sit === 'injury') this.addInjury(R);
        if (R.plan.sit === 'interference') this.addInterference(R);
        R.faults.sort((a, b) => a.t - b.t);
        R.events.sort((a, b) => a.t - b.t);
        R.ball.sort((a, b) => a.t0 - b.t0);
        Object.values(R.moves).forEach(tr => {
            tr.p.sort((a, b) => a.t - b.t);
            tr.z.sort((a, b) => a.t - b.t);
            tr.pose.sort((a, b) => a.t - b.t);
        });
        if (!R.endT) R.endT = R.ball.length ? R.ball[R.ball.length - 1].t1 : R.tHit + 2;
        return R;
    };

    // ======================================================================================
    // Sampling the timeline (positions at time t)
    // ======================================================================================

    function interp(list, t, fx) {
        if (!list.length) return null;
        if (t <= list[0].t) return fx(list[0], list[0], 0);
        for (let i = 1; i < list.length; i++) {
            if (t <= list[i].t) {
                const a = list[i - 1], b = list[i];
                const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
                return fx(a, b, smooth(u));
            }
        }
        const l = list[list.length - 1];
        return fx(l, l, 0);
    }

    /** Ball position at time t in a rally (null before the toss when the server is holding it). */
    Match.prototype.ballAt = function (R, t) {
        if (R.holdUntil && t >= R.holdUntil.t0 && t <= R.holdUntil.t1) {
            const p = R.holdUntil.p;
            // Held ball: it sinks into the setter's hands (arms bending) and is then pushed out again
            return {
                x: p[0],
                y: p[1],
                z: p[2] - 0.17 * Math.sin((t - R.holdUntil.t0) / (R.holdUntil.t1 - R.holdUntil.t0) * Math.PI),
                spin: 0
            };
        }
        let seg = null;
        for (const s of R.ball) {
            if (t >= s.t0 && t <= s.t1) seg = s;
        }
        if (!seg) {
            const last = R.ball[R.ball.length - 1];
            if (last && t > last.t1) {
                // After landing: a small bounce and roll
                const dt = t - last.t1;
                const dir = [last.p1[0] - last.p0[0], last.p1[1] - last.p0[1]];
                const len = Math.hypot(dir[0], dir[1]) || 1;
                const roll = Math.min(2.2, dt * 2.5);
                const bounce = last.p1[2] <= BALL_R + 0.01 ? Math.max(0, Math.sin(Math.min(dt, 0.6) / 0.6 * Math.PI)) * 0.6 * Math.exp(-dt * 2) : 0;
                return {
                    x: last.p1[0] + dir[0] / len * roll,
                    y: last.p1[1] + dir[1] / len * roll,
                    z: Math.max(BALL_R, last.p1[2] + bounce - (last.p1[2] > 0.5 ? Math.min(last.p1[2] - BALL_R, dt * dt * 4.9) : 0)),
                    spin: t * 6
                };
            }
            return null;
        }
        const u = (t - seg.t0) / Math.max(1e-6, seg.t1 - seg.t0);
        return {
            x: seg.p0[0] + (seg.p1[0] - seg.p0[0]) * u,
            y: seg.p0[1] + (seg.p1[1] - seg.p0[1]) * u,
            z: seg.p0[2] + (seg.p1[2] - seg.p0[2]) * u + 4 * seg.h * u * (1 - u),
            spin: t * 9,
        };
    };

    /** Player position and pose at time t. */
    Match.prototype.playerAt = function (R, key, t) {
        const tr = R.moves[key];
        if (!tr) return null;
        const p = interp(tr.p, t, (a, b, u) => ({x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u}));
        const z = interp(tr.z, t, (a, b, u) => a.z + (b.z - a.z) * (u < 0.5 ? Math.sin(u * Math.PI / 2) : 1 - (1 - Math.sin(u * Math.PI / 2)) * 0)) || 0;
        let pose = 'ready';
        for (const q of tr.pose) if (q.t <= t) pose = q.pose;
        return {x: p.x, y: p.y, z: Math.max(0, z), pose};
    };

    // ======================================================================================
    // Evaluation
    // ======================================================================================

    /** What really happened in the rally, given when the user whistled (or null if they did not). */
    Match.prototype.truth = function (R, whistleT) {
        const first = R.faults[0] || null;
        if (whistleT !== null && whistleT !== undefined) {
            if (first && first.t <= whistleT + 0.05) return {fault: first, late: whistleT - first.t > 2.5};
            // Whistling once the ball is already dead (landed, out...) just ends the rally: it is not a wrong whistle
            if (!first && R.natural && whistleT >= R.natural.t - 0.1) return {natural: R.natural};
            // Whistled with no fault yet (an 8-second fault only exists from second 8)
            return {wrongWhistle: true};
        }
        if (first) return {fault: first, missed: true};
        return {natural: R.natural};
    };

    /** The decision that should have been made, as { key, point } (point = team that wins the rally). */
    Match.prototype.expected = function (R, tr) {
        if (tr.wrongWhistle) return {key: 'no_fault', point: null};
        if (tr.fault) {
            const f = tr.fault;
            if (REPLAY_KEYS.includes(f.key)) return {key: f.key, point: null};
            return {key: f.key, point: other(f.team)};
        }
        const n = tr.natural;
        if (!n) return {key: 'double_fault', point: null};
        if (n.key === 'touched_out') return {key: 'touched_out', point: other(n.team)};
        if (n.key === 'serve_net') return {key: 'serve_net', point: other(n.team)};
        if (n.key === 'four_hits') return {key: 'four_hits', point: other(n.team)};
        // in: point to the team that sent the ball (n.team is the team whose court it landed in)
        if (n.key === 'in') return {key: 'in', point: other(n.team)};
        return {key: 'out', point: other(n.team)};
    };

    /** Applies the correct outcome of a rally to the score. */
    Match.prototype.applyRally = function (exp) {
        this.completedRallies++;
        if (exp.point) this.addPoint(exp.point);
    };

    // ======================================================================================

    window.SimEngine = {
        Match,
        MAX_SUBS,
        TEAM_DEF,
        DECISIONS,
        REQUEST_DECISIONS,
        CONDUCT_DECISIONS,
        COMPETENCE,
        REPLAY_KEYS,
        BOARD,
        NET_H,
        BALL_R,
        other
    };
})();
