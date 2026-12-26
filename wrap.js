'use strict';

function createWrapGame({ $, tone, collect, begin, showPayout, props, buildings, loaded, drawActor, exit }) {
  const canvas = $('#porch'), go = $('#wrapGo'), again = $('#wrapAgain');
  const stick = $('#wrapStick'), keys = new Set();
  let view, run, mode = 'off', pointer, best = 0, previousBest, fromTown;
  try { best = Number(localStorage.getItem('red.bestWrap')) || 0; } catch {}

  function release() {
    pointer = null;
    stick.hidden = true;
  }
  function show(next) {
    mode = next;
    release();
    keys.clear();
    document.activeElement.blur();
    $('#wrapIntro').hidden = $('#wrapBack').hidden = mode !== 'ready';
    $('#wrapRace').hidden = mode !== 'running';
    $('#wrapOverlay').hidden = mode !== 'paused' && mode !== 'lost';
  }
  function effect(event, item, points) {
    if (event === 'wrap') {
      collect(run.state.score, points, false);
      if (run.state.score > best) {
        best = run.state.score;
        try { localStorage.setItem('red.bestWrap', String(best)); } catch {}
      }
      const note = { 1: 523, 3: 659, 5: 880 }[points];
      tone(note);
      tone(note * 1.5, .07);
      if (points === 5) tone(1760, .14);
    } else if (event === 'lost') {
      [392, 294, 196, 147].forEach((f, i) => tone(f, i * .09));
      return;
    } else [784, 988, 1318].forEach((f, i) => tone(f, i * .07));
    view.burst(event, item, points, run.state.width);
  }
  function status() {
    const s = run.state;
    const nearBottom = s.player.y > 292 || s.items.some(item => item.type === 'box' && item.y > 304);
    $('#wrapRace').classList.toggle('dim', nearBottom);
    $('#wrapStatus').hidden = !s.shield && s.slow <= 0;
    $('#wrapStatus [data-art=shield]').hidden = !s.shield;
    $('#wrapSlow').hidden = s.slow <= 0;
    const seconds = Math.ceil(s.slow) + 's';
    if ($('#wrapSlow span').textContent !== seconds) $('#wrapSlow span').textContent = seconds;
  }
  function resize() {
    release();
    if (mode !== 'ready') run?.resize(innerWidth / innerHeight);
    view?.resize(mode === 'ready', run?.state);
    view?.draw(run?.state, 0, mode === 'ready');
  }
  async function open(town) {
    fromTown = town;
    $('#wrap').hidden = false;
    $('#wrapBack').textContent = town ? '‹ Town' : '‹ Cast';
    $('#wrapExit').textContent = town ? 'Back to town' : 'Back to cast';
    show('ready');
    if (!view) {
      go.disabled = true;
      const sky = new Image(), sheet = new Image();
      sheet.src = 'assets/wrap-sprites.png';
      sky.src = 'assets/palm-springs.png';
      try {
        await Promise.all([loaded, props.decode(), buildings.decode(), sky.decode(), sheet.decode()]);
      } catch {
        go.textContent = 'Retry loading';
        go.disabled = false;
        return;
      }
      if (mode === 'off') return;
      view = createWrapView(canvas, sky, props, buildings, drawActor, sheet);
      drawActor($('#wrapResult canvas'), 0);
      go.textContent = 'Start wrapping';
      go.disabled = false;
    }
    resize();
  }
  function leave() {
    show('off');
    $('#wrap').hidden = true;
    $('#score').setAttribute('aria-label', 'Total presents');
    exit();
  }
  function start() {
    if (go.disabled || mode === 'running') return;
    if (!view) return open(fromTown);
    if (mode !== 'paused') {
      previousBest = best;
      run = createWrapRun(Math.random, effect, begin('wrap'));
      view.reset();
      $('#score span').textContent = '0';
      $('#score').setAttribute('aria-label', 'Raw score this run');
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
    $('#wrapResult h2').textContent = paused ? 'Paused' : 'That’s a wrap!';
    $('#wrapResult p').textContent = paused ? 'Catch boxes up high for 5 presents each.' : {
      junk: 'Red hit some junk! Dodge the cans and boots.',
      pirate: 'A porch pirate stole a box! Get to it first.',
      miss: 'A box hit the bottom! Catch every box before it lands.',
    }[s.lost];
    $('#wrapStats').textContent = s.score + ' raw' +
      ' • ' + s.wrapped + (s.wrapped === 1 ? ' box' : ' boxes');
    $('#wrapBest').textContent = (!paused && best > previousBest ? 'New best! ' : 'Best score  ') + best;
    again.textContent = paused ? 'Resume' : 'Play again';
  }
  function pause() {
    if (mode === 'running') result('paused');
  }
  $('#wrapBack').onclick = $('#wrapExit').onclick = leave;
  go.onclick = again.onclick = start;
  $('#wrapPause').onclick = pause;

  canvas.onpointerdown = e => {
    if (mode !== 'running' || pointer || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    canvas.onpointermove(e);
  };
  canvas.onpointermove = e => {
    if (pointer?.id !== e.pointerId) return;
    const x = e.clientX - pointer.x, y = e.clientY - pointer.y;
    const scale = Math.max(1, Math.hypot(x, y) / 34);
    pointer.x = e.clientX - x / scale;
    pointer.y = e.clientY - y / scale;
    pointer.dx = x / scale / 24;
    pointer.dy = y / scale / 24;
    stick.hidden = false;
    stick.style.left = pointer.x + 'px';
    stick.style.top = pointer.y + 'px';
    stick.firstChild.style.translate = x / scale + 'px ' + y / scale + 'px';
  };
  canvas.onlostpointercapture = e => { if (pointer?.id === e.pointerId) release(); };
  canvas.oncontextmenu = e => e.preventDefault();
  function keydown(e, key) {
    if (e.target.closest('button') && (key === 'enter' || key === ' ')) return;
    if (!['arrowleft','arrowright','arrowup','arrowdown','a','d','w','s','p','escape','enter',' '].includes(key)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (key === 'escape' || key === 'p') {
      if (mode === 'running') pause();
      else if (mode === 'paused') start();
      else if (key === 'escape') leave();
    } else if (key === 'enter' || key === ' ') start();
    else if (mode === 'running') keys.add(key);
  }
  const held = (key, arrow) => Number(keys.has(key) || keys.has('arrow' + arrow));
  function tick(dt) {
    if (!view || mode === 'paused' || mode === 'lost') return;
    if (mode === 'running') {
      const dx = pointer?.dx ?? (held('d','right') - held('a','left'));
      const dy = pointer?.dy ?? (held('s','down') - held('w','up'));
      run.update(dt, dx, dy);
      status();
    }
    view.draw(run?.state, dt, mode === 'ready');
    if (mode === 'running' && run.state.lost) result('lost');
  }
  return { open, pause, resize, tick, keydown, keyup: key => keys.delete(key) };
}
