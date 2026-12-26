'use strict';

/* Each house is [gap before it, roof width, elevation, elves, extras].
   Extras introduce one hazard at a time, then combine them:
     prize    what the ribbon block holds (a present unless named)
     hidden   a secret block near the left edge
     spring   a spring that reaches a high ledge
     spiky    the last elf on the roof is a spiked one: water only, no stomping
     thrower  the last elf lobs embers
     leap     a fireball jumps out of the gap
     ladder   a lookout at the 'start' or 'end' of a roof
     rescue   a hanging ladder catches short landings
     bridge   how to cross a wide gap: 'sway' moves, 'crumble' falls after a landing
     bauble   a golden ornament over the 'gap' or the 'chimney'
     flue     where the chimney stands, as a fraction of the roof
     parade   a line of elves marching in step, spaced for bouncing along
     flyers   elves on clouds past the end of the last roof's high ledge
     room     what is down the chimney. Its fireplace leads to the next roof. */
const FIRE_ROUTES = [
  [
    [0, 468, 0, 0, { ladder: 'end', room: 'parlor' }],
    [105, 390, 18, 1, { spring: true }],
    [340, 620, 0, 0, { bridge: 'sway', flyers: 3, flue: .16, parade: 4, prize: 'cocoa' }],
    [118, 430, 30, 1, { spiky: true, bauble: 'gap', ladder: 'start', room: 'kitchen' }],
    [130, 400, 0, 0, { prize: 'star' }],
    [125, 700, 20, 0, { flue: .86, parade: 5, room: 'attic' }],
    [390, 380, 34, 1, { bridge: 'crumble', rescue: true, prize: 'cocoa' }],
    [140, 560, 4, 1, { hidden: 'star' }],
  ], [
    [0, 440, 0, 1, { ladder: 'end' }],
    [135, 360, 36, 1, { spring: true }],
    [155, 340, -10, 1, { spiky: true, prize: 'star' }],
    [340, 390, 25, 2, { bridge: 'sway', bauble: 'gap', rescue: true }],
    [165, 350, 0, 1, { leap: true, prize: 'cocoa', hidden: 'gift' }],
    [340, 400, 44, 2, { bridge: 'crumble', thrower: true, ladder: 'start' }],
    [175, 520, 20, 1, { leap: true, spiky: true, bauble: 'chimney' }],
  ], [
    [0, 428, 0, 1],
    [175, 348, 38, 1, { spring: true, spiky: true, ladder: 'start' }],
    [390, 330, 8, 1, { bridge: 'sway', prize: 'cocoa' }],
    [190, 340, 52, 2, { leap: true, thrower: true, ladder: 'start' }],
    [390, 340, -14, 1, { bridge: 'crumble', prize: 'star', hidden: 'cocoa', rescue: true }],
    [185, 368, 34, 2, { leap: true, spiky: true, bauble: 'gap' }],
    [205, 340, -10, 1, { leap: true, thrower: true, prize: 'cocoa' }],
    [390, 350, 42, 2, { bridge: 'sway', thrower: true, rescue: true }],
    [200, 520, 4, 2, { leap: true, spiky: true, bauble: 'chimney' }],
  ],
];

// Rooms sit far past the last roof, each with a flat floor at y = 0.
const FIRE_ROOMS = { parlor: 600, kitchen: 820, attic: 660 };

function createFireRun(level, event = () => {}, gear = false) {
  const WALK = 185, RUN = 320, POLE = 5, BAUBLE = 3;
  // Presents for each stomp in a row without touching down. The fourth also heals.
  const CHAIN = [1, 2, 3, 5];
  // Seconds to sink into a chimney, then to black out on each side of the move.
  const SINK = .35, SHUT = .28;
  // How long each chimney burns and rests. Harder levels leave a shorter rest.
  const [burn, rest] = [[1.3, 2], [1.4, 1.5], [1.4, 1.15]][level];
  const roofs = [], gifts = [], baubles = [], elves = [], ledges = [], leapers = [], springs = [];
  const ladders = [], rooms = [];
  function trail(x, peak, golden, downhill = false) {
    for (const n of [-1, 0, 1]) {
      if (golden && !n) baubles.push({ x, y: peak - 8 });
      else gifts.push({ x: x + n * 43, y: peak + (downhill && n < 0 ? -23 : n * n * 26) });
    }
  }
  function block(x, y, prize, hidden = false) {
    ledges.push({ left: x - 20, end: x + 20, y, bonus: true, hit: null, prize, hidden });
  }
  // Everyone in a line shares one crossing time, so the spacing never changes.
  function march(count, min, max, y, cookie = false) {
    const line = (count - 1) * 96, span = max - min - line;
    for (let j = 0; j < count; j++) {
      elves.push({ min: min + j * 96, max: min + j * 96 + span, crossing: Math.max(1.5, span / 57),
        x: min + j * 96 + span / 2, y, floor: y, dir: -1, stride: j * 6, phase: j,
        spiky: false, reload: null, parade: true, cookie });
    }
  }
  let end = 0;
  for (const [i, [gap, width, height, count, extra = {}]] of FIRE_ROUTES[level].entries()) {
    const left = end + gap, y = -height;
    const chimney = left + Math.round(width * (extra.flue || (i % 2 ? .62 : .54)));
    if (i) {
      const prev = roofs[i - 1].y, mid = end + gap / 2, top = Math.min(prev, y) - 44;
      const golden = extra.bauble === 'gap';
      if (extra.bridge === 'sway') {
        const half = level < 2 ? 59 : 46;
        ledges.push({ left: mid - half, end: mid + half, y: top, mid, half,
          sway: level < 2 ? 38 : 54, pace: level < 2 ? 1.25 : 1.6 });
        trail(mid, top - 125, golden);
      } else if (extra.bridge === 'crumble') {
        for (const t of [.32, .68]) {
          const x = end + gap * t;
          ledges.push({ left: x - 40, end: x + 40, y: top, home: top, crumble: true, stood: null });
          gifts.push({ x, y: top - 60 });
        }
      } else {
        // On Easy, running straight off the first lookout sweeps the whole row.
        trail(mid, (prev + y) / 2 - 153, golden, level === 0 && i === 1);
      }
      for (let j = 0; j < (extra.flyers || 0); j++) {
        const x = end + 142 + j * 96, high = prev - 150;
        elves.push({ min: x - 7, max: x + 7, crossing: 1.5, x, y: high, floor: high,
          dir: -1, stride: 0, phase: j, spiky: false, reload: null, cloud: true });
      }
      if (extra.leap) leapers.push({ x: mid, y: 230, base: 190,
        height: 330 + Math.max(height, -prev), phase: i * .7 });
    }
    end = left + width;
    // Lit chimneys are solid and flare up on a timer.
    roofs.push({ left, end, chimney, y, lit: true, flame: 0, phase: i * .9,
      cap: { left: chimney - 25, end: chimney + 25, y: y - 44 } });
    gifts.push({ x: left + (extra.flue < .3 ? 36 : i ? 86 : 158), y: y - 36 });
    if (extra.bauble === 'chimney') baubles.push({ x: chimney, y: y - 122 });
    if (extra.hidden) block(left + 44, y - 127, extra.hidden, true);
    if (i % 2) {
      ledges.push({ left: chimney - 59, end: chimney + 59, y: y - 126 });
      gifts.push({ x: chimney, y: y - 163 });
    } else block(i ? chimney + 76 : 154, y - 127, extra.prize || 'gift');
    const roof = roofs[i];
    if (extra.ladder) {
      const x = extra.ladder === 'end' ? end - 94 : left + 52;
      const top = { left: x - 32, end: x + 78, y: y - 184 };
      ledges.push(top);
      ladders.push({ x, top, bottom: y, roof });
      gifts.push({ x, y: top.y - 36 });
      // Later lookouts reward a hop toward the chimney ledge.
      if (level && extra.ladder === 'start') gifts.push({ x: x + 106, y: top.y - 87 });
      else gifts.push({ x: x + 49, y: top.y - 36 });
    }
    if (extra.rescue) ladders.push({ x: left - 12, top: roof, bottom: y + 112, rescue: true });
    if (extra.spring) {
      springs.push({ x: chimney + 86, y, sprung: -9 });
      ledges.push({ left: end - 30, end: end + 80, y: y - 250 });
      baubles.push({ x: end + 26, y: y - 288 });
    }
    if (extra.room) {
      roof.room = { kind: extra.room, y: 0, chimney, out: i + 1 };
      rooms.push(roof.room);
    }
    if (extra.parade) march(extra.parade, extra.flue < .5 ? chimney + 62 : left + 64,
      extra.flue < .5 ? end - 34 : chimney - 62, y);
    for (let j = 0; j < count; j++) {
      const min = j ? chimney + 48 : i ? left + 104 : chimney + 46;
      const max = j || !i ? end - 32 : chimney - 44;
      // Short roofs need a slower pace so the elf has time to finish a stride.
      const crossing = Math.max(1.5, (max - min) / (57 + level * 32));
      const last = j === count - 1;
      elves.push({ min, max, crossing, x: (min + max) / 2, y, floor: y,
        dir: -1, stride: 0, phase: i * 2 + j, spiky: !!extra.spiky && last,
        // Throwers reload only while Steve is near.
        reload: extra.thrower && last ? 1.2 : null });
    }
  }
  rooms.forEach((room, i) => {
    const x = room.left = end + 2000 + i * 2000;
    room.end = x + FIRE_ROOMS[room.kind];
    room.out = roofs[room.out];
    room.floor = { left: x, end: room.end, y: 0, floor: true };
    ledges.push(room.floor);
    const shelf = (a, width, y) => ledges.push({ left: x + a, end: x + a + width, y });
    const present = (a, y) => gifts.push({ x: x + a, y });
    if (room.kind === 'parlor') {
      springs.push({ x: x + 210, y: 0, sprung: -9, sofa: true });
      for (const [a, y] of [[168, -172], [210, -198], [252, -172]]) present(a, y);
      for (const a of [350, 393, 436]) { present(a, -36); present(a, -130); }
    } else if (room.kind === 'kitchen') {
      march(5, x + 200, room.end - 134, 0, true);
      for (const a of [290, 386, 482, 578]) present(a, -168);
    } else {
      block(x + 160, -127, 'gift');
      block(x + 200, -127, 'gift');
      shelf(276, 96, -64);
      shelf(410, 84, -122);
      for (const a of [302, 345]) present(a, -100);
      present(452, -158);
      baubles.push({ x: x + 540, y: -192 });
    }
  });
  const player = { x: 76, y: 0, dir: 1, vx: 0, vy: 0, roof: roofs[0], stride: 0,
    shield: 0, star: 0, skid: false, ladder: null, chain: 0, landed: -9 };
  const total = gifts.length + ledges.filter(b => b.bonus).length + baubles.length * BAUBLE + POLE;
  const state = { level, roofs, elves, gifts, baubles, golden: 0, ledges, ladders, leapers, springs, rooms, room: null, travel: null, bonus: 0, embers: [],
    items: [], total, player, bolts: [], time: 0, hearts: gear ? 4 : 3, maxHearts: gear ? 4 : 3, cleared: 0, score: 0, finish: end - 62,
    status: 'running', cooldown: 0 };
  // `rising` lets a held jump float; `launched` keeps a spring at full height.
  let grace = 0, queued = 0, holding = false, rising = false, launched = false, shot = 0;
  let checkpoint = 76, floor = roofs[0];

  function reached(r) {
    if (floor === r) return;
    checkpoint = Math.max(r.left + 38, Math.min(r.end - 38, player.x));
    floor = r;
  }

  function present(x, y, count = 1) {
    for (let i = 0; i < count; i++) {
      state.score++;
      event('gift', x, y);
    }
  }
  // Total counts only what is laid out in the level. Chains pay on top of it.
  function chain(x, y) {
    const pay = CHAIN[Math.min(player.chain++, CHAIN.length - 1)];
    state.bonus += pay;
    present(x, y, pay);
    if (player.chain >= CHAIN.length) state.hearts = Math.min(state.maxHearts, state.hearts + 1);
    event('chain', x, y, player.chain);
  }
  function enter(room, leaving = false) {
    state.travel = { room, leaving, age: leaving ? SINK : 0, sink: SINK, shut: SHUT, moved: false };
    state.bolts = [];
    queued = 0;
    Object.assign(player, { vx: 0, vy: 0, skid: false, chain: 0 });
    if (!leaving) player.x = room.chimney;
    event(leaving ? 'leave' : 'enter', player.x, player.y);
  }
  // The rest of the town holds still while Steve is in a chimney.
  function travel(dt) {
    const t = state.travel, { room, leaving } = t;
    t.age += dt;
    if (!t.moved && t.age >= SINK + SHUT) {
      t.moved = true;
      player.dir = 1;
      if (leaving) {
        state.room = null;
        Object.assign(player, { x: room.out.chimney, y: room.out.cap.y, roof: null });
      } else {
        state.room = room;
        Object.assign(player, { x: room.left + 70, y: -200, roof: null });
      }
    }
    if (t.age < SINK + 2 * SHUT) return;
    state.travel = null;
    if (!leaving) return;
    // Shoot out of the next chimney and blow its fire out from below.
    player.vy = -600;
    player.shield = Math.max(player.shield, 1.2);
    launched = true;
    rising = false;
    reached(room.out);
    douse(room.out);
    event('pop', player.x, player.y);
  }
  function hurt(fall) {
    if ((player.shield > 0 || player.star > 0) && !fall) return;
    if (state.hearts === 0) return;
    if (--state.hearts === 0) state.status = 'lost';
    event(fall ? 'fall' : 'hit', player.x, player.y - 32);
    player.shield = 1.6;
    player.chain = 0;
    if (fall && state.hearts) {
      Object.assign(player, { x: checkpoint, y: floor.y, roof: floor, vx: 0, vy: 0, star: 0 });
      queued = 0;
    }
  }
  function douse(r) {
    if (!r.lit) return;
    r.lit = false;
    r.doused = state.time;
    state.cleared++;
    event('douse', r.chimney, r.y - 60);
  }
  function defeat(elf, how) {
    elf.dead = how;
    elf.died = state.time;
    event(how, elf.x, elf.y - 24);
  }

  // Water skips along the roofs, and only two shots can be out at once.
  function water(dt) {
    state.cooldown -= dt;
    shot -= dt;
    if (shot > 0 && state.cooldown <= 0 && state.bolts.length < 2) {
      shot = 0;
      state.cooldown = .2;
      state.bolts.push({ x: player.x + player.dir * 13, y: player.y - 34, dir: player.dir, vy: 40, age: 0 });
      event('water');
    }
    state.bolts = state.bolts.filter(b => {
      const before = b.y;
      b.age += dt;
      b.x += b.dir * dt * 460;
      b.vy += 1500 * dt;
      b.y += b.vy * dt;
      if (state.room && b.y > -6) {
        b.y = -6;
        b.vy = -300;
      }
      for (const r of roofs) {
        if (b.x < r.left || b.x > r.end) continue;
        if (Math.abs(b.x - r.chimney) < 25 && b.y > r.cap.y - 8 - r.flame * 48) {
          // Water has to go in over the rim. The brick sides stop it.
          if (before <= r.cap.y + 8) douse(r);
          return false;
        }
        if (b.y > r.y - 6) {
          if (before > r.y + 4) return false;
          b.y = r.y - 6;
          b.vy = -300;
        }
      }
      for (const elf of elves) {
        if (!elf.dead && Math.abs(elf.x - b.x) < 23 && Math.abs(elf.y - 24 - b.y) < 32) {
          defeat(elf, 'elf');
          return false;
        }
      }
      return b.age < 1.1 && b.y < 200;
    });
  }

  function shift(ride) {
    for (const b of ledges) {
      if (b.sway) {
        const left = b.mid + b.sway * Math.sin(state.time * b.pace) - b.half;
        if (ride === b) player.x += left - b.left;
        b.left = left;
        b.end = left + 2 * b.half;
      }
      if (b.crumble && b.stood !== null) {
        const age = state.time - b.stood;
        if (age > 3.2) {
          b.y = b.home;
          b.stood = null;
        } else if (age > .5) b.y = b.home + 700 * (age - .5) ** 2;
      }
    }
  }

  // A normal ladder is opt-in. Only the hanging ones catch a fall, and
  // only once Steve has actually missed the lip of the roof.
  function ladderAt(up, reach = 26) {
    const p = player;
    return ladders.find(l => !l.rescue && Math.abs(p.x - l.x) <= reach &&
      (up ? p.y > l.top.y && p.y <= l.bottom : p.y >= l.top.y && p.y < l.bottom));
  }

  function climb(dt, dir, vertical) {
    const p = player;
    if (!p.ladder && queued <= 0) {
      if (vertical && p.vy >= 0) p.ladder = ladderAt(vertical > 0) || null;
      if (!p.ladder && p.vy > 0 && !p.roof) {
        p.ladder = ladders.find(l => l.rescue && p.x <= l.top.left &&
          p.x >= l.x - 22 && p.y >= l.top.y + 44 && p.y <= l.bottom) || null;
      }
    }
    const l = p.ladder;
    if (!l) return false;
    if (dir) p.dir = dir;
    if (queued > 0 || (!vertical && dir && !l.rescue)) {
      // Push off a rung with enough speed to steer into the next jump.
      grace = queued > 0 ? .085 : 0;
      p.vx = dir * (queued > 0 ? WALK : 80);
      p.ladder = null;
      return false;
    }
    p.roof = null;
    p.skid = rising = launched = false;
    p.vx = p.vy = grace = 0;
    // Ease sideways onto the rails instead of snapping to their center.
    p.x += (l.x - p.x) * (1 - Math.exp(-dt * 26));
    const step = l.rescue ? (vertical > 0 || dir > 0 ? 1 : 0) : vertical;
    p.y -= step * dt * 212;
    if (p.y <= l.top.y || (!l.rescue && p.y >= l.bottom)) {
      p.roof = p.y <= l.top.y ? l.top : l.roof;
      if (l.rescue) p.x = l.top.left + 8;
      p.y = p.roof.y;
      p.ladder = null;
      if (p.roof !== l.top || l.rescue) reached(p.roof);
    }
    return true;
  }

  function move(dt, dir, sprint, vertical) {
    const p = player, ride = p.roof;
    const before = p.y;
    if (climb(dt, dir, vertical)) return before;
    if (dir) p.dir = dir;
    // Speed builds up, and turning at a run makes Steve skid.
    const goal = dir * (sprint ? RUN : WALK);
    const turning = dir * p.vx < 0;
    p.skid = !!ride && turning && Math.abs(p.vx) > 90;
    const rate = turning ? 1500 : dir && Math.abs(p.vx) < Math.abs(goal) ? 640 : 950;
    // Letting go in the air keeps most of the speed.
    const accel = (ride ? rate : dir ? rate * .8 : 260) * dt;
    p.vx += Math.max(-accel, Math.min(accel, goal - p.vx));
    if (ride) grace = .085;
    if (queued > 0 && grace > 0) {
      queued = grace = 0;
      p.vy = -600 - 40 * Math.min(1, Math.abs(p.vx) / RUN);
      p.roof = null;
      rising = true;
      launched = false;
      event('jump', p.x, p.y);
    }
    queued -= dt;
    grace -= dt;
    const from = p.x;
    const room = state.room;
    p.x = Math.max(room ? room.left + 24 : 22, Math.min(room ? room.end - 30 : end - 20, p.x + p.vx * dt));
    if (p.vy >= 0) rising = launched = false;
    // Holding jump carries Steve higher. Letting go cuts the jump short.
    const gravity = launched || rising && holding ? 1250 : rising ? 3400 : 2000;
    p.vy = Math.min(640, p.vy + gravity * dt);
    p.y += p.vy * dt;
    if (room && p.y < -205) {
      p.y = -205;
      p.vy = Math.max(0, p.vy);
    }
    p.roof = null;
    function land(b) {
      if (p.vy > 260) {
        p.landed = state.time;
        event('land', p.x, b.y);
      }
      // A star keeps the count going while Steve runs along the roof.
      if (p.star <= 0) p.chain = 0;
      p.y = b.y;
      p.vy = 0;
      p.roof = b;
      p.stride += Math.abs(p.vx * dt);
      if (b.crumble && b.stood === null) {
        b.stood = state.time;
        event('crack', p.x, b.y);
      }
    }
    for (const r of roofs) {
      if (p.x < r.left - 7 || p.x > r.end + 7) continue;
      if (before <= r.y && p.y >= r.y) {
        land(r);
        reached(r);
      } else if (before > r.y && p.y > r.y) {
        // A missed landing cannot pass sideways through the wall.
        p.x = p.x < r.left + 12 ? r.left - 8 : r.end + 8;
        p.vx = 0;
      }
      const cap = r.cap;
      if (p.x > cap.left - 9 && p.x < cap.end + 9 && p.y >= cap.y && before <= r.y) {
        if (before <= cap.y) land(cap);
        else {
          p.x = from < r.chimney ? cap.left - 9 : cap.end + 9;
          p.vx = 0;
        }
      }
    }
    for (const b of ledges) {
      if (p.x < b.left - 7 || p.x > b.end + 7) continue;
      const secret = b.hidden && b.hit === null;
      const falling = b.crumble && b.y > b.home;
      if (!secret && !falling && before <= b.y && p.y >= b.y) land(b);
      // Steve's helmet hits the underside of a parcel. Snowy ledges allow jumps through.
      const bump = b.y + 40 + 69;
      if (b.bonus && before >= bump && p.y < bump) {
        p.y = bump;
        p.vy = 70;
        if (b.hit !== null) continue;
        b.hit = state.time;
        const x = b.left + 20;
        if (b.prize === 'gift') present(x, b.y);
        else {
          state.items.push({ kind: b.prize, x, y: b.y, dir: 1, vy: -230 });
          event('item', x, b.y);
        }
      }
    }
    for (const s of springs) {
      if (Math.abs(p.x - s.x) > (s.sofa ? 46 : 24) || p.vy <= 0 || before > s.y - 20 || p.y < s.y - 20) continue;
      p.y = s.y - 20;
      p.vy = s.sofa ? -640 : -930;
      p.roof = null;
      launched = true;
      s.sprung = state.time;
      event('spring', s.x, s.y - 20);
    }
    return before;
  }

  function touches(x, y, reach) {
    return Math.abs(x - player.x) < reach + 11 && y > player.y - 62 - reach && y < player.y + reach - 4;
  }

  function hazards(dt, before) {
    const p = player;
    for (const r of roofs) {
      const t = (state.time + r.phase) % (burn + rest);
      r.flame = !r.lit ? 0 : Math.max(0, Math.min(1, (t - rest) / .22, (burn + rest - t) / .22));
      r.warn = r.lit && t > rest - .5 && t < rest;
      if (!r.lit) continue;
      if (r.flame > .3 && Math.abs(p.x - r.chimney) < 27 &&
        p.y > r.cap.y - r.flame * 42 && p.y <= r.cap.y + 1) hurt(false);
      // Landing on the rim smothers the fire, even if it burns Steve first.
      if (p.roof === r.cap) douse(r);
    }
    for (const f of leapers) {
      const t = (state.time + f.phase) % 2.9 / 1.6;
      f.rising = t < .5;
      f.y = t < 1 ? f.base - f.height * (1 - (2 * t - 1) ** 2) : f.base + 40;
      if (touches(f.x, f.y, 13)) hurt(false);
    }
    for (const elf of elves) {
      if (elf.dead) continue;
      // Ease to a stop at each end and face the actual direction of travel.
      const angle = Math.PI * state.time / elf.crossing;
      const x = elf.min + (elf.max - elf.min) * (1 - Math.sin(angle)) / 2;
      elf.stride += Math.abs(x - elf.x);
      if (x !== elf.x) elf.dir = Math.sign(x - elf.x);
      elf.x = x;
      const hops = level === 2 && elf.reload === null && !elf.spiky;
      elf.y = elf.floor - (elf.cloud || elf.cookie ? 5 + 5 * Math.sin(state.time * 4 + elf.phase) : hops ? Math.max(0, Math.sin(state.time * 4 + elf.phase)) * 48 : 0);
      const dx = p.x - elf.x;
      if (elf.reload !== null && Math.abs(dx) < 390 && (elf.reload -= dt) <= 0) {
        elf.reload = level === 1 ? 2.5 : 1.9;
        state.embers.push({ x: elf.x, y: elf.y - 52, vx: Math.max(-240, Math.min(240, dx / .95)), vy: -430 });
        event('throw', elf.x, elf.y - 50);
      }
      if (Math.abs(dx) < 27 && p.y > elf.y - 42 && p.y < elf.y + 56) {
        if (p.star > 0) {
          defeat(elf, 'elf');
          chain(elf.x, elf.y - 40);
        }
        else if (p.vy > 0 && before <= elf.y - 24) {
          // Holding jump turns the bounce into a full leap. Spikes hurt.
          if (elf.spiky) hurt(false);
          else {
            defeat(elf, 'stomp');
            chain(elf.x, elf.y - 40);
          }
          p.vy = holding ? -610 : -380;
          p.y = elf.y - 42;
          p.roof = null;
          rising = holding;
        } else hurt(false);
      }
    }
    state.embers = state.embers.filter(e => {
      e.vy += 900 * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (touches(e.x, e.y, 6)) {
        hurt(false);
        return false;
      }
      return e.y < 200 && !roofs.some(r => e.x > r.left && e.x < r.end && e.y > r.y - 5);
    });
  }

  function rewards(dt) {
    const p = player;
    state.items = state.items.filter(item => {
      const before = item.y;
      item.vy += 1300 * dt;
      item.x += item.dir * 62 * dt;
      item.y += item.vy * dt;
      for (const r of roofs) {
        if (item.x < r.left || item.x > r.end) continue;
        if (before <= r.y && item.y >= r.y) {
          item.y = r.y;
          item.vy = item.kind === 'star' ? -380 : 0;
        }
        // Prizes turn back at the chimney and the roof's edge.
        if (item.x > r.end - 16) item.dir = -1;
        if (item.x < r.left + 16) item.dir = 1;
        if (Math.abs(item.x - r.chimney) < 40) item.dir = Math.sign(item.x - r.chimney) || 1;
      }
      item.age = (item.age || 0) + dt;
      if (item.age < .25 || !touches(item.x, item.y - 14, 16)) return item.y < 200;
      if (item.kind === 'cocoa') state.hearts = Math.min(state.maxHearts, state.hearts + 1);
      else p.star = 8;
      event(item.kind, item.x, item.y - 14);
      present(item.x, item.y - 14);
      return false;
    });
    const near = g => !g.taken && Math.abs(g.x - p.x) < 32 && Math.abs(g.y - p.y + 34) < 44;
    for (const g of gifts) {
      if (!near(g)) continue;
      g.taken = true;
      present(g.x, g.y);
    }
    for (const b of baubles) {
      if (!near(b)) continue;
      b.taken = true;
      state.golden++;
      event('bauble', b.x, b.y);
      present(b.x, b.y, BAUBLE);
    }
    if (Math.abs(p.x - state.finish) < 14 && state.cleared === roofs.length) {
      const height = roofs.at(-1).y - p.y;
      if (height < 0) return;
      // The higher Steve grabs the pole, the more presents he gets.
      state.grab = Math.min(POLE, 1 + Math.floor(height / 34));
      present(state.finish, p.y - 34, state.grab);
      p.x = state.finish - 12;
      p.dir = 1;
      state.status = 'won';
      event('won', p.x, p.y - 64);
    }
  }

  function advance(dt, dir, sprint, vertical) {
    if (state.travel) return travel(dt);
    state.time += dt;
    player.shield = Math.max(0, player.shield - dt);
    player.star = Math.max(0, player.star - dt);
    shift(player.roof);
    const before = move(dt, dir, sprint, vertical);
    if (player.y > 165) return hurt(true);
    water(dt);
    hazards(dt, before);
    if (!state.hearts) return;
    rewards(dt);
    const { room } = state;
    if (room && player.roof === room.floor && player.x > room.end - 48) enter(room, true);
    const roof = !room && roofs.find(r => r.room && !r.lit && player.roof === r.cap);
    if (roof && vertical < 0) enter(roof.room);
  }

  return {
    state,
    ladderAt,
    jump() { queued = .12; holding = true; },
    release() { holding = false; },
    shoot() { shot = .12; },
    update(seconds, dir = 0, sprint = false, vertical = 0) {
      while (seconds > 1e-9 && state.status === 'running') {
        const dt = Math.min(seconds, 1 / 120);
        advance(dt, dir, sprint, vertical);
        seconds -= dt;
      }
    },
  };
}
if (typeof module !== 'undefined') module.exports = createFireRun;
