/* hero.js — HUB: hero card, quest, score chart, radar, trophy, notebook */
window.H = (function () {

  function renderTop() {
    const s = S.get();
    U.$('#greet').innerHTML = `${U.greetByHour()}, <strong>${U.esc(s.profile.name.split(' ')[0])}</strong>`;
    U.$('#dateline').textContent = U.fmtDateIT().toUpperCase();
    U.$('#streak-days').textContent = s.character.streakDays || 0;
    U.$('#gold').textContent = s.character.gold || 0;
    U.$('#score-today').textContent = SC.dayScore(U.today());
  }

  function renderHunter() {
    const s = S.get();
    const c = s.character;
    const avatar = U.$('#avatar');
    avatar.textContent = s.profile.avatarGlyph || s.profile.name[0] || 'M';
    avatar.className = 'avatar evolved-' + C.avatarTier(c.level);
    U.$('#char-name').textContent = s.profile.name;
    U.$('#char-class').textContent = s.profile.className;
    U.$('#char-level').textContent = `Lv. ${c.level}`;

    const rank = C.rankByLevel(c.level);
    const rb = U.$('#rank');
    rb.textContent = rank; rb.className = 'rank-badge r-' + rank;

    const need = C.xpForNext(c.level);
    U.$('#bar-xp').style.width = U.clamp(c.xp / need * 100, 0, 100) + '%';
    U.$('#val-xp').textContent = `${c.xp} / ${need}`;
    U.$('#bar-hp').style.width = U.clamp(c.hp / c.hpMax * 100, 0, 100) + '%';
    U.$('#val-hp').textContent = `${c.hp} / ${c.hpMax}`;
    U.$('#bar-mp').style.width = U.clamp(c.mp / c.mpMax * 100, 0, 100) + '%';
    U.$('#val-mp').textContent = `${c.mp} / ${c.mpMax}`;

    const order = ['STR','DEX','VIT','INT','WIS','CHA','DIS'];
    U.$('#attrs').innerHTML = order.map(k =>
      `<div class="attr" data-k="${k}"><div class="k">${k}</div><div class="v">${c.attrs[k]}</div></div>`
    ).join('');
  }

  function renderQuests() {
    const day = C.ensureToday();
    const done = day.quests.filter(q => q.done).length;
    U.$('#quest-progress').textContent = `${done}/5`;
    U.$('#quests-list').innerHTML = day.quests.map(q => `
      <div class="quest ${q.done ? 'done' : ''}" data-q="${q.id}">
        <span class="qr">${q.rank}</span>
        <span class="qt">${U.esc(q.text)}</span>
        <button class="qbtn" data-q="${q.id}">${q.done ? '✓' : `+${q.xp}`}</button>
      </div>
    `).join('');
    U.$$('.qbtn').forEach(b => b.addEventListener('click', () => {
      C.completeQuest(b.dataset.q);
      renderQuests();
      renderHunter();
      renderRadar();
      renderTop();
      try { window.AG && AG.renderCalendar(); } catch {}
    }));
  }

  // ============ Score chart (14gg bars) ============
  function renderScoreChart() {
    const data = SC.trend14();
    const wrap = U.$('#score-chart');
    wrap.innerHTML = data.map((d, i) => {
      const h = Math.max(6, d.score);
      const today = d.date === U.today();
      return `<div class="bar-day ${today ? 'today' : ''}" tabindex="0" style="height:${h}%" data-tip="${d.date}: ${d.score}/100"></div>`;
    }).join('');
    const t = SC.trendWeekDelta();
    const trendEl = U.$('#score-trend');
    trendEl.innerHTML = `7g: ${t.cur} · 7g prev: ${t.prev} · <span style="color:${t.delta>=0?'var(--green)':'var(--red)'}">${t.delta>=0?'+':''}${t.delta}</span>`;
  }

  // ============ Radar SVG ============
  function renderRadar() {
    const svg = U.$('#radar');
    if (!svg) return;
    const s = S.get();
    const labels = ['STR','DEX','VIT','INT','WIS','CHA','DIS'];
    const vals   = labels.map(k => s.character.attrs[k] || 1);
    const max    = Math.max(10, ...vals);
    const cx = 160, cy = 110, r = 88;
    const n = labels.length;

    let html = '<defs>';
    html += '<radialGradient id="radar-grad"><stop offset="0%" stop-color="rgba(189,167,255,0.35)"/><stop offset="100%" stop-color="rgba(189,167,255,0.05)"/></radialGradient>';
    html += '</defs>';

    // grid rings (4 livelli)
    for (let g = 1; g <= 4; g++) {
      const rr = r * g / 4;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = -Math.PI/2 + i * (2*Math.PI/n);
        pts.push((cx + Math.cos(a)*rr).toFixed(1) + ',' + (cy + Math.sin(a)*rr).toFixed(1));
      }
      html += `<polygon points="${pts.join(' ')}" fill="none" stroke="rgba(255,255,255,0.06)"/>`;
    }
    // axes
    for (let i = 0; i < n; i++) {
      const a = -Math.PI/2 + i * (2*Math.PI/n);
      const x = cx + Math.cos(a)*r, y = cy + Math.sin(a)*r;
      html += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.06)"/>`;
    }
    // data poly
    const dataPts = vals.map((v, i) => {
      const a  = -Math.PI/2 + i * (2*Math.PI/n);
      const rr = r * (v / max);
      return [cx + Math.cos(a)*rr, cy + Math.sin(a)*rr];
    });
    const poly = dataPts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
    html += `<polygon points="${poly}" fill="url(#radar-grad)" stroke="rgba(189,167,255,0.9)" stroke-width="2"/>`;
    dataPts.forEach(p => {
      html += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="#9cf4df" stroke="#0f0a1e" stroke-width="1.5"/>`;
    });
    // labels
    for (let i = 0; i < n; i++) {
      const a = -Math.PI/2 + i * (2*Math.PI/n);
      const x = cx + Math.cos(a)*(r + 14), y = cy + Math.sin(a)*(r + 14) + 4;
      html += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" fill="#cfc8eb" font-size="11" font-weight="700">${labels[i]}</text>`;
    }
    svg.innerHTML = html;
  }

  // ============ Trophy hall + Showcase pin ============
  function renderTrophies() {
    const s = S.get();
    C.checkTrophies(true);
    const total = C.TROPHIES.length;
    const owned = Object.keys(s.character.trophies).length;
    U.$('#trophy-count').textContent = `${owned} / ${total}`;
    const pinned = new Set(s.profile.pinnedTrophies || []);
    U.$('#trophy-grid').innerHTML = C.TROPHIES.map(t => {
      const got = !!s.character.trophies[t.id];
      const isPinned = pinned.has(t.id);
      return `<div class="trophy ${got ? '' : 'locked'} ${isPinned ? 'pinned' : ''} tier-${t.tier}"
                   data-tid="${t.id}" title="${U.esc(t.name)} · ${t.tier}${got?' · tap per pin':''}">
        <div class="ico">${t.ico}</div>
        <div class="nm">${U.esc(t.name)}</div>
        ${isPinned ? '<div class="pin-dot">📌</div>' : ''}
      </div>`;
    }).join('');
    U.$$('.trophy').forEach(el => el.addEventListener('click', () => togglePin(el.dataset.tid)));
    renderShowcase();
  }

  function togglePin(tid) {
    const s = S.get();
    if (!s.character.trophies[tid]) { U.toast('Trofeo ancora bloccato'); return; }
    let result;
    S.update(st => {
      if (!st.profile.pinnedTrophies) st.profile.pinnedTrophies = [];
      const idx = st.profile.pinnedTrophies.indexOf(tid);
      if (idx >= 0) { st.profile.pinnedTrophies.splice(idx, 1); result = 'unpinned'; }
      else {
        if (st.profile.pinnedTrophies.length >= 3) st.profile.pinnedTrophies.shift();
        st.profile.pinnedTrophies.push(tid);
        result = 'pinned';
      }
    });
    try { window.SYS && SYS.HAPTIC.light(); } catch {}
    renderTrophies();
  }

  function renderShowcase() {
    const wrap = U.$('#showcase'); if (!wrap) return;
    const s = S.get();
    const pinned = (s.profile.pinnedTrophies || []).slice(0, 3);
    if (!pinned.length) { wrap.innerHTML = ''; return; }
    wrap.innerHTML = pinned.map(tid => {
      const t = C.TROPHIES.find(x => x.id === tid); if (!t) return '';
      return `<div class="showcase-slot tier-${t.tier}" title="${U.esc(t.name)}">
        <div class="ico">${t.ico}</div>
      </div>`;
    }).join('');
  }

  // ============ Notebook ============
  function renderNotes() {
    const wrap = U.$('#notes-list');
    const notes = (S.get().notes || []).slice(-5).reverse();
    if (!notes.length) {
      wrap.innerHTML = `<div class="empty"><span class="big">📝</span>Nessuna nota. La prima costa 5 XP WIS.</div>`;
      return;
    }
    wrap.innerHTML = notes.map(n => `
      <div class="note">
        <div class="meta">${new Date(n.date).toLocaleString('it-CH')}</div>
        ${U.esc(n.text)}
      </div>
    `).join('');
  }

  // ============ Init ============
  function init() {
    renderAll();
    U.$('#save-note').addEventListener('click', () => {
      const ta = U.$('#quick-note');
      const text = ta.value.trim();
      if (!text) return;
      S.update(s => s.notes.push({ id: U.uid(), text, date: new Date().toISOString() }));
      ta.value = '';
      renderNotes();
      C.gainXP({ xp: 5, attr: 'WIS' });
      renderHunter(); renderRadar();
    });
  }

  function renderAll() {
    renderTop();
    renderHunter();
    renderQuests();
    renderScoreChart();
    renderRadar();
    renderTrophies();
    renderNotes();
  }

  return { init, renderAll, renderTop, renderHunter, renderQuests, renderScoreChart, renderRadar, renderTrophies, renderNotes };
})();
