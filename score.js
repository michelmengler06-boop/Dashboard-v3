/* score.js — day score /100, trend, score chart data */
window.SC = (function () {

  // Score componenti:
  //  Task (calendar + studio): 30
  //  Workout: 25
  //  Food log: 20
  //  Recovery (sleep/weight): 25
  // Tot 100

  function taskScore(date) {
    const s = S.get();
    const all = [
      ...s.tasks.filter(t => t.date === date),
      ...s.studio.tasks.filter(t => t.dateDone === date)
    ];
    const done = all.filter(t => t.done || t.col === 'done').length;
    return all.length ? Math.round(done / all.length * 30) : 0;
  }
  function workoutScore(date) {
    const s = S.get();
    return s.workout.sessions.some(x => x.date === date) ? 25 : 0;
  }
  function foodScore(date) {
    const s = S.get();
    const fs = s.foods.filter(f => f.date === date);
    const prot = fs.reduce((a,b) => a + (+b.protein || 0), 0);
    return Math.min(20, fs.length * 3 + Math.floor(prot / 30) * 4);
  }
  function recoveryScore(date) {
    const s = S.get();
    const b = s.body.find(x => x.date === date);
    if (!b) return 0;
    const sleep = +b.sleep || 0;
    return Math.min(25, Math.round(sleep / 8 * 22) + 3);
  }

  function dayScore(date) {
    return U.clamp(taskScore(date) + workoutScore(date) + foodScore(date) + recoveryScore(date), 0, 100);
  }

  function trend14() {
    const data = [];
    for (let i = 13; i >= 0; i--) {
      const d = U.daysAgo(i);
      data.push({ date: d, score: dayScore(d) });
    }
    return data;
  }

  function trendWeekDelta() {
    let cur = 0, prev = 0;
    for (let i = 0; i < 7; i++)  cur  += dayScore(U.daysAgo(i));
    for (let i = 7; i < 14; i++) prev += dayScore(U.daysAgo(i));
    return { cur, prev, delta: cur - prev };
  }

  return { dayScore, taskScore, workoutScore, foodScore, recoveryScore, trend14, trendWeekDelta };
})();
