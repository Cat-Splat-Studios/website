/* ==========================================================================
   The home page hero. Loaded only by /, after playground/wfc.js.

   What draws behind the headline is not an animation of a generator. It is the
   same wave function collapse solver the Playground lets you drive, filling a
   grid the size of the hero with the circuit tileset. Once the board is
   solved, sparks run along the traces it produced, turning wherever a tile
   lets them and dying at dead ends. Move a pointer across it and more start
   where you are.

   Decoration, not content: with this file blocked the hero is a headline on a
   warm gradient and loses nothing a visitor needs. It does no work while the
   hero is off screen or the tab is hidden, and with reduced motion it paints
   one finished board and stops.
   ========================================================================== */

(() => {
  "use strict";

  const host = document.querySelector("[data-hero-field]");
  const W = window.csWFC;
  if (!host || !W) return;

  const hero = host.closest("section") || host.parentElement;
  const hud = document.querySelector("[data-hero-hud]");
  const stat = document.querySelector("[data-hero-stat]");
  const reseed = document.querySelector("[data-hero-reseed]");

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  host.appendChild(canvas);

  // The solved board is drawn once per tile onto this and then blitted, so a
  // frame costs one drawImage plus the sparks rather than a thousand strokes.
  const board = document.createElement("canvas");
  const bctx = board.getContext("2d");

  const INK = {
    trace: "255,106,42",
    hot: "255,174,58",
    cool: "134,180,255",
  };

  const WORDS = ["ember", "gleam", "juggle", "splat", "vader", "sentinel", "lantern", "cinder", "hollow", "gale"];

  const DX = W.DX;
  const DY = W.DY;
  const OPP = W.OPP;

  // The Playground's sixteen connection tiles, weighted for a backdrop rather
  // than for a demo: more bare board, longer straight runs, fewer junctions.
  // Adjacency still falls out of the sockets, so this is a different set of
  // weights handed to the same solver and nothing more.
  const tiles = W.connectionTiles((degree, n) => {
    if (degree === 0) return 1.7;
    if (degree === 1) return 0.16;
    if (degree === 2) return n === 5 || n === 10 ? 4.6 : 1.15;
    return degree === 3 ? 0.42 : 0.14;
  });

  let width = 0;
  let height = 0;
  let dpr = 1;
  let size = 40;
  let cols = 0;
  let rows = 0;
  let solver = null;
  let drawn = null; // tile index painted per cell, -1 for none
  let flash = null; // fades from 1 as a freshly decided cell settles
  let sparks = [];
  let seed = "";
  let solved = false;
  let stepsPerFrame = 8;
  let raf = 0;
  let running = false;
  let onScreen = false;
  let lastSpawn = 0;

  const newSeed = () => WORDS[(Math.random() * WORDS.length) | 0] + "-" + ((Math.random() * 900 + 100) | 0);

  const setStat = (text) => {
    if (stat) stat.textContent = text;
  };

  /* ------------------------------------------------------------------------
     Board
     ---------------------------------------------------------------------- */

  function drawTile(t, x, y) {
    const px = x * size;
    const py = y * size;
    const cx = px + size / 2;
    const cy = py + size / 2;

    bctx.clearRect(px, py, size, size);

    // A faint registration dot in every cell, so the unsolved part of the grid
    // reads as a sheet waiting to be filled rather than as nothing.
    if (t <= 0) {
      bctx.fillStyle = "rgba(" + INK.cool + ",0.10)";
      bctx.fillRect(cx - 1, cy - 1, 2, 2);
      return;
    }

    const tile = tiles[t];
    const hot = tile.degree >= 3;
    const ink = hot ? INK.hot : INK.trace;

    const path = () => {
      bctx.beginPath();
      for (let d = 0; d < 4; d++) {
        if (!((t >> d) & 1)) continue;
        bctx.moveTo(cx, cy);
        bctx.lineTo(cx + DX[d] * (size / 2), cy + DY[d] * (size / 2));
      }
    };

    bctx.lineCap = "butt";
    // Two strokes, wide and faint under narrow and bright, stand in for a
    // glow. A real blur would bleed into neighbouring cells and could not be
    // cleaned up when a single tile is redrawn.
    path();
    bctx.strokeStyle = "rgba(" + ink + ",0.10)";
    bctx.lineWidth = Math.max(5, size * 0.2);
    bctx.stroke();
    path();
    bctx.strokeStyle = "rgba(" + ink + (hot ? ",0.75)" : ",0.55)");
    bctx.lineWidth = Math.max(1.25, size * 0.045);
    bctx.stroke();

    // Junctions and terminals get a node. Straights and corners do not.
    if (tile.degree !== 2) {
      bctx.fillStyle = "rgba(" + (hot ? INK.hot : INK.cool) + (hot ? ",0.9)" : ",0.7)");
      bctx.beginPath();
      bctx.arc(cx, cy, Math.max(1.6, size * 0.07), 0, Math.PI * 2);
      bctx.fill();
    }
  }

  function syncBoard() {
    for (let i = 0; i < drawn.length; i++) {
      const t = solver.tileAt(i);
      if (t === drawn[i]) continue;
      drawn[i] = t;
      if (t >= 0) flash[i] = 1;
      drawTile(t, i % cols, (i / cols) | 0);
    }
  }

  function build() {
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;

    width = rect.width;
    height = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = width < 640 ? 30 : width < 1100 ? 36 : 42;
    cols = Math.ceil(width / size);
    rows = Math.ceil(height / size);

    for (const c of [canvas, board]) {
      c.width = Math.round(cols * size * dpr);
      c.height = Math.round(rows * size * dpr);
    }
    canvas.style.width = cols * size + "px";
    canvas.style.height = rows * size + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    start(seed || newSeed());
    return true;
  }

  function start(nextSeed) {
    seed = nextSeed;
    // Every combination of four open or closed edges is a tile in this set, so
    // no neighbourhood can be left without an option and the solver never has
    // to back up. Turning backtracking off skips a snapshot per decision.
    solver = new W.WFC({ cols, rows, tiles, seed, allowBacktrack: false });
    drawn = new Int16Array(cols * rows).fill(-2);
    flash = new Float32Array(cols * rows);
    sparks = [];
    solved = false;
    stepsPerFrame = Math.max(2, Math.ceil((cols * rows) / 170));

    bctx.clearRect(0, 0, cols * size, rows * size);
    for (let i = 0; i < drawn.length; i++) {
      drawn[i] = -1;
      drawTile(-1, i % cols, (i / cols) | 0);
    }

    if (reduceMotion) {
      solver.run();
      syncBoard();
      flash.fill(0);
      solved = true;
      paint();
      setStat("seed " + seed + " · " + (cols * rows).toLocaleString("en") + " tiles");
    }
  }

  /* ------------------------------------------------------------------------
     Sparks
     ---------------------------------------------------------------------- */

  function openings(cell, except) {
    const t = drawn[cell];
    const out = [];
    if (t <= 0) return out;
    for (let d = 0; d < 4; d++) {
      if (d !== except && (t >> d) & 1) out.push(d);
    }
    return out;
  }

  function spawn(cell, bright) {
    const exits = openings(cell, -1);
    if (!exits.length) return false;
    sparks.push({
      cell,
      dir: exits[(Math.random() * exits.length) | 0],
      t: 0,
      speed: (bright ? 7 : 3.5) + Math.random() * 3,
      life: 1,
      dying: false,
      bright,
      trail: [],
    });
    return true;
  }

  function ambientTarget() {
    return Math.min(46, Math.round((cols * rows) / 34));
  }

  function stepSparks(dt) {
    let ambient = 0;

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      if (!s.bright) ambient++;

      if (s.dying) {
        s.life -= dt * 2.4;
        s.trail.shift();
        if (s.life <= 0 || !s.trail.length) sparks.splice(i, 1);
        continue;
      }

      s.t += s.speed * dt;

      while (s.t >= 1 && !s.dying) {
        s.t -= 1;
        const x = (s.cell % cols) + DX[s.dir];
        const y = ((s.cell / cols) | 0) + DY[s.dir];
        if (x < 0 || y < 0 || x >= cols || y >= rows) {
          s.dying = true;
          break;
        }
        s.cell = y * cols + x;
        const exits = openings(s.cell, OPP[s.dir]);
        if (!exits.length) {
          s.dying = true;
          s.t = 0;
          break;
        }
        s.dir = exits[(Math.random() * exits.length) | 0];
      }

      const cx = ((s.cell % cols) + 0.5) * size;
      const cy = (((s.cell / cols) | 0) + 0.5) * size;
      const t = s.dying ? 0 : s.t;
      s.trail.push(cx + DX[s.dir] * t * size, cy + DY[s.dir] * t * size);
      const max = s.bright ? 44 : 30;
      if (s.trail.length > max) s.trail.splice(0, s.trail.length - max);
    }

    for (let n = ambientTarget() - ambient, tries = 0; n > 0 && tries < 12; tries++) {
      if (spawn((Math.random() * cols * rows) | 0, false)) n--;
    }
  }

  function drawSparks() {
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    for (const s of sparks) {
      const p = s.trail;
      const n = p.length / 2;
      if (n < 2) continue;
      const ink = s.bright ? INK.hot : INK.trace;

      // The tail is drawn as a few segments of rising alpha and width, which
      // is as good as a gradient along the path and a great deal cheaper.
      const bands = 5;
      for (let b = 0; b < bands; b++) {
        const from = Math.floor((b / bands) * (n - 1));
        const to = Math.max(from + 1, Math.floor(((b + 1) / bands) * (n - 1)));
        const k = (b + 1) / bands;
        ctx.beginPath();
        ctx.moveTo(p[from * 2], p[from * 2 + 1]);
        for (let j = from + 1; j <= to; j++) ctx.lineTo(p[j * 2], p[j * 2 + 1]);
        ctx.strokeStyle = "rgba(" + ink + "," + (k * k * 0.85 * s.life).toFixed(3) + ")";
        ctx.lineWidth = 1 + k * (s.bright ? 2.2 : 1.4);
        ctx.stroke();
      }

      const hx = p[p.length - 2];
      const hy = p[p.length - 1];
      const r = s.bright ? 7 : 5;
      const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, r);
      glow.addColorStop(0, "rgba(255,236,200," + (0.95 * s.life).toFixed(3) + ")");
      glow.addColorStop(0.35, "rgba(" + INK.hot + "," + (0.55 * s.life).toFixed(3) + ")");
      glow.addColorStop(1, "rgba(" + INK.trace + ",0)");
      ctx.fillStyle = glow;
      ctx.fillRect(hx - r, hy - r, r * 2, r * 2);
    }

    ctx.globalCompositeOperation = "source-over";
  }

  /* ------------------------------------------------------------------------
     Frame
     ---------------------------------------------------------------------- */

  function paint() {
    ctx.clearRect(0, 0, cols * size, rows * size);
    ctx.drawImage(board, 0, 0, cols * size, rows * size);

    // The cells decided this instant, lit and fading: the wave front.
    for (let i = 0; i < flash.length; i++) {
      const f = flash[i];
      if (f < 0.03) continue;
      ctx.fillStyle = "rgba(" + INK.hot + "," + (f * 0.14).toFixed(3) + ")";
      ctx.fillRect((i % cols) * size, ((i / cols) | 0) * size, size, size);
      flash[i] = f * 0.9;
    }
  }

  let last = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;

    if (!solved) {
      for (let i = 0; i < stepsPerFrame && solver.status === "running"; i++) solver.step();
      syncBoard();
      if (solver.status !== "running") {
        solved = true;
        setStat("seed " + seed + " · " + (cols * rows).toLocaleString("en") + " tiles");
      } else {
        setStat("seed " + seed + " · solving " + solver.collapsedCount + " / " + cols * rows);
      }
    } else {
      stepSparks(dt);
    }

    paint();
    if (solved) drawSparks();
    raf = requestAnimationFrame(frame);
  }

  const play = () => {
    if (running || reduceMotion) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const pause = () => {
    running = false;
    cancelAnimationFrame(raf);
  };

  /* ------------------------------------------------------------------------
     Wiring
     ---------------------------------------------------------------------- */

  if (!build()) return;
  if (hud) hud.hidden = false;

  new IntersectionObserver(
    ([entry]) => {
      onScreen = entry.isIntersecting;
      onScreen && !document.hidden ? play() : pause();
    },
    { threshold: 0 }
  ).observe(host);

  document.addEventListener("visibilitychange", () => {
    document.hidden || !onScreen ? pause() : play();
  });

  // Rebuild only when the grid would actually change. A phone's address bar
  // sliding away resizes the hero by a few pixels on every scroll.
  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const rect = host.getBoundingClientRect();
      const nextSize = rect.width < 640 ? 30 : rect.width < 1100 ? 36 : 42;
      if (Math.ceil(rect.width / nextSize) === cols && Math.ceil(rect.height / nextSize) === rows) return;
      build();
    }, 200);
  };

  if (typeof ResizeObserver === "function") new ResizeObserver(onResize).observe(host);
  else window.addEventListener("resize", onResize);

  if (reseed) {
    reseed.addEventListener("click", () => {
      start(newSeed());
      if (!reduceMotion && onScreen) play();
    });
  }

  // A pointer crossing the board strikes sparks where it is. The canvas sits
  // under the text and takes no pointer events itself, so listen on the hero.
  if (!reduceMotion && window.matchMedia("(hover: hover)").matches) {
    hero.addEventListener("pointermove", (e) => {
      if (!solved || e.timeStamp - lastSpawn < 45 || sparks.length > 110) return;
      const rect = canvas.getBoundingClientRect();
      const x = Math.floor((e.clientX - rect.left) / size);
      const y = Math.floor((e.clientY - rect.top) / size);
      if (x < 0 || y < 0 || x >= cols || y >= rows) return;
      if (spawn(y * cols + x, true)) lastSpawn = e.timeStamp;
    });
  }
})();
