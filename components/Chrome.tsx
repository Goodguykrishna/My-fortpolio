'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useSite } from './Providers';
import { CopyEmail, Roll } from './Motion';

const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });

// what stays on screen across every page: wordmark, nav, clock, grid toggle, sound
export default function Chrome() {
  const { navigate, mode, setMode, sound, toggleSound } = useSite();
  const path = usePathname() ?? '/';
  const home = path === '/';
  const [time, setTime] = useState('');

  // transparent nav slides away while reading down a page, returns on the way back up
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = scrollY;
    const onScroll = () => {
      const y = scrollY;
      if (Math.abs(y - last) > 6) { setHidden(y > last && y > 120); last = y; }
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => { setHidden(false); }, [path]);

  useEffect(() => {
    const tick = () => setTime(fmt.format(new Date()));
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, []);

  const go = (href: string) => (e: React.MouseEvent) => { e.preventDefault(); if (href !== path) navigate(href); };

  return (
    <>
      {home && (
        <a href="/" onClick={go('/')} className="mark" aria-label="Krishna Singh — home">
          <span className="mark-in">Krishna Singh<sup>®</sup></span>
        </a>
      )}

      <header className={`top${home ? '' : ' inner'}${hidden ? ' away' : ''}`}>
        {!home && <a href="/" onClick={go('/')} className="top-name roll-host"><Roll text="Krishna Singh®" /></a>}
        <nav className="top-nav" aria-label="Site">
          <a className="roll-host" href="/" onClick={go('/')} aria-current={home ? 'page' : undefined}><Roll text="Work" /></a>,{' '}
          <a className="roll-host" href="/lab/" onClick={go('/lab/')} aria-current={path.startsWith('/lab') ? 'page' : undefined}><Roll text="Lab" /></a>,{' '}
          <a className="roll-host" href="/about/" onClick={go('/about/')} aria-current={path.startsWith('/about') ? 'page' : undefined}><Roll text="About" /></a>
        </nav>
        <span className="top-time">IST {time || '--:--'}</span>
        <CopyEmail className="top-contact">Contact</CopyEmail>
        {home && (
          <div className="top-blurb">
            <p>Video editor, photographer and full-stack developer in Surat, India. I work with brands on edits,
              product and fashion photography and the web, and build the automation behind them.</p>
            <p><span>Contact</span><br /><CopyEmail /></p>
          </div>
        )}
      </header>

      {/* the fixed footer belongs to the home screen; other pages end with their own footer */}
      {home && <footer className="foot">
        {(
          <div className="grid-toggle" role="group" aria-label="Layout">
            <button aria-pressed={mode === 'vertical'} onClick={() => setMode('vertical')}>Vertical</button>,{' '}
            <button aria-pressed={mode === 'horizontal'} onClick={() => setMode('horizontal')}>Horizontal</button> Grid
          </div>
        )}
        <div className="foot-right">
          {/* the ticks only play on the home column, so the switch only lives there */}
          {home && (
            <button className={`sound${sound ? ' on' : ''}`} aria-pressed={sound} onClick={toggleSound}>
              <i aria-hidden="true"><b /><b /><b /></i>Sound {sound ? 'on' : 'off'}
            </button>
          )}
          <span className="copy">© 2026 Krishna Singh</span>
        </div>
      </footer>}
    </>
  );
}
