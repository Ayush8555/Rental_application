// Small confetti for wins in the panel (approvals, things created). Plain
// canvas, no library. Bursts from where the admin last clicked, so it feels
// like it came out of the button.

let lastX = window.innerWidth / 2;
let lastY = window.innerHeight / 2;
window.addEventListener('pointerdown', (e) => { lastX = e.clientX; lastY = e.clientY; }, { capture: true, passive: true });

const COLORS = ['#802424', '#a33d2e', '#d8a858', '#fbe3d2', '#fffdfa', '#e7c27e', '#c86b52'];

interface Bit { x: number; y: number; vx: number; vy: number; r: number; vr: number; w: number; h: number; c: string; round: boolean }

export function confetti(size: 'small' | 'big' = 'small') {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: '90' });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas.remove();
  ctx.scale(dpr, dpr);

  const make = (x: number, y: number, n: number, spread: number, up: number): Bit[] =>
    Array.from({ length: n }, () => {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * spread;
      const v = up * (0.6 + Math.random() * 0.6);
      return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, w: 5 + Math.random() * 5, h: 8 + Math.random() * 8, c: COLORS[Math.floor(Math.random() * COLORS.length)]!, round: Math.random() < 0.25 };
    });

  const bits = size === 'big'
    ? [...make(0, window.innerHeight, 90, 0.9, 19).map((b) => ({ ...b, vx: Math.abs(b.vx) + 4 })), ...make(window.innerWidth, window.innerHeight, 90, 0.9, 19).map((b) => ({ ...b, vx: -Math.abs(b.vx) - 4 })), ...make(lastX, lastY, 50, 2.4, 11)]
    : make(lastX, lastY, 60, 2.2, 10);

  const t0 = performance.now();
  const life = size === 'big' ? 2600 : 1600;
  const frame = (t: number) => {
    const k = (t - t0) / life;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (const b of bits) {
      b.vy += 0.35; // gravity
      b.vx *= 0.985;
      b.x += b.vx;
      b.y += b.vy;
      b.r += b.vr;
      ctx.save();
      ctx.globalAlpha = k > 0.75 ? Math.max(0, (1 - k) / 0.25) : 1;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.r);
      ctx.fillStyle = b.c;
      if (b.round) {
        ctx.beginPath();
        ctx.arc(0, 0, b.w / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.scale(1, Math.abs(Math.cos(b.r * 2)) * 0.8 + 0.2);
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      }
      ctx.restore();
    }
    if (k < 1) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}
