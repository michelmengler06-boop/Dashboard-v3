/* habits.js — abitudini: check oggi, heatmap mensile, streak con freeze */
window.HB = (function () {

  const FREEZE_MAX = 2; // freeze al mese

  function tierClass(n) {
    if (n === 0) return 't-0';
    if (n < 7)   return 't-low';
    if (n < 30)  return 't-mid';
    if (n < 100) return 't-high';
    return 't-myth';
  }

  function isOn(habitId, dateKey) {
    const log = S.get().habits.log[habitId] || {};
    return log[dateKey] === 'done' || log[dateKey] === 'frozen' ? log[dateKey] : null;
  }

  function computeStreak(habitId) {
    const log = S.get().habits.log[habitId] || {};
    let streak = 0;
    let d = new Date();
    if (!isOn(habitId, U.fmtDate(d))) d.setDate(d.getDate() - 1);
    while (true) {
      const k = U.fmtDate(d);
      if (log[k] === 'done' || log[k] === 'frozen') { streak++; d.setDate(d.getDate() - 1); }
      else break;
    }
    return streak;
  }

  function freezeUsedThisMonth() {
    const ym = U.today().slice(0, 7);
    return S.get().habits.freezeUsed[ym] || 0;
  }

  function renderTodayList() {
    const wrap = U.$('#habits-today');
    const s = S.get();
    if (!s.habits.list.length) {
      wrap.innerHTML = `<div class="empty"><span class="big">🌱</span>Nessuna abitudine. Inizia con una sola — la più piccola che immagini.</div>`;
      U.$('#freeze-count').textContent = `freeze ${FREEZE_MAX - freezeUsedThisMonth()}/${FREEZE_MAX}`;
      return;
    }
    const today = U.today();
    wrap.innerHTML = s.habits.list.map(h => {
      const stateNow = isOn(h.id, today);
      const streak = computeStreak(h.id);
      const tier = tierClass(streak);
      return `<div class="habit" data-id="${h.id}">
        <div class="hn"><span class="em">${h.emoji}</span>${U.esc(h.name)}</div>
        <span class="streak-pill ${tier}">🔥 ${streak}</span>
        <button class="freeze-btn" data-freeze="${h.id}" title="Freeze (1 al posto del done)" ${freezeUsedThisMonth() >= FREEZE_MAX && stateNow !== 'frozen' ? 'disabled' : ''}>${stateNow === 'frozen' ? '❄' : '❄'}</button>
        <button class="habit-check ${stateNow === 'done' ? 'on' : ''}" data-toggle="${h.id}">${stateNow === 'done' ? '✓' : (stateNow === 'frozen' ? '❄' : '')}</button>
      </div>`;
    }).join('');
    U.$('#freeze-count').textContent = `freeze ${FREEZE_MAX - freezeUsedThisMonth()}/${FREEZE_MAX}`;

    wrap.querySelectorAll('[data-toggle]').forEach(b => b.addEventListener('click', () => toggleToday(b.dataset.toggle)));
    wrap.querySelectorAll('[data-freeze]').forEach(b => b.addEventListener('click', () => toggleFreeze(b.dataset.freeze)));
    wrap.querySelectorAll('.habit').forEach(row => row.addEventListener('contextmenu', e => {
      e.preventDefault();
      if (confirm('Eliminare questa abitudine (storico cancellato)?')) deleteHabit(row.dataset.id);
    }));
  }

  function toggleToday(id) {
    const today = U.today();
    let wasNotDone;
    S.update(s => {
      if (!s.habits.log[id]) s.habits.log[id] = {};
      const cur = s.habits.log[id][today];
      if (cur === 'done') { delete s.habits.log[id][today]; wasNotDone = false; }
      else { s.habits.log[id][today] = 'done'; wasNotDone = (cur !== 'done'); }
    });
    if (wasNotDone) {
      C.gainXP({ xp: 15, attr: 'DIS', gold: 3 });
      H.renderHunter(); H.renderRadar(); H.renderTop(); H.renderScoreChart();
    }
    renderTodayList(); renderMonth();
  }

  function toggleFreeze(id) {
    const today = U.today();
    const ym = today.slice(0, 7);
    const s = S.get();
    if (!s.habits.log[id]) s.habits.log[id] = {};
    const cur = s.habits.log[id][today];
    if (cur === 'frozen') {
      // rimuove freeze e restituisce token
      S.update(st => {
        delete st.habits.log[id][today];
        st.habits.freezeUsed[ym] = Math.max(0, (st.habits.freezeUsed[ym] || 0) - 1);
      });
      U.toast('❄ Freeze annullato');
    } else {
      if (freezeUsedThisMonth() >= FREEZE_MAX) { U.toast('❄ Freeze finiti per questo mese'); return; }
      S.update(st => {
        if (!st.habits.log[id]) st.habits.log[id] = {};
        st.habits.log[id][today] = 'frozen';
        st.habits.freezeUsed[ym] = (st.habits.freezeUsed[ym] || 0) + 1;
      });
      U.toast('❄ Streak salvato col freeze');
    }
    renderTodayList(); renderMonth();
  }

  function deleteHabit(id) {
    S.update(s => {
      s.habits.list = s.habits.list.filter(x => x.id !== id);
      delete s.habits.log[id];
    });
    renderTodayList(); renderMonth();
  }

  function renderMonth() {
    const wrap = U.$('#habits-month');
    const now = new Date();
    const month = now.getMonth(), year = now.getFullYear();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayDay = now.getDate();
    U.$('#habits-month-label').textContent = `${U.IT_MONTHS[month]} ${year}`;
    const s = S.get();
    if (!s.habits.list.length) { wrap.innerHTML = ''; return; }
    wrap.innerHTML = s.habits.list.map(h => {
      let cells = '';
      for (let d = 1; d <= 31; d++) {
        if (d > daysInMonth) { cells += `<div class="hc future"></div>`; continue; }
        const key = `${year}-${U.pad2(month+1)}-${U.pad2(d)}`;
        const st = isOn(h.id, key);
        const isFut = d > todayDay, isToday = d === todayDay;
        cells += `<div class="hc ${st === 'done' ? 'done' : ''} ${st === 'frozen' ? 'frozen' : ''} ${isFut ? 'future' : ''} ${isToday ? 'today' : ''}"></div>`;
      }
      return `<div class="h-row">
        <div class="h-nm">${h.emoji} ${U.esc(h.name)}</div>
        <div class="h-mg">${cells}</div>
      </div>`;
    }).join('');
  }

  function wireForms() {
    U.$('#habit-add').addEventListener('click', () => {
      const name = U.$('#habit-name').value.trim();
      const emoji = U.$('#habit-emoji').value.trim() || '✨';
      if (!name) return;
      S.update(s => s.habits.list.push({ id: U.uid(), name, emoji }));
      U.$('#habit-name').value = ''; U.$('#habit-emoji').value = '';
      renderTodayList(); renderMonth();
    });
    U.$('#habit-name').addEventListener('keydown', e => { if (e.key === 'Enter') U.$('#habit-add').click(); });
  }

  function init() {
    renderAll();
    wireForms();
  }

  function renderAll() {
    renderTodayList();
    renderMonth();
  }

  return { init, renderAll, renderTodayList, renderMonth };
})();
