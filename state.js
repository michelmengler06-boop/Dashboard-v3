/* state.js — single source of truth, load/save/migrate */
window.S = (function () {

  const KEY = 'lifeOS:v3';
  // chiavi vecchie da cui migrare
  const OLD = ['lifeOS:v1', 'life_os_pro_v4', 'life_os_pro_v3', 'life_os_pro_v2'];

  const DEFAULT_PROGRAMS = () => [
    { id: U.uid(), name: 'Push', exercises: [
      { id: U.uid(), name: 'Panca piana',     sets: [mkSet({repMin:6,  repMax:8,  kg:60, restMin:120, restMax:180}), mkSet({repMin:8, repMax:10, kg:55, restMin:90, restMax:150})] },
      { id: U.uid(), name: 'Military press',  sets: [mkSet({repMin:8,  repMax:10, kg:22, restMin:90,  restMax:150})] },
      { id: U.uid(), name: 'Push-down corda', sets: [mkSet({repMin:10, repMax:15, kg:25, restMin:60,  restMax:90})] }
    ]},
    { id: U.uid(), name: 'Pull', exercises: [
      { id: U.uid(), name: 'Trazioni',        sets: [mkSet({repMin:6, repMax:10, kg:0,  restMin:120, restMax:180})] },
      { id: U.uid(), name: 'Rematore',        sets: [mkSet({repMin:8, repMax:10, kg:50, restMin:90,  restMax:150})] },
      { id: U.uid(), name: 'Curl bicipiti',   sets: [mkSet({repMin:10, repMax:15, kg:14, restMin:60,  restMax:90})] }
    ]},
    { id: U.uid(), name: 'Legs', exercises: [
      { id: U.uid(), name: 'Squat',           sets: [mkSet({repMin:6, repMax:8, kg:80, restMin:150, restMax:210})] },
      { id: U.uid(), name: 'Stacchi rumeni',  sets: [mkSet({repMin:8, repMax:10, kg:70, restMin:120, restMax:180})] },
      { id: U.uid(), name: 'Plank',           sets: [mkSet({mode:'time', isRange:true, secMin:30, secMax:60, kg:0, restMin:30, restMax:60})] }
    ]}
  ];

  function mkSet(o={}) {
    return {
      id: U.uid(),
      mode: o.mode || 'reps',         // 'reps' | 'time'
      isRange: o.isRange !== undefined ? !!o.isRange : true,
      reps:   o.reps   ?? null,
      repMin: o.repMin ?? null,
      repMax: o.repMax ?? null,
      sec:    o.sec    ?? null,
      secMin: o.secMin ?? null,
      secMax: o.secMax ?? null,
      kg:     o.kg     ?? 0,
      restMin:o.restMin?? 90,
      restMax:o.restMax?? 120,
      done:   false,
      extras: []
    };
  }

  const DEFAULT_STATE = () => ({
    profile: {
      name: 'Michel Mengler',
      className: 'Imprenditore',
      avatarGlyph: 'M',
      createdAt: U.today(),
      pinnedTrophies: []    // max 3 trophy id pinnati sulla hero card
    },
    settings: {
      theme: 'solo',        // 'solo' | 'cyber' | 'forest' | 'imperial'
      haptic: true,         // vibrate API on/off
      reduceMotion: false   // disabilita confetti/nebula animation
    },
    goals: {
      list: []              // [{ id, title, quarter (YYYY-Q1..Q4), createdAt, weeklyChecks: [{ week, note, done }] }]
    },
    character: {
      level: 1,
      xp: 0,
      hp: 100, hpMax: 100,
      mp: 50,  mpMax: 50,
      attrs: { STR:1, DEX:1, VIT:1, INT:1, WIS:1, CHA:1, DIS:1 },
      gold: 0,
      streakDays: 0,
      lastActiveDay: U.today(),
      trophies: {} // id -> { unlockedAt }
    },
    daily: {}, // 'yyyy-mm-dd' -> { quests:[{id,rank,text,xp,attr,gold,done}] }
    // STUDIO
    studio: {
      subjects: [
        { id: 'mat', name: 'Matematica', emoji: '🧮' },
        { id: 'ita', name: 'Italiano',   emoji: '📖' },
        { id: 'ted', name: 'Tedesco',    emoji: '🇩🇪' },
        { id: 'ing', name: 'Inglese',    emoji: '🇬🇧' },
        { id: 'fis', name: 'Fisica',     emoji: '⚛️' },
        { id: 'sto', name: 'Storia',     emoji: '🏛' }
      ],
      tasks: [],          // { id, title, subjId, due, prio, col, date, cat }
      grades: [],         // { id, subjId, value, date }
      pomodoroToday: 0,
      pomodoroStreak: 0,
      pomodoroLastDay: null,
      pomodoroPreset: '25-5',
      skillNodes: {}      // subjId -> [ { id, name, state: 'locked'|'active'|'unlocked' } ]
    },
    // CALENDAR / AGENDA
    calendar: {
      monthCursor: U.today(),
      selectedDate: U.today(),
      events: [],         // { id, title, when (ISO) }
      eisen: { q1: [], q2: [], q3: [], q4: [] }  // each: { id, text, done }
    },
    // TASKS GENERICHE (per calendar dots) — separate dai task Studio
    tasks: [],            // { id, title, date, time, cat, priority, done, created }
    // WORKOUT
    workout: {
      programs: DEFAULT_PROGRAMS(),
      activeProgramId: null,
      drafts: {},         // programId -> clone della scheda con valori "in editing" della sessione corrente
      sessions: []        // { id, programId, programName, date, created, snapshot, volume, sets, delta, summary }
    },
    // ABITUDINI
    habits: {
      list: [
        { id: 'water',   name: 'Bevi 2L acqua', emoji: '💧' },
        { id: 'read',    name: 'Leggi 30 min',  emoji: '📕' },
        { id: 'workout', name: 'Allenati',      emoji: '🏋️' },
        { id: 'sleep8',  name: 'Dormi 8h',      emoji: '😴' }
      ],
      log: {},            // habitId -> { 'yyyy-mm-dd': 'done'|'frozen' }
      freezeUsed: {}      // 'yyyy-mm' -> count
    },
    // FOOD / RECOVERY
    foods: [],            // { id, date, name, kcal, protein, meal, created }
    body: [],             // { date, sleep, weight }
    // NOTES
    notes: [],            // { id, text, date }
    // META
    _build: 'v3-2026-05-12'
  });

  let state = null;

  function deepMerge(target, src) {
    if (Array.isArray(target)) return Array.isArray(src) ? src : target;
    if (typeof target !== 'object' || target === null) return target;
    const out = { ...target };
    if (!src) return out;
    for (const k of Object.keys(target)) {
      if (k in src) {
        if (typeof target[k] === 'object' && target[k] !== null && !Array.isArray(target[k]) && typeof src[k] === 'object' && src[k] !== null && !Array.isArray(src[k])) {
          out[k] = deepMerge(target[k], src[k]);
        } else {
          out[k] = src[k];
        }
      }
    }
    for (const k of Object.keys(src)) if (!(k in out)) out[k] = src[k];
    return out;
  }

  function migrateFromOld(old) {
    if (!old || typeof old !== 'object') return null;
    const next = DEFAULT_STATE();
    // life_os_pro_v* shape
    if (Array.isArray(old.programs))  next.workout.programs = old.programs.map(p => ({
      id: p.id || U.uid(),
      name: p.name || 'Scheda',
      exercises: (p.exercises || []).map(e => ({
        id: e.id || U.uid(), name: e.name || 'Esercizio',
        sets: (e.sets || []).map(s => mkSet({
          mode: 'reps', isRange: true,
          repMin: +s.repMin || +s.reps || 8, repMax: +s.repMax || +s.reps || 12,
          kg: +s.kg || 0, restMin: +s.restMin || 90, restMax: +s.restMax || 120
        }))
      }))
    }));
    if (Array.isArray(old.sessions))  next.workout.sessions  = old.sessions;
    if (Array.isArray(old.tasks))     next.tasks            = old.tasks;
    if (Array.isArray(old.foods))     next.foods            = old.foods;
    if (Array.isArray(old.body))      next.body             = old.body;
    // lifeOS:v1 shape
    if (old.character) next.character = deepMerge(next.character, old.character);
    if (old.profile)   next.profile   = deepMerge(next.profile, old.profile);
    if (old.daily)     next.daily     = old.daily;
    if (old.studio) {
      next.studio.subjects       = old.studio.subjects || next.studio.subjects;
      next.studio.grades         = old.studio.grades   || [];
      next.studio.pomodoroToday  = old.studio.pomodoroToday  || 0;
      next.studio.pomodoroStreak = old.studio.pomodoroStreak || 0;
    }
    if (old.habits) {
      next.habits.list = old.habits.list || next.habits.list;
      next.habits.log  = old.habits.log  || {};
    }
    if (old.calendar) {
      next.calendar.events = old.calendar.events || [];
      next.calendar.eisen  = old.calendar.eisen  || { q1:[], q2:[], q3:[], q4:[] };
    }
    if (Array.isArray(old.notes)) next.notes = old.notes;
    return next;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = deepMerge(DEFAULT_STATE(), parsed);
      } else {
        // tentativo migrazione da chiavi vecchie
        for (const k of OLD) {
          const r = localStorage.getItem(k);
          if (!r) continue;
          try {
            const migrated = migrateFromOld(JSON.parse(r));
            if (migrated) {
              state = migrated;
              save();
              U.toast(`Backup migrato da ${k} ✓`);
              break;
            }
          } catch {}
        }
        if (!state) state = DEFAULT_STATE();
        save();
      }
    } catch (e) {
      console.warn('load fail', e);
      state = DEFAULT_STATE();
    }
    // sanity
    if (!state.workout.activeProgramId && state.workout.programs.length) {
      state.workout.activeProgramId = state.workout.programs[0].id;
    }
    if (!state.workout.drafts) state.workout.drafts = {};
    if (!state.character.trophies) state.character.trophies = {};
    if (!state.habits.freezeUsed) state.habits.freezeUsed = {};
    if (!state.studio.skillNodes) state.studio.skillNodes = {};
    if (!state.profile.pinnedTrophies) state.profile.pinnedTrophies = [];
    if (!state.settings) state.settings = { theme: 'solo', haptic: true, reduceMotion: false };
    if (!state.goals) state.goals = { list: [] };
    return state;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { console.warn('save fail', e); }
  }

  function get() { return state; }
  function update(fn) { fn(state); save(); }

  function reset() {
    if (!confirm('Reset COMPLETO di tutti i dati locali. Sicuro?')) return;
    localStorage.removeItem(KEY);
    location.reload();
  }

  function importFromJSON(text) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') throw new Error('JSON invalido');
    // se sembra già v3, usa diretto; altrimenti prova migrazione
    if (parsed.character && parsed.workout) {
      state = deepMerge(DEFAULT_STATE(), parsed);
    } else {
      const migrated = migrateFromOld(parsed);
      if (!migrated) throw new Error('Formato non riconosciuto');
      state = migrated;
    }
    save();
    return state;
  }

  function exportJSON() {
    return JSON.stringify(state, null, 2);
  }

  return { KEY, load, save, get, update, reset, importFromJSON, exportJSON, mkSet };
})();
