'use strict';

// Crosswind, green and gold targets [x, z, radius], star gates [x, z, height].
// Early flights teach the drop, then the paths bend and change elevation.
const GLIDER_HOLES = [
  [0, [0, 145, 27], null, [[0, 55, 32], [0, 88, 27], [0, 121, 22]]],
  [0, [-22, 144, 24], [34, 174, 16], [[4, 58, 31], [17, 100, 25], [30, 140, 19]]],
  [3, [23, 151, 23], [-32, 184, 15], [[-5, 61, 31], [-24, 105, 24], [-20, 151, 18]]],
  [-4, [-26, 148, 22], [32, 195, 14], [[11, 62, 30], [3, 109, 19], [25, 157, 13]]],
  [5, [22, 165, 21], [-36, 202, 13], [[-14, 66, 29], [-6, 113, 17], [-31, 163, 13]]],
  [-6, [-20, 159, 20], [39, 211, 12], [[10, 62, 29], [35, 117, 17], [20, 169, 12]]],
];

function createGolfRun(random = Math.random, gear = false) {
  const mirror = random() < .5 ? -1 : 1;
  const holes = GLIDER_HOLES.map(([wind, green, gold, gates]) => {
    const greens = [green, gold].filter(Boolean).map(([x, z, radius], i) =>
      ({ x, z, radius: radius * (gear ? 1.15 : 1), value: i ? 10 : 6 }));
    const stars = gates.map(([x, z, height]) => ({ x, z, height, taken: false }));
    return { wind: wind * mirror, greens, stars };
  });
  const count = holes.length;
  // Keep a tap at the original launch speed. A deliberate hold adds
  // power for one second, then stays full until the player releases.
  const tapPower = 60;
  let hold = null;
  const state = {
    get charging() { return hold !== null; },
    get windup() {
      if (this.shot) return this.shot.windup;
      return hold === null ? 0 : Math.min(1, Math.max(0, hold - .15));
    },
    get power() { return tapPower + (100 - tapPower) * this.windup; },
    number: 1, hits: [], done: false, score: 0, shot: null, spin: 0, backspin: false,
    get hole() { return holes[this.number - 1]; },
    get wind() { return this.hole.wind; },
    get phase() { return this.shot?.phase || 'tee'; },
  };
  const maxScore = holes.reduce((sum, h, i) =>
    sum + (h.greens.at(-1).value + h.stars.length) * (i === count - 1 ? 2 : 1), 0);
  // Yards and game seconds. The compressed flight arc uses the same
  // gravity from the tee through the last hop on the green.
  const gravity = 68, substep = 1 / 120;
  const sideSpeed = 30, backSpeed = 61;
  function spin(side, backspin = state.backspin) {
    const s = state.shot;
    if (state.done || s?.result) return;
    side = Math.sign(side);
    if (s?.folded) {
      // A swipe supplies a change in rotation, never a teleport or a
      // sideways velocity. Late corrections lose authority as speed falls.
      const power = s.contact ? Math.min(1, Math.hypot(s.vx, s.vz) / 11) : 1;
      if (side !== state.spin) s.sx = side ? side * sideSpeed * power : (s.contact ? s.vx : 0);
      if (backspin !== state.backspin) s.sz = backspin ? -backSpeed * power : (s.contact ? s.vz : 0);
    }
    state.spin = side;
    state.backspin = backspin;
  }
  function charge() {
    if (!state.shot && !state.done && !state.charging) hold = 0;
  }
  function cancelCharge() { hold = null; }
  function action() {
    if (state.done) return;
    const s = state.shot;
    if (!s) {
      const windup = state.windup;
      cancelCharge();
      state.shot = { phase: 'launch', windup, cruise: 22 + 5 * windup, elapsed: 0, x: 0, z: 0, height: 0,
        vx: 0, vz: 26.6 + 6 * windup, vy: 73 + .7 * windup, pitch: 0, bank: 0, bonus: 0, trail: [],
        sx: 0, sz: 0, mark: { x: 0, y: 0, z: 1 }, bounces: 0 };
    } else if (s.phase === 'glide') fold(s);
  }
  function fold(s) {
    s.phase = 'drop';
    s.folded = s.elapsed;
    // sx and sz are angular velocity times radius, with signs chosen
    // so that a ball rolling without slipping has sx = vx and sz = vz.
    s.sx = state.spin * sideSpeed;
    s.sz = state.backspin ? -backSpeed : 0;
  }
  function glide(s, dt, steer, pitch) {
    // Bank tilts the lift vector. With the stick released, the wings
    // straighten gradually and the ball keeps drifting with the wind.
    s.bank += (steer - s.bank) * (1 - Math.exp(-dt * 5.5));
    s.pitch += (pitch - s.pitch) * (1 - Math.exp(-dt * 8));
    const across = s.vx - state.wind;
    const speed = Math.max(.01, Math.hypot(across, s.vz));
    s.airspeed = speed;
    const yaw = Math.atan2(across, s.vz);
    const bank = s.bank * .7 - yaw * .72;
    s.tilt = bank;
    // Lift is perpendicular to the air-relative velocity. Drag removes
    // energy. The wings trim for the speed of the drive, so a harder
    // swing carries farther at the same neutral rate of descent.
    const trim = 3.25 / s.cruise;
    const pressure = (speed / s.cruise) ** 2;
    const attack = 1 - .73 * s.pitch - 1.45 * (s.vy / speed + trim);
    const lift = gravity * pressure * Math.max(0, Math.min(2.05, attack));
    const up = lift * Math.cos(bank);
    const induced = Math.max(0, (s.cruise - 2 - speed) / 4);
    const drag = gravity * trim * pressure * (1 + .45 * bank ** 2 + .12 * s.pitch ** 2 + induced ** 2);
    const forward = -up * s.vy / speed - drag;
    const turn = lift * Math.sin(bank);
    const ax = (turn * s.vz + forward * across) / speed;
    const az = (forward * s.vz - turn * across) / speed;
    advance(s, dt, ax, up - gravity, az);
  }
  function advance(s, dt, ax, ay, az) {
    s.x += dt * (s.vx + .5 * ax * dt);
    s.z += dt * (s.vz + .5 * az * dt);
    s.height += dt * (s.vy + .5 * ay * dt);
    s.vx += dt * ax;
    s.vy += dt * ay;
    s.vz += dt * az;
  }
  // Resolve the exact instant of surface contact within a step. The
  // crosshair and the playable ball both use this same flight model.
  function fall(s, dt) {
    const x = s.vx - state.wind, y = s.vy, z = s.vz;
    const drag = .009 * Math.hypot(x, y, z);
    const curve = .004 * s.sx, lift = -.0018 * s.sz;
    const ax = -drag * x + curve * z;
    const ay = -gravity - drag * y + lift * z;
    const az = -drag * z - curve * x - lift * y;
    const contact = s.height + dt * (y + .5 * ay * dt) <= 0;
    if (contact) dt = (Math.sqrt(y * y - 2 * ay * s.height) + y) / -ay;
    advance(s, dt, ax, ay, az);
    if (contact) s.height = 0;
    return contact ? dt : null;
  }
  function bouncePoint() {
    const { x, z, height, vx, vy, vz } = state.shot;
    const copy = { x, z, height, vx, vy, vz };
    fold(copy);
    // The highest shot takes under two seconds to fall.
    for (let t = 0; t < 3; t += substep) {
      if (fall(copy, substep) !== null) break;
    }
    return { x: copy.x, z: copy.z };
  }
  // A solid sphere has I = 2/5 mr². Friction acts on the contact patch,
  // transferring spin into motion until the ball rolls without slipping.
  function grip(s, limit) {
    const dx = s.sx - s.vx, dz = s.sz - s.vz;
    const slip = Math.hypot(dx, dz);
    if (!slip) return;
    const fraction = Math.min(2 / 7, limit / slip);
    s.vx += dx * fraction;
    s.vz += dz * fraction;
    s.sx -= 2.5 * dx * fraction;
    s.sz -= 2.5 * dz * fraction;
  }
  // Rotate a surface normal around the instantaneous spin axis. The two
  // marks on opposite sides show both the skid and the direction reversal.
  function rotate(s, dt) {
    const speed = Math.hypot(s.sx, s.sz);
    if (!speed) return;
    const nx = s.sx / speed, ny = -s.sz / speed;
    const sin = Math.sin(speed * dt), cos = Math.cos(speed * dt);
    const m = s.mark, along = m.x * nx + m.y * ny;
    const change = along * (cos - 1) + m.z * sin;
    m.x += change * nx;
    m.y += change * ny;
    m.z = m.z * cos - along * sin;
  }
  function land(s, time) {
    const impact = -s.vy;
    const rebound = impact * .25;
    s.vy = rebound > 1.8 ? rebound : 0;
    grip(s, .31 * (impact + s.vy));
    s.bounces++;
    s.impact = { x: s.x, z: s.z, time, speed: impact };
    if (!s.contact) {
      s.phase = 'roll';
      s.contact = { x: s.x, z: s.z };
      s.landed = time;
    }
  }
  function roll(s, dt) {
    grip(s, .55 * gravity * dt);
    if (Math.hypot(s.sx - s.vx, s.sz - s.vz) > .001) {
      s.x += dt * s.vx;
      s.z += dt * s.vz;
      return;
    }
    const speed = Math.hypot(s.vx, s.vz);
    const decel = 13 + .05 * speed * speed;
    const ratio = speed ? Math.max(0, 1 - decel * dt / speed) : 0;
    s.x += dt * s.vx * (1 + ratio) * .5;
    s.z += dt * s.vz * (1 + ratio) * .5;
    s.vx *= ratio;
    s.vz *= ratio;
    s.sx *= ratio;
    s.sz *= ratio;
  }
  function surface(s) {
    return state.hole.greens.find(g => Math.hypot(s.x - g.x, s.z - g.z) <= g.radius);
  }
  function settle(s, g) {
    const fraction = g ? Math.hypot(s.x - g.x, s.z - g.z) / g.radius : Infinity;
    const center = fraction <= .28;
    const base = !g ? 0 : g.value - (center ? 0 : fraction <= .63 ? 2 : 4);
    const doubled = !!g && state.number === count;
    const points = g ? (base + s.bonus) * (doubled ? 2 : 1) : 0;
    s.result = { points, base, center, doubled, bonus: g ? s.bonus : 0 };
    s.phase = 'result';
    s.ended = s.elapsed;
    state.hits.push(s.result);
    state.score += points;
    return s.result;
  }
  function step(s, dt, steer, pitch) {
    s.elapsed += dt;
    if (s.phase === 'launch') {
      advance(s, dt, .14 * (state.wind - s.vx), -gravity - .14 * s.vy, -.14 * s.vz);
      if (s.vy <= 0) {
        s.phase = 'glide';
        s.opened = s.elapsed;
      }
    } else if (s.phase === 'glide') {
      glide(s, dt, steer, pitch);
      for (const star of state.hole.stars) {
        if (star.taken || Math.hypot(s.x - star.x, s.z - star.z, s.height - star.height) > 4.4) continue;
        star.taken = true;
        s.collected = s.elapsed;
        s.bonus++;
      }
      const far = state.hole.greens.at(-1);
      if (s.height <= 1 || s.z > far.z + far.radius) fold(s);
    } else {
      // Split the step at impact so time spent bouncing is independent
      // of how often the screen redraws.
      if (!s.contact || s.vy > 0 || s.height > 0) {
        const air = fall(s, dt);
        rotate(s, air ?? dt);
        if (air !== null) {
          if (!surface(s)) return settle(s, null);
          const remaining = dt - air;
          land(s, s.elapsed - remaining);
          if (s.vy > 0) fall(s, remaining);
          else roll(s, remaining);
          rotate(s, remaining);
        }
      } else {
        roll(s, dt);
        rotate(s, dt);
      }
      if (s.contact && !s.height && !s.vy) {
        const g = surface(s);
        if (!g || (!s.vx && !s.vz && !s.sx && !s.sz)) return settle(s, g);
      }
    }
    if (s.elapsed - (s.trail.at(-1)?.time ?? -1) > .035) {
      s.trail.push({ x: s.x, z: s.z, height: s.height, time: s.elapsed });
      if (s.trail.length > 13) s.trail.shift();
    }
  }
  function update(dt, steer = 0, pitch = 0) {
    const s = state.shot;
    if (state.charging) hold += dt;
    if (!s || state.done) return;
    if (s.result) {
      s.elapsed += dt;
      if (s.elapsed - s.ended >= 1.65) {
        if (state.number === count) state.done = true;
        else {
          state.number++;
          state.shot = null;
          spin(0, false);
        }
      }
      return;
    }
    // Substep to keep contact and pickups reliable on slower phones.
    while (dt > 0) {
      const stepTime = Math.min(substep, dt);
      const hit = step(s, stepTime, steer, pitch);
      if (hit) return hit;
      dt -= stepTime;
    }
  }
  return { state, count, maxScore, charge, cancelCharge, action, spin, update, bouncePoint };
}
if (typeof module !== 'undefined') module.exports = createGolfRun;
