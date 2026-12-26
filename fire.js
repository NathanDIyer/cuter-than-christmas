'use strict';

/* Two public-domain carols, as [note, length in half beats]. Deck the Halls plays
   on the roofs and Jingle Bells plays indoors. Each bass letter lasts one beat. */
const FIRE_SONGS = [
  { lead: 'G5 3 F5 1 E5 2 D5 2 C5 2 D5 2 E5 2 C5 2 D5 1 E5 1 F5 1 D5 1 E5 3 D5 1 C5 2 B4 2 C5 4 ' +
      'G5 3 F5 1 E5 2 D5 2 C5 2 D5 2 E5 2 C5 2 D5 1 E5 1 F5 1 D5 1 E5 3 D5 1 C5 2 B4 2 C5 4 ' +
      'D5 3 E5 1 F5 2 D5 2 E5 3 F5 1 G5 2 D5 2 E5 1 F#5 1 G5 2 A5 1 B5 1 C6 2 B5 2 A5 2 G5 4 ' +
      'G5 3 F5 1 E5 2 D5 2 C5 2 D5 2 E5 2 C5 2 A5 1 A5 1 A5 1 A5 1 G5 3 F5 1 E5 2 D5 2 C5 4',
    bass: 'CGCGCGCGGDCGCGCCCGCGCGCGGDCGCGCCGDGDCGGDCGDDGDGGCGCGCGCGFCCGCGCC' },
  { lead: 'E5 2 E5 2 E5 4 E5 2 E5 2 E5 4 E5 2 G5 2 C5 3 D5 1 E5 8 ' +
      'F5 2 F5 2 F5 3 F5 1 F5 2 E5 2 E5 2 E5 1 E5 1 E5 2 D5 2 D5 2 E5 2 D5 4 G5 4 ' +
      'E5 2 E5 2 E5 4 E5 2 E5 2 E5 4 E5 2 G5 2 C5 3 D5 1 E5 8 ' +
      'F5 2 F5 2 F5 3 F5 1 F5 2 E5 2 E5 2 E5 1 E5 1 G5 2 G5 2 F5 2 D5 2 C5 8',
    bass: 'CGCGCGCGCGCGCGCGFCFCCGCGDADAGDGDCGCGCGCGCGCGCGCGFCFCCGCGGDGDCGCC' },
].map(({ lead, bass }) => {
  const pitch = name => 440 * 2 ** (('C D EF G A B'.indexOf(name[0]) + (name[1] === '#') - 9) / 12 + Number(name.at(-1)) - 4);
  const steps = Array.from({ length: bass.length * 2 }, () => ({}));
  const notes = lead.split(' ');
  for (let i = 0, at = 0; i < notes.length; i += 2) {
    steps[at].lead = pitch(notes[i]);
    steps[at].length = Number(notes[i + 1]);
    at += steps[at].length;
  }
  [...bass].forEach((name, i) => { steps[i * 2].bass = pitch(name + 3); });
  return steps;
});

function createFireGame({ $, tone, collect, begin, showPayout, props, exit }) {
  const levels = [...document.querySelectorAll('#fireLevels button')];
  const go = $('#fireGo'), again = $('#fireAgain');
  const rotate = $('#fireRotate');
  const touchControls = matchMedia('(any-pointer: coarse)');
  const stick = $('#fireStick'), knob = stick.lastElementChild;
  let stickId = null, horizontal = 0, climb = 0, sprint = false;
  const held = new Map();
  // As in Mario, one button both fires and runs. Shift runs without firing.
  const controls = { a: 'left', d: 'right', arrowleft: 'left', arrowright: 'right',
    arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
    ' ': 'jump', x: 'water', f: 'water', shift: 'run' };
  let mode = 'off', view, run, fromTown, level = 0, victory = 0, lastHit;
  // `hitch` briefly freezes the action on a stomp.
  let hitch = 0, song = 0, beat = 0, wait = 0;
  function letGo() {
    centerStick();
    held.clear();
    run?.release();
  }
  function lift(id) {
    held.delete(id);
    if (![...held.values()].includes('jump')) run?.release();
  }
  function show(next) {
    mode = next;
    letGo();
    document.activeElement.blur();
    $('#fireIntro').hidden = $('#fireBack').hidden = next !== 'ready';
    $('#fireRace').hidden = next !== 'running';
    $('#fireOverlay').hidden = !['paused', 'won', 'lost'].includes(next);
  }
  // Queue notes slightly early so a slow frame cannot smear the rhythm.
  function music(dt) {
    const s = run.state, playing = s.room || s.travel?.moved && !s.travel.leaving ? 1 : 0;
    if (playing !== song) {
      song = playing;
      beat = 0;
      wait = .1;
    }
    const star = s.player.star > 0, pace = star ? .095 : song ? .148 : .155;
    wait = Math.max(-.02, wait - dt);
    while (wait < .06) {
      const { lead, length, bass } = FIRE_SONGS[song][beat % FIRE_SONGS[song].length];
      const delay = Math.max(0, wait);
      if (lead) {
        tone(star ? lead * 2 : lead, delay, .026, Math.min(.5, length * pace * .95), 'square');
        tone(lead / 2, delay, .03, Math.min(.5, length * pace));
      }
      if (bass) tone(bass, delay, .085, pace * 1.3);
      // Sleigh bells on the off beats.
      if (beat % 2 || star) tone(5200, delay, .007, .035, 'square');
      beat++;
      wait += pace;
    }
  }
  function effect(name, x, y, n) {
    view.burst(name, x, y, n);
    if (name === 'stomp') hitch = .055;
    if (name === 'chain') {
      const f = 523 * 2 ** ([0, 2, 4, 7, 9, 12][Math.min(n, 6) - 1] / 12);
      tone(f);
      tone(f * 1.5, .05);
      if (n >= 4) [2, 2.5, 3].forEach((m, i) => tone(f * m, .1 + i * .06));
    }
    if (name === 'enter' || name === 'leave') [523, 392, 294, 196].forEach((f, i) => tone(f, i * .07));
    if (name === 'pop') [196, 330, 523, 784].forEach((f, i) => tone(f, i * .035));
    if (name === 'gift') collect(run.state.score);
    if (name === 'water') tone(420);
    if (name === 'jump') { tone(349); tone(523, .06); }
    if (name === 'stomp') { tone(294); tone(587, .05); }
    if (name === 'spring') [262, 392, 587, 880].forEach((f, i) => tone(f, i * .045));
    if (name === 'item') [392, 494, 587].forEach((f, i) => tone(f, i * .06));
    if (name === 'cocoa') [523, 659, 784, 1046].forEach((f, i) => tone(f, i * .07));
    if (name === 'bauble') [988, 1318, 1568].forEach((f, i) => tone(f, i * .08));
    if (name === 'crack') tone(156);
    if (name === 'elf') { tone(784); tone(523, .06); }
    if (name === 'douse') [587, 740, 880].forEach((f, i) => tone(f, i * .075));
    if (name === 'hit' || name === 'fall') {
      lastHit = name;
      tone(196);
      tone(110, .11);
    }
    if (name === 'won') [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i * .115));
  }
  function reset() {
    victory = hitch = song = beat = wait = 0;
    view?.reset();
    run = createFireRun(level, effect, begin('fire'));
    $('#score span').textContent = '0';
  }
  function choose(i) {
    level = (i + levels.length) % levels.length;
    levels.forEach((el, j) => el.setAttribute('aria-pressed', j === level));
    document.activeElement.blur();
    reset();
  }
  async function open(town) {
    fromTown = town;
    $('#fire').hidden = false;
    $('#fireBack').textContent = town ? '‹ Town' : '‹ Cast';
    $('#fireExit').textContent = town ? 'Back to town' : 'Back to cast';
    $('#score').setAttribute('aria-label', 'Raw score this run');
    show('ready');
    choose(level);
    if (!view) {
      go.disabled = true;
      go.textContent = 'Loading…';
      const art = ['rooftops', 'fire-sprites', 'fire-steve-gemini', 'fire-extras', 'fire-parcel', 'fire-climb', 'fire-landing'].map(file => {
        const img = new Image();
        img.src = 'assets/' + file + '.png';
        return img;
      });
      art.push(props);
      try {
        await Promise.all(art.map(img => img.decode()));
      } catch {
        go.textContent = 'Retry loading';
        go.disabled = false;
        return;
      }
      view = createFireView($('#roofs'), art);
      $('#fireResult canvas').getContext('2d').drawImage(art[2], 768, 256, 256, 256, 0, 0, 256, 256);
      go.textContent = 'Start rescue';
      go.disabled = false;
    }
    view.resize();
  }
  function leave() {
    show('off');
    setSideways(false);
    $('#fire').hidden = true;
    $('#score').setAttribute('aria-label', 'Total presents');
    exit();
  }
  function start() {
    if (go.disabled) return;
    if (!view) return open(fromTown);
    if (mode === 'won' && level < 2) choose(level + 1);
    else if (mode !== 'paused') reset();
    show('running');
    status();
    tone(659);
    tone(988, .08);
  }
  function result(next) {
    showPayout();
    show(next);
    const s = run.state;
    const paused = next === 'paused', won = next === 'won';
    $('#fireResult h2').textContent = paused ? 'Paused' : won ? 'Santa’s all clear!' : 'Out of hearts!';
    $('#fireResult p').textContent = paused ? 'Stomp elves in a row without landing. Four in a row wins back a heart!'
      : won ? 'Every chimney is safe for Santa.'
      : lastHit === 'fall' ? 'Get a running start and hold jump for the wide gaps!'
      : 'Wait for flames to drop, and never stomp a spiky one!';
    $('#fireStats').textContent = s.cleared + '/' + s.roofs.length + ' fires  •  ' +
      s.golden + '/3 ornaments  •  ' + (s.score - s.bonus) + '/' + s.total + ' presents' +
      (s.bonus ? '  •  +' + s.bonus + ' chain bonus' : '');
    again.textContent = paused ? 'Resume' : won && level < 2 ? 'Next level' : 'Play again';
  }
  function pause() {
    if (mode === 'running') result('paused');
  }
  levels.forEach((btn, i) => btn.onclick = () => choose(i));
  go.onclick = again.onclick = start;
  $('#fireExit').onclick = $('#fireBack').onclick = leave;
  $('#fireMenu').onclick = () => { show('ready'); reset(); };
  $('#firePause').onclick = pause;
  function setSideways(on) {
    $('#app').classList.toggle('fireSideways', on);
    rotate.textContent = on ? 'Upright' : 'Sideways';
    rotate.setAttribute('aria-pressed', on);
  }
  function resize() {
    if (innerWidth > innerHeight) setSideways(false);
    view?.resize();
    view?.draw(run.state, 0, mode === 'ready', victory);
  }
  rotate.onclick = () => {
    letGo();
    setSideways(!$('#app').classList.contains('fireSideways'));
    rotate.blur();
    resize();
  };
  function approachingLadder() {
    const p = run.state.player;
    const ladder = run.ladderAt(true, 70);
    return ladder && (Math.abs(ladder.x - p.x) <= 26 || (ladder.x - p.x) * p.vx > 0);
  }
  function press(id, action) {
    // Keep the original Up/W jump away from ladders. Space always jumps.
    if (action === 'up' && typeof id === 'string' && !run.state.player.ladder && !approachingLadder())
      action = 'jump';
    held.set(id, action);
    if (action === 'jump') run.jump();
    if (action === 'water') run.shoot();
  }
  function centerStick() {
    stickId = null;
    horizontal = climb = 0;
    sprint = false;
    stick.classList.remove('running');
    knob.style.transform = '';
  }
  function steer(e) {
    if (e.pointerId !== stickId) return;
    const box = stick.getBoundingClientRect(), radius = box.width / 2;
    let x = (e.clientX - box.left) / radius - 1;
    let y = (e.clientY - box.top) / radius - 1;
    if ($('#app').classList.contains('fireSideways')) [x, y] = [y, -x];
    // Ignore thumb drift near center and near each axis, but allow deliberate diagonals.
    horizontal = Math.abs(x) > Math.max(.17, Math.abs(y) * .6) ? Math.sign(x) : 0;
    climb = Math.abs(y) > Math.max(.22, Math.abs(x) * .7) ? -Math.sign(y) : 0;
    // Leave a little slack so a steady run doesn't flicker back to walking.
    sprint = !!horizontal && Math.abs(x) >= (sprint ? .55 : .68);
    stick.classList.toggle('running', sprint);
    const scale = radius / Math.max(1, Math.hypot(x, y) / .64);
    knob.style.transform = 'translate(' + x * scale + 'px,' + y * scale + 'px)';
  }
  stick.onpointerdown = e => {
    e.preventDefault();
    if (stickId !== null) return;
    stickId = e.pointerId;
    stick.setPointerCapture(stickId);
    steer(e);
  };
  stick.onpointermove = steer;
  stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = e => {
    if (e.pointerId === stickId) centerStick();
  };
  stick.oncontextmenu = e => e.preventDefault();
  for (const btn of document.querySelectorAll('#fireControls button')) {
    btn.onpointerdown = e => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      press(e.pointerId, btn.dataset.action);
    };
    btn.onlostpointercapture = e => lift(e.pointerId);
    btn.oncontextmenu = e => e.preventDefault();
  }
  function keydown(e, key) {
    if (e.target.closest('button') && (key === 'enter' || (key === ' ' && mode !== 'running'))) return;
    if (!controls[key] && !['p', 'escape', 'enter'].includes(key)) return;
    e.preventDefault();
    if (e.repeat || mode === 'celebrate') return;
    if (key === 'escape' || key === 'p') {
      if (mode === 'running') pause();
      else if (mode === 'paused') start();
      else if (key === 'escape') leave();
    } else if (mode === 'running') {
      if (controls[key]) press(key, controls[key]);
    } else if (key === 'enter' || key === ' ') start();
    else if (mode === 'ready' && ['left', 'right'].includes(controls[key]))
      choose(level + (controls[key] === 'left' ? -1 : 1));
  }
  function routeHint(s) {
    const p = s.player, press = touchControls.matches ? 'Slide down' : 'Press ↓';
    if (s.travel) return '';
    if (p.chain > 1) return p.chain + ' in a row!';
    if (s.room) {
      if (p.x > s.room.end - 170) return 'Up the chimney →';
      if (s.room.kind === 'parlor') return 'Bounce on the sofa!';
      if (s.room.kind === 'kitchen') return 'Stomp the cookies without landing!';
      return s.baubles.some(b => !b.taken && b.x > s.room.left) ? 'Climb to the golden ornament!' : '';
    }
    const vent = s.roofs.find(r => r.room && !r.lit && Math.abs(p.x - r.chimney) < 60);
    if (vent && !p.ladder) return p.roof === vent.cap ? press + ' to drop down the chimney!' : 'Hop back on the chimney!';
    if (p.ladder?.rescue) return 'Hold ↑ to climb back up!';
    if (p.ladder) return 'Jump off or climb for presents!';
    if (s.roofs.some(r => r.lit && p.x > r.chimney + 50)) return '← Fire behind you!';
    if (s.cleared === s.roofs.length) return 'Grab the flagpole up high →';
    const lookout = s.ladders.find(l => !l.rescue && p.roof === l.top);
    if (lookout?.roof === s.roofs[0]) {
      if (level > 0) return 'Run and jump at the edge!';
      return touchControls.matches ? 'Push all the way right to follow the presents!' : 'Hold Shift + → to follow the presents!';
    }
    if (lookout) return level > 0 ? 'Hop for the high present!' : 'Hold ↓ to climb down';
    if (p.roof && approachingLadder()) return 'Hold ↑ to climb!';
    if (s.elves.some(e => e.parade && !e.dead && Math.abs(e.x - p.x) < 260)) return 'Bounce from elf to elf!';
    if (s.cleared) return '';
    if (p.x < 134 && s.ledges[0].hit === null) return 'Hit the big present from below!';
    return 'Land on the chimney when the flame drops!';
  }
  function status() {
    const s = run.state;
    const hearts = '♥'.repeat(s.hearts) + '♡'.repeat(s.maxHearts - s.hearts);
    const count = s.cleared + '/' + s.roofs.length + ' fires out';
    const golden = '●'.repeat(s.golden) + '○'.repeat(3 - s.golden);
    const hint = routeHint(s);
    for (const [id, value] of [['#hearts', hearts], ['#baubles', golden], ['#fireCount', count], ['#fireHint', hint]]) {
      if ($(id).textContent !== value) $(id).textContent = value;
    }
  }
  function tick(dt) {
    if (!view) return;
    if (mode === 'running') {
      const actions = [...held.values()];
      const dir = horizontal || Number(actions.includes('right')) - Number(actions.includes('left'));
      const vertical = climb || Number(actions.includes('up')) - Number(actions.includes('down'));
      const frozen = Math.min(hitch, dt);
      hitch -= frozen;
      const keyboardRun = held.has('x') || held.has('f') || actions.includes('run');
      run.update(dt - frozen, dir, sprint || keyboardRun, vertical);
      music(dt);
      status();
      if (run.state.status === 'lost') result('lost');
      if (run.state.status === 'won') show('celebrate');
    }
    if (mode === 'celebrate' && (victory += dt) > 1.7) result('won');
    if (!$('#fireOverlay').hidden) return;
    view.draw(run.state, dt, mode === 'ready', victory);
  }
  return { open, pause, tick, keydown, keyup: lift, resize,
    get active() { return mode !== 'off'; } };
}
