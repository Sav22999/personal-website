/* Startup: checks the session, shows sign-in/registration and the mandatory password change, loads data and the portal. */
(function () {
    'use strict';

    const $ = id => document.getElementById(id);
    const bootScreen = $('boot-screen');
    const authScreen = $('auth-screen');
    const appRoot = $('app-root');
    let appStarted = false;
    let tempPassword = null;     // temporary password just used to sign in (kept in memory only)
    let pendingUser = null;      // user who must change the password before entering

    // ---------- Installable web app ----------
    // The browser's install prompt is captured as early as possible and kept for the "Install" buttons.
    const Install = {
        deferred: null,
        listeners: [],
        isStandalone() {
            return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
        },
        isIOS() {
            return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        },
        /** 'installed' | 'prompt' (native dialog available) | 'ios' (manual steps) | 'manual' (browser menu) */
        mode() {
            if (this.isStandalone()) return 'installed';
            if (this.deferred) return 'prompt';
            if (this.isIOS()) return 'ios';
            return 'manual';
        },
        async prompt() {
            if (!this.deferred) return false;
            const ev = this.deferred;
            this.deferred = null;
            ev.prompt();
            const choice = await ev.userChoice.catch(() => ({}));
            this.notify();
            return choice && choice.outcome === 'accepted';
        },
        onChange(fn) {
            this.listeners.push(fn);
            fn(this.mode());
        },
        notify() {
            this.listeners.forEach(fn => {
                try {
                    fn(this.mode());
                } catch (e) {
                }
            });
        },
    };
    window.Install = Install;
    window.addEventListener('beforeinstallprompt', e => {
        e.preventDefault();
        Install.deferred = e;
        Install.notify();
    });
    window.addEventListener('appinstalled', () => {
        Install.deferred = null;
        Install.notify();
    });
    if ('serviceWorker' in navigator && window.isSecureContext) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('sw.js').catch(() => {
            });
        });
    }

    // Version shown on the sign-in screen too
    if (window.APP_VERSION_LABEL && $('auth-version')) $('auth-version').textContent = window.APP_VERSION_LABEL;

    // ---------- Password rules and strength meter ----------

    const PwStrength = {
        MIN: 10,
        checks(pw) {
            return {
                length: pw.length >= this.MIN,
                kinds: [/\p{Ll}/u, /\p{Lu}/u, /\d/, /[^\p{L}\d]/u].filter(r => r.test(pw)).length >= 3,
            };
        },
        problem(pw, user) {
            const c = this.checks(pw);
            if (!c.length) return 'La password deve avere almeno ' + this.MIN + ' caratteri.';
            if (!c.kinds) return 'Usa almeno tre tipi di caratteri tra minuscole, maiuscole, numeri e simboli.';
            const low = pw.toLowerCase();
            if (user && user.email) {
                const local = user.email.split('@')[0].toLowerCase();
                if (local.length >= 4 && low.includes(local)) return 'La password non può contenere il tuo indirizzo email.';
            }
            if (user && user.name) {
                const part = user.name.toLowerCase().split(/\s+/).find(p => p.length >= 4 && low.includes(p));
                if (part) return 'La password non può contenere il tuo nome.';
            }
            if (/(password|qwerty|123456|fipav|arbitro|pallavolo)/i.test(pw) || /^(.)\1+$/.test(pw)) return 'Password troppo facile da indovinare: scegline una meno prevedibile.';
            return '';
        },
        level(pw) {
            if (!pw) return 0;
            const kinds = [/\p{Ll}/u, /\p{Lu}/u, /\d/, /[^\p{L}\d]/u].filter(r => r.test(pw)).length;
            let score = 0;
            if (pw.length >= 10) score++;
            if (pw.length >= 14) score++;
            if (kinds >= 3) score++;
            if (kinds === 4 || pw.length >= 18) score++;
            return Math.max(1, Math.min(4, score));
        },
        render(input) {
            const box = $(input.dataset.strength);
            if (!box) return;
            const pw = input.value;
            box.classList.toggle('show', pw.length > 0);
            const c = this.checks(pw);
            box.innerHTML = '<div class="pw-meter" data-level="' + this.level(pw) + '"><span></span><span></span><span></span><span></span></div>' +
                '<ul class="pw-rules"><li class="' + (c.length ? 'ok' : '') + '">Almeno ' + this.MIN + ' caratteri</li>' +
                '<li class="' + (c.kinds ? 'ok' : '') + '">3 tipi tra minuscole, maiuscole, numeri, simboli</li></ul>';
        },
        reset(id) {
            const el = $(id);
            if (el) {
                el.value = '';
                this.render(el);
            }
        },
    };
    window.PwStrength = PwStrength;

    document.querySelectorAll('input[data-strength]').forEach(inp => inp.addEventListener('input', () => PwStrength.render(inp)));
    document.querySelectorAll('[data-toggle-pw]').forEach(btn => btn.addEventListener('click', () => {
        const inp = $(btn.dataset.togglePw);
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        btn.classList.toggle('on', show);
        btn.setAttribute('aria-label', show ? 'Nascondi password' : 'Mostra password');
    }));

    // ---------- Sign-in screen ----------

    function setAuthMessage(text, kind) {
        const el = $('auth-msg');
        el.hidden = !text;
        el.textContent = text || '';
        el.className = 'form-msg ' + (kind || 'error');
    }

    function showPanel(id) {
        ['auth-forms', 'auth-forgot', 'auth-force', 'auth-pending', 'auth-sav'].forEach(p => {
            $(p).hidden = p !== id;
        });
    }

    function switchAuthTab(tab) {
        showPanel('auth-forms');
        document.querySelectorAll('.auth-tab').forEach(b => {
            const on = b.dataset.authTab === tab;
            b.classList.toggle('active', on);
            b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        $('login-form').hidden = tab !== 'login';
        $('register-form').hidden = tab !== 'register';
        setAuthMessage('');
        const first = tab === 'login' ? $('login-email') : $('reg-name');
        setTimeout(() => first.focus(), 0);
    }

    function showPending(title, text) {
        showPanel('auth-pending');
        $('auth-pending-title').textContent = title;
        $('auth-pending-text').textContent = text;
    }

    function showAuth(asOverlay) {
        bootScreen.hidden = true;
        authScreen.classList.toggle('overlay', !!asOverlay);
        authScreen.hidden = false;
        switchAuthTab('login');
        if (asOverlay) {
            setAuthMessage('La sessione è scaduta: accedi di nuovo per continuare. I progressi non ancora salvati verranno inviati dopo l\'accesso.', 'info');
            if (window.APP_USER) $('login-email').value = window.APP_USER.email;
            $('login-password').focus();
        } else {
            appRoot.hidden = true;
        }
    }

    function showForceChange(user) {
        pendingUser = user;
        bootScreen.hidden = true;
        appRoot.hidden = true;
        authScreen.classList.remove('overlay');
        authScreen.hidden = false;
        showPanel('auth-force');
        $('force-msg').hidden = true;
        $('force-current-field').hidden = !!tempPassword;
        PwStrength.reset('force-new');
        $('force-new2').value = '';
        setTimeout(() => (tempPassword ? $('force-new') : $('force-current')).focus(), 0);
    }

    function setBusy(form, busy) {
        const btn = form.querySelector('.auth-submit');
        btn.disabled = busy;
        if (busy) {
            btn.dataset.label = btn.textContent;
            btn.textContent = 'Attendi…';
        } else if (btn.dataset.label) btn.textContent = btn.dataset.label;
    }

    document.querySelectorAll('.auth-tab').forEach(b => b.addEventListener('click', () => switchAuthTab(b.dataset.authTab)));
    document.querySelectorAll('[data-auth-back]').forEach(b => b.addEventListener('click', () => switchAuthTab('login')));
    $('btn-forgot').addEventListener('click', () => showPanel('auth-forgot'));

    $('login-form').addEventListener('submit', async e => {
        e.preventDefault();
        const email = $('login-email').value.trim();
        const password = $('login-password').value;
        if (!email || !password) {
            setAuthMessage('Inserisci email e password.');
            return;
        }
        setBusy(e.target, true);
        setAuthMessage('');
        try {
            const res = await Api.login(email, password);
            $('login-password').value = '';
            if (res.user.mustChangePassword) {
                tempPassword = password;
                showForceChange(res.user);
                return;
            }
            if (appStarted) {
                if (window.APP_USER && res.user.id === window.APP_USER.id) {
                    authScreen.hidden = true;
                    authScreen.classList.remove('overlay');
                    window.Store.flush();
                } else {
                    window.location.reload();
                }
            } else {
                await startApp(res.user);
            }
        } catch (err) {
            if (!appStarted) {
                authScreen.hidden = false;
                bootScreen.hidden = true;
            }
            if (err.code === 'email_unverified') showPending('Conferma la tua email', err.message);
            else if (err.code === 'pending') showPending('Account in attesa', err.message);
            else if (err.code === 'disabled') showPending('Account disabilitato', err.message);
            else setAuthMessage(err.message);
        } finally {
            setBusy(e.target, false);
        }
    });

    $('register-form').addEventListener('submit', async e => {
        e.preventDefault();
        const name = $('reg-name').value.trim();
        const email = $('reg-email').value.trim();
        const pw = $('reg-password').value;
        const pw2 = $('reg-password2').value;
        if (name.length < 2) {
            setAuthMessage('Inserisci nome e cognome.');
            return;
        }
        if (!/^\S+@\S+\.\S+$/.test(email)) {
            setAuthMessage('Inserisci un indirizzo email valido.');
            return;
        }
        const problem = PwStrength.problem(pw, {name, email});
        if (problem) {
            setAuthMessage(problem);
            return;
        }
        if (pw !== pw2) {
            setAuthMessage('Le due password non coincidono.');
            return;
        }
        setBusy(e.target, true);
        setAuthMessage('');
        try {
            const res = await Api.register(name, email, pw);
            e.target.reset();
            PwStrength.reset('reg-password');
            $('login-email').value = email;
            showPending('Registrazione completata', res.message);
        } catch (err) {
            setAuthMessage(err.message);
        } finally {
            setBusy(e.target, false);
        }
    });

    // ---------- Mandatory password change ----------

    $('auth-force').addEventListener('submit', async e => {
        e.preventDefault();
        const msg = $('force-msg');
        const show = t => {
            msg.textContent = t;
            msg.hidden = false;
        };
        msg.hidden = true;
        const current = tempPassword || $('force-current').value;
        const next = $('force-new').value;
        if (!current) {
            show('Inserisci la password temporanea che hai ricevuto.');
            return;
        }
        const problem = PwStrength.problem(next, pendingUser);
        if (problem) {
            show(problem);
            return;
        }
        if (next !== $('force-new2').value) {
            show('Le due password non coincidono.');
            return;
        }
        if (next === current) {
            show('La nuova password deve essere diversa da quella temporanea.');
            return;
        }
        setBusy(e.target, true);
        try {
            const res = await Api.post('auth.password', {current, new: next});
            tempPassword = null;
            $('force-current').value = '';
            await startApp(res.user);
            setTimeout(() => {
                if (window.showToast) window.showToast('Password aggiornata');
            }, 300);
        } catch (err) {
            if (err.code === 'bad_current') {
                tempPassword = null;
                $('force-current-field').hidden = false;
            }
            show(err.message);
        } finally {
            setBusy(e.target, false);
        }
    });

    $('force-logout').addEventListener('click', async () => {
        try {
            await Api.logout();
        } catch (e) {
        }
        window.location.reload();
    });

    // ---------- Continua con SavAccount (lib/savaccount.php) ----------
    // A random key kept in this tab binds the sign-in to this browser: SavAccount comes back with ?sav=<hand-off code>,
    // which works only together with the key (or with ?sav_error=…).

    const SAV_ERRORS = {
        cancelled: 'Hai annullato l’accesso con SavAccount.',
        expired: 'Questo accesso con SavAccount è scaduto: ricomincia.',
        failed: 'SavAccount non è riuscito a confermare chi sei. Riprova.',
    };
    const savKey = {
        make() {
            const b = new Uint8Array(32);
            crypto.getRandomValues(b);
            const k = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
            try {
                sessionStorage.setItem('fipav-sav-key', k);
                sessionStorage.setItem('fipav-sav-back', location.hash);
            } catch (e) {
            }
            return k;
        },
        get() {
            try {
                return sessionStorage.getItem('fipav-sav-key') || '';
            } catch (e) {
                return '';
            }
        },
        back() {
            try {
                return sessionStorage.getItem('fipav-sav-back') || '';
            } catch (e) {
                return '';
            }
        },
        clear() {
            try {
                sessionStorage.removeItem('fipav-sav-key');
                sessionStorage.removeItem('fipav-sav-back');
            } catch (e) {
            }
        },
    };
    const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    function showSavButtons(on) {
        document.querySelectorAll('[data-sav-only]').forEach(el => {
            el.hidden = !on;
        });
    }

    /** Goes to SavAccount. mode 'connect' links the signed-in account (from the profile). */
    async function startSav(mode, btn) {
        if (btn) btn.disabled = true;
        try {
            const key = savKey.make();
            const res = await Api.post('auth.sav.start', {mode: mode || 'login', key}, {silentAuth: true});
            location.assign(res.url);
        } catch (err) {
            savKey.clear();
            if (btn) btn.disabled = false;
            throw err;
        }
    }

    window.FischiettoSav = {start: startSav};

    document.querySelectorAll('[data-sav-start]').forEach(b => b.addEventListener('click', async () => {
        setAuthMessage('');
        try {
            await startSav('login', b);
        } catch (err) {
            setAuthMessage(err.message);
        }
    }));

    function showSavPanel(html) {
        bootScreen.hidden = true;
        appRoot.hidden = true;
        authScreen.classList.remove('overlay');
        authScreen.hidden = false;
        showSavButtons(true);
        $('auth-sav-body').innerHTML = html;
        showPanel('auth-sav');
    }

    function savMessage(text) {
        const el = $('sav-msg');
        if (!el) return;
        el.textContent = text || '';
        el.hidden = !text;
    }

    /** Signed in (after SavAccount): the same paths as the sign-in with the password. */
    async function savSignedIn(res) {
        savKey.clear();
        if (res.user.mustChangePassword) return showForceChange(res.user);
        await startApp(res.user);
    }

    /** An error of the last steps: accounts waiting for an administrator and disabled ones get their own panel. */
    function savFailed(err) {
        if (err.code === 'pending') {
            savKey.clear();
            showPending('Account in attesa', err.message);
        } else if (err.code === 'disabled') {
            savKey.clear();
            showPending('Account disabilitato', err.message);
        } else if (err.code === 'sav_expired') {
            savKey.clear();
            switchAuthTab('login');
            setAuthMessage(err.message);
        } else savMessage(err.message);
    }

    async function savSubmit(form, call) {
        setBusy(form, true);
        savMessage('');
        try {
            await call();
        } catch (err) {
            savFailed(err);
        } finally {
            setBusy(form, false);
        }
    }

    function showSavSignup(handoff, key, d) {
        showSavPanel('<h2>Crea il tuo account</h2>' +
            '<p>SavAccount ha confermato <strong>' + esc(d.email) + '</strong>. Non serve una password: accederai con SavAccount. ' +
            'Come per ogni registrazione, un amministratore dovrà abilitare il tuo account.</p>' +
            '<div class="form-msg error" hidden id="sav-msg"></div>' +
            '<form id="sav-signup-form" novalidate><div class="form-field"><label for="sav-name">Nome e cognome</label>' +
            '<input autocomplete="name" class="form-input" id="sav-name" maxlength="100" required value="' + esc(d.name || '') + '"></div>' +
            '<label class="sav-check"><input id="sav-privacy" type="checkbox"><span>Ho letto l’<a href="privacy.html" rel="noopener" target="_blank">informativa sulla privacy</a></span></label>' +
            '<button class="btn btn-primary btn-block auth-submit" type="submit">Crea account</button></form>');
        $('sav-signup-form').addEventListener('submit', e => {
            e.preventDefault();
            const name = $('sav-name').value.trim();
            if (name.length < 2) return savMessage('Inserisci nome e cognome.');
            if (!$('sav-privacy').checked) return savMessage('Per creare l’account devi aver letto l’informativa sulla privacy.');
            savSubmit(e.target, async () => {
                const res = await Api.post('auth.sav.create', {handoff, key, name, acceptPrivacy: true}, {silentAuth: true});
                savKey.clear();
                showPending('Account creato', res.message);
            });
        });
        setTimeout(() => $('sav-name').focus(), 0);
    }

    function showSavLink(handoff, key, d) {
        const pw = d.hasPassword;
        showSavPanel('<h2>È il tuo account?</h2>' +
            '<p>Esiste già un account Fischietto con <strong>' + esc(d.email) + '</strong>. Dimostra una volta che è tuo: da allora SavAccount ti farà accedere direttamente.</p>' +
            '<div class="form-msg error" hidden id="sav-msg"></div>' +
            (pw ? '<form id="sav-pw-form" novalidate><input autocomplete="username" hidden type="email" value="' + esc(d.email) + '">' +
                '<div class="form-field"><label for="sav-password">Password del tuo account Fischietto</label>' +
                '<input autocomplete="current-password" class="form-input" id="sav-password" required type="password"></div>' +
                '<button class="btn btn-primary btn-block auth-submit" type="submit">Collega e accedi</button></form>' +
                '<div class="auth-or"><span>oppure</span></div>' : '') +
            '<form id="sav-code-form" novalidate><p class="form-hint">Ti inviamo un codice a <strong>' + esc(d.email) + '</strong>.</p>' +
            '<button class="btn btn-secondary btn-block" id="sav-send-code" type="button">Inviami un codice</button>' +
            '<div hidden id="sav-code-box"><div class="form-field"><label for="sav-code">Codice ricevuto per email</label>' +
            '<input autocomplete="one-time-code" class="form-input" id="sav-code" inputmode="numeric" maxlength="6" pattern="[0-9]*"></div>' +
            '<button class="btn btn-primary btn-block auth-submit" type="submit">Collega e accedi</button></div></form>');
        if (pw) {
            $('sav-pw-form').addEventListener('submit', e => {
                e.preventDefault();
                const password = $('sav-password').value;
                if (!password) return savMessage('Inserisci la password.');
                savSubmit(e.target, async () => savSignedIn(await Api.post('auth.sav.link', {handoff, key, password}, {silentAuth: true})));
            });
            setTimeout(() => $('sav-password').focus(), 0);
        }
        $('sav-send-code').addEventListener('click', async e => {
            const b = e.currentTarget;
            b.disabled = true;
            savMessage('');
            try {
                await Api.post('auth.sav.code', {handoff, key}, {silentAuth: true});
                $('sav-code-box').hidden = false;
                b.textContent = 'Inviami un nuovo codice';
                $('sav-code').focus();
            } catch (err) {
                savFailed(err);
            } finally {
                b.disabled = false;
            }
        });
        $('sav-code-form').addEventListener('submit', e => {
            e.preventDefault();
            const code = $('sav-code').value.replace(/\D/g, '');
            if (code.length !== 6) return savMessage('Il codice ha 6 cifre.');
            savSubmit(e.target, async () => savSignedIn(await Api.post('auth.sav.link', {handoff, key, code}, {silentAuth: true})));
        });
    }

    /**
     * Back from SavAccount. Returns true when it took over the page (signed in, or a last step to do); otherwise the
     * normal startup goes on, with a message to show (or none).
     */
    let savNote = '';

    async function finishSav(handoff) {
        const key = savKey.get();
        if (!key) {
            savNote = SAV_ERRORS.expired;
            return false;
        }
        try {
            const res = await Api.post('auth.sav.finish', {handoff, key}, {silentAuth: true});
            // Linked from the profile: the session was already there, the normal startup reads it (and its token)
            if (res.connected) {
                savKey.clear();
                savNote = 'SavAccount collegato: da ora puoi accedere anche con SavAccount.';
                return false;
            }
            if (res.user && res.csrf) {
                await savSignedIn(res);
                return true;
            }
            if (res.signup) showSavSignup(handoff, key, res.signup);
            else if (res.link) showSavLink(handoff, key, res.link);
            else return false;
            return true;
        } catch (err) {
            savKey.clear();
            if (err.code === 'pending' || err.code === 'disabled') {
                bootScreen.hidden = true;
                authScreen.hidden = false;
                showSavButtons(true);
                showPending(err.code === 'pending' ? 'Account in attesa' : 'Account disabilitato', err.message);
                return true;
            }
            savNote = err.message;
            return false;
        }
    }

    // The cancel button of the SavAccount panel also forgets the sign-in in progress
    $('auth-sav').querySelector('[data-auth-back]').addEventListener('click', () => savKey.clear());

    // ---------- Portal startup ----------

    function loadScript(src) {
        return new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = src;
            s.onload = resolve;
            s.onerror = () => reject(new Error('Impossibile caricare ' + src));
            document.body.appendChild(s);
        });
    }

    function showBootError(message) {
        bootScreen.hidden = false;
        authScreen.hidden = true;
        bootScreen.innerHTML = '';
        const p = document.createElement('p');
        p.textContent = message;
        p.style.maxWidth = '360px';
        const btn = document.createElement('button');
        btn.className = 'btn btn-secondary';
        btn.textContent = 'Riprova';
        btn.addEventListener('click', () => window.location.reload());
        bootScreen.append(p, btn);
    }

    async function startApp(user) {
        authScreen.hidden = true;
        bootScreen.hidden = false;
        $('boot-message').textContent = 'Carico domande e progressi…';
        const [content, state] = await Promise.all([Api.get('content'), Api.get('state.get')]);
        window.APP_USER = user;
        window.APP_CONTENT = content;
        window.Store.load(state.state || {});
        appRoot.hidden = false;
        await loadScript('assets/app.js?v=4.3.0-1');
        appStarted = true;
        bootScreen.hidden = true;
        if (savNote && window.showToast) window.showToast(savNote);
        savNote = '';
    }

    Api.onUnauthenticated(() => {
        if (appStarted) showAuth(true);
    });

    /** The link of the email: a button confirms it, so that mail scanners opening links change nothing. */
    function confirmEmailLink(token) {
        return new Promise(resolve => {
            bootScreen.hidden = true;
            authScreen.hidden = false;
            showPending('Conferma la tua email', 'Tocca il pulsante per confermare l’indirizzo del tuo account Fischietto.');
            const text = $('auth-pending-text');
            const ok = document.createElement('button');
            ok.type = 'button';
            ok.className = 'btn btn-primary btn-block';
            ok.textContent = 'Conferma email';
            ok.style.marginBottom = '10px';
            ok.addEventListener('click', async () => {
                ok.disabled = true;
                try {
                    const res = await Api.post('auth.verify', {token});
                    ok.remove();
                    if (res.user) return resolve(res.user);
                    showPending('Email confermata', res.message);
                    resolve(null);
                } catch (err) {
                    text.textContent = err.message;
                } finally {
                    ok.disabled = false;
                }
            });
            text.after(ok);
        });
    }

    (async () => {
        const qs = new URLSearchParams(location.search);
        const sav = qs.get('sav'), savErr = qs.get('sav_error');
        if (sav || savErr) {
            // The page goes back to where the sign-in started (e.g. the profile), without the codes in the address
            history.replaceState(null, '', location.pathname + (savKey.back() || location.hash));
            if (savErr) {
                savKey.clear();
                savNote = SAV_ERRORS[savErr] || SAV_ERRORS.failed;
            } else if (/^[a-f0-9]{64}$/.test(sav) && await finishSav(sav)) return;
            else if (!/^[a-f0-9]{64}$/.test(sav)) savNote = SAV_ERRORS.expired;
        }
        const token = qs.get('verify');
        if (token) {
            history.replaceState(null, '', location.pathname + location.hash);
            const user = await confirmEmailLink(token);
            if (!user) return;
            if (user.mustChangePassword) return showForceChange(user);
            return startApp(user);
        }
        try {
            const me = await Api.me();
            window.APP_SAV = !!me.savaccount;
            showSavButtons(window.APP_SAV);
            if (me.user && me.user.canUse && me.user.mustChangePassword) showForceChange(me.user);
            else if (me.user && me.user.canUse) await startApp(me.user);
            else {
                showAuth(false);
                if (savNote) setAuthMessage(savNote);
                savNote = '';
            }
        } catch (err) {
            if (err.code === 'must_change_password') showForceChange(window.APP_USER || null);
            else if (err.code === 'email_unverified') {
                showAuth(false);
                showPending('Conferma la tua email', err.message);
            } else if (err.status === 401 || err.status === 403) showAuth(false);
            else showBootError(err.message || 'Errore durante il caricamento.');
        }
    })();
})();
