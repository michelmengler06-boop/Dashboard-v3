/* gestures.js — FAB quick-add + swipe gesture per cambiare tab */
window.GE = (function () {

  const TAB_ORDER = ['hub','agenda','studio','workout','habits','vita'];

  /* ============ SWIPE GESTURE ============ */
  let startX = 0, startY = 0, swiping = false, swipeFired = false;

  function onTouchStart(e) {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    startX = t.clientX; startY = t.clientY;
    swiping = true; swipeFired = false;
  }
  function onTouchMove(e) {
    if (!swiping || swipeFired || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 50) {
      swipeFired = true;
      const cur = document.querySelector('.tab.on');
      const idx = TAB_ORDER.indexOf(cur ? cur.dataset.tab : 'hub');
      const nextIdx = dx < 0 ? (idx + 1) % TAB_ORDER.length : (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
      const next = TAB_ORDER[nextIdx];
      const tab = document.querySelector(`.tab[data-tab="${next}"]`);
      if (tab) {
        tab.click();
        try { SYS.HAPTIC.tap(); } catch {}
      }
    }
  }
  function onTouchEnd() { swiping = false; }

  function wireSwipe() {
    // listener sulla main area, non sul tab nav
    const main = document.querySelector('main.app') || document.body;
    main.addEventListener('touchstart', onTouchStart, { passive: true });
    main.addEventListener('touchmove',  onTouchMove,  { passive: true });
    main.addEventListener('touchend',   onTouchEnd,   { passive: true });
  }

  /* ============ FAB QUICK ADD ============ */
  function openFabMenu() {
    const menu = U.$('#fab-menu'); if (!menu) return;
    menu.classList.add('on');
    U.$('#fab').classList.add('on');
    try { SYS.HAPTIC.light(); } catch {}
  }
  function closeFabMenu() {
    const menu = U.$('#fab-menu'); if (!menu) return;
    menu.classList.remove('on');
    U.$('#fab').classList.remove('on');
  }
  function toggleFab() {
    const menu = U.$('#fab-menu');
    if (menu.classList.contains('on')) closeFabMenu(); else openFabMenu();
  }

  async function quickTask() {
    const title = await SYS.ask({ title: 'Nuova task', placeholder: 'Es. Allenamento, studio, chiamata…', confirmText: 'Aggiungi' });
    if (!title) return;
    S.update(s => s.tasks.push({
      id: U.uid(), title, date: U.today(), time: '',
      cat: 'other', priority: 'media', done: false, created: Date.now()
    }));
    if (window.AG) AG.renderAll();
    U.toast('Task aggiunta');
    SYS.HAPTIC.success();
  }
  async function quickNote() {
    const text = await SYS.ask({ title: 'Nota rapida', placeholder: 'Pensiero, idea…', confirmText: 'Salva' });
    if (!text) return;
    S.update(s => s.notes.push({ id: U.uid(), text, date: new Date().toISOString() }));
    C.gainXP({ xp: 5, attr: 'WIS' });
    if (window.H) H.renderAll();
    U.toast('Nota salvata · +5 XP WIS');
    SYS.HAPTIC.success();
  }
  async function quickHabit() {
    // Sheet con lista abitudini e check rapido
    const habits = S.get().habits.list;
    if (!habits.length) { U.toast('Nessuna abitudine ancora'); return; }
    const today = U.today();
    SYS.sheet({
      title: '✓ Spunta abitudine',
      confirmText: 'Chiudi', cancelText: null,
      body: habits.map(h => {
        const checked = (S.get().habits.log[h.id] || {})[today] === 'done';
        return `<button class="habit-quick ${checked?'on':''}" data-h="${h.id}">
          <span>${h.emoji} ${U.esc(h.name)}</span>
          <span class="habit-quick-mark">${checked?'✓':'+'}</span>
        </button>`;
      }).join(''),
      onConfirm: () => { if (window.HB) HB.renderAll(); }
    });
    document.querySelectorAll('[data-h]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.h;
      const wasOn = b.classList.contains('on');
      S.update(s => {
        if (!s.habits.log[id]) s.habits.log[id] = {};
        if (wasOn) delete s.habits.log[id][today];
        else s.habits.log[id][today] = 'done';
      });
      if (!wasOn) {
        C.gainXP({ xp: 15, attr: 'DIS', gold: 3 });
      }
      b.classList.toggle('on');
      b.querySelector('.habit-quick-mark').textContent = b.classList.contains('on') ? '✓' : '+';
      SYS.HAPTIC.tap();
    }));
  }
  function quickPomodoro() {
    const tab = document.querySelector('.tab[data-tab="studio"]'); if (tab) tab.click();
    setTimeout(() => {
      const start = U.$('#pomo-start'); if (start) start.click();
      U.toast('🍅 Pomodoro avviato');
      SYS.HAPTIC.medium();
    }, 200);
  }
  async function quickGrade() {
    const subjs = S.get().studio.subjects;
    SYS.sheet({
      title: '🎓 Nuovo voto',
      confirmText: 'Salva',
      body: `
        <label class="label">Materia</label>
        <select id="qg-subj">${subjs.map(x => `<option value="${x.id}">${x.emoji} ${U.esc(x.name)}</option>`).join('')}</select>
        <label class="label" style="margin-top:8px">Voto (1.00 – 6.00, step 0.25)</label>
        <input id="qg-val" type="number" min="1" max="6" step="0.25" value="5" inputmode="decimal">
      `,
      onConfirm: () => {
        const subjId = U.$('#qg-subj').value;
        const value  = parseFloat(U.$('#qg-val').value);
        if (isNaN(value) || value < 1 || value > 6) { U.toast('Voto non valido'); return false; }
        S.update(s => s.studio.grades.push({ id: U.uid(), subjId, value, date: U.today() }));
        const xp = value >= 5.5 ? 80 : value >= 5 ? 50 : value >= 4 ? 25 : 5;
        const gold = value >= 6 ? 100 : value >= 5.5 ? 50 : value >= 5 ? 25 : value >= 4 ? 12 : 0;
        C.gainXP({ xp, attr: 'INT', gold });
        if (window.ST) ST.renderAll();
        if (window.H) H.renderAll();
        SYS.HAPTIC.success();
      }
    });
  }

  const QUICK_ACTIONS = {
    task:  { ico: '📋', label: 'Task', fn: quickTask },
    note:  { ico: '📝', label: 'Nota', fn: quickNote },
    habit: { ico: '✓',  label: 'Abitudine', fn: quickHabit },
    pomo:  { ico: '🍅', label: 'Pomodoro', fn: quickPomodoro },
    grade: { ico: '🎓', label: 'Voto', fn: quickGrade }
  };

  function wireFab() {
    const fab = U.$('#fab'); if (!fab) return;
    fab.addEventListener('click', toggleFab);
    const menu = U.$('#fab-menu');
    menu.querySelectorAll('[data-quick]').forEach(b => b.addEventListener('click', () => {
      const action = QUICK_ACTIONS[b.dataset.quick];
      closeFabMenu();
      if (action) setTimeout(action.fn, 80);
    }));
    // chiudi tap fuori
    document.addEventListener('click', (e) => {
      if (!menu.classList.contains('on')) return;
      if (e.target.closest('#fab-menu') || e.target.closest('#fab')) return;
      closeFabMenu();
    });
  }

  function init() {
    wireSwipe();
    wireFab();
  }
  return { init, QUICK_ACTIONS, closeFabMenu };
})();
