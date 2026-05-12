/* agenda.js — calendario mensile con dots + Eisenhower + eventi 7gg + task per giorno */
window.AG = (function () {

  function renderCalendar() {
    const s = S.get();
    const cur = new Date(s.calendar.monthCursor);
    cur.setDate(1);
    const y = cur.getFullYear(), m = cur.getMonth();
    U.$('#cal-title').textContent = cur.toLocaleDateString('it-CH', { month: 'long', year: 'numeric' });

    let html = U.IT_WEEK_S.slice(1).concat([U.IT_WEEK_S[0]]).map(n => `<div class="dow">${n}</div>`).join('');

    const first = (cur.getDay() + 6) % 7; // lunedì = 0
    const start = new Date(y, m, 1 - first);
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const ds = U.fmtDate(d);
      const tasks = s.tasks.filter(t => t.date === ds);
      const sess  = s.workout.sessions.filter(x => x.date === ds);
      const dots  = [...tasks.map(t => t.cat || 'other'), ...sess.map(() => 'workout')].slice(0, 6);
      html += `<button class="day ${d.getMonth()!==m?'out':''} ${ds===U.today()?'today':''} ${ds===s.calendar.selectedDate?'sel':''}" data-date="${ds}">
        <span class="n">${d.getDate()}</span>
        <span class="dots">${dots.map(x => `<i class="dot ${x}"></i>`).join('')}</span>
      </button>`;
    }
    U.$('#cal-grid').innerHTML = html;
    U.$$('[data-date]').forEach(b => b.addEventListener('click', () => {
      S.update(st => st.calendar.selectedDate = b.dataset.date);
      renderCalendar();
      renderDayTasks();
    }));
  }

  function renderDayTasks() {
    const s = S.get();
    const date = s.calendar.selectedDate;
    const d = new Date(date + 'T12:00:00');
    U.$('#day-title').textContent = d.toLocaleDateString('it-CH', { weekday:'long', day:'numeric', month:'long' });
    const tasks = s.tasks.filter(t => t.date === date).sort((a,b) => (a.time||'99').localeCompare(b.time||'99'));
    U.$('#day-count').textContent = `${tasks.length} task`;
    if (!tasks.length) {
      U.$('#day-tasks').innerHTML = `<div class="empty"><span class="big">📋</span>Nessuna task in questo giorno.</div>`;
      return;
    }
    const cats = {
      study: ['📚','Studio'], workout: ['⚡','Allenamento'], nutrition: ['🥗','Nutrizione'],
      personal: ['✦','Personale'], health: ['❤','Salute'], other: ['•','Altro']
    };
    U.$('#day-tasks').innerHTML = tasks.map(t => {
      const c = cats[t.cat] || cats.other;
      return `<div class="tk-row ${t.done?'done':''}" data-id="${t.id}">
        <span class="tk-emoji">${c[0]}</span>
        <div class="tk-body">
          <div class="tk-title">${U.esc(t.title)}</div>
          <div class="tk-meta">${t.time ? t.time + ' · ' : ''}${c[1]} · ${t.priority || 'media'}</div>
        </div>
        <button class="tk-check ${t.done?'on':''}" data-toggle="${t.id}">${t.done?'✓':''}</button>
        <span class="x" data-del="${t.id}">×</span>
      </div>`;
    }).join('');

    U.$$('[data-toggle]').forEach(b => b.addEventListener('click', () => {
      let wasNotDone;
      S.update(st => {
        const t = st.tasks.find(x => x.id === b.dataset.toggle);
        if (!t) return;
        wasNotDone = !t.done;
        t.done = !t.done;
      });
      if (wasNotDone) {
        const xp = { bassa: 10, media: 25, alta: 50 };
        const goldMap = { bassa: 5, media: 10, alta: 20 };
        const t = S.get().tasks.find(x => x.id === b.dataset.toggle);
        const xpVal = xp[t.priority] || 15;
        const goldVal = goldMap[t.priority] || 8;
        C.gainXP({ xp: xpVal, attr: t.cat === 'workout' ? ['STR','VIT'] : 'INT', gold: goldVal });
        H.renderHunter(); H.renderRadar(); H.renderTop();
      }
      renderDayTasks(); renderCalendar(); H.renderScoreChart();
    }));
    U.$$('[data-del]').forEach(b => b.addEventListener('click', () => {
      S.update(st => st.tasks = st.tasks.filter(x => x.id !== b.dataset.del));
      renderDayTasks(); renderCalendar(); H.renderScoreChart();
    }));
  }

  function wireAddTask() {
    U.$('#tk-add').addEventListener('click', () => {
      const title = U.$('#tk-title').value.trim();
      if (!title) return;
      const s = S.get();
      const task = {
        id: U.uid(),
        title,
        date: s.calendar.selectedDate,
        time: U.$('#tk-time').value || '',
        cat: U.$('#tk-cat').value,
        priority: U.$('#tk-prio').value,
        done: false,
        created: Date.now()
      };
      S.update(st => st.tasks.push(task));
      U.$('#tk-title').value = ''; U.$('#tk-time').value = '';
      renderCalendar(); renderDayTasks();
      U.toast('Task aggiunta');
    });
    U.$('#tk-title').addEventListener('keydown', e => { if (e.key === 'Enter') U.$('#tk-add').click(); });
  }

  // ============ Eisenhower ============
  function renderEisen() {
    const s = S.get();
    ['q1','q2','q3','q4'].forEach(q => {
      const wrap = document.querySelector(`[data-list="${q}"]`);
      if (!wrap) return;
      const list = s.calendar.eisen[q] || [];
      if (!list.length) { wrap.innerHTML = `<div class="muted" style="font-style:italic">vuoto</div>`; return; }
      wrap.innerHTML = list.map(t => `
        <div class="eq-task ${t.done?'done':''}" data-q="${q}" data-id="${t.id}">
          <span data-toggle>${U.esc(t.text)}</span>
          <span class="x" data-del>×</span>
        </div>
      `).join('');
    });
    U.$$('[data-list]').forEach(wrap => {
      wrap.querySelectorAll('.eq-task').forEach(el => {
        el.querySelector('[data-toggle]').addEventListener('click', () => {
          const q = el.dataset.q, id = el.dataset.id;
          let toAward = null;
          S.update(s => {
            const t = s.calendar.eisen[q].find(x => x.id === id);
            if (!t) return;
            if (!t.done) toAward = q;
            t.done = !t.done;
          });
          if (toAward) {
            const xpMap = { q1: 60, q2: 50, q3: 15, q4: 5 };
            const goldMap = { q1: 25, q2: 20, q3: 5, q4: 1 };
            const attrMap = { q1: 'DIS', q2: 'WIS', q3: 'CHA', q4: 'DIS' };
            C.gainXP({ xp: xpMap[toAward], gold: goldMap[toAward], attr: attrMap[toAward] });
            H.renderHunter(); H.renderRadar(); H.renderTop();
          }
          renderEisen();
        });
        el.querySelector('[data-del]').addEventListener('click', () => {
          const q = el.dataset.q, id = el.dataset.id;
          S.update(s => { s.calendar.eisen[q] = s.calendar.eisen[q].filter(x => x.id !== id); });
          renderEisen();
        });
      });
    });
  }

  function wireEisen() {
    document.querySelectorAll('.add[data-add]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const q = btn.dataset.add;
        const text = prompt(`Aggiungi a ${q.toUpperCase()}:`);
        if (!text) return;
        S.update(s => s.calendar.eisen[q].push({ id: U.uid(), text: text.trim(), done: false }));
        renderEisen();
      });
    });
  }

  // ============ Events 7gg ============
  function renderEvents() {
    const s = S.get();
    const wrap = U.$('#events-list');
    const now = Date.now();
    const horizon = now + 7 * 86400 * 1000;
    const events = (s.calendar.events || [])
      .map(e => ({ ...e, ts: +new Date(e.when) }))
      .filter(e => e.ts >= now - 6*3600*1000 && e.ts <= horizon)
      .sort((a,b) => a.ts - b.ts);
    if (!events.length) {
      wrap.innerHTML = `<div class="empty"><span class="big">📆</span>Nessun evento nei prossimi 7 giorni.</div>`;
      return;
    }
    wrap.innerHTML = events.map(e => {
      const d = new Date(e.when);
      const isToday = U.today() === U.fmtDate(d);
      const urgent = (d - new Date()) < 6 * 3600 * 1000;
      const label = (isToday ? 'Oggi' : d.toLocaleDateString('it-CH', { weekday:'short', day:'2-digit', month:'short' }))
        + ' · ' + d.toLocaleTimeString('it-CH', { hour:'2-digit', minute:'2-digit' });
      return `<div class="evt ${isToday?'today':''} ${urgent?'urgent':''}" data-id="${e.id}">
        <span class="t">${label}</span>
        <span style="flex:1">${U.esc(e.title)}</span>
        <span class="x">×</span>
      </div>`;
    }).join('');
    wrap.querySelectorAll('.evt').forEach(el => {
      el.querySelector('.x').addEventListener('click', () => {
        S.update(s => s.calendar.events = s.calendar.events.filter(x => x.id !== el.dataset.id));
        renderEvents();
      });
    });
  }

  function wireEvents() {
    U.$('#ev-add').addEventListener('click', () => {
      const title = U.$('#ev-title').value.trim();
      const when  = U.$('#ev-when').value;
      if (!title || !when) return;
      S.update(s => s.calendar.events.push({ id: U.uid(), title, when }));
      U.$('#ev-title').value = ''; U.$('#ev-when').value = '';
      renderEvents();
    });
  }

  function wireMonthNav() {
    U.$('#cal-prev').addEventListener('click', () => {
      const d = new Date(S.get().calendar.monthCursor); d.setMonth(d.getMonth() - 1);
      S.update(s => s.calendar.monthCursor = U.fmtDate(d));
      renderCalendar();
    });
    U.$('#cal-next').addEventListener('click', () => {
      const d = new Date(S.get().calendar.monthCursor); d.setMonth(d.getMonth() + 1);
      S.update(s => s.calendar.monthCursor = U.fmtDate(d));
      renderCalendar();
    });
  }

  function init() {
    renderAll();
    wireMonthNav();
    wireAddTask();
    wireEisen();
    wireEvents();
  }

  function renderAll() {
    renderCalendar();
    renderDayTasks();
    renderEisen();
    renderEvents();
  }

  return { init, renderAll, renderCalendar, renderDayTasks, renderEisen, renderEvents };
})();
