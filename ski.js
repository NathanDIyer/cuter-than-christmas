'use strict';

function createSkiGame({ $, tone, collect, begin, showPayout, props, exit }) {
  const root = $('#ski'),
    canvas = $('#slope'),
    go = $('#skiGo');
  const tricks = new Image(),
    sprites = new Image(),
    sky = new Image();
  let mode = 'off',
    view,
    run,
    fromTown,
    held = new Set(),
    pointer,
    elapsed,
    crashTime;
  const dodgeKeys = ['arrowdown', 's'];
  const directions = { a: -1, arrowleft: -1, d: 1, arrowright: 1 };
  const trickHint = $('#skiTrick'),
    leanGuide = $('#skiLean'),
    meter = $('#skiMeter'),
    bonus = $('#skiBonus');
  const pips = Array.from($('#skiPips').children);
  const moves = {
    spin: ['360 spin', '720 spin'],
    grab: ['Tip grab', 'Cross grab'],
    flip: ['Flip', 'Double flip'],
  };
  const shortNames = { spin: 'Spin', flip: 'Flip', grab: 'Grab' };
  function trickName(first, second) {
    if (!second) return moves[first][0];
    if (first === second) return moves[first][1];
    return shortNames[first] + ' → ' + shortNames[second];
  }
  const touch = matchMedia('(pointer: coarse)');
  let bonusUntil, lastStreak, previousBest, lastRating;
  const trails = ['Bunny Hill', 'Pine Ridge', 'Black Diamond', 'Double Diamond'];
  const distance = $('#skiDistance'),
    cue = trickHint.querySelector('span');
  const boost = $('#skiBoost'),
    calm = matchMedia('(prefers-reduced-motion: reduce)');
  let shake = 0,
    freeze = 0,
    rumble = 0,
    lastBoost;
  let nextPreview = 0;
  let best = 0;
  try {
    best = Number(localStorage.getItem('kasie.bestGifts')) || 0;
  } catch {
    /* Storage is optional in private browsing. */
  }

  function show(next) {
    mode = next;
    canvas.style.transform = '';
    held.clear();
    pointer = null;
    run?.steer(0);
    $('#skiIntro').hidden = $('#skiBack').hidden = mode !== 'ready';
    $('#skiRace').hidden = mode !== 'running' && mode !== 'crashing';
    $('#skiOverlay').hidden = mode !== 'paused' && mode !== 'over';
    document.activeElement.blur();
  }

  function onEvent(name, amount) {
    const s = run.state;
    if (amount) {
      collect(s.gifts, amount, false);
      if (s.gifts > best) {
        best = s.gifts;
        try {
          localStorage.setItem('kasie.bestGifts', String(best));
        } catch {}
      }
    }
    if (name === 'gift') {
      // Each five-gift phrase climbs to the bonus chord.
      const note = [523, 659, 784, 880, 1047][(s.streak - 1) % 5];
      tone(note);
      tone(note * 1.5, 0.062);
    }
    if (name === 'mogul' || name === 'bump') {
      tone(330);
      if (amount) {
        bonusUntil = elapsed + 0.68;
        bonus.textContent = 'Mogul pop!  +1';
        tone(880, 0.08);
      }
    }
    if (name === 'skim') {
      bonusUntil = elapsed + 0.74;
      bonus.textContent = 'Close shave!  +1';
      tone(1175);
      tone(1568, 0.05);
    }
    if (name === 'combo') {
      bonusUntil = elapsed + 1.05;
      bonus.textContent = s.streak + ' in a row!  +2';
      [1318, 1568].forEach((f, i) => tone(f, 0.13 + i * 0.067));
    }
    if (name === 'hop') tone(587);
    if (name === 'tumble') {
      shake = 1;
      freeze = 0.07;
      bonusUntil = elapsed + 1.3;
      bonus.textContent = s.tumbles === 1 ? 'Avalanche! Outrun it!' : 'Tumble! It’s closer!';
      [330, 220, 147].forEach((f, i) => tone(f, i * 0.09));
    }
    if (name === 'avalanche') {
      shake = 0.7;
      bonusUntil = elapsed + 1.5;
      bonus.textContent = 'Avalanche! Tricks hold it back!';
      [147, 131, 110].forEach((f, i) => tone(f, i * 0.12));
    }
    if (name === 'escape') {
      bonusUntil = elapsed + 1.4;
      bonus.textContent = 'You outran it!  +5';
      [659, 784, 988, 1319].forEach((f, i) => tone(f, i * 0.08));
    }
    if (name === 'turbo') {
      shake = 0.5;
      bonusUntil = elapsed + 1.5;
      bonus.textContent = 'Jingle Rush! Smash it all!';
      [1319, 1319, 1319, 1319, 1319, 1319, 1319, 1568, 1047, 1175, 1319].forEach((f, i) =>
        tone(f, [0, 0.13, 0.26, 0.52, 0.65, 0.78, 1.04, 1.17, 1.3, 1.49, 1.56][i]),
      );
    }
    if (name === 'smash') {
      shake = 0.7;
      freeze = 0.035;
      bonusUntil = Math.max(bonusUntil, elapsed + 0.6);
      bonus.textContent = 'Smash!  +1';
      tone(196);
      tone(988, 0.04);
    }
    if (name === 'dodge') {
      tone(392);
      tone(698, 0.04);
    }
    if (name === 'dodged') {
      bonusUntil = elapsed + 0.85;
      bonus.textContent = 'Quick dodge!  +2';
      [1175, 1480, 1760].forEach((f, i) => tone(f, i * 0.05));
    }
    if (name === 'gap') {
      bonusUntil = elapsed + 0.92;
      bonus.textContent = 'Gap hop!  +3';
      [880, 1175, 1568].forEach((f, i) => tone(f, i * 0.056));
    }
    if (name === 'grind') [440, 554, 659].forEach((f, i) => tone(f, i * 0.045));
    if (name === 'rail' || name === 'clear') {
      bonusUntil = elapsed + 0.85;
      bonus.textContent = name === 'rail' ? 'Rail slide!  +2' : 'Log hop!  +1';
      tone(988);
      tone(1318, 0.07);
    }
    if (name === 'move') {
      tone(s.moves === 1 ? 784 : 1175);
      tone(s.moves === 1 ? 988 : 1568, 0.06);
    }
    if (name === 'miss') tone(196);
    if (name === 'trick') {
      bonusUntil = elapsed + 1.12;
      const move = trickName(s.move, s.follow);
      bonus.textContent = (s.linked && s.landed.size < 3 ? 'Rail + ' : '') + move + '!  +' + amount;
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.055));
    }
    if (name === 'trio') {
      bonusUntil = elapsed + 1.68;
      bonus.textContent += ' • Trio +5!';
      tone(1976, 0.24);
      tone(2349, 0.34);
    }
    if (name === 'launch') {
      if (pointer) pointer.airOrigin = pointer.x;
      [494, 659, 880, 1175].forEach((f, i) => tone(f, i * 0.065));
    }
    if (name === 'land') {
      tone(294);
      shake = Math.max(shake, s.moves ? 0.5 : 0.3);
    }
    if (name === 'crash') {
      shake = 1;
      show('crashing');
      [330, 247, 165, 110].forEach((f, i) => tone(f, i * 0.11));
    }
  }

  function reset() {
    elapsed = crashTime = bonusUntil = shake = freeze = rumble = 0;
    nextPreview = 0;
    previousBest = best;
    lastRating = -1;
    lastStreak = -1;
    run = createSkiRun(Math.random, onEvent, begin('ski'));
    view.reset();
    $('#score span').textContent = '0';
    $('#skiDistance span').textContent = '0 m';
    updateHud();
  }

  function updateHud() {
    const s = run.state;
    const metres = Math.floor(s.distance) + ' m';
    if (distance.lastElementChild.textContent !== metres)
      distance.lastElementChild.textContent = metres;
    if (s.rating !== lastRating) {
      lastRating = s.rating;
      distance.dataset.rating = s.rating;
      distance.title = trails[s.rating];
      bonusUntil = elapsed + 1.65;
      bonus.textContent =
        s.rating === 0 && previousBest > 0
          ? 'Beat ' + previousBest + (previousBest === 1 ? ' present!' : ' presents!')
          : trails[s.rating];
    }
    const charge = Math.round(100 * (s.turbo ? Math.min(1, s.turbo / 6) : s.boost));
    if (charge !== lastBoost) {
      lastBoost = charge;
      boost.firstElementChild.style.width = charge + '%';
      boost.classList.toggle('rush', s.turbo > 0);
    }
    if (bonus.hidden !== elapsed >= bonusUntil) bonus.hidden = elapsed >= bonusUntil;
    if (s.streak !== lastStreak) {
      lastStreak = s.streak;
      const filled = s.streak ? ((s.streak - 1) % 5) + 1 : 0;
      pips.forEach((p, i) => p.classList.toggle('filled', i < filled));
      $('#skiChain span').textContent = s.streak ? s.streak + ' in a row' : '5 in a row = +2';
    }
    const approaching = s.rows.find(
      (r) => r.ramp && r.z > s.distance && r.z - s.distance < s.speed * 1.15,
    );
    const action = touch.matches ? 'Tap' : 'Space';
    const fork = s.gaps.find(
      (g) => g.fork && g.near > s.distance && g.near - s.distance < s.speed * 1.7,
    );
    const pit = s.gaps.find(
      (g) =>
        !g.fork &&
        s.distance < g.near &&
        g.near - s.distance < s.speed * 0.94 &&
        Math.abs(g.x - s.x) < g.radius + 0.45,
    );
    const pass = s.rows.find(
      (r) =>
        r.width && r.width[0] > r.width[1] && r.z > s.distance && r.z - s.distance < s.speed * 1.35,
    );
    const ahead = skiThreat(s, 0.95);
    const threat = ahead?.trail && !s.dodge && !s.turbo && !s.safe ? ahead : null;
    const safe = s.progress <= s.trickDeadline;
    const linking = s.launch && safe && s.canDouble && !s.bailed;
    const guide = s.launch ? safe && !s.bailed && (!s.moves || s.canDouble) : !!approaching && !pit && !threat;
    if (leanGuide.hidden === guide) {
      leanGuide.hidden = !guide;
      if (guide) {
        for (const label of leanGuide.children)
          label.classList.toggle('landed', s.landed.has(label.dataset.type));
      }
    }
    const preview = s.launch ? (linking ? s.nextMove : s.move) : skiMove(s.lean);
    if (guide && leanGuide.dataset.move !== preview) leanGuide.dataset.move = preview;
    let message = '';
    let gold = false;
    if (s.launch) {
      if (s.bailed) message = 'Too late!';
      else if (linking) {
        const control = touch.matches && s.nextMove !== 'flip' ? 'Swipe' : action;
        message = control + ' • ' + trickName(s.move, s.nextMove);
      } else if (s.moves) message = trickName(s.move, s.follow) + '!';
      else if (safe) message = action + ' • ' + moves[s.move][0];
      else message = 'Landing…';
      gold = !!s.pending || safe;
    } else if (fork) {
      message = fork.railSide < 0 ? '← Rail +2   •   Hop +3 →' : '← Hop +3   •   Rail +2 →';
    } else if (threat && !s.hop) {
      // Hold the hop cue until the jump will still be high at the log.
      gold = threat.type !== 'log' || threat.z - s.distance < s.speed * 0.36;
      if (threat.type !== 'log') message = touch.matches ? 'Swipe to dodge!' : 'Dodge!  ↓';
      else message = gold ? action + ' now!' : 'Log ahead!';
    } else if (pit && !s.hop) {
      // Keep the full half-second hop over the hole, including the far lip.
      gold = pit.far - s.distance < s.speed * 0.475;
      message = gold ? action + ' now!' : 'Gap ahead!';
    } else if (pass) {
      message = 'Narrow pass!';
    } else if (s.grinding) {
      message = 'Rail slide';
      gold = true;
    } else if (approaching) {
      message = approaching.park
        ? 'Ramp or rail?'
        : s.landed.size
          ? 'All 3 tricks = +5'
          : 'Aim for a ramp!';
    }
    if (trickHint.hidden !== !message) trickHint.hidden = !message;
    if (!message) return;
    if (cue.textContent !== message) cue.textContent = message;
    trickHint.classList.toggle('gold', gold);
    const hidden = !s.launch || s.bailed || (s.moves > 0 && !s.canDouble);
    if (meter.hidden !== hidden) meter.hidden = hidden;
    if (!hidden) meter.firstElementChild.style.left = s.progress * 100 + '%';
  }

  async function open(town) {
    fromTown = town;
    root.hidden = false;
    $('#skiBack').textContent = town ? '‹ Town' : '‹ Cast';
    $('#skiExit').textContent = town ? 'Back to town' : 'Back to cast';
    $('#score').setAttribute('aria-label', 'Raw score this run');
    $('#score span').textContent = '0';
    show('ready');
    if (!view) {
      go.disabled = true;
      go.textContent = 'Loading…';
      tricks.src = 'assets/ski-tricks.png';
      sprites.src = 'assets/ski-sprites.png';
      sky.src = 'assets/ski-sunset.png';
      try {
        await Promise.all([sprites.decode(), sky.decode(), props.decode(), tricks.decode()]);
      } catch {
        go.textContent = 'Retry loading';
        go.disabled = false;
        return;
      }
      view = createSkiView(canvas, sprites, sky, props, tricks);
      $('#skiResult canvas').getContext('2d').drawImage(sprites, 1060, 6, 398, 480, 0, 0, 168, 200);
      go.textContent = 'Start run';
      go.disabled = false;
    }
    if (mode === 'off') return;
    view.resize();
    reset();
  }

  function leave() {
    show('off');
    root.hidden = true;
    $('#score').setAttribute('aria-label', 'Total presents');
    exit();
  }
  function start() {
    if (go.disabled) return;
    if (!view) return open(fromTown);
    if (mode === 'over') reset();
    if (!['ready', 'paused', 'over'].includes(mode)) return;
    show('running');
    tone(659);
    tone(988, 0.08);
  }
  function result(paused) {
    showPayout();
    show(paused ? 'paused' : 'over');
    const { crash, distance, gifts, jumps, longest, rails, tricks } = run.state;
    const record = gifts > previousBest;
    $('#skiResult h2').textContent = paused ? 'Paused' : record ? 'New best!' : 'Wipeout!';
    $('#skiReason').textContent = {
      avalanche: 'Snowed under! Tricks and dodges hold it back.',
      crevasse: 'Missed the jump! Ski over the arrows.',
      fork: 'Take either side of the blue ravine.',
      '': 'Switch lean between tricks for a 10-gift combo!',
    }[crash];
    $('#skiStats').textContent = [
      gifts + ' raw',
      Math.floor(distance) + ' m',
      jumps + (jumps === 1 ? ' jump' : ' jumps'),
    ].join('  •  ');
    $('#skiBreakdown').textContent =
      longest +
      ' in a row  •  ' +
      tricks +
      (tricks === 1 ? ' trick' : ' tricks') +
      '  •  ' +
      rails +
      (rails === 1 ? ' rail' : ' rails');
    $('#skiRecord').textContent = 'Best run ' + best;
    $('#skiAgain').textContent = paused ? 'Resume' : 'Ski again';
  }
  function pause() {
    if (mode === 'running') result(true);
  }
  go.onclick = $('#skiAgain').onclick = start;
  $('#skiExit').onclick = $('#skiBack').onclick = leave;
  $('#skiPause').onclick = pause;

  function keydown(e, key) {
    if (key === ' ' && mode === 'running') {
      e.preventDefault();
      if (!e.repeat) run.trick();
      return;
    }
    if (e.target.closest('button') && (key === 'enter' || key === ' ')) return;
    if (dodgeKeys.includes(key) && mode === 'running') {
      e.preventDefault();
      if (!e.repeat) run.dodge();
      return;
    }
    if (!['escape', 'p', 'enter', ' ', ...Object.keys(directions)].includes(key)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (key === 'escape' || key === 'p') {
      if (mode === 'running') pause();
      else if (mode === 'paused') start();
      else if (key === 'escape' && mode !== 'crashing') leave();
    } else if (key === 'enter' || key === ' ') start();
    else if (mode === 'running') {
      held.add(key);
      keySteer();
    }
  }
  function keySteer() {
    const down = (a, b) => Number(held.has(a) || held.has(b));
    run.steer(down('arrowright', 'd') - down('arrowleft', 'a'));
  }
  canvas.onpointerdown = (e) => {
    if (mode !== 'running') return;
    if (pointer) {
      // Keep carving with the first finger while tapping for a trick.
      pointer.tapped = true;
      run.trick();
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    const edge =
      e.clientY > innerHeight * 0.78 && Math.abs(e.clientX - innerWidth / 2) > innerWidth * 0.29;
    const edgeHold = edge && !run.state.launch;
    pointer = {
      id: e.pointerId,
      origin: e.clientX,
      x: e.clientX,
      time: elapsed,
      start: run.state.x,
      moved: false,
      edgeHold,
      airOrigin: run.state.launch ? e.clientX : null,
      swipe: run.state.launch && run.state.moves === 1 && run.state.canDouble,
    };
    if (edgeHold) run.steer(Math.sign(e.clientX - innerWidth / 2));
  };
  canvas.onpointermove = (e) => {
    if (!pointer || e.pointerId !== pointer.id) return;
    const dx = e.clientX - pointer.origin;
    if (!pointer.moved && Math.abs(dx) < 4) return;
    pointer.moved = true;
    pointer.x = e.clientX;
    const scale = Math.min(innerWidth * 0.083, innerHeight * 0.15);
    const x = pointer.start + dx / scale;
    // Discard excess travel at a snowbank so reversing feels immediate.
    pointer.start -= x - Math.max(-run.state.edge, Math.min(run.state.edge, x));
    // In the air a short thumb movement can change the trick even at
    // the edge of the course. Keep normal drag steering for the landing.
    const tilt = run.state.launch ? (e.clientX - pointer.airOrigin) / 45 : undefined;
    run.drag(x, tilt);
  };
  canvas.onpointerup =
    canvas.onlostpointercapture =
    canvas.onpointercancel =
      (e) => {
        if (!pointer || e.pointerId !== pointer.id) return;
        const swipe =
          pointer.swipe && run.state.launch && Math.abs(pointer.x - pointer.origin) >= 10;
        if (
          e.type === 'pointerup' &&
          !pointer.edgeHold &&
          !pointer.tapped &&
          (!pointer.moved || swipe)
        )
          run.trick();
        // A short flick on the snow sidesteps. A longer drag only steers.
        const flick = pointer.x - pointer.origin;
        const quick =
          e.type === 'pointerup' &&
          !pointer.edgeHold &&
          pointer.airOrigin === null &&
          elapsed - pointer.time < 0.2 &&
          Math.abs(flick) >= 24;
        pointer = null;
        keySteer();
        if (quick) run.dodge(Math.sign(flick));
      };
  function tick(dt) {
    if (!view || !run) return;
    if (mode === 'running') {
      // Hold the picture for a beat on a hard hit.
      if (freeze > 0) freeze -= dt;
      else run.update(dt);
      if (run.state.chase !== null && elapsed >= rumble) {
        // The rumble quickens as the snow gets closer.
        rumble = elapsed + 0.18 + run.state.chase / 60;
        tone(98);
      }
      updateHud();
    } else if (mode === 'crashing') {
      crashTime += dt;
      if (crashTime > 0.6) result(false);
    }
    if (mode === 'paused' || mode === 'over') return;
    elapsed += dt;
    if (mode === 'ready') {
      if (elapsed < nextPreview) return;
      nextPreview = elapsed + 1 / 24;
    }
    view.draw(run.state, elapsed, crashTime, mode === 'ready');
    shake = Math.max(0, shake - dt * 3.2);
    const jolt = calm.matches ? 0 : shake * shake * innerHeight * 0.014;
    canvas.style.transform = jolt
      ? `translate(${Math.sin(elapsed * 91) * jolt}px, ${Math.sin(elapsed * 73) * jolt}px) scale(1.03)`
      : '';
  }
  return {
    get active() {
      return mode !== 'off';
    },
    open,
    pause,
    tick,
    keydown,
    keyup(key) {
      if (held.delete(key)) keySteer();
    },
    resize() {
      if (!view || !run) return;
      view.resize();
      view.draw(run.state, elapsed, crashTime, mode === 'ready');
    },
  };
}
