'use client';

import { useEffect, useState, type RefObject } from 'react';

// Letters that roll to a second copy when any `.roll-host` ancestor is hovered or focused.
export function Roll({ text }: { text: string }) {
  return (
    <span className="roll">
      <span className="sr-only">{text}</span>
      {[...text].map((c, i) => (
        <span key={i} className="roll-c" style={{ '--i': i } as React.CSSProperties} aria-hidden="true">
          <span>{c === ' ' ? ' ' : c}</span>
          <span>{c === ' ' ? ' ' : c}</span>
        </span>
      ))}
    </span>
  );
}

// Arrow icon; on hover the arrow leaves through its tip and a fresh one arrives from behind.
export function Arrow({ dir = 'ne' }: { dir?: 'ne' | 'down' | 'right' }) {
  const d = dir === 'down' ? 'M6 1v10M1.5 6.5 6 11l4.5-4.5' : dir === 'right' ? 'M1 6h10M6.5 1.5 11 6l-4.5 4.5' : 'M2 10 10 2M3.5 2H10v6.5';
  const icon = <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" /></svg>;
  return <span className={`arrow arrow-${dir}`} aria-hidden="true"><span>{icon}</span><span>{icon}</span></span>;
}

// Adds `.in` to every [data-reveal] inside root once it enters the viewport, once.
export function useReveal(root: RefObject<HTMLElement | null>, key?: unknown) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const items = el.querySelectorAll<HTMLElement>('[data-reveal]:not(.in)');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { items.forEach(i => i.classList.add('in')); return; }
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px 8% 0px', threshold: 0 }); // start just before it reaches the screen, so fast scrolling never catches it half-open
    items.forEach(i => io.observe(i));
    return () => io.disconnect();
  }, [root, key]);
}

export const EMAIL = 'krishnasingh8250172@gmail.com';

// Copies the address and says so; if the clipboard is blocked it falls back to opening mail.
export function CopyEmail({ children, className = '' }: { children?: React.ReactNode; className?: string }) {
  const [done, setDone] = useState(false);
  const copy = async (e: React.MouseEvent) => {
    e.preventDefault();
    try { await navigator.clipboard.writeText(EMAIL); } catch { location.href = `mailto:${EMAIL}`; return; }
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  };
  return (
    <a href={`mailto:${EMAIL}`} onClick={copy} className={`copy-mail${done ? ' done' : ''} ${className}`} aria-live="polite">
      <span className="copy-a">{children ?? EMAIL}</span>
      <span className="copy-b" aria-hidden={!done}>Copied to clipboard</span>
    </a>
  );
}
