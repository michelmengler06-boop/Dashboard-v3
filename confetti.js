/* confetti.js — particle burst su level up / rank up / trophy. Canvas 2D leggero. */
window.CF = (function () {

  let canvas, ctx;
  let particles = [];
  let rafId = null;

  function ensure() {
    if (!canvas) {
      canvas = document.getElementById('confetti');
      if (!canvas) return false;
      ctx = canvas.getContext('2d');
      resize();
      window.addEventListener('resize', resize);
    }
    return true;
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width  = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    canvas.style.width  = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
  }

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of particles) {
      p.x  += p.vx;
      p.y  += p.vy;
      p.vy += 0.18;        // gravità
      p.vx *= 0.992;
      p.life--;
      p.rot += p.rotV;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'rect') {
        ctx.fillRect(-p.size/2, -p.size/2, p.size, p.size * 0.4);
      } else if (p.kind === 'star') {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI/2 + i * (2*Math.PI/5);
          const x = Math.cos(a) * p.size;
          const y = Math.sin(a) * p.size;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          const a2 = a + Math.PI/5;
          ctx.lineTo(Math.cos(a2) * p.size * 0.45, Math.sin(a2) * p.size * 0.45);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI*2);
        ctx.fill();
      }
      ctx.restore();
    }
    particles = particles.filter(p => p.life > 0 && p.y < window.innerHeight + 60);
    if (particles.length) rafId = requestAnimationFrame(tick);
    else { rafId = null; ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }

  function burst(opts = {}) {
    if (!ensure()) return;
    const { count = 120, x = window.innerWidth/2, y = window.innerHeight*0.35, palette, kinds = ['rect','star','circle'] } = opts;
    const colors = palette || ['#bda7ff','#9cf4df','#76a9ff','#ffd166','#66e3a7','#ffaf70'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2) * (i / count) + Math.random() * 0.3;
      const speed = 6 + Math.random() * 10;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4,
        rot: Math.random() * Math.PI * 2,
        rotV: (Math.random() - 0.5) * 0.4,
        size: 4 + Math.random() * 7,
        life: 80 + Math.random() * 50,
        maxLife: 120,
        color: colors[Math.floor(Math.random() * colors.length)],
        kind: kinds[Math.floor(Math.random() * kinds.length)]
      });
    }
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function levelUp() {
    burst({ count: 150, palette: ['#ffd166','#ffaf70','#bda7ff','#9cf4df'], kinds: ['star','rect'] });
  }
  function rankUp() {
    burst({ count: 200, palette: ['#ffd166','#ffaf70','#ff6b8a'], kinds: ['star','rect','circle'] });
    setTimeout(() => burst({ count: 80, palette: ['#ffd166','#ffaf70'] }), 250);
  }
  function trophy() {
    burst({ count: 90, palette: ['#bda7ff','#76a9ff','#9cf4df'], kinds: ['star','circle'] });
  }

  return { burst, levelUp, rankUp, trophy };
})();
