'use strict';

// Measure the floor in units of screen height. The sides move with the
// viewport, and a narrow phone still has room for five separate drops.
function createWrapRun(random = Math.random, emit = () => {}, gear = false) {
  const height = 360, speed = 264;
  const fallSpeed = distance => 72 + Math.min(80, Math.max(0, distance - 260) / 55);
  const player = { x: 216, y: 220, row: 0, flip: false, stride: 0 };
  const state = {
    player, width: 432, height, unit: 1, speed, score: 0, wrapped: 0, lost: '',
    items: [{ type: 'box', x: player.x, y: -18, number: 1, rate: 1, crossAt: 238 }],
    pirate: null, shield: gear, slow: 0, grace: 0, distance: 0,
  };
  const choose = list => list[Math.floor(random() * list.length)];
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  let count = 1, lastX = player.x, nextDrop = 0, nextRaid = 4;
  const flights = [];
  let power = 'shield', nextPower = 3, steps = [], direction = 1;

  function resize(aspect) {
    const width = height * aspect, ratio = width / state.width;
    if (Math.abs(ratio - 1) < .00001) return;
    player.x *= ratio;
    for (const item of state.items) {
      item.x *= ratio;
      if (item.flight) {
        item.aim *= ratio;
        item.drift *= ratio;
        item.sway *= ratio;
      }
      if (item.landX !== undefined) item.landX *= ratio;
    }
    if (state.pirate) state.pirate.x *= ratio;
    lastX *= ratio;
    state.width = width;
    state.unit = Math.min(1, width / 270);
    state.speed = speed * Math.max(.7, Math.min(1, width / 390), width / 540);
    // Don't let a rotation squeeze a hazard into a planned catch.
    if (ratio < 1) {
      state.items = state.items.filter(item => item.type !== 'junk' ||
        !state.items.some(box => box.type === 'box' && Math.abs(box.y - item.y) < 60 &&
          Math.abs((box.aim ?? box.x) - item.landX) < 44 * state.unit));
    }
  }

  // Schedule the moment each box crosses Red's starting height. A floater
  // can enter before a faster box that's due to be caught first.
  function throwBox(aim) {
    if (!flights.length) flights.push('fly', 'fly', 'float', 'float', 'drop', 'drop');
    const [flight] = flights.splice(Math.floor(random() * flights.length), 1);
    const { width, unit, distance } = state;
    const crossAt = nextDrop + 238;
    const fast = flight === 'fly', slow = flight === 'float';
    const rate = fast ? 1.38 + random() * .39 :
      slow ? .64 + random() * .15 : .93 + random() * .2;
    // Start the opening pair far enough apart to see each entry.
    const travel = Math.abs(aim - lastX) / state.speed;
    // Even the longest diagonal leaves time to react once the box is visible.
    const visibleLimit = 215 / (fallSpeed(crossAt) * (.35 + travel));
    const speed = clamp(rate, 238 / (crossAt - 66), visibleLimit);
    const side = random() < .5 ? -1 : 1;
    const reach = fast ? Math.min(width * .44, 210) : width * .13;
    let drift = side * reach * (.52 + random() * .48);
    const edge = 24 * unit;
    if (aim - drift < edge || aim - drift > width - edge) drift *= -1;
    const sway = slow ? side * unit * (19 + random() * 14) : 0;
    const box = { type: 'box', number: ++count, flight, rate: speed, crossAt, aim, drift, sway,
      y: 220 + (distance - crossAt) * speed };
    steerBox(box);
    state.items.push(box);
  }

  function steerBox(box) {
    const dy = Math.max(-238, box.y - 220);
    const edge = 19 * state.unit;
    const x = box.aim + box.drift * dy / 238 + box.sway * Math.sin(dy / 31);
    // Bank off the side instead of sliding down it.
    const right = state.width - edge;
    const bounce = x < edge || x > right;
    box.x = x < edge ? 2 * edge - x : x > right ? 2 * right - x : x;
    box.slope = (bounce ? -1 : 1) * (box.drift / 238 + box.sway / 31 * Math.cos(dy / 31));
  }

  function nextBox() {
    const { width, unit, speed, distance, items } = state;
    const pace = (fallSpeed(distance) - 72) / 80;
    // Mix single throws, fast doubles, diagonal runs and switchbacks.
    // Choose a new stride and timing for each throw, even inside a run.
    if (!steps.length) {
      steps = choose([[1], [1, 0], [1, 1, 1], [1, -1, 1], [1, 0, -1], [1, -1]]);
      direction = random() < .5 ? -1 : 1;
    }
    const step = steps.shift();
    const stride = step ? (.22 + random() * (.48 + .35 * pace)) * speed : random() * 22 * unit;
    const edge = 25 * unit;
    let x = lastX + direction * (step || 1) * stride;
    if (x < edge || x > width - edge) {
      direction *= -1;
      x = lastX + direction * (step || 1) * stride;
    }
    x = clamp(x, edge, width - edge);
    // Leave a route at y=220. Budget a reaction and travel time at the
    // speed the box will reach by then, plus room to clear the last drop.
    const travel = Math.abs(x - lastX) / speed;
    const gap = 48 + fallSpeed(distance + 520) * (.29 + travel) +
      (step ? 8 + random() ** 2 * (74 - 25 * pace) : 0);
    const startY = distance - nextDrop - 18;
    nextDrop += gap;
    throwBox(x);

    // Junk drops between boxes in uneven bursts. It can drift in from
    // either side, but settles clear of the route before reaching Red.
    const margin = 46 * unit;
    const left = Math.min(x, lastX) - margin, right = Math.max(x, lastX) + margin;
    const sweep = random() < .5 ? -1 : 1;
    const burst = random() < .33 + .35 * pace;
    let offset = (count === 2 ? .49 : .12 + random() * .27) * gap;
    const length = burst ? 2 + Math.floor(random() * 3) : random() < .22 ? 0 : 1;
    const spans = [];
    if (left > edge) spans.push([edge, left]);
    if (right < width - edge) spans.push([right, width - edge]);
    for (let i = 0; i < length && offset < gap - 6; i++) {
      const y = startY - offset;
      if (!spans.length) break;
      const [lo, hi] = choose(spans);
      const landX = lo + random() * (hi - lo);
      const bend = sweep * (.08 + random() * .23) * width;
      const from = clamp(landX - bend, edge, width - edge);
      const crowded = items.some(o => Math.abs(o.y - y) < 38 * unit &&
        (Math.abs((o.landX ?? o.x) - landX) < margin || Math.abs(o.x - from) < margin));
      if (!crowded) items.push({ type: 'junk', art: choose(['boot','can']), x: from, landX, y });
      offset += 16 + random() * 32;
    }
    if (count === nextPower) {
      const y = startY - gap * (.36 + random() * .32);
      const px = lastX + (x - lastX) * random();
      if (!items.some(o => Math.hypot(o.x - px, o.y - y) < 39 * unit)) {
        items.push({ type: power, x: px, y });
        power = power === 'shield' ? 'snow' : 'shield';
      }
      nextPower += 3 + Math.floor(random() * 4);
    }
    lastX = x;
  }

  function danger(reason, item) {
    if (state.shield || state.grace > 0) {
      if (!state.grace) {
        state.shield = false;
        state.grace = 1;
        emit('save', player);
      }
    } else {
      state.lost = reason;
      emit('lost', item);
    }
  }

  function raid(fall) {
    const { width, unit, items } = state;
    if (!state.pirate) {
      const target = items.find(i => i.type === 'box' && i.number >= nextRaid && i.y >= 18);
      if (!target) return;
      const dir = (target.aim ?? target.x) > width / 2 ? 1 : -1;
      state.pirate = { x: dir === 1 ? -26 * unit : width + 26 * unit, y: 110, dir, target };
      nextRaid = target.number + 2 + Math.floor(random() * 4);
    }
    const pirate = state.pirate, box = pirate.target;
    if (box.done) {
      // Red won the race. Run back off the nearest edge.
      pirate.dir = pirate.x < width / 2 ? -1 : 1;
      pirate.x += pirate.dir * fall * width / 120;
      if (pirate.x < -28 * unit || pirate.x > width + 28 * unit) state.pirate = null;
      return;
    }
    fall *= box.rate;
    // Close the horizontal gap by a chosen catch height. Follow the
    // moving box vertically, then pounce. Snow slows both equally.
    const remaining = Math.max(0, 276 - Math.min(20, state.distance / 200) - box.y);
    pirate.x += (box.x - pirate.x) * fall / (remaining + fall);
    pirate.y += (box.y - pirate.y) * fall / (Math.min(48, remaining) + fall);
    if (remaining < 32 && Math.hypot(pirate.x - box.x, pirate.y - box.y) < 25 * unit) {
      box.done = true;
      danger('pirate', box);
      if (!state.lost) state.pirate = null;
    }
  }

  function step(dt, dx, dy) {
    const { width, unit } = state;
    const mag = Math.max(1, Math.hypot(dx, dy));
    const x = clamp(player.x + dx / mag * state.speed * dt, 15 * unit, width - 15 * unit);
    const y = clamp(player.y + dy / mag * speed * dt, 38 * unit, height - 26 * unit);
    const travel = Math.hypot(x - player.x, y - player.y);
    if (travel) {
      player.row = Math.abs(dx) >= Math.abs(dy) ? 1 : dy < 0 ? 2 : 0;
      player.flip = player.row === 1 && dx < 0;
      player.stride += travel / unit;
    } else player.stride = 0;
    player.x = x;
    player.y = y;

    const clock = dt * (state.slow > 0 ? .55 : 1);
    state.slow = Math.max(0, state.slow - dt);
    state.grace = Math.max(0, state.grace - dt);
    const fall = clock * fallSpeed(state.distance);
    // Queue far enough ahead for the slowest flight to start offscreen.
    while (state.distance + 140 >= nextDrop) nextBox();
    state.distance += fall;
    for (const item of state.items) {
      item.y += fall * (item.rate ?? 1);
      if (item.flight) steerBox(item);
      if (item.landX !== undefined && item.y > 0) {
        const fraction = clamp(fall / Math.max(fall, 162 - item.y + fall), 0, 1);
        item.x += (item.landX - item.x) * fraction;
      }
      const hit = item.type === 'junk'
        ? Math.hypot(item.x - x, item.y - y) < 23 * unit
        : Math.hypot(item.x - x, (item.y - y) * .9) < 34 * unit;
      if (hit) {
        item.done = true;
        if (item.type === 'junk') danger('junk', item);
        else if (item.type === 'box') {
          const points = item.y < 120 ? 5 : item.y < 240 ? 3 : 1;
          state.score += points;
          state.wrapped++;
          emit('wrap', item, points);
        } else {
          if (item.type === 'shield') state.shield = true;
          if (item.type === 'snow') state.slow = 5;
          emit(item.type, item);
        }
      } else if (item.type === 'box' && item.y + 16 * unit >= height) {
        danger('miss', item);
        item.done = true;
      } else if (item.y > height + 18 * unit) item.done = true;
      if (state.lost) return;
    }
    raid(fall);
    state.items = state.items.filter(item => !item.done);
  }
  function update(dt, dx = 0, dy = 0) {
    while (dt > 0 && !state.lost) {
      const slice = Math.min(dt, 1 / 120);
      step(slice, dx, dy);
      dt -= slice;
    }
  }
  return { state, update, resize };
}
if (typeof module !== 'undefined') module.exports = createWrapRun;
