/* utils.js — helper minimi, niente dipendenze */
window.U = (function () {
  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const pad2 = (n) => String(n).padStart(2, '0');

  const fmtDate = (d = new Date()) =>
    `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;

  const today = () => fmtDate(new Date());

  const daysAgo = (n) => {
    const d = new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate() - n); return fmtDate(d);
  };

  const inLast = (date, n) => date >= daysAgo(n - 1) && date <= today();

  const daysBetween = (a, b) => {
    const da = new Date(a + 'T12:00:00'), db = new Date(b + 'T12:00:00');
    return Math.round((db - da) / 86400000);
  };

  const IT_MONTHS = ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
  const IT_WEEK   = ['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'];
  const IT_WEEK_S = ['Do','Lu','Ma','Me','Gi','Ve','Sa'];

  const fmtDateIT = (d = new Date()) =>
    `${IT_WEEK[d.getDay()]} ${d.getDate()} ${IT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;

  const greetByHour = (h = new Date().getHours()) => {
    if (h < 5)  return 'Notte fonda';
    if (h < 12) return 'Buongiorno';
    if (h < 18) return 'Buon pomeriggio';
    if (h < 22) return 'Buonasera';
    return 'Buonanotte';
  };

  const uid = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36).slice(-3);

  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const avg = (a, b) => ((+a || 0) + (+b || 0)) / 2;
  const esc = (s) => String(s ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
  const clone = (x) => JSON.parse(JSON.stringify(x));

  const toast = (text, kind) => {
    const stack = $('#toasts'); if (!stack) return;
    const t = document.createElement('div');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.textContent = text;
    stack.appendChild(t);
    setTimeout(() => {
      t.style.transition = 'opacity 280ms, transform 280ms';
      t.style.opacity = '0'; t.style.transform = 'translate(-50%, -8px) scale(0.95)';
      setTimeout(() => t.remove(), 320);
    }, kind === 'levelup' || kind === 'rankup' || kind === 'trophy' ? 2400 : 1500);
  };

  const modal = ({ title, body, confirmText = 'OK', cancelText = 'Annulla', onConfirm, onCancel }) => {
    const root = $('#modal-root'); if (!root) return;
    root.innerHTML = '';
    const back = document.createElement('div');
    back.className = 'modal-back';
    const m = document.createElement('div');
    m.className = 'modal';
    m.innerHTML = `<h3>${esc(title)}</h3><div class="body">${body}</div>
      <div class="actions">
        ${cancelText ? `<button class="btn ghost" data-act="cancel">${esc(cancelText)}</button>` : ''}
        <button class="btn" data-act="ok">${esc(confirmText)}</button>
      </div>`;
    back.appendChild(m); root.appendChild(back);
    const close = () => { root.innerHTML = ''; };
    back.addEventListener('click', (e) => { if (e.target === back) { onCancel && onCancel(); close(); } });
    const cBtn = m.querySelector('[data-act=cancel]');
    if (cBtn) cBtn.addEventListener('click', () => { onCancel && onCancel(); close(); });
    m.querySelector('[data-act=ok]').addEventListener('click', () => { onConfirm && onConfirm(m); close(); });
    return m;
  };

  const pulse = (el) => {
    if (!el || !el.animate) return;
    el.animate(
      [{ transform:'scale(1)', filter:'brightness(1)' },
       { transform:'scale(1.05)', filter:'brightness(1.4)' },
       { transform:'scale(1)', filter:'brightness(1)' }],
      { duration: 500, easing: 'cubic-bezier(.2,.9,.3,1.2)' }
    );
  };

  return { $, $$, pad2, fmtDate, today, daysAgo, inLast, daysBetween, IT_MONTHS, IT_WEEK, IT_WEEK_S, fmtDateIT, greetByHour, uid, clamp, avg, esc, clone, toast, modal, pulse };
})();
