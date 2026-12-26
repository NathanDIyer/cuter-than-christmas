'use strict';

// The rail and the gift trail share the same smooth curve.
function skiRailX(rail, z) {
  const t = Math.max(0, Math.min(1, (z - rail.start) / (rail.end - rail.start)));
  return rail.from + (rail.to - rail.from) * t * t * (3 - 2 * t);
}

// The view and the skier sample the same snowbanks and ice edges.
function skiWidthAt(rows, z) {
  for (const row of rows) {
    if (z > row.z) continue;
    if (z < row.start || !row.width) break;
    const t = (z - row.start) / (row.z - row.start);
    return row.width[0] + (row.width[1] - row.width[0]) * t * t * (3 - 2 * t);
  }
  return 6.4;
}
function skiGapAt(gap, z) {
  const t = Math.max(0, Math.min(1, (z - gap.near) / (gap.far - gap.near)));
  const center = gap.x + gap.slant * (2 * t - 1);
  const taper = Math.min(1, 5 * t, 5 * (1 - t));
  const radius =
    gap.radius * (gap.fork ? taper * (0.93 + 0.07 * Math.sin(14 * t)) : Math.sqrt(4 * t * (1 - t)));
  return [center - radius, center + radius];
}
// Half-width of each solid obstacle. Trees and boulders are too tall to hop.
const skiSolid = { tree: 0.39, rock: 0.55, log: 1.05, ball: 0.55 };
// The nearest obstacle the skis will hit on their present line.
function skiThreat(s, seconds) {
  for (const row of s.rows) {
    if (row.start > s.distance + s.speed * seconds) break;
    for (const o of row.obstacles) {
      const away = o.z - s.distance;
      if (away <= 0 || o.passed || !skiSolid[o.type]) continue;
      if (away > s.speed * seconds) break;
      if (Math.abs(s.x - o.x) < skiSolid[o.type]) return o;
    }
  }
  return null;
}
function skiMove(lean) {
  return lean < -0.22 ? 'spin' : lean > 0.22 ? 'grab' : 'flip';
}

// z is metres downhill. x is continuous across the trail, from -6.4 to 6.4.
function createSkiRun(random = Math.random, event = () => {}, gear = false) {
  const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
  const level = (z) => Math.min(1, z / 760);
  const rating = (z) => (z < 145 ? 0 : z < 350 ? 1 : z < 760 ? 2 : 3);
  const topSpeed = (z) => 15 + 13 * level(z);
  const state = {
    distance: 0,
    x: 0,
    vx: 0,
    lean: 0,
    speed: 14,
    rating: 0,
    gifts: 0,
    rows: [],
    pickups: [],
    launch: null,
    height: 0,
    progress: 0,
    jumps: 0,
    crash: '',
    streak: 0,
    longest: 0,
    bonus: 0,
    tricks: 0,
    landed: new Set(),
    trios: 0,
    moves: 0,
    move: 'flip',
    nextMove: 'flip',
    follow: null,
    activeMove: null,
    gaps: [],
    clears: 0,
    spin: 0,
    buffered: false,
    canDouble: false,
    trickDeadline: 0.7,
    pending: 0,
    bailed: false,
    grinding: false,
    rails: 0,
    linked: false,
    hop: 0,
    skims: 0,
    edge: 6.4,
    bump: 0,
    takeoff: 0,
    moguls: 0,
    landing: 0,
    dodge: 0,
    dodgeSide: 0,
    dodges: 0,
    logs: 0,
    // A knock costs a tumble. The avalanche trails by chase metres, or null.
    hit: '',
    tumble: 0,
    safe: 0,
    tumbles: 0,
    chase: null,
    escapes: 0,
    // Style fills boost from 0 to 1, then turbo counts down in seconds.
    boost: 0,
    turbo: 0,
    turbos: 0,
    smashes: 0,
  };
  let next = 24,
    start = 0,
    index = 0,
    jumpAt = 3,
    featureAt = -10,
    split = false,
    branch = 1,
    railSide = 1;
  let jumpsPlaced = 0,
    input = 0,
    aim = null,
    pop = 0,
    hopTime = 0,
    dodgeRest = 0,
    planted = 0,
    firstStart = 0,
    followStart = 0;
  let from = [0, 0, 0];
  const heading = [-1, -1, 1];
  let opening = 1;
  function generate() {
    const z = next,
      difficulty = level(z),
      ramp = index === jumpAt,
      stage = index - featureAt,
      fork = split && stage === 0,
      divide = split && stage === 1,
      merge = split && stage === 2,
      pinch = !split && stage === 0,
      exit = !split && stage === 1;
    // Three independently winding gift trails describe possible lines down
    // one open face. Only the scenery and the trail edges constrain steering.
    const paths = from.map((x, i) => {
      if (fork || divide) return (i === 1 ? branch : i - 1) * (fork ? 3.42 : 4.56);
      if (merge || exit) return (i - 1) * 3.86;
      if (pinch) return (i - 1) * 2.23;
      if (index === 0) return (i - 1) * 3.86;
      if (i === 1 && index < 4) return opening * [0, -1.22, 0.43, 1.69][index];
      const step = 0.92 + random() * 0.75 + 0.72 * difficulty;
      const middle = (i - 1) * 4.17;
      if (random() < 0.56) heading[i] *= -1;
      if (Math.abs(x + heading[i] * step - middle) > 1.91) heading[i] *= -1;
      return clamp(x + heading[i] * step, middle - 1.91, middle + 1.91);
    });
    // Mirror the first S turn on some runs, after the straight start.
    if (index === 1 && paths[0] > -3.86) {
      opening = -1;
      paths[1] *= opening;
    }
    // Keep neighboring takeoffs distinct even when trails converge.
    if (!fork && !divide) {
      paths[0] = Math.min(paths[0], paths[1] - 1.95);
      paths[2] = Math.max(paths[2], paths[1] + 1.95);
    }
    const row = { paths, z, start, from, ramp, fork, divide, obstacles: [], passed: false };
    if (pinch || exit) row.width = pinch ? [6.4, 3.15] : [3.15, 6.4];
    if (fork || divide) row.railSide = railSide;
    const line = (i, t) => from[i] + (paths[i] - from[i]) * t * t * (3 - 2 * t);
    const depth = (t) => start + (z - start) * t;
    function gift(t) {
      const options = paths.map((_, i) => line(i, t));
      // When the middle trail joins a branch, draw just one present there.
      if (divide || (fork && t === 1)) options.splice(1, 1);
      state.pickups.push({ options, z: depth(t) });
    }
    function pit(x, t, radius, slant) {
      const center = depth(t);
      const half = topSpeed(center) * 0.083;
      state.gaps.push({ x, near: center - half, far: center + half, radius, slant });
      row.obstacles = row.obstacles.filter(
        (o) =>
          Math.abs(o.x - x) > radius + Math.abs(slant) + 0.85 || Math.abs(o.z - center) > half + 4,
      );
    }
    // Put an obstacle on a gift trail, between its two presents.
    // A boulder comes first, then a log, then a rolling snowball. The snow around each
    // one stays open so there is always room to steer past or sidestep.
    function plant() {
      const count = 1 + (difficulty > 0.3) + (difficulty > 0.7 && random() < 0.6);
      const first = Math.floor(random() * 3);
      for (let n = 0; n < count; n++) {
        const i = (first + n) % 3;
        const x = line(i, 0.65);
        if (row.obstacles.some((o) => Math.abs(o.x - x) < 3.4)) continue;
        const type = ['rock', 'log', 'ball'][planted++ % 3];
        // A snowball rolls down off the nearer bank and reaches x with Kasie.
        row.obstacles.push({ x, z: depth(0.65), type, trail: true, roll: x > 0 ? 1 : -1 });
      }
    }
    // A short practice rail, then rails that feed directly into jumps.
    // In the terrain park, one side bypasses the jumps with a flat rail.
    const side = paths[0] + paths[2] > 0 ? 0 : 2;
    if (index === 1 || ramp || divide) {
      const i = divide ? railSide + 1 : index === 1 ? 0 : side;
      row.rail = {
        start,
        end: z,
        from: from[i],
        to: paths[i],
        entry: depth(0.1),
        exit: depth(ramp ? 0.79 : 0.96),
      };
    }
    if (ramp) {
      row.halfWidth = 0.71 - 0.1 * difficulty;
      row.park = jumpsPlaced % 3 === 1;
      row.flight = (row.park ? 24 : 17) + 5 * difficulty;
      row.near = z + 3;
      row.far = z + row.flight - 4 + 1.5 * difficulty;
      row.takeoffs = row.park ? paths.filter((_, i) => i !== side) : paths;
      if (row.park) {
        const x = paths[side];
        row.rail = {
          start: z,
          end: z + row.flight,
          from: x,
          to: x,
          entry: z,
          exit: z + row.flight,
        };
      }
      // Alternate a two-way ravine and a narrow pass. Allow a complete
      // approach, branch and reunion before placing the next compulsory jump.
      split = jumpsPlaced++ % 2 === 0;
      featureAt = index + 1;
      branch = paths[1] < 0 ? -1 : 1;
      railSide = random() < 0.5 ? -1 : 1;
      jumpAt += Math.max(split ? 4 : 3, 5 + Math.floor(random() * 3) - Math.round(2 * difficulty));
    } else if (divide) {
      // A short diagonal break in the powder branch. There is space
      // between the break and either bank to ski around it.
      pit(line(1 - railSide, 0.52), 0.52, 0.94 + 0.18 * difficulty, railSide * 0.32);
    } else if (fork || merge) {
      if (merge) plant();
      // Keep both crossings between the three gift lines and the two
      // branches open so the player can commit to either side.
      if (fork) {
        for (const side of [-1, 1])
          row.obstacles.push({ x: side * 5.85, z: depth(0.89), type: 'tree' });
      }
    } else {
      const clearance = 1.12 - 0.24 * difficulty;
      const pits = index === 2 || (index > 3 && !row.width && index % 3 === 0);
      if (index > 3 && !pits && !pinch) plant();
      // Test placement at the actual depth of each trunk, rock and bump.
      // No object can close any of the three reserved curves.
      function place(x, t, type) {
        if (
          Math.abs(x) > (row.width ? skiWidthAt([row], depth(t)) - 0.25 : 6.45) ||
          paths.some((_, i) => Math.abs(line(i, t) - x) < clearance)
        )
          return;
        const at = depth(t);
        if (
          row.obstacles.some((o) =>
            o.trail
              ? o.z - at < 15 && at - o.z < 9 && Math.abs(o.x - x) < 3
              : Math.abs(o.z - at) < 4 && Math.abs(o.x - x) < 1.24,
          )
        )
          return;
        row.obstacles.push({ x, z: at, type });
      }
      const mogulField =
        index % 7 === 2 || index % 7 === 5 || (difficulty > 0.46 && index % 4 === 0);
      for (let i = 0; i < 3; i++) {
        for (const side of [-1, 1]) {
          const t = index === 0 && i === 1 ? (side < 0 ? 0.98 : 0.76) : 0.69 + random() * 0.31;
          const x = line(i, t) + side * (clearance + 0.02 + random() * 0.28);
          const type =
            index === 0 && i === 1
              ? side < 0
                ? 'tree'
                : 'rock'
              : random() < 0.48
                ? 'tree'
                : 'rock';
          place(x, t, mogulField && random() < 0.55 ? 'mogul' : type);
        }
      }
      // Irregular powder fields between the trails. Tighten the spacing
      // later on, with several consecutive faces to absorb at a time.
      const count = mogulField ? 44 : 10 + Math.floor(18 * difficulty);
      for (let n = 0; n < count; n++) {
        const t = 0.24 + random() * 0.55;
        const x = (random() - 0.5) * 12.8;
        const bump = mogulField || random() < 0.56;
        if (index === 0 && Math.abs(x) < 2.4) continue;
        place(x, t, bump ? 'mogul' : random() < 0.55 ? 'rock' : 'tree');
      }
      // Put smaller openings between the reserved lines, including
      // staggered pairs later in the run. Leave margin for the whole turn.
      if (pits) {
        for (let i = 0; i < 2; i++) {
          const t = i ? 0.68 : 0.34;
          const a = line(i, t),
            b = line(i + 1, t);
          const radius = Math.min(1.38, (b - a) / 2 - 1.1);
          if (radius < 0.74) continue;
          pit((a + b) / 2, t, radius, i ? -0.24 : 0.24);
          if (difficulty < 0.48) break;
        }
      }
      row.obstacles.sort((a, b) => a.z - b.z);
    }
    state.rows.push(row);
    if (divide) {
      gift(0.23);
      gift(0.78);
    } else {
      gift(
        ramp
          ? 0.37
          : row.obstacles.some((o) => o.trail)
            ? 0.3
          : index === 0
            ? 0.6
            : index < 4
              ? 0.53
              : fork
                ? 0.47
                : 0.46 + 0.14 * Math.sin(z),
      );
      gift(ramp ? 0.69 : 1);
    }
    if (ramp)
      state.pickups.push({
        options: paths,
        z: z + row.flight / 2,
        high: true,
        flat: row.park ? paths[side] : null,
      });
    // Size the approach for either choice, including a full traverse
    // from a central takeoff. Rejoining from the outside needs a longer turn.
    start = z + (row.flight || 0);
    // Sections that can hold a boulder or a log need time to turn out and back.
    const seconds = 1.31 - (index < 3 ? 0.49 : 0.12) * difficulty + random() * 0.12;
    const duration = ramp ? (split ? 1.95 : 1.4) : fork || divide ? 1.7 : seconds;
    next = start + topSpeed(start + 45) * duration;
    if (fork) {
      state.gaps.push({
        fork: true,
        near: z,
        far: next,
        x: 0,
        slant: railSide * (0.46 + 0.24 * difficulty),
        radius: 1.72 + 0.4 * difficulty,
        railSide,
      });
    }
    from = paths;
    index++;
  }
  function fill() {
    while (next < state.distance + 145) generate();
  }
  fill();

  // Key pressure requests a velocity. Dragging requests a point anywhere on
  // the snow. Both use the same damped response, including the coast on release.
  function steer(axis) {
    aim = null;
    input = clamp(axis, -1, 1);
    if (state.launch) state.nextMove = skiMove(input);
  }
  function drag(x, tilt = x - state.x) {
    aim = clamp(x, -state.edge, state.edge);
    input = 0;
    // Select on intent so a direction and a trick in one frame work.
    // A stationary finger keeps its choice as the skis drift underneath.
    if (state.launch) state.nextMove = skiMove(tilt);
  }
  function carve(dt) {
    const s = state;
    const limit = 5.55 + 0.8 * level(s.distance);
    // In flight, a weight shift banks the body quickly but has less
    // influence on the landing point. Edge control returns on descent.
    const air = s.launch ? clamp((1 - s.progress) / 0.32, 0, 1) : 0;
    const steering = aim === null ? input : clamp(((aim - s.x) * 8) / limit, -1, 1);
    const desired = s.tumble ? 0 : steering * limit * (1 - 0.68 * air);
    // Roll onto a new edge before reversing a carve. Keep momentum in air.
    const response =
      s.bump > 0
        ? 2.6
        : s.launch
          ? 10
          : s.hop
            ? 6
            : aim !== null
              ? 19
              : input
                ? input * s.vx < 0
                  ? 8
                  : 11
                : 14;
    const damping = 1 - Math.exp(-dt * response);
    if (s.dodge > 0) {
      // Throw both skis sideways, then settle back into a normal carve.
      const slide = Math.min(dt, s.dodge * dodgeTime);
      s.vx = (s.dodgeSide * dodgeWidth) / dodgeTime;
      s.x += s.vx * slide;
      s.dodge = Math.max(0, s.dodge - dt / dodgeTime);
      if (!s.dodge) s.vx = s.dodgeSide * 2;
    } else {
      s.x += desired * dt + ((s.vx - desired) * damping) / response;
      s.vx += (desired - s.vx) * damping;
    }
    if (Math.abs(s.x) > s.edge) {
      s.x = Math.sign(s.x) * s.edge;
      s.vx = 0;
    }
    const tilt = s.nextMove === 'spin' ? -1 : s.nextMove === 'grab' ? 1 : 0;
    const target = clamp(s.vx / limit, -1, 1) * (1 - air) + tilt * air;
    s.lean += (target - s.lean) * (1 - Math.exp(-dt * 16));
  }
  // Style points charge the Jingle Rush and pull away from the avalanche.
  const style = {
    trio: 0.1,
    rail: 0.08,
    gap: 0.09,
    clear: 0.06,
    dodged: 0.2,
    skim: 0.12,
    mogul: 0.03,
    combo: 0.04,
  };
  const chaseLimit = 45,
    chaseFrom = 800,
    rushTime = 6;
  function award(amount, reason) {
    const s = state;
    if (s.chase !== null && reason !== 'gift')
      s.chase = Math.min(chaseLimit, s.chase + amount * 0.8);
    if (!s.turbo) s.boost = Math.min(1, s.boost + (reason === 'trick' ? amount * 0.035 : style[reason] || 0));
    state.gifts += amount;
    if (reason !== 'gift') state.bonus += amount;
    event(reason, amount);
  }
  // A quick sidestep. It needs an edge on the snow, scrubs a little speed
  // and pays only when it gets the skier out of the way of something.
  const dodgeTime = 0.2,
    dodgeWidth = 1.9;
  function dodge(side = 0) {
    const s = state;
    if (s.crash || s.launch || s.hop || s.tumble || pop || s.grinding || dodgeRest) return false;
    const threat = skiThreat(s, 0.6);
    if (!side) side = Math.sign(input);
    if (!side && aim !== null && Math.abs(aim - s.x) > 0.3) side = Math.sign(aim - s.x);
    // With no direction held, move away from the obstacle or toward open snow.
    if (!side && threat) side = Math.sign(s.x - threat.x);
    if (!side) side = s.x > 0 ? -1 : 1;
    s.dodge = 1;
    s.dodgeSide = side;
    dodgeRest = 0.7;
    s.speed *= 0.94;
    if (aim !== null) aim = clamp(s.x + side * dodgeWidth, -s.edge, s.edge);
    if (threat) threat.dodged = true;
    event('dodge');
    return true;
  }
  // Solid things and small holes knock Kasie over. A big ravine, or the
  // avalanche catching up, ends the run. Nothing stops a Jingle Rush.
  function hit(type) {
    const s = state;
    if (s.turbo) {
      if (skiSolid[type]) {
        s.smashes++;
        award(1, 'smash');
      }
      return;
    }
    if (type === 'fork' || type === 'crevasse') s.crash = type;
    else if (!s.safe) {
      s.hit = type;
      s.tumbles++;
      s.tumble = 0.9;
      s.safe = 2.2;
      s.streak = 0;
      s.speed = 6;
      s.vx *= 0.3;
      s.hop = hopTime = pop = s.bump = s.dodge = 0;
      s.chase = s.chase === null ? 24 : s.chase - 38;
      if (s.chase <= 0) {
        s.chase = 0;
        s.crash = 'avalanche';
      } else event('tumble');
    }
  }
  function pressure(dt) {
    const s = state;
    s.tumble = Math.max(0, s.tumble - dt);
    s.safe = Math.max(0, s.safe - dt);
    if (s.boost === 1 && !s.tumble) {
      s.boost = 0;
      s.turbo = rushTime;
      s.turbos++;
      event('turbo');
    } else if (s.turbo) {
      // Never let a rush run out in the air or over a ravine.
      const z = s.distance;
      const over =
        s.launch ||
        s.gaps.some((g) => z > g.near - 8 && z < g.far) ||
        s.rows.some((r) => r.ramp && !r.park && z > r.z - 12 && z < r.z + r.flight);
      s.turbo = Math.max(over ? 0.01 : 0, s.turbo - dt);
      if (!s.turbo) {
        s.safe = 1;
        event('calm');
      }
    }
    // Far down the mountain it never lets go, and only style holds it off.
    const deep = s.distance > chaseFrom;
    if (s.chase === null) {
      if (!deep) return;
      s.chase = 40;
      event('avalanche');
    }
    const late = Math.max(0, s.distance - chaseFrom) / 1000;
    s.chase = Math.min(chaseLimit, s.chase + dt * (s.turbo ? 5 : 1.2 - 2 * late));
    if (s.chase <= 0) {
      s.chase = 0;
      s.crash = 'avalanche';
      event('crash');
    } else if (s.chase === chaseLimit && !deep) {
      s.chase = null;
      s.escapes++;
      award(5, 'escape');
    }
  }
  // A tap on snow is a short obstacle hop. Only ramps give enough
  // airtime for tricks. A late second move risks the unlanded points.
  const rotation = 1 - state.trickDeadline;
  function trick() {
    const s = state;
    if (s.crash) return;
    if (!s.launch) {
      if (hopTime || pop || s.grinding || s.dodge || s.tumble) return;
      hopTime = 0.8;
      event('hop');
      return;
    }
    if (s.bailed || s.moves >= 2) return;
    // Lock each choice at its own press. Queuing the second move
    // never rewinds or shortens the rotation already on screen.
    const start = s.moves ? Math.max(s.progress, firstStart + rotation) : s.progress;
    if (start > s.trickDeadline) {
      s.pending = 0;
      s.bailed = true;
      event('miss');
      return;
    }
    if (s.moves === 0) {
      firstStart = start;
      s.activeMove = s.move;
      s.canDouble = start <= 1 - 2 * rotation + 1e-9;
    } else {
      followStart = start;
      s.follow = s.nextMove;
      s.buffered = start > s.progress;
      s.canDouble = false;
      if (!s.buffered) {
        s.activeMove = s.follow;
        s.spin = 0;
      }
    }
    s.moves++;
    const value = !s.follow ? 3 : s.follow === s.move ? 8 : 10;
    s.pending = value + (s.linked ? 2 : 0);
    event('move');
  }

  function ride(rail) {
    const s = state;
    if (s.distance < rail.entry) return;
    const gap = Math.abs(s.x - skiRailX(rail, s.distance));
    if (!rail.started) {
      rail.started = true;
      s.grinding = gap < 0.49 && !s.hop && !pop;
      if (s.grinding) event('grind');
    }
    // Both skis have to stay over the box. No snapping or auto-steering.
    if (!s.grinding || gap > 0.61 - level(s.distance) * 0.14 || s.crash) {
      rail.done = true;
      s.grinding = false;
    } else if (s.distance >= rail.exit) {
      rail.done = rail.completed = true;
      s.grinding = false;
      s.rails++;
      award(2, 'rail');
    }
  }

  function advance(dt) {
    const s = state;
    // Gain speed on the downhill face of each rolling ridge.
    const pitch = 0.95 - 0.05 * Math.cos(s.distance / 12);
    // A straight tuck carries speed into the jump. A deep carve scrubs it.
    const boost = s.tumble ? 0.4 : s.turbo ? 1.3 : 1;
    const downhill = boost * topSpeed(s.distance) * pitch * (1.04 - 0.26 * s.lean * s.lean);
    if (!s.launch && !s.hop && !pop) s.speed += (downhill - s.speed) * (1 - Math.exp(-dt * 3.5));
    s.distance += dt * s.speed;
    s.rating = rating(s.distance);
    pressure(dt);
    if (s.crash) return;
    s.landing *= Math.exp(-dt * 11);
    s.takeoff *= Math.exp(-dt * 10);
    if (hopTime > 0) {
      hopTime = Math.max(0, hopTime - dt);
      const t = Math.min(1, (0.8 - hopTime) / 0.5);
      if (t === 1 && s.hop) s.landing = 0.6;
      s.hop = 4 * t * (1 - t);
    }
    if (pop > 0) {
      pop = Math.max(0, pop - dt);
      s.bump = Math.sin((Math.PI * pop) / 0.36);
      if (pop === 0) s.landing = 0.7;
    }
    dodgeRest = Math.max(0, dodgeRest - dt);
    s.edge = skiWidthAt(s.rows, s.distance);
    carve(dt);
    for (const gap of s.gaps) {
      if (s.distance < gap.near) continue;
      if (s.distance >= gap.far) {
        if (gap.jumped) {
          gap.jumped = false;
          s.clears++;
          award(3, 'gap');
        }
        continue;
      }
      const [left, right] = skiGapAt(gap, s.distance);
      if (s.x <= left || s.x >= right) continue;
      if (gap.fork || s.hop < 0.06) {
        hit(gap.fork ? 'fork' : 'hole');
        if (s.crash) return event('crash');
        continue;
      }
      if (Math.abs(s.distance - (gap.near + gap.far) / 2) < 0.2) gap.jumped = true;
    }
    while (s.gaps.length && s.gaps[0].far < s.distance - 14) s.gaps.shift();
    for (const row of s.rows) {
      if (row.rail && !row.rail.done) ride(row.rail);
      if (row.passed) continue;
      if (row.ramp) {
        if (!row.checked && s.distance >= row.z) {
          row.checked = true;
          if (row.takeoffs.some((x) => Math.abs(s.x - x) <= row.halfWidth)) {
            s.launch = row;
            // Sample the actual carve at the lip, including drag momentum.
            s.move = skiMove(s.lean);
            s.nextMove = aim === null ? skiMove(input) : s.move;
            s.follow = s.activeMove = null;
            s.linked = !!row.rail.completed;
            s.bailed = s.buffered = s.canDouble = false;
            s.moves = s.spin = s.progress = 0;
            s.hop = hopTime = pop = s.bump = s.dodge = 0;
            row.passed = true;
            event('launch');
          }
        }
        if (row.park && row.checked) row.passed = true;
        if (!row.passed && s.distance >= row.near) {
          row.passed = true;
          hit('crevasse');
        }
      } else {
        for (const o of row.obstacles) {
          if (o.passed || o.z > s.distance) continue;
          o.passed = true;
          if (o.type === 'mogul') {
            const offset = s.x - o.x;
            if (Math.abs(offset) < 0.67 && pop < 0.12 && !s.hop) {
              // A square hit launches the skis. Catching a shoulder also
              // kicks them downhill and sideways, with less grip until landing.
              pop = 0.36;
              s.takeoff = Math.max(0, 1 - (offset / 0.71) ** 2);
              s.vx = clamp(s.vx * 0.88 + offset * 4.9, -6.3, 6.3);
              s.moguls++;
              if (Math.abs(offset) < 0.27) award(1, 'mogul');
              else event('bump');
            }
            continue;
          }
          const gap = Math.abs(s.x - o.x) - skiSolid[o.type];
          if (o.type === 'log' && gap < 0 && s.hop > 0.35) {
            s.logs++;
            award(1, 'clear');
          } else if (gap < 0) hit(o.type);
          else if (o.dodged) {
            s.dodges++;
            award(2, 'dodged');
          }
          else if (gap < 0.17 && !row.skimmed) {
            row.skimmed = true;
            s.skims++;
            award(1, 'skim');
          }
        }
        row.passed = s.distance >= row.z;
      }
      if (s.crash) return event('crash');
      if (!row.passed) break;
    }
    if (s.launch) {
      const t = Math.min(1, (s.distance - s.launch.z) / s.launch.flight);
      s.progress = t;
      s.height = 4 * t * (1 - t);
      if (s.moves) {
        const second = s.moves === 2 && t >= followStart;
        s.buffered = s.moves === 2 && !second;
        s.activeMove = second ? s.follow : s.move;
        const start = second ? followStart : firstStart;
        s.spin = clamp((t - start) / rotation, 0, 1);
      }
      if (t === 1) {
        if (s.pending) {
          s.tricks += s.moves;
          const points = s.pending;
          s.pending = 0;
          s.landed.add(s.move);
          if (s.follow) s.landed.add(s.follow);
          award(points, 'trick');
          if (s.landed.size === 3) {
            s.landed.clear();
            s.trios++;
            award(5, 'trio');
          }
        }
        s.launch = null;
        s.jumps++;
        s.landing = 1;
        event('land');
      }
    }
    // A carving ski can brush either side of the box. Test the whole
    // footprint, and count a miss only after the back edge has passed.
    while (s.pickups.length) {
      const gift = s.pickups[0];
      const dz = s.distance - gift.z;
      if (dz < -1.6) break;
      const radius = (gear ? 0.798 : 0.57) * (s.turbo ? 1.6 : 1) * Math.sqrt(Math.max(0, 1 - (dz / 1.6) ** 2));
      const caught = gift.options.some(
        (x) => Math.abs(x - s.x) < radius && (!gift.high || x === gift.flat || s.height > 0.8),
      );
      if (!caught && dz < 1.6) break;
      s.pickups.shift();
      if (caught) {
        s.streak++;
        s.longest = Math.max(s.longest, s.streak);
        award(s.turbo ? 2 : 1, 'gift');
        if (s.streak % 5 === 0) award(2, 'combo');
      } else s.streak = 0;
    }
    if (s.rows[0].z < s.distance - 40) s.rows.shift();
    fill();
  }
  function update(seconds) {
    while (seconds > 0 && !state.crash) {
      const dt = Math.min(seconds, 1 / 120);
      advance(dt);
      seconds -= dt;
    }
  }
  return { state, update, steer, drag, trick, dodge };
}
if (typeof module !== 'undefined') module.exports = Object.assign(createSkiRun, { skiThreat });
