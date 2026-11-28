'use client';

import { useEffect, useRef, useState } from 'react';
import { LAB, LOOK_LAB, pad } from '@/lib/projects';
import { setLook, useSite } from './Providers';
import Slot from './Slot';
import { Roll } from './Motion';

// Experiments that sit off the main column: WebGL pieces and motion tests.
export default function Lab() {
  const { navigate } = useSite();
  const [hover, setHover] = useState<number | null>(null);
  const peek = useRef<HTMLDivElement>(null);

  useEffect(() => { setLook(LOOK_LAB.bg, LOOK_LAB.fg); }, []);

  // the preview glides after the pointer instead of sticking to it
  const want = useRef({ x: 0, y: 0 });
  useEffect(() => {
    let raf = 0;
    const at = { x: want.current.x, y: want.current.y };
    const loop = () => {
      at.x += (want.current.x - at.x) * 0.12;
      at.y += (want.current.y - at.y) * 0.12;
      if (peek.current) peek.current.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  // the preview rides up and down a fixed column between the titles and the tags, so it never covers a title
  const move = (e: React.PointerEvent) => { want.current = { x: innerWidth * 0.36, y: e.clientY - 94 }; };

  return (
    <article className="lab" onPointerMove={move}>
      <header className="lab-head">
        <h1>Lab</h1>
        <p>Experiments: real-time WebGL, shaders and motion tests. Each one runs live.</p>
      </header>
      <ol className="lab-list">
        {LAB.map((p, i) => (
          <li key={p.slug} style={{ '--k': i } as React.CSSProperties}>
            <a
              className="roll-host"
              href={`/work/${p.slug}/`}
              onClick={e => { e.preventDefault(); navigate(`/work/${p.slug}/`, { bg: p.bg, fg: p.fg }); }}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
            >
              <span className="lab-n">{pad(i + 1)}</span>
              <span className="lab-title"><Roll text={p.title} /></span>
              <span className="lab-tags">{p.tags}</span>
              <span className="lab-year">{p.year}</span>
            </a>
          </li>
        ))}
      </ol>
      <div className={`lab-peek${hover !== null ? ' on' : ''}`} ref={peek} aria-hidden="true">
        {hover !== null && <Slot key={hover} m={{ ...LAB[hover].cover, ar: '16/10' }} active={LAB[hover].cover.type !== 'live'} />}
      </div>
    </article>
  );
}
