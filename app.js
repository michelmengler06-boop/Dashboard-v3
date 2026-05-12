/* app.js — orchestrazione: load, init di tutti i moduli, tabs, SW */
(function () {

  function switchTab(name) {
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === name));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.dataset.view === name));
    // re-render mirato della tab attivata (in caso di mutazioni cross-tab)
    if (name === 'hub')     { H.renderAll(); if (window.G) G.renderGoals(); }
    if (name === 'agenda')  AG.renderAll();
    if (name === 'studio')  ST.renderAll();
    if (name === 'workout') W.renderAll();
    if (name === 'habits')  HB.renderAll();
    if (name === 'vita')    { V.renderAll(); if (window.G) { G.renderInsights(); G.renderCompare(); } }
    // chiudi FAB menu su cambio tab
    if (window.GE) GE.closeFabMenu();
  }

  function wireTabs() {
    document.querySelectorAll('.tab').forEach(t => {
      t.addEventListener('click', () => switchTab(t.dataset.tab));
    });
  }

  function init() {
    S.load();
    C.tickDailyStreak();
    C.checkTrophies(true); // silenzioso a startup, niente toast spam

    // SYS prima di tutto: applica theme/haptic/motion
    if (window.SYS) SYS.init();

    H.init();
    AG.init();
    ST.init();
    W.init();
    HB.init();
    V.init();
    STATS.init();
    B.init();
    if (window.G)  G.init();
    if (window.GE) GE.init();
    wireTabs();

    // onboarding solo se primo avvio reale (profile non ancora "_onboarded")
    if (typeof ON !== 'undefined' && ON.needsOnboarding()) {
      setTimeout(() => ON.show(), 400);
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        H.renderAll();
        AG.renderAll();
      }
    });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW fail', err));
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
