/* character.js — XP, level, rank, attributi, daily quest, trophy, gold */
window.C = (function () {

  const xpForNext = (lvl) => Math.floor(100 * Math.pow(lvl, 1.5));

  const rankByLevel = (lvl) => {
    if (lvl >= 150) return 'SSS';
    if (lvl >= 110) return 'SS';
    if (lvl >= 80)  return 'S';
    if (lvl >= 55)  return 'A';
    if (lvl >= 35)  return 'B';
    if (lvl >= 20)  return 'C';
    if (lvl >= 10)  return 'D';
    return 'E';
  };

  const avatarTier = (lvl) => {
    if (lvl >= 80)  return 5;
    if (lvl >= 55)  return 4;
    if (lvl >= 35)  return 3;
    if (lvl >= 20)  return 2;
    if (lvl >= 10)  return 1;
    return 0;
  };

  // Trophy catalog
  const TROPHIES = [
    // Common
    { id: 'first_task',    name: 'First Step',        ico: '👣', tier: 'common',    check: s => s.tasks.filter(t=>t.done).length >= 1 },
    { id: 'first_workout', name: 'Iron Initiate',     ico: '🏋️', tier: 'common',    check: s => s.workout.sessions.length >= 1 },
    { id: 'first_habit',   name: 'Spark',             ico: '✨', tier: 'common',    check: s => Object.keys(s.habits.log).length >= 1 },
    { id: 'first_grade',   name: 'Scholar Awakens',   ico: '📘', tier: 'common',    check: s => s.studio.grades.length >= 1 },
    { id: 'first_pomo',    name: 'Time Forged',       ico: '🍅', tier: 'common',    check: s => (s.studio.pomodoroToday + (s.studio.pomodoroStreak||0)) >= 1 },
    // Rare
    { id: 'streak_7',      name: '7-Day Awakened',    ico: '🔥', tier: 'rare',      check: s => s.character.streakDays >= 7 },
    { id: 'wo_10',         name: 'Iron Adept',        ico: '💪', tier: 'rare',      check: s => s.workout.sessions.length >= 10 },
    { id: 'grade_5',       name: 'Adept Mind',        ico: '🎯', tier: 'rare',      check: s => s.studio.grades.some(g => g.value >= 5) },
    { id: 'tasks_10',      name: 'Quester',           ico: '🗡', tier: 'rare',      check: s => (s.tasks.filter(t=>t.done).length + s.studio.tasks.filter(t=>t.col==='done').length) >= 10 },
    // Epic
    { id: 'streak_30',     name: 'Disciplined Hunter',ico: '⚔', tier: 'epic',      check: s => s.character.streakDays >= 30 },
    { id: 'wo_50',         name: 'Iron Expert',       ico: '🛡', tier: 'epic',      check: s => s.workout.sessions.length >= 50 },
    { id: 'grade_55',      name: 'Expert Mind',       ico: '🔮', tier: 'epic',      check: s => s.studio.grades.some(g => g.value >= 5.5) },
    { id: 'tasks_100',     name: 'Centurion',         ico: '🏅', tier: 'epic',      check: s => (s.tasks.filter(t=>t.done).length + s.studio.tasks.filter(t=>t.col==='done').length) >= 100 },
    { id: 'rank_D',        name: 'Rank D Ascended',   ico: '🪙', tier: 'epic',      check: s => rankByLevel(s.character.level) !== 'E' },
    // Legendary
    { id: 'streak_100',    name: 'Unbroken',          ico: '🌟', tier: 'legendary', check: s => s.character.streakDays >= 100 },
    { id: 'wo_100',        name: 'Iron Master',       ico: '👑', tier: 'legendary', check: s => s.workout.sessions.length >= 100 },
    { id: 'grade_6',       name: 'Grandmaster Mind',  ico: '🧙', tier: 'legendary', check: s => s.studio.grades.some(g => g.value >= 6) },
    { id: 'rank_C',        name: 'Rank C Ascended',   ico: '💎', tier: 'legendary', check: s => ['C','B','A','S','SS','SSS'].includes(rankByLevel(s.character.level)) },
    // Mythic
    { id: 'streak_365',    name: 'Eternal',           ico: '🐉', tier: 'mythic',    check: s => s.character.streakDays >= 365 },
    { id: 'wo_500',        name: 'Living Legend',     ico: '⚜', tier: 'mythic',    check: s => s.workout.sessions.length >= 500 },
    { id: 'rank_S',        name: 'Shadow Monarch',    ico: '☠', tier: 'mythic',    check: s => ['S','SS','SSS'].includes(rankByLevel(s.character.level)) }
  ];

  function checkTrophies(silent = false) {
    const s = S.get();
    let newly = [];
    for (const t of TROPHIES) {
      if (s.character.trophies[t.id]) continue;
      try {
        if (t.check(s)) {
          s.character.trophies[t.id] = { unlockedAt: Date.now(), tier: t.tier };
          newly.push(t);
        }
      } catch {}
    }
    if (newly.length) {
      S.save();
      if (!silent) {
        newly.forEach((t, i) => {
          setTimeout(() => U.toast(`🏆 ${t.name}`, 'trophy'), i * 800);
        });
      }
    }
    return newly;
  }

  function gainXP(gain) {
    const s = S.get();
    const before = s.character.level;
    const xp = gain.xp || 0;
    s.character.xp += xp;

    if (gain.attr) {
      const list = Array.isArray(gain.attr) ? gain.attr : [gain.attr];
      list.forEach(a => {
        if (s.character.attrs[a] != null) {
          s.character.attrs[a] += Math.max(1, Math.round(xp / 25));
        }
      });
    }
    if (gain.hp) s.character.hp = U.clamp(s.character.hp + gain.hp, 0, s.character.hpMax);
    if (gain.mp) s.character.mp = U.clamp(s.character.mp + gain.mp, 0, s.character.mpMax);
    if (gain.gold) s.character.gold = (s.character.gold || 0) + gain.gold;

    while (s.character.xp >= xpForNext(s.character.level)) {
      s.character.xp -= xpForNext(s.character.level);
      s.character.level++;
      const keys = Object.keys(s.character.attrs);
      s.character.attrs[keys[Math.floor(Math.random()*keys.length)]] += 3;
      s.character.attrs[keys[Math.floor(Math.random()*keys.length)]] += 3;
      s.character.hpMax += 10; s.character.hp = s.character.hpMax;
      s.character.mpMax += 5;  s.character.mp = s.character.mpMax;
    }
    S.save();

    if (xp) {
      const lbl = gain.attr ? (Array.isArray(gain.attr) ? gain.attr.join('/') : gain.attr) : '';
      U.toast(`+${xp} XP${lbl ? ' · ' + lbl : ''}`);
    }
    if (gain.gold) U.toast(`💰 +${gain.gold} Gold`, 'gold');

    if (s.character.level > before) {
      const oldRank = rankByLevel(before), newRank = rankByLevel(s.character.level);
      U.toast(`★ LEVEL UP · Lv. ${s.character.level}`, 'levelup');
      try { window.CF && CF.levelUp(); } catch {}
      try { navigator.vibrate && navigator.vibrate([60, 40, 60]); } catch {}
      if (newRank !== oldRank) {
        setTimeout(() => {
          U.toast(`◆ RANK UP · ${oldRank} → ${newRank}`, 'rankup');
          try { window.CF && CF.rankUp(); } catch {}
          try { navigator.vibrate && navigator.vibrate([100, 60, 100, 60, 160]); } catch {}
        }, 1200);
      }
    }

    // trophy check dopo ogni gain
    const newTrophies = checkTrophies();
    if (newTrophies && newTrophies.length) {
      try { window.CF && CF.trophy(); } catch {}
    }
  }

  function damage(n) {
    const s = S.get();
    s.character.hp = U.clamp(s.character.hp - n, 0, s.character.hpMax);
    S.save();
  }

  // ============ Daily quests ============

  const RANK_TIERS = [
    { rank:'E', xp:[10,25],   gold:[3,6] },
    { rank:'E', xp:[10,25],   gold:[3,6] },
    { rank:'D', xp:[30,60],   gold:[8,14] },
    { rank:'D', xp:[30,60],   gold:[8,14] },
    { rank:'C', xp:[70,110],  gold:[18,28] }
  ];

  function generateQuests() {
    const s = S.get();
    const subj = (s.studio.subjects[Math.floor(Math.random() * s.studio.subjects.length)] || {}).name || 'una materia';
    const pool = [
      { text: `📚 Studia 60 min ${subj}`,         attr: 'INT' },
      { text: `🍅 Completa 2 Pomodoro`,            attr: ['INT','DIS'] },
      { text: `💪 Allenati oggi`,                  attr: ['STR','VIT'] },
      { text: `📖 Leggi 30 min`,                   attr: 'WIS' },
      { text: `💧 Bevi 2L d'acqua`,                attr: 'VIT' },
      { text: `🧘 5 min di respirazione`,          attr: 'WIS' },
      { text: `📝 Scrivi 1 nota nel notebook`,     attr: 'WIS' },
      { text: `🤝 Una conversazione di valore`,    attr: 'CHA' },
      { text: `🏃 Cammina 8000 passi`,             attr: 'DEX' },
      { text: `🛌 Vai a letto entro le 23:30`,     attr: 'VIT' },
      { text: `🥩 Mangia 100g+ di proteine`,       attr: 'VIT' },
      { text: `✓ Chiudi 3 task della giornata`,    attr: 'DIS' }
    ];
    const shuffled = pool.sort(() => Math.random() - 0.5).slice(0, 5);
    return shuffled.map((q, i) => {
      const r = RANK_TIERS[i] || RANK_TIERS[0];
      const xp   = Math.floor(r.xp[0]   + Math.random() * (r.xp[1]   - r.xp[0]));
      const gold = Math.floor(r.gold[0] + Math.random() * (r.gold[1] - r.gold[0]));
      return { id: U.uid(), rank: r.rank, text: q.text, attr: q.attr, xp, gold, done: false };
    });
  }

  function ensureToday() {
    const t = U.today();
    const s = S.get();
    if (!s.daily[t] || !s.daily[t].quests || !s.daily[t].quests.length) {
      s.daily[t] = { quests: generateQuests() };
      S.save();
    }
    return s.daily[t];
  }

  function completeQuest(qid) {
    const t = U.today();
    const day = S.get().daily[t]; if (!day) return;
    const q = day.quests.find(x => x.id === qid);
    if (!q || q.done) return;
    q.done = true;
    S.save();
    gainXP({ xp: q.xp, attr: q.attr, gold: q.gold });
    // bonus se completa tutte e 5
    if (day.quests.every(x => x.done)) {
      setTimeout(() => gainXP({ xp: 50, gold: 50, attr: 'DIS' }), 700);
      setTimeout(() => U.toast('★ Daily Quest Complete · bonus +50 XP +50 Gold', 'levelup'), 800);
    }
  }

  function tickDailyStreak() {
    const s = S.get();
    const today = U.today();
    const last = s.character.lastActiveDay;
    if (last === today) return s.character.streakDays;
    const diff = U.daysBetween(last, today);
    if (diff === 1) s.character.streakDays += 1;
    else if (diff > 1) s.character.streakDays = 1;
    else s.character.streakDays = Math.max(s.character.streakDays, 1);
    s.character.lastActiveDay = today;
    S.save();
    checkTrophies(true);
    return s.character.streakDays;
  }

  return {
    xpForNext, rankByLevel, avatarTier,
    gainXP, damage,
    generateQuests, ensureToday, completeQuest, tickDailyStreak,
    TROPHIES, checkTrophies
  };
})();
