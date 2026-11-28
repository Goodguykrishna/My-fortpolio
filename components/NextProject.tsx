'use client';

import { useEffect, useRef } from 'react';
import type { Project } from '@/lib/projects';
import { createBleed } from '@/lib/bleed';
import { dissolve, handoff } from '@/lib/dissolve';
import { useSite } from './Providers';

// A still for the preview: videos use their poster frame, live pieces their captured still.
const still = (p: Project) => p.cover.type === 'img' ? p.cover.src
  : p.cover.type === 'video' && p.cover.src.startsWith('/media/clips/') ? p.cover.src.replace(/\.mp4$/, '.jpg')
  : p.cover.type === 'live' ? p.cover.poster ?? null : null;

// The last row of a project: hovering bleeds the next project's picture in from its centre,
// clicking burns it away while the title rises into place as the next page's title.
export default function NextProject({ next, label, leave }: { next: Project; label: string; leave: () => Promise<void> }) {
  const { navigate } = useSite();
  const cv = useRef<HTMLCanvasElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const titleEl = useRef<HTMLSpanElement>(null);
  const peek = useRef<HTMLSpanElement>(null);
  const api = useRef<{ enter: () => void; leave: () => void } | null>(null);
  const src = still(next);

  useEffect(() => {
    const c = cv.current, im = img.current, box = peek.current;
    if (!c || !im || !box) return;
    const bleed = createBleed(c);
    let raf = 0, on = false;
    const loop = () => {
      const r = box.getBoundingClientRect();
      bleed?.frame({ x: r.left, y: r.top, w: r.width, h: r.height });
      if (on) raf = requestAnimationFrame(loop);
    };
    api.current = {
      enter() {
        on = true; box.classList.add('on'); box.classList.remove('lit');
        if (!bleed) { box.classList.add('lit'); return; }
        bleed.start(im, () => box.classList.add('lit'), 650);
        cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      },
      leave() { on = false; cancelAnimationFrame(raf); bleed?.stop(); box.classList.remove('on', 'lit'); },
    };
    const onResize = () => bleed?.resize();
    addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', onResize); };
  }, [next.slug]);

  const go = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(`/work/${next.slug}/`, { bg: next.bg, fg: next.fg }, async () => {
      const t = titleEl.current, box = peek.current;
      if (t) { handoff.rect = t.getBoundingClientRect(); handoff.size = parseFloat(getComputedStyle(t).fontSize); }
      if (box && src && box.classList.contains('on')) {
        box.classList.add('lit');
        dissolve(src, box.getBoundingClientRect(), 1150, () => box.classList.add('gone'));
      }
      await leave();
    });
  };

  return (
    <a
      className="next"
      href={`/work/${next.slug}/`}
      onClick={go}
      onPointerEnter={() => api.current?.enter()}
      onPointerLeave={() => api.current?.leave()}
      onFocus={() => api.current?.enter()}
      onBlur={() => api.current?.leave()}
    >
      <span className="next-label">{label}</span>
      <span className="next-title" ref={titleEl}>{next.title}</span>
      <span className="next-meta">{next.tags}</span>
      <span className="next-peek" ref={peek} aria-hidden="true">
        {src && <img ref={img} src={src} alt="" draggable={false} />}
        <canvas className="bleed" ref={cv} />
      </span>
    </a>
  );
}
