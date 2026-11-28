'use client';

import { useEffect } from 'react';
import { setLook } from './Providers';
import { CopyEmail } from './Motion';
import { LOOK_ABOUT } from '@/lib/projects';

const SERVICES: [string, string][] = [
  ['Editing', 'Premiere Pro, DaVinci Resolve, After Effects'],
  ['Photography', 'Product, model, fashion'],
  ['Development', 'Full-stack: Next.js, React, Node, three.js'],
  ['3D', 'Blender'],
  ['Automation', 'Python, n8n, AI scripting'],
  ['Brand', 'Identity, logo motion'],
];

export default function About() {
  useEffect(() => { setLook(LOOK_ABOUT.bg, LOOK_ABOUT.fg); }, []);

  return (
    <article className="about">
      <p className="about-lead">
        I edit film, photograph product and fashion, and build websites end to end. Most of my work sits where those
        three meet: a shoot that becomes an edit that becomes a site, with the slow parts automated.
      </p>
      <dl className="about-list">
        {SERVICES.map(([k, v], i) => (
          <div key={k} style={{ '--k': i } as React.CSSProperties}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      <p className="about-contact">
        <span>Contact</span>
        <CopyEmail />
        <span>Surat, India</span>
      </p>
    </article>
  );
}
