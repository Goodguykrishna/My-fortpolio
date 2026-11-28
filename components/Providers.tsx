'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Lenis from 'lenis';
import { setSound, wakeAudio } from '@/lib/tick';
import { lookFor } from '@/lib/projects';
import Chrome from './Chrome';
import { CopyEmail } from './Motion';

export type Mode = 'vertical' | 'horizontal';
type Exit = () => Promise<void> | void;
type Ctx = {
  navigate: (href: string, look?: { bg?: string; fg?: string }, exit?: Exit) => void;
  setExit: (fn: Exit | null) => void;
  mode: Mode;
  setMode: (m: Mode) => void;
  sound: boolean;
  toggleSound: () => void;
  lenis: () => Lenis | null;
};
const C = createContext<Ctx | null>(null);
export const useSite = () => useContext(C)!;

// the whole page takes a project's colours; CSS transitions the change
export function setLook(bg = '#ffffff', fg = '#0d0d0d') {
  const r = document.documentElement.style;
  r.setProperty('--bg', bg);
  r.setProperty('--fg', fg);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
}

export default function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const lenis = useRef<Lenis | null>(null);
  const [mode, setMode] = useState<Mode>('vertical');
  const [sound, setSoundState] = useState(true);
  const busy = useRef(false);
  const exitRef = useRef<Exit | null>(null);
  const setExit = useCallback((fn: Exit | null) => { exitRef.current = fn; }, []);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const l = new Lenis({ autoRaf: true, lerp: 0.14, wheelMultiplier: 1 }) // tight enough that the page keeps pace with the wheel;
    lenis.current = l;
    return () => { l.destroy(); lenis.current = null; };
  }, []);

  useEffect(() => {
    let on = true;
    try { on = localStorage.getItem('sound') !== 'off'; } catch {}
    setSoundState(on);
    setSound(on);
    const wake = () => wakeAudio();
    addEventListener('pointerdown', wake);
    addEventListener('keydown', wake);
    return () => { removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); };
  }, []);

  // a route arrived: drop the exit styles before the new page paints, then let it play its own entrance
  useLayoutEffect(() => {
    if (!busy.current) return;
    const html = document.documentElement;
    html.classList.remove('page-out');
    html.classList.add('page-in');
    const t = setTimeout(() => { html.classList.remove('page-in'); busy.current = false; }, 900);
    return () => clearTimeout(t);
  }, [pathname]);

  // The page you are on plays its exit while the colour cross-fades to the next page's,
  // then the route swaps underneath and the new page rises in. No curtain.
  const navigate = useCallback(async (href: string, look?: { bg?: string; fg?: string }, exit?: Exit) => {
    if (busy.current) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm) { router.push(href); return; }
    busy.current = true;
    router.prefetch(href);
    const to = look?.bg ? look : lookFor(href);
    if (to?.bg) setLook(to.bg, to.fg);
    document.documentElement.classList.add('page-out');
    const run = exit ?? exitRef.current;
    exitRef.current = null;
    await Promise.all([run ? run() : null, new Promise(r => setTimeout(r, 650))]);
    router.push(href);
    scrollTo(0, 0);
    lenis.current?.scrollTo(0, { immediate: true });
  }, [router]);

  const toggleSound = () => {
    const on = !sound;
    setSoundState(on);
    setSound(on);
    try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch {}
  };

  return (
    <C.Provider value={{ navigate, setExit, mode, setMode, sound, toggleSound, lenis: () => lenis.current }}>
      <Chrome />
      {children}
      {pathname !== '/' && (
        <footer className="site-foot">
          <span>© 2026 Krishna Singh</span>
          <span>Surat, India</span>
          <CopyEmail />
        </footer>
      )}
    </C.Provider>
  );
}
