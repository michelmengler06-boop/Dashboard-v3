/* onboarding.js — modal al primo avvio: scegli nome, classe, avatar */
window.ON = (function () {

  const CLASSES = [
    { id: 'imprenditore', name: 'Imprenditore', desc: 'CHA, INT, DIS', icon: '⚔' },
    { id: 'mage',         name: 'Mage',         desc: 'INT, WIS',      icon: '🔮' },
    { id: 'warrior',      name: 'Warrior',      desc: 'STR, VIT',      icon: '🛡' },
    { id: 'assassin',     name: 'Assassin',     desc: 'DEX, STR',      icon: '🗡' },
    { id: 'sage',         name: 'Sage',         desc: 'WIS, INT',      icon: '📜' },
    { id: 'healer',       name: 'Healer',       desc: 'VIT, WIS, CHA', icon: '✨' },
    { id: 'monk',         name: 'Monk',         desc: 'DIS, DEX, VIT', icon: '🧘' }
  ];

  function needsOnboarding() {
    const s = S.get();
    return !s.profile || !s.profile._onboarded;
  }

  function show() {
    const s = S.get();
    const initialName  = s.profile.name || 'Hunter';
    const initialClass = s.profile.className || 'Imprenditore';

    const root = U.$('#modal-root'); root.innerHTML = '';
    const back = document.createElement('div');
    back.className = 'modal-back';
    const m = document.createElement('div');
    m.className = 'modal onboarding';
    m.innerHTML = `
      <h3 style="font-family:var(--font-display);font-size:18px;letter-spacing:0.05em;text-align:center;
                 background:linear-gradient(135deg,#bda7ff,#9cf4df);-webkit-background-clip:text;background-clip:text;color:transparent;">
        ◆ SYSTEM AWAKENING ◆
      </h3>
      <p class="muted" style="text-align:center;margin:0 0 12px;font-size:11px;letter-spacing:0.08em;text-transform:uppercase">
        Hunter, identifica te stesso
      </p>

      <label class="label">Nome del personaggio</label>
      <input id="ob-name" value="${U.esc(initialName)}" placeholder="Es. Michel">

      <label class="label" style="margin-top:10px">Lettera avatar (1 char)</label>
      <input id="ob-glyph" maxlength="2" value="${U.esc((initialName[0]||'M').toUpperCase())}" style="text-align:center;font-size:24px;font-weight:900;max-width:120px">

      <label class="label" style="margin-top:12px">Classe</label>
      <div class="class-grid" id="ob-classes">
        ${CLASSES.map(c => `
          <button class="class-card ${c.name === initialClass ? 'on' : ''}" data-class="${c.name}">
            <div class="ico">${c.icon}</div>
            <div class="nm">${c.name}</div>
            <div class="ds">${c.desc}</div>
          </button>
        `).join('')}
      </div>

      <div class="actions">
        <button class="btn" data-act="ok" style="width:100%">⚔ Inizia il viaggio</button>
      </div>
    `;
    back.appendChild(m); root.appendChild(back);

    let chosenClass = initialClass;
    m.querySelectorAll('[data-class]').forEach(b => b.addEventListener('click', () => {
      chosenClass = b.dataset.class;
      m.querySelectorAll('[data-class]').forEach(x => x.classList.toggle('on', x === b));
    }));

    m.querySelector('[data-act=ok]').addEventListener('click', () => {
      const name = U.$('#ob-name').value.trim() || 'Hunter';
      const glyph = (U.$('#ob-glyph').value || name[0] || 'H').slice(0,2).toUpperCase();
      S.update(s => {
        s.profile.name = name;
        s.profile.className = chosenClass;
        s.profile.avatarGlyph = glyph;
        s.profile._onboarded = true;
      });
      root.innerHTML = '';
      try { CF.burst({ count: 80, palette: ['#bda7ff','#9cf4df','#76a9ff'] }); } catch {}
      U.toast(`Benvenuto ${name}. Sei Lv. 1 · Rank E.`, 'levelup');
      H.renderAll();
    });
  }

  return { needsOnboarding, show, CLASSES };
})();
