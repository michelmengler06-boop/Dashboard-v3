/* goals.js — Goals trimestrali (90gg) + Insights (correlazioni) + Compare period */
window.G = (function () {

  /* ============ GOALS TRIMESTRALI ============ */
  function currentQuarter(d = new Date()) {
    const m = d.getMonth();
    return { year: d.getFullYear(), q: Math.floor(m/3) + 1 };
  }
  function quarterId(year, q) { return `${year}-Q${q}`; }
  function quarterRange(year, q) {
    const start = new Date(year, (q-1)*3, 1);
    const end   = new Date(year, q*3, 0);
    return { start, end };
  }
  function quarterLabel(id) {
    const [y, q] = id.split('-Q');
    const months = ['Gen-Mar','Apr-Giu','Lug-Set','Ott-Dic'];
    return `${months[+q - 1]} ${y}`;
  }
  function currentWeekKey(d = new Date()) {
    // ISO week number semplificato (yyyy-Wnn)
    const tmp = new Date(d); tmp.setHours(0,0,0,0);
    tmp.setDate(tmp.getDate() + 3 - (tmp.getDay() + 6) % 7);
    const week1 = new Date(tmp.getFullYear(), 0, 4);
    const wk = 1 + Math.round(((tmp - week1) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
    return `${tmp.getFullYear()}-W${String(wk).padStart(2,'0')}`;
  }
  function weeksInQuarter(year, q) {
    const { start, end } = quarterRange(year, q);
    const weeks = new Set();
    const d = new Date(start);
    while (d <= end) { weeks.add(currentWeekKey(d)); d.setDate(d.getDate() + 7); }
    return [...weeks];
  }

  function renderGoals() {
    const wrap = U.$('#goals-list'); if (!wrap) return;
    const goals = S.get().goals.list;
    const cq = currentQuarter();
    const cqId = quarterId(cq.year, cq.q);
    U.$('#goals-quarter').textContent = quarterLabel(cqId);

    const cur = goals.filter(g => g.quarter === cqId);
    if (!cur.length) {
      wrap.innerHTML = `<div class="empty"><span class="big">🎯</span>Nessun goal trimestrale. Imposta 3–5 obiettivi a 90 giorni.</div>`;
      return;
    }
    const wkNow = currentWeekKey();
    const totalWeeks = weeksInQuarter(cq.year, cq.q).length;
    wrap.innerHTML = cur.map(g => {
      const checks = g.weeklyChecks || [];
      const doneWeeks = checks.filter(c => c.done).length;
      const pct = Math.round(doneWeeks / totalWeeks * 100);
      const thisWeekDone = checks.some(c => c.week === wkNow && c.done);
      return `<div class="goal" data-id="${g.id}">
        <div class="goal-head">
          <div class="goal-title">${U.esc(g.title)}</div>
          <button class="btn icon goal-del" data-del="${g.id}" title="Elimina">🗑</button>
        </div>
        <div class="goal-bar"><i style="width:${pct}%"></i></div>
        <div class="goal-meta">
          <span>${doneWeeks}/${totalWeeks} settimane · ${pct}%</span>
          <button class="btn sm ${thisWeekDone ? 'green' : 'ghost'}" data-check="${g.id}">
            ${thisWeekDone ? '✓ settimana segnata' : '+ check questa settimana'}
          </button>
        </div>
      </div>`;
    }).join('');

    wrap.querySelectorAll('[data-check]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.check;
      const wk = currentWeekKey();
      let nowDone;
      S.update(st => {
        const g = st.goals.list.find(x => x.id === id); if (!g) return;
        if (!g.weeklyChecks) g.weeklyChecks = [];
        const idx = g.weeklyChecks.findIndex(c => c.week === wk);
        if (idx >= 0) { g.weeklyChecks[idx].done = !g.weeklyChecks[idx].done; nowDone = g.weeklyChecks[idx].done; }
        else { g.weeklyChecks.push({ week: wk, done: true, note: '' }); nowDone = true; }
      });
      if (nowDone) {
        C.gainXP({ xp: 40, attr: ['DIS','WIS'], gold: 15 });
        if (window.H) { H.renderHunter(); H.renderTop(); H.renderRadar(); H.renderScoreChart(); }
        try { SYS.HAPTIC.success(); } catch {}
      }
      renderGoals();
    }));
    wrap.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.del;
      if (!confirm('Eliminare questo goal?')) return;
      S.update(st => st.goals.list = st.goals.list.filter(x => x.id !== id));
      renderGoals();
    }));
  }

  function addGoal() {
    const title = U.$('#goal-title').value.trim(); if (!title) return;
    const cq = currentQuarter();
    S.update(s => s.goals.list.push({
      id: U.uid(),
      title,
      quarter: quarterId(cq.year, cq.q),
      createdAt: U.today(),
      weeklyChecks: []
    }));
    U.$('#goal-title').value = '';
    renderGoals();
    try { SYS.HAPTIC.light(); } catch {}
  }

  /* ============ INSIGHTS / CORRELAZIONI ============ */
  function pearson(xs, ys) {
    const n = xs.length; if (n < 3) return 0;
    const mx = xs.reduce((a,b) => a+b, 0) / n;
    const my = ys.reduce((a,b) => a+b, 0) / n;
    let num = 0, dx = 0, dy = 0;
    for (let i = 0; i < n; i++) {
      const a = xs[i] - mx, b = ys[i] - my;
      num += a*b; dx += a*a; dy += b*b;
    }
    const den = Math.sqrt(dx * dy);
    return den === 0 ? 0 : num / den;
  }

  function computeInsights() {
    const s = S.get();
    const days = [];
    for (let i = 0; i < 30; i++) days.push(U.daysAgo(i));
    const records = days.map(d => {
      const score = SC.dayScore(d);
      const sleepEntry = s.body.find(x => x.date === d);
      const sleep = sleepEntry ? (+sleepEntry.sleep || 0) : 0;
      const workout = s.workout.sessions.some(x => x.date === d) ? 1 : 0;
      const food = s.foods.filter(x => x.date === d);
      const protein = food.reduce((a,b) => a + (+b.protein || 0), 0);
      const habitsToday = Object.values(s.habits.log).reduce((a, log) => a + (log[d] === 'done' ? 1 : 0), 0);
      return { d, score, sleep, workout, protein, habitsToday };
    });

    const insights = [];

    // Sleep vs score
    const sleepDays = records.filter(r => r.sleep > 0);
    if (sleepDays.length >= 5) {
      const above = sleepDays.filter(r => r.sleep >= 7);
      const below = sleepDays.filter(r => r.sleep < 7);
      if (above.length >= 2 && below.length >= 2) {
        const aAvg = above.reduce((a,b) => a + b.score, 0) / above.length;
        const bAvg = below.reduce((a,b) => a + b.score, 0) / below.length;
        const delta = Math.round(((aAvg - bAvg) / Math.max(1, bAvg)) * 100);
        if (Math.abs(delta) >= 5) {
          insights.push({
            ico: '😴',
            label: 'Sonno > 7h',
            text: `Score medio ${delta>=0?'+':''}${delta}% nei giorni con almeno 7h di sonno (${above.length} vs ${below.length} giorni)`
          });
        }
      }
    }

    // Workout days vs score
    const woDays = records.filter(r => r.workout);
    const nonWo  = records.filter(r => !r.workout);
    if (woDays.length >= 2 && nonWo.length >= 2) {
      const wAvg = woDays.reduce((a,b) => a + b.score, 0) / woDays.length;
      const nAvg = nonWo.reduce((a,b) => a + b.score, 0) / nonWo.length;
      const delta = Math.round(((wAvg - nAvg) / Math.max(1, nAvg)) * 100);
      if (Math.abs(delta) >= 5) {
        insights.push({
          ico: '💪',
          label: 'Allenamento',
          text: `Score medio ${delta>=0?'+':''}${delta}% nei giorni di palestra (${woDays.length} vs ${nonWo.length})`
        });
      }
    }

    // Protein vs score (correlation)
    const proteinPairs = records.filter(r => r.protein > 0);
    if (proteinPairs.length >= 5) {
      const c = pearson(proteinPairs.map(r => r.protein), proteinPairs.map(r => r.score));
      if (Math.abs(c) >= 0.35) {
        insights.push({
          ico: '🥩',
          label: 'Proteine',
          text: `Correlazione ${c>0?'positiva':'negativa'} ${Math.abs(c).toFixed(2)} tra proteine giornaliere e score`
        });
      }
    }

    // Habits done vs score
    const habitPairs = records.filter(r => r.habitsToday > 0);
    if (habitPairs.length >= 5) {
      const c = pearson(habitPairs.map(r => r.habitsToday), habitPairs.map(r => r.score));
      if (Math.abs(c) >= 0.35) {
        insights.push({
          ico: '🔥',
          label: 'Abitudini',
          text: `Correlazione ${c>0?'positiva':'negativa'} ${Math.abs(c).toFixed(2)} tra n. abitudini fatte e score`
        });
      }
    }

    return insights;
  }

  function renderInsights() {
    const wrap = U.$('#insights-list'); if (!wrap) return;
    const list = computeInsights();
    if (!list.length) {
      wrap.innerHTML = `<div class="empty"><span class="big">🔮</span>Servono almeno 5–7 giorni di dati per generare insight automatici. Continua a loggare.</div>`;
      return;
    }
    wrap.innerHTML = list.map(i => `<div class="insight">
      <div class="insight-ico">${i.ico}</div>
      <div class="insight-body">
        <div class="insight-label">${U.esc(i.label)}</div>
        <div class="insight-text">${U.esc(i.text)}</div>
      </div>
    </div>`).join('');
  }

  /* ============ COMPARE PERIOD ============ */
  function periodStats(dateFrom, dateTo) {
    const s = S.get();
    const inRange = (d) => d >= dateFrom && d <= dateTo;
    const tasks = s.tasks.filter(t => t.done && t.date && inRange(t.date)).length
                + s.studio.tasks.filter(t => t.col === 'done' && t.dateDone && inRange(t.dateDone)).length;
    const workouts = s.workout.sessions.filter(x => inRange(x.date)).length;
    const volume = s.workout.sessions.filter(x => inRange(x.date)).reduce((a,b) => a + (b.volume || 0), 0);
    const pomos  = 0; // pomodoro non logga date precise — placeholder
    // score average sul range
    const days = [];
    const start = new Date(dateFrom + 'T12:00:00'), end = new Date(dateTo + 'T12:00:00');
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) days.push(U.fmtDate(d));
    const scoreAvg = days.length ? Math.round(days.reduce((a,b) => a + SC.dayScore(b), 0) / days.length) : 0;
    return { tasks, workouts, volume: Math.round(volume), scoreAvg };
  }

  function renderCompare() {
    const wrap = U.$('#compare-grid'); if (!wrap) return;
    // periodi: settimana corrente vs scorsa, mese corrente vs scorso
    const today = U.today();
    const thisWeekEnd = today;
    const thisWeekStart = U.daysAgo(6);
    const lastWeekEnd = U.daysAgo(7);
    const lastWeekStart = U.daysAgo(13);

    const d = new Date();
    const thisMonthStart = U.fmtDate(new Date(d.getFullYear(), d.getMonth(), 1));
    const thisMonthEnd = today;
    const lastMonthLast = new Date(d.getFullYear(), d.getMonth(), 0);
    const lastMonthStart = U.fmtDate(new Date(lastMonthLast.getFullYear(), lastMonthLast.getMonth(), 1));
    const lastMonthEnd = U.fmtDate(lastMonthLast);

    const tw = periodStats(thisWeekStart, thisWeekEnd);
    const lw = periodStats(lastWeekStart, lastWeekEnd);
    const tm = periodStats(thisMonthStart, thisMonthEnd);
    const lm = periodStats(lastMonthStart, lastMonthEnd);

    const row = (label, cur, prev) => {
      const fields = [
        ['Score avg', cur.scoreAvg, prev.scoreAvg, ''],
        ['Task done', cur.tasks, prev.tasks, ''],
        ['Workout',   cur.workouts, prev.workouts, ''],
        ['Volume',    cur.volume, prev.volume, 'kg']
      ];
      return `<div class="compare-row">
        <div class="compare-label">${label}</div>
        <div class="compare-fields">
          ${fields.map(([k, c, p, u]) => {
            const delta = c - p;
            const cls = delta > 0 ? 'pos' : delta < 0 ? 'neg' : 'neutral';
            const arrow = delta > 0 ? '↑' : delta < 0 ? '↓' : '·';
            return `<div class="compare-field">
              <div class="cf-k">${k}</div>
              <div class="cf-v">${c}${u?u:''}</div>
              <div class="cf-d ${cls}">${arrow} ${delta>=0?'+':''}${delta}${u?u:''}</div>
            </div>`;
          }).join('')}
        </div>
      </div>`;
    };

    wrap.innerHTML = row('Questa settimana vs scorsa', tw, lw)
                   + row('Questo mese vs scorso',       tm, lm);
  }

  /* ============ INIT ============ */
  function init() {
    const addBtn = U.$('#goal-add'); if (addBtn) addBtn.addEventListener('click', addGoal);
    const titleI = U.$('#goal-title'); if (titleI) titleI.addEventListener('keydown', e => { if (e.key === 'Enter') addGoal(); });
    renderAll();
  }
  function renderAll() {
    renderGoals();
    renderInsights();
    renderCompare();
  }
  return { init, renderAll, renderGoals, renderInsights, renderCompare };
})();
