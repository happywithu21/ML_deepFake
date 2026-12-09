import React, { useEffect, useRef } from 'react';

interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  rotation: number;
}

const GLITTER_COLORS = ['#D4FA37', '#B6EC17', '#E6FF78', '#141513'];

/**
 * Lightweight 60fps Canvas cursor glitter trail in Acid-Lime (#D4FA37).
 * Only active on desktop fine pointers and respects prefers-reduced-motion.
 */
export const GreenCursorGlitter: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const particles: Sparkle[] = [];
    let lastSpawn = 0;

    const handleMove = (e: MouseEvent) => {
      const now = performance.now();
      if (now - lastSpawn < 18) return;
      lastSpawn = now;

      const count = 2;
      for (let i = 0; i < count; i++) {
        particles.push({
          x: e.clientX + (Math.random() - 0.5) * 10,
          y: e.clientY + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 0.85,
          vy: 0.35 + Math.random() * 0.75,
          size: 2.2 + Math.random() * 3.0,
          alpha: 0.92,
          decay: 0.025 + Math.random() * 0.02,
          color: i === 0 ? '#D4FA37' : GLITTER_COLORS[Math.floor(Math.random() * GLITTER_COLORS.length)],
          rotation: Math.random() * Math.PI
        });
      }
      if (particles.length > 90) {
        particles.splice(0, particles.length - 90);
      }
    };

    window.addEventListener('mousemove', handleMove, { passive: true });

    let rafId = 0;
    const drawStar = (x: number, y: number, r: number, rot: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      // Tiny 4-point diamond glitter star
      ctx.moveTo(0, -r * 1.45);
      ctx.lineTo(r * 0.42, -r * 0.42);
      ctx.lineTo(r * 1.45, 0);
      ctx.lineTo(r * 0.42, r * 0.42);
      ctx.lineTo(0, r * 1.45);
      ctx.lineTo(-r * 0.42, r * 0.42);
      ctx.lineTo(-r * 1.45, 0);
      ctx.lineTo(-r * 0.42, -r * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += 0.06;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02) {
          particles.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        drawStar(p.x, p.y, p.size, p.rotation);
      }
      ctx.globalAlpha = 1;
    };

    tick();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[180]"
    />
  );
};
