'use strict';

function createChopGame({ $, tone, collect, begin, showPayout, props, buildings, loaded, exit }) {
  const canvas = $('#yard'), go = $('#chopGo'), again = $('#chopAgain'), banner = $('#chopBanner');
  const controls = { a: 'left', d: 'right', w: 'up', s: 'down',
    arrowleft: 'left', arrowright: 'right', arrowup: 'up', arrowdown: 'down' };
  const swipes = new Map();
  let view, run, demo, mode = 'off', best = 0, previousBest = 0, fromTown, bannerLeft = 0, lostFor = 0;
  let missed;
  try { best = Number(localStorage.getItem('kallie.bestChop')) || 0; } catch {}

  function show(next) {
    mode = next;
    swipes.clear();
    document.activeElement.blur();
    $('#chopIntro').hidden = $('#chopBack').hidden = mode !== 'ready';
    $('#chopRace').hidden = mode !== 'running' && mode !== 'losing';
    $('#chopOverlay').hidden = mode !== 'paused' && mode !== 'lost';
  }
  function announce(text, seconds = 1.7) {
    banner.textContent = text;
    bannerLeft = seconds;
    banner.hidden = false;
  }
  function effect(name, item, info) {
    view.effect(name, item, info, run.state);
    if (name === 'stage') {
      announce(info);
      tone(659);
      tone(988, .1);
    }
    if (info?.points) {
      collect(run.state.score, info.points, false);
      if (run.state.score > best) {
        best = run.state.score;
        try { localStorage.setItem('kallie.bestChop', String(best)); } catch {}
      }
    }
    if (name === 'chop') {
      // A woody knock, then a brighter note for a perfect cut.
      tone(165);
      if (info.clean) tone([523, 587, 659, 784, 880][(run.state.streak - 1) % 5], .03);
      if (info.combo) {
        announce('5 perfect!  +5', 1);
        [1047, 1319, 1568].forEach((f, i) => tone(f, .1 + i * .06));
      }
      if (info.last && item.gold) announce('Golden log! One free miss', 1.4);
    }
    if (name === 'gift') { tone(784); tone(1175, .07); }
    if (name === 'save') { announce('Saved!', 1); [784, 988, 1318].forEach((f, i) => tone(f, i * .07)); }
    if (name === 'lost') { missed = item; [330, 247, 165, 110].forEach((f, i) => tone(f, i * .11)); }
  }
  function status() {
    const s = run.state;
    const text = s.chopped + (s.chopped === 1 ? ' log' : ' logs');
    if ($('#chopCount').textContent !== text) $('#chopCount').textContent = text;
    $('#chopSpare').hidden = !s.spare;
    if (!banner.hidden && bannerLeft <= 0) banner.hidden = true;
  }
  function preview() {
    demo = createChopRun(Math.random, (name, item, info) => view.effect(name, item, info, demo.state));
    view.reset();
  }
  function resize() {
    swipes.clear();
    if (!view || mode === 'off') return;
    view.resize();
    view.draw(mode === 'ready' ? demo : run, 0, mode === 'ready');
  }
  async function open(town) {
    fromTown = town;
    $('#chop').hidden = false;
    $('#chopBack').textContent = town ? '‹ Town' : '‹ Cast';
    $('#chopExit').textContent = town ? 'Back to town' : 'Back to cast';
    show('ready');
    if (!view) {
      go.disabled = true;
      go.textContent = 'Loading…';
      const art = ['palm-springs', 'chop-kallie', 'chop-sprites'].map(file => {
        const img = new Image();
        img.src = 'assets/' + file + '.png';
        return img;
      });
      try {
        await Promise.all([loaded, props.decode(), buildings.decode(), ...art.map(img => img.decode())]);
      } catch {
        go.textContent = 'Retry loading';
        go.disabled = false;
        return;
      }
      if (mode === 'off') return;
      view = createChopView(canvas, [...art, props, buildings]);
      go.textContent = 'Start chopping';
      go.disabled = false;
    }
    preview();
    resize();
  }
  function leave() {
    show('off');
    $('#chop').hidden = true;
    $('#score').setAttribute('aria-label', 'Total presents');
    exit();
  }
  function start() {
    if (go.disabled || mode === 'running') return;
    if (!view) return open(fromTown);
    if (mode !== 'paused') {
      previousBest = best;
      lostFor = 0;
      run = createChopRun(Math.random, effect, begin('chop'));
      view.reset();
      $('#score span').textContent = '0';
      $('#score').setAttribute('aria-label', 'Raw score this run');
      announce('Chop when the ring hits the glow!', 2.2);
    }
    show('running');
    status();
    resize();
    tone(659);
    tone(988, .08);
  }
  function result(next) {
    showPayout();
    show(next);
    const s = run.state, paused = next === 'paused';
    const record = !paused && s.score > previousBest;
    const way = missed && missed.cuts[missed.step];
    $('#chopResult h2').textContent = paused ? 'Paused' : record ? 'New best!' : 'Axe stuck!';
    $('#chopResult p').textContent = paused ? 'Chop while the ring is inside the glowing band.' : {
      wrong: 'Wrong way! That log needed a cut ' + way + '.',
      early: 'Too early! Wait for the ring to reach the glow.',
      late: 'Too late! That log got past Kallie.',
      gift: 'That was a present! Let those go by.',
    }[s.lost];
    $('#chopStats').textContent = s.score + ' raw' + ' • ' +
      s.chopped + (s.chopped === 1 ? ' log' : ' logs') + ' • Streak ' + s.longest;
    $('#chopBest').textContent = 'Best score  ' + best;
    again.textContent = paused ? 'Resume' : 'Play again';
    view.portrait($('#chopResult canvas'), paused || record);
  }
  function pause() {
    if (mode === 'running') result('paused');
  }
  $('#chopBack').onclick = $('#chopExit').onclick = leave;
  go.onclick = again.onclick = start;
  $('#chopPause').onclick = pause;

  // One cut per swipe, sent as soon as its direction is clear.
  canvas.onpointerdown = e => {
    if (mode !== 'running' || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    swipes.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  canvas.onpointermove = e => {
    const from = swipes.get(e.pointerId);
    if (!from || mode !== 'running') return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (Math.hypot(dx, dy) < 22) return;
    swipes.delete(e.pointerId);
    run.swing(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => swipes.delete(e.pointerId);
  canvas.oncontextmenu = e => e.preventDefault();

  function keydown(e, key) {
    if (e.target.closest('button') && (key === 'enter' || key === ' ')) return;
    if (!controls[key] && !['p', 'escape', 'enter', ' '].includes(key)) return;
    e.preventDefault();
    if (e.repeat || mode === 'losing') return;
    if (key === 'escape' || key === 'p') {
      if (mode === 'running') pause();
      else if (mode === 'paused') start();
      else if (key === 'escape') leave();
    } else if (controls[key]) {
      if (mode === 'running') run.swing(controls[key]);
    } else start();
  }
  function tick(dt) {
    if (!view || !['ready', 'running', 'losing'].includes(mode)) return;
    if (mode === 'ready') {
      demo.update(dt);
      const item = demo.state.items[0];
      if (item.type === 'log' && demo.state.time >= item.at - .03) demo.swing(item.cuts[item.step]);
      // Keep the preview on simple cuts, and restart it if a slow frame missed one.
      if (demo.state.lost || demo.state.chopped > 26) preview();
    } else if (mode === 'running') {
      run.update(dt);
      bannerLeft -= dt;
      status();
      if (run.state.lost) show('losing');
    } else if ((lostFor += dt) > .85) return result('lost');
    view.draw(mode === 'ready' ? demo : run, dt, mode === 'ready');
  }
  return { open, pause, resize, tick, keydown, keyup() {} };
}
