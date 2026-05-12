/* studio.js — Kanban + Pomodoro + Voti CH + Skill tree */
window.ST = (function () {

  /* =================== KANBAN =================== */

  function populateSubjectSelects() {
    const s = S.get();
    const opts = s.studio.subjects.map(x =>
      `<option value="${x.id}">${x.emoji} ${U.esc(x.name)}</option>`
    ).join('');
    ['#task-subj', '#grade-subj', '#skill-subj'].forEach(sel => {
      const el = U.$(sel); if (el) el.innerHTML = opts;
    });
  }

  function renderTasks() {
    const s = S.get();
    ['todo','doing','done'].forEach(col => {
      const wrap = document.querySelector(`[data-tasks="${col}"]`); if (!wrap) return;
      const list = s.studio.tasks.filter(t => t.col === col);
      if (!list.length) {
        wrap.innerHTML = col === 'todo'
          ? `<div class="muted" style="text-align:center;padding:6px;font-size:10px">Aggiungi un compito ↓</div>` : '';
        return;
      }
      wrap.innerHTML = list.map(t => {
        const sub = s.studio.subjects.find(x => x.id === t.subjId);
        const due = t.due ? new Date(t.due) : null;
        const urgent = due && due < new Date(U.today() + 'T00:00:00') && t.col !== 'done';
        const dueLbl = due ? due.toLocaleDateString('it-CH', { day:'2-digit', month:'short' }) : '—';
        return `<div class="task" draggable="true" data-id="${t.id}">
          <div>${sub ? sub.emoji + ' ' : ''}${U.esc(t.title)}</div>
          <div class="tm">
            <span class="pr ${t.prio}">${t.prio}</span>
            <span class="due ${urgent?'urg':''}">${dueLbl}</span>
          </div>
        </div>`;
      }).join('');
    });
    wireDnD();
  }

  function moveTask(id, dest) {
    let xpGain = null;
    S.update(s => {
      const t = s.studio.tasks.find(x => x.id === id); if (!t || t.col === dest) return;
      const wasDone = t.col === 'done';
      t.col = dest;
      if (dest === 'done' && !wasDone) {
        t.dateDone = U.today();
        const xpByPrio = { bassa: 10, media: 25, alta: 50 };
        const goldByPrio = { bassa: 5, media: 10, alta: 20 };
        xpGain = { xp: xpByPrio[t.prio] || 25, attr: 'INT', gold: goldByPrio[t.prio] || 10 };
      } else if (wasDone && dest !== 'done') {
        delete t.dateDone;
      }
    });
    if (xpGain) {
      C.gainXP(xpGain);
      H.renderHunter(); H.renderRadar(); H.renderTop(); H.renderScoreChart();
    }
    renderTasks();
  }

  function wireDnD() {
    let dragId = null;
    U.$$('.task').forEach(el => {
      el.addEventListener('dragstart', e => {
        dragId = el.dataset.id;
        el.classList.add('dragging');
        e.dataTransfer.setData('text/plain', dragId);
      });
      el.addEventListener('dragend', () => el.classList.remove('dragging'));
      el.addEventListener('click', () => {
        const t = S.get().studio.tasks.find(x => x.id === el.dataset.id); if (!t) return;
        const order = ['todo','doing','done'];
        const next = order[(order.indexOf(t.col) + 1) % order.length];
        moveTask(t.id, next);
      });
    });
    U.$$('.kcol').forEach(col => {
      col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('drag-over'); });
      col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
      col.addEventListener('drop', e => {
        e.preventDefault();
        col.classList.remove('drag-over');
        const id = e.dataTransfer.getData('text/plain');
        moveTask(id, col.dataset.col);
      });
    });
  }

  /* =================== POMODORO =================== */

  const PRESETS = {
    '25-5':  { work: 25, brk: 5 },
    '50-10': { work: 50, brk: 10 },
    '90-20': { work: 90, brk: 20 }
  };
  let pomo = { running: false, phase: 'Focus', secondsLeft: 25*60, total: 25*60, interval: null };

  function updatePomoUI() {
    const m = Math.floor(pomo.secondsLeft / 60), s = pomo.secondsLeft % 60;
    U.$('#pomo-time').textContent = `${U.pad2(m)}:${U.pad2(s)}`;
    U.$('#pomo-phase').textContent = pomo.phase;
    const circle = U.$('#pomo-circle');
    if (circle) {
      const C2 = 2 * Math.PI * 54;
      circle.setAttribute('stroke-dasharray', C2);
      circle.setAttribute('stroke-dashoffset', C2 * (1 - pomo.secondsLeft / pomo.total));
    }
    U.$('#pomo-start').textContent = pomo.running ? '⏸ Pausa' : '▶ Start';
    U.$('#pomo-today').textContent  = S.get().studio.pomodoroToday || 0;
    U.$('#pomo-streak').textContent = S.get().studio.pomodoroStreak || 0;
  }

  function tick() {
    pomo.secondsLeft--;
    if (pomo.secondsLeft <= 0) {
      clearInterval(pomo.interval); pomo.running = false;
      const preset = PRESETS[S.get().studio.pomodoroPreset] || PRESETS['25-5'];
      if (pomo.phase === 'Focus') {
        S.update(s => {
          s.studio.pomodoroToday  = (s.studio.pomodoroToday  || 0) + 1;
          s.studio.pomodoroStreak = (s.studio.pomodoroStreak || 0) + 1;
          s.studio.pomodoroLastDay = U.today();
        });
        C.gainXP({ xp: 15, attr: ['INT','DIS'], gold: 5 });
        H.renderHunter(); H.renderRadar(); H.renderTop(); H.renderScoreChart();
        pomo.phase = 'Break'; pomo.total = preset.brk * 60; pomo.secondsLeft = pomo.total;
        try { navigator.vibrate && navigator.vibrate(150); } catch {}
        U.toast('🍅 Pomodoro completato. Pausa.');
      } else {
        pomo.phase = 'Focus'; pomo.total = preset.work * 60; pomo.secondsLeft = pomo.total;
        U.toast('Pausa finita. Pronto?');
      }
    }
    updatePomoUI();
  }

  function togglePomo() {
    if (!pomo.running) { pomo.running = true; pomo.interval = setInterval(tick, 1000); }
    else { pomo.running = false; clearInterval(pomo.interval); }
    updatePomoUI();
  }

  function resetPomo(preset) {
    if (pomo.interval) clearInterval(pomo.interval);
    const p = PRESETS[preset || S.get().studio.pomodoroPreset] || PRESETS['25-5'];
    pomo = { running: false, phase: 'Focus', secondsLeft: p.work * 60, total: p.work * 60, interval: null };
    updatePomoUI();
  }

  function wirePomo() {
    U.$('#pomo-start').addEventListener('click', togglePomo);
    U.$('#pomo-reset').addEventListener('click', () => resetPomo());
    U.$$('#pomo-presets button').forEach(b => b.addEventListener('click', () => {
      U.$$('#pomo-presets button').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      S.update(s => s.studio.pomodoroPreset = b.dataset.preset);
      resetPomo(b.dataset.preset);
    }));
    const saved = S.get().studio.pomodoroPreset;
    U.$$('#pomo-presets button').forEach(b => b.classList.toggle('on', b.dataset.preset === saved));
    resetPomo(saved);
  }

  /* =================== VOTI CH 1–6 =================== */

  const VOTE_OPTIONS = (() => {
    const out = [];
    for (let v = 1; v <= 6.001; v += 0.25) out.push(Math.round(v * 100) / 100);
    return out;
  })();

  const tierByGrade = (g) => {
    if (g >= 5.75) return 'Grandmaster';
    if (g >= 5.25) return 'Master';
    if (g >= 4.75) return 'Expert';
    if (g >= 4.25) return 'Adept';
    if (g >= 4.0)  return 'Apprentice';
    return 'Initiate';
  };

  function overallMean() {
    const all = S.get().studio.grades;
    if (!all.length) return null;
    return all.reduce((a,b) => a + b.value, 0) / all.length;
  }

  function renderGrades() {
    const s = S.get();
    const grid = U.$('#grades-grid');
    grid.innerHTML = s.studio.subjects.map(sub => {
      const list = s.studio.grades.filter(g => g.subjId === sub.id).sort((a,b) => a.date.localeCompare(b.date));
      const mean = list.length ? list.reduce((a,b) => a + b.value, 0) / list.length : null;
      const cls = mean == null ? 'empty' : (mean >= 4 ? 'ok' : 'bad');
      const tier = mean != null ? tierByGrade(mean) : '—';
      const pills = list.map(g => `<span class="pill ${g.value>=4?'ok':'bad'}" data-gid="${g.id}" title="${g.date}">${g.value.toFixed(2).replace(/\.00$/,'').replace(/0$/,'')}</span>`).join('');
      return `<div class="grow">
        <div class="sj"><span class="em">${sub.emoji}</span>${U.esc(sub.name)}</div>
        <div class="avg ${cls}">${mean == null ? 'no voti' : mean.toFixed(2)}</div>
        <div class="tier">${tier}</div>
        <div class="pills">${pills || '<span class="muted" style="font-style:italic">Aggiungi il primo voto ↓</span>'}</div>
      </div>`;
    }).join('');
    grid.querySelectorAll('.pill').forEach(p => p.addEventListener('click', () => {
      if (!confirm('Eliminare questo voto?')) return;
      S.update(s => s.studio.grades = s.studio.grades.filter(x => x.id !== p.dataset.gid));
      renderGrades();
    }));
    const m = overallMean();
    U.$('#grades-mean').textContent = m == null ? '—' : m.toFixed(2);
  }

  function populateGradeSelect() {
    const sel = U.$('#grade-val');
    sel.innerHTML = VOTE_OPTIONS.map(v => `<option value="${v}">${v.toFixed(2).replace(/\.00$/,'').replace(/0$/,'')}</option>`).join('');
    sel.value = '5';
  }

  /* =================== SKILL TREE =================== */

  function renderSkillTree() {
    const s = S.get();
    const wrap = U.$('#skill-tree');
    wrap.innerHTML = s.studio.subjects.map(sub => {
      const nodes = s.studio.skillNodes[sub.id] || [];
      if (!nodes.length) return `<div class="skill-row"><div class="skill-name">${sub.emoji} ${U.esc(sub.name)}</div><div class="muted" style="font-size:10px">nessun argomento</div></div>`;
      return `<div class="skill-row">
        <div class="skill-name">${sub.emoji} ${U.esc(sub.name)}</div>
        <div class="skill-nodes">
          ${nodes.map(n => `<button class="node ${n.state}" data-sub="${sub.id}" data-node="${n.id}" title="${U.esc(n.name)}: ${n.state}">${U.esc(n.name).slice(0,3).toUpperCase()}</button>`).join('')}
        </div>
      </div>`;
    }).join('');
    wrap.querySelectorAll('.node').forEach(n => n.addEventListener('click', () => {
      const subId = n.dataset.sub, nodeId = n.dataset.node;
      const order = ['locked','active','unlocked'];
      S.update(s => {
        const nodes = s.studio.skillNodes[subId];
        const node = nodes && nodes.find(x => x.id === nodeId);
        if (!node) return;
        const cur = order.indexOf(node.state);
        node.state = order[(cur + 1) % order.length];
      });
      renderSkillTree();
      // se sbloccato → XP
      const updated = S.get().studio.skillNodes[subId].find(x => x.id === nodeId);
      if (updated && updated.state === 'unlocked') {
        C.gainXP({ xp: 30, attr: 'INT', gold: 10 });
        H.renderHunter(); H.renderRadar(); H.renderTop();
      }
    }));
  }

  function wireSkill() {
    U.$('#skill-add').addEventListener('click', () => {
      const subId = U.$('#skill-subj').value;
      const name = U.$('#skill-node').value.trim();
      if (!subId || !name) return;
      S.update(s => {
        if (!s.studio.skillNodes[subId]) s.studio.skillNodes[subId] = [];
        s.studio.skillNodes[subId].push({ id: U.uid(), name, state: 'locked' });
      });
      U.$('#skill-node').value = '';
      renderSkillTree();
    });
  }

  /* =================== INIT =================== */

  function wireForms() {
    U.$('#task-add').addEventListener('click', () => {
      const title = U.$('#task-title').value.trim();
      if (!title) return;
      const subjId = U.$('#task-subj').value;
      const due = U.$('#task-due').value || null;
      const prio = U.$('#task-prio').value;
      S.update(s => s.studio.tasks.push({ id: U.uid(), title, subjId, due, prio, col: 'todo' }));
      U.$('#task-title').value = ''; U.$('#task-due').value = '';
      renderTasks();
    });
    U.$('#task-title').addEventListener('keydown', e => { if (e.key === 'Enter') U.$('#task-add').click(); });

    U.$('#grade-add').addEventListener('click', () => {
      const subjId = U.$('#grade-subj').value;
      const value = parseFloat(U.$('#grade-val').value); if (isNaN(value)) return;
      S.update(s => s.studio.grades.push({ id: U.uid(), subjId, value, date: U.today() }));
      renderGrades();
      const xp = value >= 5.5 ? 80 : value >= 5 ? 50 : value >= 4 ? 25 : 5;
      const gold = value >= 6 ? 100 : value >= 5.5 ? 50 : value >= 5 ? 25 : value >= 4 ? 12 : 0;
      C.gainXP({ xp, attr: 'INT', gold });
      H.renderHunter(); H.renderRadar(); H.renderTop();
    });

    U.$('#new-subj-add').addEventListener('click', () => {
      const name = U.$('#new-subj').value.trim();
      const emoji = U.$('#new-subj-emoji').value.trim() || '📘';
      if (!name) return;
      const id = name.toLowerCase().slice(0,3) + U.uid().slice(0,4);
      S.update(s => s.studio.subjects.push({ id, name, emoji }));
      U.$('#new-subj').value = ''; U.$('#new-subj-emoji').value = '';
      populateSubjectSelects(); renderGrades(); renderSkillTree();
    });
  }

  function init() {
    populateSubjectSelects();
    populateGradeSelect();
    renderTasks();
    renderGrades();
    renderSkillTree();
    wireForms();
    wirePomo();
    wireSkill();
  }

  function renderAll() {
    populateSubjectSelects();
    renderTasks();
    renderGrades();
    renderSkillTree();
  }

  return { init, renderAll, renderTasks, renderGrades, renderSkillTree, populateSubjectSelects };
})();
