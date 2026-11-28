// Visual QA recorder. Plays the whole site like a visitor, records a video, and logs what a video
// alone can't show: layout shifts, dropped frames, sideways overflow, clipped text and errors.
// Run through the Playwright MCP: navigate the page to about:blank#<size>, then run this file.
// size: phone | tablet | desktop. Output: .playwright-mcp/rec/<size>/ (video.webm + report.json).
async (page) => {
  const SIZES = {
    phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    tablet: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    desktop: { viewport: { width: 1440, height: 900 } },
  };
  const size = (new URL(page.url()).hash.slice(1) || 'desktop');
  const opts = SIZES[size];
  const BASE = 'http://localhost:4870';
  const dir = `/Users/krishna/Desktop/My-fortpolio/.playwright-mcp/rec/${size}/`;
  const touch = !!opts.hasTouch;

  const ctx = await page.context().browser().newContext({ ...opts, recordVideo: { dir, size: opts.viewport } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE }).catch(() => {});
  const p = await ctx.newPage();
  const t0 = Date.now();
  const log = { size, steps: [], errors: [], checks: [] };
  const at = () => +((Date.now() - t0) / 1000).toFixed(2);
  const step = name => log.steps.push([at(), name]);
  p.on('pageerror', e => log.errors.push([at(), String(e).slice(0, 200)]));
  p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) log.errors.push([at(), m.text().slice(0, 200)]); });

  // in-page probes: layout shifts and long frames, stamped with page time
  await p.addInitScript(() => {
    const q = (window.__qa = { shifts: [], slow: [], frames: 0 });
    try {
      new PerformanceObserver(l => {
        for (const e of l.getEntries()) if (!e.hadRecentInput && e.value > 0.001)
          q.shifts.push([+(e.startTime / 1000).toFixed(2), +e.value.toFixed(4), (e.sources || []).map(s => s.node && (s.node.className || s.node.nodeName)).filter(Boolean).slice(0, 3).join(' | ')]);
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {}
    let last = 0;
    const f = t => { if (last && t - last > 50) q.slow.push([+(t / 1000).toFixed(2), Math.round(t - last)]); last = t; q.frames++; requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });

  // static checks wherever the page has settled
  const check = async label => {
    const r = await p.evaluate(() => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`page wider than screen: ${document.documentElement.scrollWidth}px`);
      const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
      for (const el of document.querySelectorAll('h1, h2, p, a, span, li, dd, dt, button')) {
        if (!vis(el) || el.children.length > 3) continue;
        const cs = getComputedStyle(el);
        if (cs.overflow !== 'visible' && el.scrollWidth > el.clientWidth + 2 && cs.textOverflow !== 'ellipsis' && !el.closest('.roll-c, .ch, .arrow, .copy-mail, .sr-only'))
          out.push(`text clipped: <${el.tagName.toLowerCase()} class="${el.className}"> "${el.textContent.trim().slice(0, 30)}"`);
        const r = el.getBoundingClientRect();
        if (el.textContent.trim() && (r.right > innerWidth + 1 || r.left < -1) && cs.position !== 'fixed' && !el.closest('.col, .names, .case-fig, .roll-c, .sr-only'))
          out.push(`off screen: <${el.tagName.toLowerCase()} class="${el.className}"> "${el.textContent.trim().slice(0, 30)}" x=${Math.round(r.left)}..${Math.round(r.right)}`);
      }
      return [...new Set(out)].slice(0, 12);
    });
    if (r.length) log.checks.push([at(), label, r]);
  };
  const flush = async label => {
    const q = await p.evaluate(() => { const q = window.__qa; const o = { shifts: q.shifts, slow: q.slow, frames: q.frames }; q.shifts = []; q.slow = []; q.frames = 0; return o; }).catch(() => null);
    if (q) log.checks.push([at(), `${label}: ${q.frames} frames, ${q.slow.length} slow`, { shifts: q.shifts.slice(0, 8), slow: q.slow.slice(0, 12) }]);
  };

  // input helpers: wheel on desktop, real touch swipes on phone/tablet
  const cdp = touch ? await ctx.newCDPSession(p) : null;
  const W = opts.viewport.width, H = opts.viewport.height;
  const swipe = async (dy, ms = 260) => {
    const x = W * 0.62, y0 = H * 0.62, n = 10;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
    for (let i = 1; i <= n; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - dy * i / n }] }); await p.waitForTimeout(ms / n); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const scrollBy = async dy => touch ? swipe(dy, 300) : p.mouse.wheel(0, dy);
  const tap = async (loc) => { const b = await loc.boundingBox(); if (!b) return false; if (touch) await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); else { await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 }); await p.waitForTimeout(250); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); } return true; };
  // read a whole page top to bottom at reading speed
  const readDown = async label => {
    step(`${label}: read top to bottom`);
    for (let i = 0; i < 60; i++) {
      const done = await p.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 4);
      if (done) break;
      await scrollBy(touch ? H * 0.55 : 240);
      await p.waitForTimeout(touch ? 450 : 260);
      if (i % 4 === 3) await check(`${label} while scrolling`);
    }
    await p.waitForTimeout(800);
    await check(`${label} bottom`);
    await flush(label);
  };

  // ---------- the journey ----------
  step('home: first visit with preloader');
  await p.goto(BASE + '/');
  await p.waitForTimeout(5200);
  await check('home settled'); await flush('home intro');

  step('home: step through every project');
  if (!touch) await p.mouse.move(W / 2, H / 2);
  for (let i = 0; i < 9; i++) { if (touch) await swipe(90, 220); else await p.mouse.wheel(0, 120); await p.waitForTimeout(900); }
  await check('home after stepping'); await flush('home stepping');

  step('home: fast flick');
  if (touch) await swipe(-300, 120); else for (let i = 0; i < 30; i++) { await p.mouse.wheel(0, -(120 - i * 3)); await p.waitForTimeout(16); }
  await p.waitForTimeout(1500);
  await flush('home flick');

  step('open focused project');
  await tap(p.locator('.col li.on'));
  await p.waitForTimeout(2600);
  await check('case arrived'); await flush('open transition');

  await readDown('case');

  step('next project: hover and open');
  const nx = p.locator('.next');
  if (!touch) { const b = await nx.boundingBox(); if (b) { await p.mouse.move(b.x + 400, b.y + b.height / 2, { steps: 8 }); await p.waitForTimeout(1200); } }
  await tap(p.locator('.next-title'));
  await p.waitForTimeout(2600);
  await check('next case arrived'); await flush('next transition');
  await readDown('next case');

  step('nav: About');
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(600);
  await tap(p.locator('.top-nav a').nth(2));
  await p.waitForTimeout(2200);
  await readDown('about');

  step('nav: Lab');
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(600);
  await tap(p.locator('.top-nav a').nth(1));
  await p.waitForTimeout(2200);
  if (!touch) for (const k of [0, 1, 2]) { const b = await p.locator('.lab-list a').nth(k).boundingBox(); if (b) { await p.mouse.move(b.x + 200, b.y + b.height / 2, { steps: 6 }); await p.waitForTimeout(700); } }
  await readDown('lab');

  step('lab: open experiment');
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(600);
  await tap(p.locator('.lab-list a').first());
  await p.waitForTimeout(3000);
  await check('lab piece'); await flush('lab open');

  step('nav: back to Work');
  await tap(p.locator('.top-nav a').nth(0));
  await p.waitForTimeout(2600);
  await check('home again'); await flush('return home');

  step('contact: copy email');
  await tap(p.locator('.top-contact'));
  await p.waitForTimeout(1200);
  step('end');

  const video = p.video();
  await ctx.close();
  const path = video ? await video.path() : null;
  log.video = path;
  return log;
}
