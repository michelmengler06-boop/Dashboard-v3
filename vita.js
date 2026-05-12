/* vita.js — food log + sleep + weight + KPI 7gg */
window.V = (function () {

  function renderFood() {
    const s = S.get();
    const today = U.today();
    const fs = s.foods.filter(f => f.date === today).sort((a,b) => b.created - a.created);
    const kcal = fs.reduce((a,b) => a + (+b.kcal || 0), 0);
    const prot = fs.reduce((a,b) => a + (+b.protein || 0), 0);
    U.$('#food-totals').textContent = `${Math.round(kcal)} kcal · ${Math.round(prot)}g pro`;
    const wrap = U.$('#food-list');
    if (!fs.length) {
      wrap.innerHTML = `<div class="empty"><span class="big">🍽</span>Scrivi quello che hai mangiato oggi.</div>`;
      return;
    }
    wrap.innerHTML = fs.map(f => `<div class="food" data-id="${f.id}">
      <div class="body">
        <div class="nm">${U.esc(f.name)}</div>
        <div class="mt">${U.esc(f.meal)} · ${f.kcal||0} kcal · ${f.protein||0}g pro</div>
      </div>
      <span class="x" data-del="${f.id}">×</span>
    </div>`).join('');
    wrap.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
      S.update(s => s.foods = s.foods.filter(x => x.id !== b.dataset.del));
      renderFood();
      renderRecoveryStats();
      H.renderTop(); H.renderScoreChart();
    }));
  }

  function renderRecoveryStats() {
    const s = S.get();
    const last = s.body.slice().sort((a,b) => b.date.localeCompare(a.date))[0];
    U.$('#last-weight').textContent = last && last.weight ? last.weight + 'kg' : '—';
    const sleeps = s.body.filter(b => U.inLast(b.date, 7) && b.sleep).map(b => +b.sleep);
    U.$('#avg-sleep').textContent = sleeps.length ? (sleeps.reduce((a,b)=>a+b,0) / sleeps.length).toFixed(1) + 'h' : '—';
    const pros = [];
    for (let i = 0; i < 7; i++) {
      const d = U.daysAgo(i);
      const p = s.foods.filter(f => f.date === d).reduce((a,b) => a + (+b.protein || 0), 0);
      if (p > 0) pros.push(p);
    }
    U.$('#avg-pro').textContent = pros.length ? Math.round(pros.reduce((a,b)=>a+b,0) / pros.length) + 'g' : '—';
  }

  function renderKPIs() {
    const s = S.get();
    const sess7 = s.workout.sessions.filter(x => U.inLast(x.date, 7));
    U.$('#kpi-wo').textContent  = sess7.length;
    U.$('#kpi-vol').textContent = Math.round(sess7.reduce((a,b) => a + (b.volume || 0), 0));
    const tasksDone7 = s.tasks.filter(t => t.done && U.inLast(t.date, 7)).length
      + s.studio.tasks.filter(t => t.col === 'done' && t.dateDone && U.inLast(t.dateDone, 7)).length;
    U.$('#kpi-tk').textContent = tasksDone7;
  }

  function wireForms() {
    U.$('#food-add').addEventListener('click', () => {
      const name = U.$('#food-name').value.trim(); if (!name) return;
      const kcal = +U.$('#food-kcal').value || 0;
      const pro  = +U.$('#food-pro').value  || 0;
      const meal = U.$('#food-meal').value;
      S.update(s => s.foods.push({ id: U.uid(), date: U.today(), name, kcal, protein: pro, meal, created: Date.now() }));
      U.$('#food-name').value=''; U.$('#food-kcal').value=''; U.$('#food-pro').value='';
      renderFood(); renderRecoveryStats(); renderKPIs();
      C.gainXP({ xp: 3, attr: 'VIT' });
      H.renderTop(); H.renderScoreChart();
    });

    U.$('#body-save').addEventListener('click', () => {
      const sleep = +U.$('#sleep-h').value || 0;
      const weight = +U.$('#body-w').value || 0;
      if (!sleep && !weight) return;
      S.update(s => {
        const old = s.body.find(b => b.date === U.today());
        if (old) { if (sleep) old.sleep = sleep; if (weight) old.weight = weight; }
        else s.body.push({ date: U.today(), sleep, weight });
      });
      U.$('#sleep-h').value=''; U.$('#body-w').value='';
      C.gainXP({ xp: 5, attr: 'VIT' });
      H.renderHunter(); H.renderTop(); H.renderScoreChart();
      renderRecoveryStats();
      U.toast('Check-in salvato');
    });
  }

  function init() { renderAll(); wireForms(); }
  function renderAll() { renderFood(); renderRecoveryStats(); renderKPIs(); }

  return { init, renderAll, renderFood, renderRecoveryStats, renderKPIs };
})();
