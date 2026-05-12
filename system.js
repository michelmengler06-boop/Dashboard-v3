/* system.js — themes + haptic + bottom sheet modal + settings page */
window.SYS = (function () {

  /* ============ THEMES ============ */
  const THEMES = [
    {
      id: 'solo', name: 'Solo Leveling', emoji: '🌌',
      vars: {
        '--bg-0':'#050309','--bg-1':'#0a0716','--bg-2':'#14102a','--bg-3':'#1b1740',
        '--purple-1':'#bda7ff','--purple-2':'#9580ff','--purple-3':'#6d54e0',
        '--mint-1':'#9cf4df','--mint-2':'#58e8c4',
        '--blue':'#76a9ff','--cyan':'#5ce1e6',
        '--green':'#66e3a7','--yellow':'#ffd166','--orange':'#ffaf70','--red':'#ff6b8a'
      },
      orbs: { n1: '#bda7ff', n2: '#5ce1e6', n3: '#76a9ff' }
    },
    {
      id: 'cyber', name: 'Cyberpunk', emoji: '🌃',
      vars: {
        '--bg-0':'#06020a','--bg-1':'#0b0716','--bg-2':'#150b28','--bg-3':'#1f0e38',
        '--purple-1':'#ff42a5','--purple-2':'#ff00d4','--purple-3':'#b800a0',
        '--mint-1':'#00f0ff','--mint-2':'#00d4ff',
        '--blue':'#00d4ff','--cyan':'#00f0ff',
        '--green':'#7cffb4','--yellow':'#ffdd00','--orange':'#ff8a00','--red':'#ff2e5b'
      },
      orbs: { n1: '#ff00d4', n2: '#00d4ff', n3: '#ff8a00' }
    },
    {
      id: 'forest', name: 'Forest Sage', emoji: '🌿',
      vars: {
        '--bg-0':'#040806','--bg-1':'#08120c','--bg-2':'#0f1d16','--bg-3':'#142a1e',
        '--purple-1':'#b8e6a0','--purple-2':'#8acb6e','--purple-3':'#5c9c40',
        '--mint-1':'#e3d18a','--mint-2':'#c9b865',
        '--blue':'#8acb6e','--cyan':'#a8e6cf',
        '--green':'#66e3a7','--yellow':'#e8c060','--orange':'#d88a3a','--red':'#c46a5b'
      },
      orbs: { n1: '#8acb6e', n2: '#e3d18a', n3: '#66e3a7' }
    },
    {
      id: 'imperial', name: 'Imperial Gold', emoji: '👑',
      vars: {
        '--bg-0':'#0a0508','--bg-1':'#13080e','--bg-2':'#1d0d17','--bg-3':'#2a1322',
        '--purple-1':'#ffd166','--purple-2':'#e6b04a','--purple-3':'#b8842e',
        '--mint-1':'#ff8eb8','--mint-2':'#e85f99',
        '--blue':'#c8a3ff','--cyan':'#ffd166',
        '--green':'#a6d977','--yellow':'#ffd166','--orange':'#ff8a4a','--red':'#ff5577'
      },
      orbs: { n1: '#ffd166', n2: '#ff8eb8', n3: '#c8a3ff' }
    }
  ];

  function applyTheme(id) {
    const t = THEMES.find(x => x.id === id) || THEMES[0];
    const root = document.documentElement;
    root.setAttribute('data-theme', t.id);
    for (const [k, v] of Object.entries(t.vars)) root.style.setProperty(k, v);
    // riallinea orb del nebula
    const setOrb = (sel, color) => {
      const el = document.querySelector(sel);
      if (el) el.style.background = `radial-gradient(circle, ${color} 0%, transparent 70%)`;
    };
    setOrb('.neb-orb.n1', t.orbs.n1);
    setOrb('.neb-orb.n2', t.orbs.n2);
    setOrb('.neb-orb.n3', t.orbs.n3);
    // theme-color iOS
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', t.vars['--bg-1']);
  }

  /* ============ HAPTIC ============ */
  function haptic(pattern) {
    try {
      if (!S.get().settings.haptic) return;
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch {}
  }
  const HAPTIC = {
    tap:     () => haptic(15),
    light:   () => haptic(25),
    medium:  () => haptic([35, 25, 35]),
    success: () => haptic([20, 30, 50]),
    warn:    () => haptic([80, 40, 80]),
    levelup: () => haptic([60, 40, 60, 40, 120]),
    rankup:  () => haptic([100, 60, 100, 60, 160, 80, 200])
  };

  /* ============ BOTTOM SHEET (sostituisce prompt()) ============ */
  function sheet({ title, body, confirmText = 'Conferma', cancelText = 'Annulla', onConfirm, onCancel, large = false }) {
    const root = U.$('#modal-root'); if (!root) return;
    root.innerHTML = '';
    const back = document.createElement('div');
    back.className = 'sheet-back';
    const s = document.createElement('div');
    s.className = 'sheet' + (large ? ' large' : '');
    s.innerHTML = `
      <div class="sheet-handle"></div>
      <h3 class="sheet-title">${U.esc(title)}</h3>
      <div class="sheet-body">${body}</div>
      <div class="sheet-actions">
        ${cancelText ? `<button class="btn ghost" data-act="cancel">${U.esc(cancelText)}</button>` : ''}
        <button class="btn" data-act="ok">${U.esc(confirmText)}</button>
      </div>`;
    back.appendChild(s); root.appendChild(back);
    requestAnimationFrame(() => s.classList.add('on'));
    const close = () => {
      s.classList.remove('on');
      setTimeout(() => { root.innerHTML = ''; }, 240);
    };
    back.addEventListener('click', (e) => { if (e.target === back) { onCancel && onCancel(); close(); } });
    const cBtn = s.querySelector('[data-act=cancel]');
    if (cBtn) cBtn.addEventListener('click', () => { HAPTIC.tap(); onCancel && onCancel(); close(); });
    s.querySelector('[data-act=ok]').addEventListener('click', () => {
      HAPTIC.light();
      const keep = onConfirm && onConfirm(s);
      if (keep !== false) close();
    });
    return s;
  }

  // helper "prompt-like" che ritorna una Promise<string|null>
  function ask({ title, placeholder = '', initial = '', confirmText = 'OK' }) {
    return new Promise((resolve) => {
      sheet({
        title,
        body: `<input class="sheet-input" id="sheet-ask" placeholder="${U.esc(placeholder)}" value="${U.esc(initial)}">`,
        confirmText,
        onConfirm: () => { resolve(U.$('#sheet-ask').value.trim() || null); },
        onCancel:  () => resolve(null)
      });
      setTimeout(() => { const i = U.$('#sheet-ask'); if (i) i.focus(); }, 150);
    });
  }

  /* ============ SETTINGS PAGE (apre come sheet) ============ */
  function openSettings() {
    const s = S.get();
    const themeBtns = THEMES.map(t => `
      <button class="theme-card ${s.settings.theme === t.id ? 'on' : ''}" data-theme="${t.id}">
        <div class="theme-emoji">${t.emoji}</div>
        <div class="theme-name">${t.name}</div>
        <div class="theme-swatch">
          <i style="background:${t.vars['--purple-1']}"></i>
          <i style="background:${t.vars['--mint-1']}"></i>
          <i style="background:${t.vars['--blue']}"></i>
        </div>
      </button>`).join('');

    sheet({
      title: '⚙ Impostazioni',
      large: true,
      confirmText: 'Salva',
      body: `
        <div class="settings-section">
          <label class="label">Personaggio</label>
          <div class="row" style="gap:6px">
            <input id="st-name" value="${U.esc(s.profile.name)}" placeholder="Nome">
            <input id="st-glyph" maxlength="2" value="${U.esc(s.profile.avatarGlyph)}" style="max-width:64px;text-align:center;font-size:22px;font-weight:900">
          </div>
          <input id="st-class" value="${U.esc(s.profile.className)}" placeholder="Classe (es. Imprenditore)" style="margin-top:6px">
        </div>

        <div class="settings-section">
          <label class="label">Tema</label>
          <div class="theme-grid">${themeBtns}</div>
        </div>

        <div class="settings-section">
          <label class="label">Feedback</label>
          <div class="row" style="justify-content:space-between;padding:8px 0">
            <span>Vibrazione (haptic)</span>
            <button class="toggle-pill ${s.settings.haptic ? 'on' : ''}" id="st-haptic"></button>
          </div>
          <div class="row" style="justify-content:space-between;padding:8px 0">
            <span>Reduce motion (no confetti / nebula)</span>
            <button class="toggle-pill ${s.settings.reduceMotion ? 'on' : ''}" id="st-motion"></button>
          </div>
        </div>

        <div class="settings-section">
          <label class="label">Avanzato</label>
          <div class="row" style="flex-wrap:wrap;gap:6px">
            <button class="btn ghost" id="st-onboarding">↺ Rifai onboarding</button>
            <button class="btn ghost" id="st-test-confetti">✨ Test confetti</button>
          </div>
        </div>
      `,
      onConfirm: () => {
        const name  = U.$('#st-name').value.trim() || 'Hunter';
        const glyph = (U.$('#st-glyph').value || name[0] || 'M').slice(0,2).toUpperCase();
        const cls   = U.$('#st-class').value.trim() || 'Imprenditore';
        const themeBtn = document.querySelector('.theme-card.on');
        const theme = themeBtn ? themeBtn.dataset.theme : s.settings.theme;
        const haptic = U.$('#st-haptic').classList.contains('on');
        const motion = U.$('#st-motion').classList.contains('on');
        S.update(st => {
          st.profile.name = name;
          st.profile.avatarGlyph = glyph;
          st.profile.className = cls;
          st.settings.theme = theme;
          st.settings.haptic = haptic;
          st.settings.reduceMotion = motion;
        });
        applyTheme(theme);
        applyMotion(motion);
        H.renderAll();
        U.toast('Impostazioni salvate');
        HAPTIC.success();
      }
    });

    // theme card selection (multi state)
    document.querySelectorAll('.theme-card').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('.theme-card').forEach(x => x.classList.toggle('on', x === b));
      // preview immediato
      applyTheme(b.dataset.theme);
      HAPTIC.tap();
    }));
    // toggles
    const wireToggle = (id) => {
      const b = U.$('#' + id); if (!b) return;
      b.addEventListener('click', () => { b.classList.toggle('on'); HAPTIC.tap(); });
    };
    wireToggle('st-haptic');
    wireToggle('st-motion');
    // azioni
    U.$('#st-onboarding').addEventListener('click', () => {
      U.$('#modal-root').innerHTML = '';
      if (window.ON) ON.show();
    });
    U.$('#st-test-confetti').addEventListener('click', () => {
      if (window.CF) CF.levelUp();
      HAPTIC.levelup();
    });
  }

  function applyMotion(reduced) {
    document.documentElement.classList.toggle('reduce-motion', !!reduced);
  }

  /* ============ INIT ============ */
  function init() {
    const s = S.get();
    applyTheme(s.settings.theme);
    applyMotion(s.settings.reduceMotion);
    const btn = U.$('#settings-btn');
    if (btn) btn.addEventListener('click', () => { HAPTIC.tap(); openSettings(); });
  }

  return { init, applyTheme, applyMotion, openSettings, sheet, ask, HAPTIC, THEMES };
})();
