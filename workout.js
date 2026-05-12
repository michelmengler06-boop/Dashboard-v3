/* workout.js — schede multiple, set con range rep/tempo, extras (partials/drop/restpause/cluster),
   delta vs sessione precedente, carica ultima volta, PR chart, improvement log */
window.W = (function () {

  /* =============== programmi (schede) =============== */

  function activeProgram() {
    const s = S.get();
    return s.workout.programs.find(p => p.id === s.workout.activeProgramId) || s.workout.programs[0];
  }

  function programDraft() {
    const s = S.get();
    const p = activeProgram(); if (!p) return null;
    if (!s.workout.drafts[p.id]) {
      s.workout.drafts[p.id] = U.clone(p);
      S.save();
    }
    return s.workout.drafts[p.id];
  }

  function latestSession(programId) {
    return S.get().workout.sessions
      .filter(x => x.programId === programId)
      .sort((a,b) => b.created - a.created)[0] || null;
  }

  function setDraftFromLast() {
    const p = activeProgram(); if (!p) return;
    const last = latestSession(p.id);
    S.update(s => {
      if (last && last.snapshot) s.workout.drafts[p.id] = U.clone(last.snapshot);
      else s.workout.drafts[p.id] = U.clone(p);
      // reset done flags
      s.workout.drafts[p.id].exercises.forEach(ex => ex.sets.forEach(set => {
        set.done = false;
        if (set.extras) set.extras.forEach(e => e.done = false);
      }));
    });
  }

  function renderPrograms() {
    const s = S.get();
    const bar = U.$('#programs-bar');
    bar.innerHTML = s.workout.programs.map(p => `
      <button class="program ${p.id === s.workout.activeProgramId?'on':''}" data-pid="${p.id}">
        <span>${U.esc(p.name)}</span>
        <span class="px">${p.exercises.length} ex</span>
      </button>
    `).join('');
    bar.querySelectorAll('.program').forEach(b => b.addEventListener('click', () => {
      S.update(s => s.workout.activeProgramId = b.dataset.pid);
      U.$('#program-name').value = activeProgram().name;
      renderAll();
    }));
    const p = activeProgram();
    if (p) U.$('#program-name').value = p.name;
  }

  /* =============== Render set + extras =============== */

  function setLabel(set) {
    if (set.mode === 'time') {
      return set.isRange ? `${set.secMin||0}-${set.secMax||0}s` : `${set.sec||0}s`;
    }
    return set.isRange ? `${set.repMin||0}-${set.repMax||0}` : `${set.reps||0}`;
  }

  function setAvgValue(set) {
    if (set.mode === 'time') {
      return set.isRange ? U.avg(set.secMin, set.secMax) : (+set.sec || 0);
    }
    return set.isRange ? U.avg(set.repMin, set.repMax) : (+set.reps || 0);
  }

  function exerciseVolume(ex) {
    return ex.sets.reduce((sum, set) => {
      if (set.mode === 'time') return sum; // tempo non contribuisce al volume kg
      const reps = setAvgValue(set);
      let v = (+set.kg || 0) * reps;
      if (set.extras) v += set.extras.reduce((a, e) => a + (+e.kg || 0) * (+e.reps || 0), 0);
      return sum + v;
    }, 0);
  }

  function sessionVolume(snapshot) {
    return snapshot.exercises.reduce((sum, ex) => sum + exerciseVolume(ex), 0);
  }

  function findPR(exerciseName) {
    const sessions = S.get().workout.sessions;
    let best = null;
    for (const sess of sessions) {
      const ex = sess.snapshot?.exercises?.find(e => e.name === exerciseName);
      if (!ex) continue;
      for (const set of ex.sets) {
        if (!set.done) continue;
        if (set.mode === 'time') {
          const sec = set.isRange ? U.avg(set.secMin, set.secMax) : (+set.sec || 0);
          if (!best || sec > best.value) best = { value: sec, kind: 'time', label: `${Math.round(sec)}s`, date: sess.date };
        } else {
          const kg = +set.kg || 0;
          if (kg > 0 && (!best || kg > best.value)) best = { value: kg, kind: 'kg', label: `${kg}kg`, date: sess.date };
        }
      }
    }
    return best;
  }

  function lastSetFor(programId, exName, setIndex) {
    const last = latestSession(programId);
    if (!last || !last.snapshot) return null;
    const ex = last.snapshot.exercises.find(e => e.name === exName);
    if (!ex || !ex.sets[setIndex]) return null;
    return ex.sets[setIndex];
  }

  function setHTML(exid, exName, set, idx, programId) {
    const isTime  = set.mode === 'time';
    const isRange = set.isRange;
    const prev = lastSetFor(programId, exName, idx);
    const prevHTML = prev ? `<div class="set-prev">Ultima: <strong>${prev.kg||0}kg · ${isTime?setLabel(prev):setLabel(prev)}${prev.restMin?` · pausa ${prev.restMin}-${prev.restMax}s`:''}</strong></div>` : '';

    let valueField;
    if (isTime) {
      valueField = `<div class="fld fld-value">
        <span class="lab">Tempo · ${isRange?'range s':'sec'}</span>
        ${isRange
          ? `<div class="range-in"><input type="number" inputmode="numeric" value="${set.secMin??''}" data-f="secMin" placeholder="min"><em>–</em><input type="number" inputmode="numeric" value="${set.secMax??''}" data-f="secMax" placeholder="max"></div>`
          : `<input type="number" inputmode="numeric" value="${set.sec??''}" data-f="sec" placeholder="sec">`}
      </div>`;
    } else {
      valueField = `<div class="fld fld-value">
        <span class="lab">Rep · ${isRange?'range':'singolo'}</span>
        ${isRange
          ? `<div class="range-in"><input type="number" inputmode="numeric" value="${set.repMin??''}" data-f="repMin" placeholder="min"><em>–</em><input type="number" inputmode="numeric" value="${set.repMax??''}" data-f="repMax" placeholder="max"></div>`
          : `<input type="number" inputmode="numeric" value="${set.reps??''}" data-f="reps" placeholder="reps">`}
      </div>`;
    }

    const kgField = `<div class="fld fld-kg">
      <span class="lab">Peso kg</span>
      <input type="number" inputmode="decimal" value="${set.kg??''}" data-f="kg" placeholder="kg">
    </div>`;

    const restField = `<div class="fld fld-rest">
      <span class="lab">Riposo s · range</span>
      <div class="range-in"><input type="number" inputmode="numeric" value="${set.restMin??''}" data-f="restMin"><em>–</em><input type="number" inputmode="numeric" value="${set.restMax??''}" data-f="restMax"></div>
    </div>`;

    const extras = (set.extras || []).map(e => `
      <div class="extra" data-extra="${e.id}">
        <span class="tg ${e.type}">${labelForExtra(e.type)}</span>
        <input type="number" inputmode="numeric" value="${e.reps??''}" data-ef="reps" placeholder="rep">
        <input type="number" inputmode="decimal" value="${e.kg??''}"  data-ef="kg"   placeholder="kg">
        <span class="x" data-del-extra="${e.id}">×</span>
      </div>
    `).join('');

    return `<div class="set-card" data-set="${exid}|${set.id}">
      <div class="set-top">
        <span class="num">Set ${idx+1}</span>
        <div class="toggles">
          <span class="toggle" title="Modalità tempo">
            <button data-toggle="mode" data-val="reps" class="${!isTime?'on':''}">REP</button>
            <button data-toggle="mode" data-val="time" class="${isTime?'on':''}">TIME</button>
          </span>
          <span class="toggle" title="Range">
            <button data-toggle="range" data-val="0" class="${!isRange?'on':''}">FISSO</button>
            <button data-toggle="range" data-val="1" class="${isRange?'on':''}">RANGE</button>
          </span>
        </div>
        <span class="x" data-del-set="${set.id}">×</span>
      </div>

      <div class="set-fields">
        ${valueField}
        ${kgField}
        ${restField}
      </div>

      ${prevHTML}

      <div class="extras">${extras}</div>

      <div class="set-foot">
        <button class="set-done ${set.done?'on':''}" data-done="${set.id}">${set.done?'✓ FATTO':'segna fatto'}</button>
      </div>

      <div class="extra-menu">
        <button data-add-extra="partials">+ Partials</button>
        <button data-add-extra="drop">+ Drop set</button>
        <button data-add-extra="restpause">+ Rest-pause</button>
        <button data-add-extra="cluster">+ Cluster</button>
      </div>
    </div>`;
  }

  function labelForExtra(type) {
    return { partials: 'PARTIALS', drop: 'DROP', restpause: 'REST-P', cluster: 'CLUSTER' }[type] || type.toUpperCase();
  }

  function renderExercises() {
    const draft = programDraft(); if (!draft) return;
    const p = activeProgram();
    const wrap = U.$('#exercise-list');
    if (!draft.exercises.length) {
      wrap.innerHTML = `<div class="empty"><span class="big">🏋️</span>Aggiungi un esercizio sotto.</div>`;
      return;
    }
    wrap.innerHTML = draft.exercises.map(ex => {
      const pr = findPR(ex.name);
      const setsHTML = ex.sets.map((set, i) => setHTML(ex.id, ex.name, set, i, p.id)).join('');
      return `<div class="exercise" data-ex="${ex.id}">
        <div class="exercise-head">
          <div>
            <div class="exercise-name">${U.esc(ex.name)}</div>
            <div class="exercise-meta">${ex.sets.length} set</div>
          </div>
          <div class="row">
            ${pr ? `<span class="ex-pr">PR ${pr.label}</span>` : ''}
            <button class="btn icon" data-rename-ex="${ex.id}" title="Rinomina">✎</button>
            <button class="btn icon" data-del-ex="${ex.id}" title="Elimina">🗑</button>
          </div>
        </div>
        ${setsHTML}
        <div class="ex-actions" style="margin-top:8px">
          <button data-add-set="${ex.id}">+ aggiungi set</button>
        </div>
      </div>`;
    }).join('');
    wireExerciseActions();
  }

  function wireExerciseActions() {
    const draft = programDraft();

    // toggles & x
    U.$$('[data-toggle]').forEach(b => b.addEventListener('click', () => {
      const row = b.closest('[data-set]');
      const [exid, sid] = row.dataset.set.split('|');
      const ex = draft.exercises.find(x => x.id === exid);
      const set = ex.sets.find(x => x.id === sid); if (!set) return;
      const t = b.dataset.toggle;
      if (t === 'mode') {
        set.mode = b.dataset.val;
        // reset valori dell'altra modalità
        if (set.mode === 'time') { set.reps = null; set.repMin = null; set.repMax = null;
          if (set.secMin == null && set.secMax == null && set.sec == null) { set.secMin = 30; set.secMax = 60; }
        } else { set.sec = null; set.secMin = null; set.secMax = null;
          if (set.repMin == null && set.repMax == null && set.reps == null) { set.repMin = 8; set.repMax = 12; }
        }
      } else if (t === 'range') {
        set.isRange = b.dataset.val === '1';
      }
      S.save();
      renderExercises();
    }));

    // numeric inputs (set principali)
    U.$$('[data-set] input[data-f]').forEach(inp => inp.addEventListener('change', () => {
      const row = inp.closest('[data-set]');
      const [exid, sid] = row.dataset.set.split('|');
      const ex = draft.exercises.find(x => x.id === exid);
      const set = ex.sets.find(x => x.id === sid); if (!set) return;
      set[inp.dataset.f] = inp.value === '' ? null : Number(inp.value);
      S.save();
    }));

    // numeric inputs (extras)
    U.$$('[data-extra] input[data-ef]').forEach(inp => inp.addEventListener('change', () => {
      const xRow = inp.closest('[data-extra]');
      const setRow = inp.closest('[data-set]');
      const [exid, sid] = setRow.dataset.set.split('|');
      const ex = draft.exercises.find(x => x.id === exid);
      const set = ex.sets.find(x => x.id === sid);
      const ext = set.extras.find(e => e.id === xRow.dataset.extra); if (!ext) return;
      ext[inp.dataset.ef] = inp.value === '' ? null : Number(inp.value);
      S.save();
    }));

    // set done
    U.$$('[data-done]').forEach(b => b.addEventListener('click', () => {
      const row = b.closest('[data-set]');
      const [exid, sid] = row.dataset.set.split('|');
      const ex = draft.exercises.find(x => x.id === exid);
      const set = ex.sets.find(x => x.id === sid); if (!set) return;
      set.done = !set.done; S.save();
      b.classList.toggle('on');
      b.textContent = set.done ? '✓ FATTO' : 'segna fatto';
    }));

    // delete set
    U.$$('[data-del-set]').forEach(b => b.addEventListener('click', () => {
      const row = b.closest('[data-set]');
      const [exid, sid] = row.dataset.set.split('|');
      S.update(s => {
        const d = s.workout.drafts[activeProgram().id];
        const ex = d.exercises.find(x => x.id === exid);
        ex.sets = ex.sets.filter(x => x.id !== sid);
      });
      renderExercises();
    }));

    // delete extra
    U.$$('[data-del-extra]').forEach(b => b.addEventListener('click', () => {
      const xRow = b.closest('[data-extra]');
      const setRow = b.closest('[data-set]');
      const [exid, sid] = setRow.dataset.set.split('|');
      S.update(s => {
        const d = s.workout.drafts[activeProgram().id];
        const ex = d.exercises.find(x => x.id === exid);
        const set = ex.sets.find(x => x.id === sid);
        set.extras = set.extras.filter(e => e.id !== b.dataset.delExtra);
      });
      renderExercises();
    }));

    // add extra
    U.$$('[data-add-extra]').forEach(b => b.addEventListener('click', () => {
      const setRow = b.closest('[data-set]');
      const [exid, sid] = setRow.dataset.set.split('|');
      const type = b.dataset.addExtra;
      S.update(s => {
        const d = s.workout.drafts[activeProgram().id];
        const ex = d.exercises.find(x => x.id === exid);
        const set = ex.sets.find(x => x.id === sid);
        if (!set.extras) set.extras = [];
        const lastKg = +set.kg || 0;
        const proto = {
          partials:  { reps: 4, kg: lastKg },
          drop:      { reps: 8, kg: Math.max(0, Math.round(lastKg * 0.7)) },
          restpause: { reps: 3, kg: lastKg },
          cluster:   { reps: 3, kg: lastKg }
        }[type] || { reps: 4, kg: lastKg };
        set.extras.push({ id: U.uid(), type, reps: proto.reps, kg: proto.kg });
      });
      renderExercises();
    }));

    // add set
    U.$$('[data-add-set]').forEach(b => b.addEventListener('click', () => {
      S.update(s => {
        const d = s.workout.drafts[activeProgram().id];
        const ex = d.exercises.find(x => x.id === b.dataset.addSet);
        const last = ex.sets[ex.sets.length - 1];
        const newSet = last
          ? S.mkSet({ mode: last.mode, isRange: last.isRange, reps: last.reps, repMin: last.repMin, repMax: last.repMax, sec: last.sec, secMin: last.secMin, secMax: last.secMax, kg: last.kg, restMin: last.restMin, restMax: last.restMax })
          : S.mkSet({});
        ex.sets.push(newSet);
      });
      renderExercises();
    }));

    // rename / delete exercise
    U.$$('[data-rename-ex]').forEach(b => b.addEventListener('click', () => {
      const ex = draft.exercises.find(x => x.id === b.dataset.renameEx);
      const name = prompt('Nuovo nome esercizio:', ex.name); if (!name) return;
      S.update(s => {
        const d = s.workout.drafts[activeProgram().id];
        d.exercises.find(x => x.id === b.dataset.renameEx).name = name.trim();
      });
      renderExercises();
    }));
    U.$$('[data-del-ex]').forEach(b => b.addEventListener('click', () => {
      if (!confirm('Eliminare questo esercizio?')) return;
      S.update(s => {
        const d = s.workout.drafts[activeProgram().id];
        d.exercises = d.exercises.filter(x => x.id !== b.dataset.delEx);
      });
      renderExercises();
    }));
  }

  /* =============== Session banner & finish =============== */

  function renderSessionBanner() {
    const p = activeProgram();
    const last = latestSession(p.id);
    if (last) {
      U.$('#prev-title').textContent = `Ultima volta: ${last.date}`;
      U.$('#prev-meta').textContent  = `Volume ${Math.round(last.volume)}kg · ${last.sets} set${last.summary ? ' · ' + last.summary : ''}`;
      U.$('#load-prev').disabled = false;
    } else {
      U.$('#prev-title').textContent = 'Nessuna sessione precedente';
      U.$('#prev-meta').textContent = 'Compila la scheda. Dalla seconda volta i set partono dai valori dell\'ultima volta.';
      U.$('#load-prev').disabled = true;
    }
  }

  function compareSessions(curSnapshot, prev) {
    if (!prev || !prev.snapshot) return { volumeD: 0, kgD: 0, repD: 0, summary: 'Prima sessione' };
    const curVol  = sessionVolume(curSnapshot);
    const prevVol = sessionVolume(prev.snapshot);
    let kgDelta = 0, repDelta = 0, count = 0;
    curSnapshot.exercises.forEach(ex => {
      const px = prev.snapshot.exercises.find(e => e.name === ex.name); if (!px) return;
      ex.sets.forEach((s, i) => {
        const ps = px.sets[i]; if (!ps) return;
        kgDelta  += (+s.kg || 0) - (+ps.kg || 0);
        repDelta += setAvgValue(s) - setAvgValue(ps);
        count++;
      });
    });
    const kd = count ? kgDelta / count : 0;
    const rd = count ? repDelta / count : 0;
    const parts = [];
    const vd = curVol - prevVol;
    if (Math.abs(vd) >= 1) parts.push(`${vd>=0?'+':''}${Math.round(vd)} volume`);
    if (Math.abs(kd) >= 0.1) parts.push(`${kd>=0?'+':''}${kd.toFixed(1)}kg medi`);
    if (Math.abs(rd) >= 0.1) parts.push(`${rd>=0?'+':''}${rd.toFixed(1)} rep medie`);
    return { volumeD: vd, kgD: kd, repD: rd, summary: parts.join(' · ') || 'Nessun cambiamento' };
  }

  function finishWorkout() {
    const p = activeProgram();
    const draft = programDraft();
    const doneSets = draft.exercises.reduce((a, ex) => a + ex.sets.filter(s => s.done).length, 0);
    if (!doneSets) { alert('Spunta almeno un set come "fatto" prima di salvare la sessione.'); return; }
    const prev = latestSession(p.id);
    const volume = sessionVolume(draft);
    const sets = draft.exercises.reduce((a, ex) => a + ex.sets.length, 0);
    const delta = compareSessions(draft, prev);
    const extraSets = draft.exercises.reduce((a, ex) =>
      a + ex.sets.reduce((b, s) => b + (s.extras ? s.extras.length : 0), 0), 0);

    const session = {
      id: U.uid(), programId: p.id, programName: p.name,
      date: U.today(), created: Date.now(),
      snapshot: U.clone(draft),
      volume, sets, delta, summary: delta.summary
    };
    S.update(s => {
      s.workout.sessions.push(session);
      // aggiorna programma con i valori della sessione (eccetto done flags)
      const idx = s.workout.programs.findIndex(x => x.id === p.id);
      if (idx >= 0) {
        const tmpl = U.clone(draft);
        tmpl.exercises.forEach(ex => ex.sets.forEach(set => {
          set.done = false;
          if (set.extras) set.extras.forEach(e => e.done = false);
        }));
        s.workout.programs[idx] = { ...tmpl, id: p.id, name: p.name };
        s.workout.drafts[p.id] = U.clone(s.workout.programs[idx]);
      }
    });
    // gains
    const baseXP = 50 + doneSets * 3 + extraSets * 5;
    C.gainXP({ xp: baseXP, attr: ['STR','VIT'], gold: 30 });
    H.renderHunter(); H.renderRadar(); H.renderTop(); H.renderScoreChart();
    U.toast(`💪 Sessione salvata · ${doneSets} set · ${Math.round(volume)}kg vol · ${delta.summary}`);
    renderAll();
  }

  /* =============== PR Chart (line SVG) =============== */

  function allExerciseNames() {
    const s = S.get();
    const set = new Set();
    s.workout.sessions.forEach(x => x.snapshot?.exercises?.forEach(e => set.add(e.name)));
    s.workout.programs.forEach(p => p.exercises.forEach(e => set.add(e.name)));
    return [...set].sort();
  }

  function pointsForExercise(name, metric) {
    const s = S.get();
    const points = [];
    s.workout.sessions.slice().sort((a,b) => a.created - b.created).forEach(sess => {
      const ex = sess.snapshot?.exercises?.find(e => e.name === name); if (!ex) return;
      let val = 0;
      if (metric === 'volume') val = exerciseVolume(ex);
      else if (metric === 'kg') {
        const kgs = ex.sets.filter(x => x.done && +x.kg > 0).map(x => +x.kg);
        val = kgs.length ? Math.max(...kgs) : 0;
      } else if (metric === 'reps') {
        const rs = ex.sets.filter(x => x.done).map(x => setAvgValue(x));
        val = rs.length ? rs.reduce((a,b) => a+b, 0) / rs.length : 0;
      }
      points.push({ date: sess.date, value: Math.round(val * 10) / 10 });
    });
    return points;
  }

  function renderPRChart() {
    const sel = U.$('#pr-select');
    const metric = U.$('#pr-metric').value;
    const name = sel.value; if (!name) { U.$('#pr-chart').innerHTML = ''; U.$('#pr-stats').textContent = ''; return; }
    const points = pointsForExercise(name, metric);
    const wrap = U.$('#pr-chart');
    if (!points.length) {
      wrap.innerHTML = `<div class="empty"><span class="big">📈</span>Salva una sessione per vedere il grafico.</div>`;
      U.$('#pr-stats').textContent = '';
      return;
    }
    const w = 520, h = 200, pad = 28;
    const vals = points.map(p => p.value);
    const min = Math.min(...vals, 0), max = Math.max(...vals, 1);
    const span = max - min || 1;
    const x = i => pad + (points.length === 1 ? (w - 2*pad)/2 : i * (w - 2*pad) / (points.length - 1));
    const y = v => h - pad - ((v - min) / span) * (h - 2*pad);
    const pathD = points.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.value).toFixed(1)).join(' ');
    const areaD = pathD + ` L${x(points.length-1).toFixed(1)} ${h-pad} L${x(0).toFixed(1)} ${h-pad} Z`;

    let html = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <defs>
        <linearGradient id="area-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#9cf4df" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#9cf4df" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <line class="axis" x1="${pad}" y1="${h-pad}" x2="${w-pad}" y2="${h-pad}"/>
      <line class="axis" x1="${pad}" y1="${pad}" x2="${pad}" y2="${h-pad}"/>
      <text x="${pad}" y="14">${max}</text>
      <text x="${pad}" y="${h-6}">${min}</text>
      <path class="area" d="${areaD}"/>
      <path class="path" d="${pathD}"/>`;
    points.forEach((p, i) => {
      html += `<circle class="pt" cx="${x(i).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="4"><title>${p.date}: ${p.value}</title></circle>`;
    });
    html += `</svg>`;
    wrap.innerHTML = html;

    const first = points[0].value, last = points[points.length-1].value;
    const pr = Math.max(...vals);
    const delta = last - first;
    U.$('#pr-stats').innerHTML = `PR <strong style="color:var(--yellow)">${pr}</strong> · da ${first} a ${last} (${delta>=0?'+':''}${delta.toFixed(1)})`;
  }

  function populatePRSelect() {
    const sel = U.$('#pr-select');
    const old = sel.value;
    const names = allExerciseNames();
    sel.innerHTML = names.length
      ? names.map(n => `<option value="${U.esc(n)}">${U.esc(n)}</option>`).join('')
      : '<option value="">— nessun esercizio —</option>';
    if (names.includes(old)) sel.value = old;
    renderPRChart();
  }

  /* =============== Improvement log =============== */

  function renderImprovementLog() {
    const s = S.get();
    const wrap = U.$('#improvement-log');
    const list = s.workout.sessions.slice().sort((a,b) => b.created - a.created).slice(0, 8);
    if (!list.length) {
      wrap.innerHTML = `<div class="empty"><span class="big">📊</span>Qui compariranno i miglioramenti dopo le sessioni.</div>`;
      return;
    }
    wrap.innerHTML = list.map(sess => {
      const vd = sess.delta?.volumeD || 0;
      const colorClass = vd > 0 ? 'color:var(--green)' : vd < 0 ? 'color:var(--red)' : 'color:var(--text-2)';
      return `<div class="food">
        <div class="body">
          <div class="nm">${U.esc(sess.programName)} · ${sess.date}</div>
          <div class="mt">${sess.exercises?.length || 0} ex · ${sess.sets} set · ${Math.round(sess.volume)}kg vol · <span style="${colorClass}">${U.esc(sess.summary || 'log salvato')}</span></div>
        </div>
      </div>`;
    }).join('');
  }

  /* =============== Wiring base =============== */

  function wireBase() {
    U.$('#new-program').addEventListener('click', () => {
      const id = U.uid();
      S.update(s => {
        s.workout.programs.push({ id, name: 'Nuova scheda', exercises: [] });
        s.workout.activeProgramId = id;
        s.workout.drafts[id] = { id, name: 'Nuova scheda', exercises: [] };
      });
      renderAll();
    });
    U.$('#program-rename').addEventListener('click', () => {
      const name = U.$('#program-name').value.trim(); if (!name) return;
      S.update(s => {
        const p = s.workout.programs.find(x => x.id === s.workout.activeProgramId); if (!p) return;
        const old = p.name; p.name = name;
        if (s.workout.drafts[p.id]) s.workout.drafts[p.id].name = name;
        s.workout.sessions.forEach(sess => { if (sess.programId === p.id) sess.programName = name; });
      });
      renderAll();
      U.toast('Scheda rinominata');
    });
    U.$('#program-delete').addEventListener('click', () => {
      const s = S.get();
      if (s.workout.programs.length <= 1) { U.toast('Serve almeno una scheda'); return; }
      if (!confirm('Eliminare questa scheda? Le sessioni storiche restano.')) return;
      S.update(st => {
        const id = st.workout.activeProgramId;
        st.workout.programs = st.workout.programs.filter(x => x.id !== id);
        delete st.workout.drafts[id];
        st.workout.activeProgramId = st.workout.programs[0].id;
      });
      renderAll();
    });
    U.$('#ex-add').addEventListener('click', () => {
      const name = U.$('#ex-name').value.trim(); if (!name) return;
      S.update(s => {
        const d = s.workout.drafts[s.workout.activeProgramId];
        if (!d.exercises) d.exercises = [];
        d.exercises.push({ id: U.uid(), name, sets: [S.mkSet({})] });
      });
      U.$('#ex-name').value = '';
      renderExercises();
      populatePRSelect();
    });
    U.$('#load-prev').addEventListener('click', () => {
      setDraftFromLast();
      renderExercises();
      U.toast('Valori ultima sessione caricati');
    });
    U.$('#finish-workout').addEventListener('click', finishWorkout);
    U.$('#pr-select').addEventListener('change', renderPRChart);
    U.$('#pr-metric').addEventListener('change', renderPRChart);
  }

  /* =============== INIT / API =============== */

  function init() {
    renderAll();
    wireBase();
  }
  function renderAll() {
    renderPrograms();
    renderSessionBanner();
    renderExercises();
    populatePRSelect();
    renderImprovementLog();
  }
  return { init, renderAll, renderPrograms, renderExercises, renderSessionBanner, populatePRSelect, renderPRChart, renderImprovementLog };
})();
