// Season finale celebration: a one-time "Sole Survivor" reveal with confetti, plus a
// permanent banner (with a Replay button) on the Standings tab.
// Driven entirely by `data.finale` in pool.json — nothing renders if that is absent.
(function () {
  'use strict';

  const SEEN_KEY = 'sft.seenFinale';
  const COLORS = ['#ffd15c', '#ff8a3d', '#ff5e3a', '#7fdfff', '#3fe39b', '#9d7bff', '#f3e8d4'];
  const PAYOUT_SLOTS = ['$80', '$30', '$10'];   // same slots as the standings table
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function get(k) { try { return localStorage.getItem(k); } catch { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ---------- confetti ----------
  function startConfetti(canvas) {
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return function () {};
    let w = 0, h = 0, raf = 0, stopped = false;
    const parts = [];
    const t0 = performance.now();
    let last = t0, acc = 0, burst2 = false;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function spawn(x, y, vx, vy) {
      parts.push({
        x, y, vx, vy,
        s: 6 + Math.random() * 7,
        r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 10,
        ph: Math.random() * 6.28,
        c: COLORS[(Math.random() * COLORS.length) | 0],
        round: Math.random() < 0.22,
      });
    }
    function cannons(count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * 0.55 + 0.25;              // launch angle, radians from the wall
        const sp = 650 + Math.random() * 650;
        spawn(w * 0.04, h + 6, Math.cos(a) * sp, -Math.sin(a) * sp * 1.15);
        spawn(w * 0.96, h + 6, -Math.cos(a) * sp, -Math.sin(a) * sp * 1.15);
      }
    }
    resize();
    window.addEventListener('resize', resize);
    cannons(Math.min(70, Math.max(34, Math.round(w / 12))));

    function frame(now) {
      if (stopped) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const elapsed = now - t0;

      if (elapsed < 4200) {                                  // gentle rain from above
        acc += dt * Math.max(24, w / 14);
        while (acc >= 1) { acc -= 1; spawn(Math.random() * w, -12, (Math.random() - 0.5) * 90, 90 + Math.random() * 160); }
      }
      if (!burst2 && elapsed > 1500) { burst2 = true; cannons(28); }

      ctx.clearRect(0, 0, w, h);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.vx *= Math.pow(0.4, dt);
        p.vy = Math.min(p.vy + 900 * dt, 360);               // terminal velocity = flutter
        p.x += (p.vx + Math.sin(p.ph) * 38) * dt;
        p.y += p.vy * dt;
        p.r += p.vr * dt; p.ph += dt * 4;
        if (p.y > h + 24) { parts.splice(i, 1); continue; }
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.s * 0.32, 0, 6.283); ctx.fill(); }
        else { ctx.scale(1, Math.cos(p.ph)); ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); }
        ctx.restore();
      }
      if (elapsed > 4200 && parts.length === 0) { stop(); return; }
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      stopped = true; cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, w, h);
    }
    raf = requestAnimationFrame(frame);
    return stop;
  }

  // ---------- page ----------
  const FLAME =
    '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M10 1c.6 3-1.8 4.6-1.8 7.2 0 1.4.9 2.4 2 2.6-.3-1.1.2-2.3 1-3 .2 1.4 1.1 2 1.9 3 ' +
    '1.4 1.7 1 4.4-1 5.6 3.2-.4 5.4-2.9 5.4-6C17.5 8 13 5.5 12.6 1c-.7 1-1.9 1.7-2.6 0z"/></svg>';

  window.initCelebration = function (data) {
    const f = data && data.finale;
    const overlay = document.getElementById('celebration');
    const banner = document.getElementById('champion-banner');
    if (!f || !f.winner || !overlay) return;

    const players = data.players || [];
    const totals = Standings.totalsByName(data);
    const sorted = players.slice().sort((a, b) =>
      (totals[b.name] || 0) - (totals[a.name] || 0) || a.name.localeCompare(b.name));
    const ranks = Standings.rankByTotal(players.map(p => ({ key: p.id, total: totals[p.name] || 0 })));
    const champ = sorted[0];
    if (!champ) return;
    const winnerPickers = players.filter(p => Standings.roster(p).includes(f.winner)).map(p => p.name);
    const castaway = (data.castaways || []).find(c => c.name === f.winner);
    const tribeColor = castaway && data.tribes ? data.tribes[castaway.tribe] : null;

    document.body.classList.add('season-over');
    const sub = document.querySelector('.subtitle');
    if (sub) sub.textContent = `Final Results · ${players.length} Players · Sole Survivor: ${f.winner}`;

    // Podium rows (top three, labelled with the standings' own rank labels)
    const podium = sorted.slice(0, 3).map((p, i) => {
      const info = ranks[p.id] || { rank: i + 1, rankLabel: String(i + 1) };
      return `<li class="cel-pod cel-pod-${Math.min(info.rank, 3)}${i === 0 ? ' is-champ' : ''}">
        <span class="cel-pod-rank">${esc(info.rankLabel)}</span>
        <span class="cel-pod-name">${esc(p.name)}</span>
        <span class="cel-pod-pts">${totals[p.name] || 0} pts</span>
        <span class="cel-pod-pay">${PAYOUT_SLOTS[i]}</span></li>`;
    }).join('');

    overlay.innerHTML = `
      <canvas id="cel-confetti" aria-hidden="true"></canvas>
      <div class="cel-scroll"><div class="cel-card">
        <p class="cel-kicker cel-rise" style="--d:.15s">The tribe has spoken</p>
        <div class="cel-flames cel-rise" style="--d:.25s" aria-hidden="true">${FLAME}${FLAME}${FLAME}</div>
        <p class="cel-label cel-rise" style="--d:.45s">Sole Survivor</p>
        <h2 class="cel-winner cel-rise" id="cel-title" style="--d:.6s${tribeColor ? `;--tribe:${esc(tribeColor)}` : ''}">${esc(f.winner)}</h2>
        ${winnerPickers.length ? `<p class="cel-pickers cel-rise" style="--d:1s">Called it: <b>${winnerPickers.map(esc).join(', ')}</b></p>` : ''}
        <div class="cel-rule cel-rise" style="--d:1.2s" aria-hidden="true"></div>
        <p class="cel-label cel-rise" style="--d:1.35s">Pool champion</p>
        <p class="cel-champ cel-rise" style="--d:1.5s">${esc(champ.name)}</p>
        <ol class="cel-podium cel-rise" style="--d:1.75s">${podium}</ol>
        <button type="button" class="cel-close cel-rise" style="--d:2s" id="cel-close">See the final standings</button>
      </div></div>`;

    if (banner) {
      banner.innerHTML = `
        <div class="cb-flame" aria-hidden="true">${FLAME}</div>
        <div class="cb-text">
          <span class="cb-label">Season 51 final</span>
          <strong>Sole Survivor: ${esc(f.winner)}</strong>
          <span class="cb-sub">Pool champion: <b>${esc(champ.name)}</b> <span class="cb-pts">· ${totals[champ.name] || 0} pts</span></span>
        </div>
        <button type="button" class="cb-replay" id="cb-replay">Replay</button>`;
      banner.hidden = false;
    }

    const closeBtn = document.getElementById('cel-close');
    const canvas = document.getElementById('cel-confetti');
    let stopConfetti = null, returnFocus = null;

    function close() {
      overlay.hidden = true;
      overlay.classList.remove('is-open');
      document.body.classList.remove('cel-lock');
      if (stopConfetti) { stopConfetti(); stopConfetti = null; }
      document.removeEventListener('keydown', onKey);
      if (returnFocus && returnFocus.focus) returnFocus.focus();
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') { e.preventDefault(); closeBtn.focus(); }   // one focusable control
    }
    function open() {
      returnFocus = document.activeElement;
      overlay.hidden = false;
      overlay.classList.remove('is-open'); void overlay.offsetWidth;          // restart the animations
      overlay.classList.add('is-open');
      overlay.scrollTop = 0;
      document.body.classList.add('cel-lock');
      document.addEventListener('keydown', onKey);
      closeBtn.focus({ preventScroll: true });
      if (!reduced) stopConfetti = startConfetti(canvas);
      set(SEEN_KEY, f.winner);
    }

    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', e => { if (e.target === overlay || e.target.classList.contains('cel-scroll')) close(); });
    const replay = document.getElementById('cb-replay');
    if (replay) replay.addEventListener('click', open);

    // First visit on this device → play it once (not for reduced-motion; they still get the banner + Replay).
    if (!reduced && get(SEEN_KEY) !== f.winner) setTimeout(open, 450);
  };
})();
