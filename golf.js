'use strict';

function createGolfGame({ $, tone, collect, begin, showPayout, props, drawActor, loaded, exit }) {
  const canvas = $('#range'), go = $('#golfGo'), again = $('#golfAgain');
  const spinButtons = [...document.querySelectorAll('#golfSpin [data-spin]')];
  const brake = $('#golfBrake');
  const [ball, breeze] = document.querySelectorAll('#golfStatus span');
  const hint = $('#golfHint'), action = $('#glideAction'), held = new Set();
  const bestKey = 'harrison.bestGlider';
  let mode = 'off', fromTown, view, run, pointer, swingKey, best = 0;

  function release() {
    swingKey = null;
    const cancel = run?.state.charging;
    if (cancel) run.cancelCharge();
    if (pointer) {
      const { id, target } = pointer;
      pointer = null;
      if (target.hasPointerCapture(id)) target.releasePointerCapture(id);
    }
    if (cancel) status();
  }
  function show(next) {
    release();
    held.clear();
    mode = next;
    document.activeElement.blur();
    $('#golfIntro').hidden = $('#golfBack').hidden = next !== 'ready';
    $('#golfPlay').hidden = next !== 'playing';
    $('#golfOverlay').hidden = next !== 'paused' && next !== 'finished';
  }
  function resize() {
    release();
    if (!view || mode === 'off') return;
    view.resize(mode === 'ready');
    view.draw(run, 0);
    status();
  }
  async function open(town) {
    fromTown = town;
    $('#golf').hidden = false;
    $('#golfBack').textContent = town ? '‹ Town' : '‹ Cast';
    $('#golfExit').textContent = town ? 'Back to town' : 'Back to cast';
    show('ready');
    run = createGolfRun();
    if (!view) {
      go.disabled = true;
      const sky = new Image();
      sky.src = 'assets/palm-springs.png';
      try {
        await Promise.all([loaded, props.decode(), sky.decode()]);
      } catch {
        go.textContent = 'Retry loading';
        go.disabled = false;
        return;
      }
      if (mode !== 'ready') return;
      view = createGolfView(canvas, sky, props, drawActor);
      drawActor($('#golfResult canvas'), 2);
      go.textContent = 'Tee off';
      go.disabled = false;
    }
    resize();
  }
  function leave() {
    show('off');
    $('#golf').hidden = true;
    $('#score').setAttribute('aria-label', 'Total presents');
    exit();
  }
  function start() {
    if (go.disabled || mode === 'playing') return;
    if (!view) return open(fromTown);
    if (mode !== 'paused') {
      run = createGolfRun(Math.random, begin('golf'));
      try { best = Number(localStorage.getItem(bestKey)) || 0; } catch {}
      $('#score span').textContent = '0';
      $('#score').setAttribute('aria-label', 'Raw score this round');
    }
    show('playing');
    resize();
    tone(659);
    tone(988, .08);
  }
  function result(paused) {
    showPayout();
    show(paused ? 'paused' : 'finished');
    const { hits, score } = run.state;
    const record = !paused && score > best;
    if (record) {
      best = score;
      try { localStorage.setItem(bestKey, String(best)); } catch {}
    }
    const landed = hits.filter(hit => hit.points).length;
    const title = score === run.maxScore ? 'Perfect round!' : landed === run.count ? 'All six islands!' : 'Round complete!';
    $('#golfResult h2').textContent = paused ? 'Paused' : title;
    if (!paused && landed) [523, 659, 784, 1046].forEach((f, i) => tone(f, .105 * i));
    $('#golfResult p').textContent = score + ' raw' + '  •  ' +
      landed + ' of ' + run.count + ' on target';
    const card = $('#golfCard');
    card.replaceChildren();
    for (let i = 0; i < run.count; i++) {
      const cell = document.createElement('span');
      cell.textContent = hits[i]?.points ?? '–';
      if (hits[i]?.doubled) cell.className = 'double';
      card.append(cell);
    }
    $('#golfBest').textContent = paused
      ? 'Hold Hit or Space for power. Release to swing. Up dives, down climbs. Tap to drop, then swipe to spin.'
      : (record ? 'New best!  ' : 'Personal best  ') + best + ' / ' + run.maxScore;
    again.textContent = paused ? 'Resume' : 'Play again';
  }
  function pause() {
    if (mode === 'playing') result(true);
  }
  $('#golfBack').onclick = $('#golfExit').onclick = leave;
  $('#golfPause').onclick = pause;
  go.onclick = again.onclick = start;

  function glideHint() {
    const { shot, number, hole } = run.state;
    const gate = hole.stars.find(a => !a.taken && a.z > shot.z);
    if (number === 1) {
      const marker = run.bouncePoint(), green = hole.greens[0];
      if (marker.z >= green.z) return 'Drop before you overshoot!';
      if (marker.z >= green.z - 15 && Math.abs(marker.x) < 16) return 'Drop now! Tap or press Space';
      if (marker.z < green.z - 42) return 'Fly through the stars • Land to keep them';
      return 'The white target shows your first bounce';
    }
    if (shot.airspeed < 15) return 'Low speed! Push up to dive';
    if (gate && number >= 4) {
      const gap = gate.z - shot.z;
      const above = shot.height - gap * 3.25 / shot.vz - gate.height;
      if (above > 3.5) return 'Low star • Push up to dive';
      if (above < -3.5) return 'High star • Pull down to climb';
    }
    if (number === 3 && shot.z < 95) return 'Up to dive • Down to climb • Watch the wind';
    return shot.z < 100 ? 'Steer through stars or aim for the safe green' :
      'Drop just short of center • Allow for roll';
  }
  function message() {
    const { phase, shot, number, spin, backspin } = run.state;
    if (phase === 'tee') {
      if (run.state.charging) return 'Release to swing • More power, more roll';
      if (number === run.count) return 'Double points! Hold for power';
      return number === 1 ? 'Tap to hit • Hold Hit or Space for power' : 'Hold for power • Gold pays more';
    }
    if (phase === 'launch') return Math.round(run.state.power) + '% power • Drag or use arrows to steer';
    if (phase === 'glide') return glideHint();
    if (phase === 'result') {
      const hit = shot.result;
      if (!hit.points) return shot.landed ? 'Rolled off the edge!' : 'Splash!';
      return (hit.center ? 'Bullseye!' : 'On the green!') + (hit.doubled ? '  •  2×' : '') +
        '  +' + hit.points + ' presents';
    }
    if (spin || backspin) return [spin === -1 && 'Left spin', spin === 1 && 'Right spin',
      backspin && 'Backspin'].filter(Boolean).join(' + ');
    return 'Swipe left, right or down to spin!';
  }
  function status() {
    if (mode !== 'playing') return;
    const { phase, shot, number, wind, spin, backspin } = run.state;
    ball.textContent = 'Shot ' + number + ' / ' + run.count + (number === run.count ? '  2×' : '');
    breeze.textContent = wind ? 'Wind ' + (wind < 0 ? '← ' : '→ ') + Math.abs(wind) + ' yd/s' : 'Calm';
    const bonus = shot?.bonus || 0;
    $('#glideStars').textContent = '★'.repeat(bonus) + '☆'.repeat(3 - bonus);
    action.textContent = phase === 'tee' ? (run.state.charging ? 'Release' : 'Hit') : phase === 'result' ? (shot.result.points ? 'Nice!' : 'Miss') :
      phase === 'roll' || phase === 'drop' ? 'Clear' : 'Drop';
    action.disabled = phase === 'launch' || phase === 'result' ||
      ((phase === 'drop' || phase === 'roll') && !spin && !backspin);
    brake.disabled = phase === 'result';
    brake.setAttribute('aria-pressed', backspin);
    spinButtons.forEach(btn => {
      btn.disabled = brake.disabled;
      btn.setAttribute('aria-pressed', spin === Number(btn.dataset.spin));
    });
    hint.textContent = message();
  }
  function fly() {
    if (mode !== 'playing') return;
    const before = run.state.phase;
    run.action();
    if (run.state.phase === before) return;
    release();
    tone(before === 'tee' ? Math.round(run.state.power * 4) : 440);
    if (before === 'tee') tone(1020, .035);
    status();
  }
  function spin(side, backspin = run.state.backspin) {
    if (mode !== 'playing' || run.state.phase === 'result') return;
    run.spin(side, backspin);
    tone(550 + 100 * side);
    status();
  }
  function toggle(side) {
    spin(run.state.spin === side ? 0 : side);
  }
  action.onclick = e => {
    action.blur();
    // Physical swings commit on pointerup. Keep click for assistive activation.
    if (run.state.charging || (run.state.phase === 'tee' && e.detail)) return;
    if (run.state.phase === 'drop' || run.state.phase === 'roll') spin(0, false);
    else fly();
  };
  brake.onclick = () => {
    brake.blur();
    spin(run.state.spin, !run.state.backspin);
  };
  spinButtons.forEach(btn => btn.onclick = () => {
    btn.blur();
    toggle(Number(btn.dataset.spin));
  });

  // Only the finger or key that started the backswing can release it.
  function beginSwing() {
    run.charge();
    status();
  }
  canvas.onpointerdown = action.onpointerdown = e => {
    if (mode !== 'playing' || pointer || swingKey || e.button !== 0) return;
    const phase = run.state.phase, target = e.currentTarget;
    if (phase === 'result' || (target === action && phase !== 'tee')) return;
    e.preventDefault();
    document.activeElement.blur();
    target.setPointerCapture(e.pointerId);
    pointer = { id: e.pointerId, target, x: e.clientX, y: e.clientY, phase };
    if (phase === 'tee') beginSwing();
  };
  function drag(e) {
    if (pointer?.id !== e.pointerId || pointer.phase === 'tee') return;
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    if (Math.hypot(dx, dy) < 9 && !pointer.moved) return;
    pointer.moved = true;
    if (pointer.phase === 'drop' || pointer.phase === 'roll') {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
      if (Math.abs(dx) > Math.abs(dy)) spin(Math.sign(dx));
      else if (dy > 0) spin(run.state.spin, true);
      else spin(0, false);
      release();
    } else {
      const axis = v => Math.max(-1, Math.min(1, v / Math.min(88, canvas.clientWidth * .19)));
      pointer.steer = axis(dx);
      pointer.pitch = axis(-dy);
    }
  }
  canvas.onpointermove = drag;
  // Releasing a steering drag never drops the ball.
  canvas.onpointerup = action.onpointerup = e => {
    if (pointer?.id !== e.pointerId) return;
    drag(e);
    if (pointer && !pointer.moved && pointer.phase === run.state.phase) fly();
    release();
  };
  canvas.onpointercancel = canvas.onlostpointercapture =
    action.onpointercancel = action.onlostpointercapture = e => {
    if (pointer?.id === e.pointerId) release();
  };
  canvas.oncontextmenu = action.oncontextmenu = e => e.preventDefault();
  function keydown(e, key) {
    const button = e.target.closest('button');
    if (button && (key === 'enter' || key === ' ') &&
        !(button === action && run.state.phase === 'tee')) return;
    const arrow = key.startsWith('arrow');
    if (!arrow && ![' ', 'enter', 'escape', 'p', 'q', 'e', 'b'].includes(key)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (key === 'escape' || key === 'p') {
      if (mode === 'playing') pause();
      else if (mode === 'paused') start();
      else if (key === 'escape') leave();
    } else if (mode !== 'playing') {
      if (key === 'enter' || key === ' ') start();
    } else if (key === ' ' || key === 'enter') {
      if (run.state.phase !== 'tee') fly();
      else if (!run.state.charging) {
        swingKey = key;
        beginSwing();
      }
    } else if (key === 'q' || key === 'e') toggle(key === 'q' ? -1 : 1);
    else if (key === 'b') spin(run.state.spin, !run.state.backspin);
    else if (arrow) {
      if (run.state.phase === 'drop' || run.state.phase === 'roll') {
        if (key === 'arrowup') spin(0, false);
        else if (key === 'arrowdown') spin(run.state.spin, true);
        else spin(key === 'arrowleft' ? -1 : 1);
      } else held.add(key);
    }
  }
  function keyup(key) {
    held.delete(key);
    if (key === swingKey) fly();
  }
  function tick(dt) {
    if (!view || (mode !== 'playing' && mode !== 'ready')) return;
    if (mode === 'playing') {
      const { phase, shot, charging, power } = run.state;
      const stars = shot?.bonus || 0, bounces = shot?.bounces || 0;
      const axis = (positive, negative) => Number(held.has(positive)) - Number(held.has(negative));
      const hit = run.update(dt, pointer?.steer ?? axis('arrowright', 'arrowleft'),
        pointer?.pitch ?? axis('arrowup', 'arrowdown'));
      const next = run.state.phase;
      if (charging && power < 100 && run.state.power === 100) tone(1320);
      if (shot?.bonus > stars) tone(760 + shot.bonus * 140);
      if (phase !== next) {
        if (next === 'glide') tone(880);
        if (next === 'result' || next === 'drop') release();
      }
      if (shot?.bounces > bounces && !hit && shot.impact.speed > 5) {
        tone(Math.round(215 + shot.impact.speed * 3));
      }
      if (hit) {
        if (hit.points) collect(run.state.score, hit.points, false);
        const notes = !hit.points ? [330, 220] : hit.doubled ? [659, 830, 988, 1318] : [523, 659, 784];
        notes.forEach((note, i) => tone(note, i * .075));
      }
      if (phase !== next || shot?.bonus > stars) status();
      else if (next === 'glide') {
        const text = glideHint();
        if (hint.textContent !== text) hint.textContent = text;
      }
      if (run.state.done) result(false);
    }
    view.draw(run, dt);
  }
  return { open, pause, tick, resize, keydown, keyup };
}
