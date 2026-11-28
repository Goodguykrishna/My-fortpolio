'use client';

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { LAB, WORK, PROJECTS, indexOf, ratio } from '@/lib/projects';
import { handoff } from '@/lib/dissolve';
import { setLook, useSite } from './Providers';
import { Arrow, useReveal } from './Motion';
import NextProject from './NextProject';
import Slot from './Slot';

// Info pinned on the left, the work running down the right, then the full case study.
// Entrance order: the title lands first, then the line and details, then the pictures.
export default function CaseStudy({ slug }: { slug: string }) {
  const { lenis, setExit } = useSite();
  const p = PROJECTS[indexOf(slug)];
  const group = p.lab ? LAB : WORK;
  const i = group.indexOf(p);
  const next = group[(i + 1) % group.length];
  const root = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setLook(p.bg, p.fg);
    if (!p.lab) try { sessionStorage.setItem('focus', String(i)); } catch {}
  }, [p, i]);

  // arriving with a handed-off title (from the home list or the previous page's next row): it travels
  // from where you clicked it to where it lives here. Otherwise the letters rise.
  useLayoutEffect(() => {
    const from = handoff.rect, size = handoff.size;
    handoff.rect = null;
    const h = title.current, el = root.current;
    if (!h || !el) return;
    let wait = 750;
    if (from && from.width && size) {
      const to = h.getBoundingClientRect();
      const k = size / parseFloat(getComputedStyle(h).fontSize);
      h.classList.add('flip');
      h.style.transformOrigin = '0 0';
      h.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${k.toFixed(4)})`;
      h.getBoundingClientRect();
      requestAnimationFrame(() => {
        h.style.transition = 'transform .95s cubic-bezier(.55, 0, .1, 1)';
        h.style.transform = '';
      });
      wait = 850;
    }
    // the rest of the page waits for the title
    const t = setTimeout(() => el.classList.add('go'), wait);
    return () => clearTimeout(t);
  }, [slug]);

  useReveal(root, slug);

  // leaving: each picture swings off a beat apart, starting from the one at the centre of the screen,
  // so the column bends away instead of moving as a flat sheet
  const leave = useCallback(() => {
    const mid = innerHeight / 2;
    root.current?.querySelectorAll<HTMLElement>('.case-fig').forEach(f => {
      const r = f.getBoundingClientRect();
      const off = Math.abs(r.top + r.height / 2 - mid) / innerHeight;
      f.style.setProperty('--d', `${Math.min(0.3, off * 0.28).toFixed(3)}s`);
    });
    return new Promise<void>(r => setTimeout(r, 760));
  }, []);
  useEffect(() => { setExit(leave); return () => setExit(null); }, [setExit, leave, slug]);

  const toStudy = (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.getElementById('study');
    if (!el) return;
    const l = lenis();
    if (l) l.scrollTo(el, { offset: -40, duration: 1.2 }); else el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <article className="case" ref={root}>
      <div className="case-top">
        <aside className="case-info">
          <h1 className="case-title" ref={title}>
            <span className="sr-only">{p.title}</span>
            {p.title.split(' ').map((w, wi, all) => {
              const at = all.slice(0, wi).join(' ').length + (wi ? 1 : 0); // letter index, for the stagger
              return (
                <span key={wi} className="w" aria-hidden="true">
                  {[...w].map((c, k) => <span key={k} className="ch"><span style={{ '--i': at + k } as React.CSSProperties}>{c}</span></span>)}
                </span>
              );
            })}
          </h1>
          <p className="case-line seq" style={{ '--s': 0 } as React.CSSProperties}>{p.line}</p>
          <dl className="case-meta seq" style={{ '--s': 1 } as React.CSSProperties}>
            <div><dt>Field</dt><dd>{p.tags}</dd></div>
            <div><dt>Role</dt><dd>{p.role}</dd></div>
            <div><dt>Year</dt><dd>{p.year}</dd></div>
          </dl>
          <p className="case-links seq" style={{ '--s': 2 } as React.CSSProperties}>
            {p.live && <a className="link" href={p.live} target="_blank" rel="noopener">Visit the site<Arrow /></a>}
            <a className="link" href="#study" onClick={toStudy}>Read the case study<Arrow dir="down" /></a>
          </p>
        </aside>

        <div className="case-media">
          {p.media.map((m, k) => (
            <div key={m.src + k} data-reveal className={`case-fig${ratio(m.ar) < 1 ? ' tall' : ''}`} style={{ '--k': k } as React.CSSProperties}>
              <Slot m={m} alt={`${p.title} — ${k + 1}`} inCase />
            </div>
          ))}
        </div>
      </div>

      <section className="study" id="study" aria-label="Case study">
        <div className="study-row" data-reveal>
          <h2>Challenge</h2>
          <p className="study-lead">{p.study.challenge}</p>
        </div>
        <div className="study-row" data-reveal>
          <h2>Approach</h2>
          <ol className="study-steps">{p.study.approach.map(t => <li key={t}>{t}</li>)}</ol>
        </div>
        <div className="study-row" data-reveal>
          <h2>What I built</h2>
          <ul className="study-built">{p.study.built.map(t => <li key={t}>{t}</li>)}</ul>
        </div>
        <div className="study-row" data-reveal>
          <h2>Outcome</h2>
          <p className="study-lead">{p.study.outcome}</p>
        </div>
      </section>

      <NextProject next={next} label={p.lab ? 'Next experiment' : 'Next project'} leave={leave} />
    </article>
  );
}
