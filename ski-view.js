'use strict';

function createSkiView(canvas, sprites, sky, props, tricks) {
  let ctx = canvas.getContext('2d', { alpha: false });
  let lightUntil = 0,
    misses = 0,
    light = false;
  const bumps = [];
  const frames = {
    tuck: [101, 22, 335, 476],
    turn: [545, 35, 414, 460],
    leap: [1060, 6, 398, 480],
    tree: [82, 525, 368, 482],
    rock: [510, 695, 417, 289],
    house: [1001, 545, 483, 453],
    gift: [1075, 563, 379, 402],
  };
  // Atlas padding is different for side-on and tucked poses. Anchor
  // the frames about the hips to keep the arc continuous as Kasie turns.
  const airFrames = {
    back: [105, 28, 323, 460],
    side: [585, 53, 341, 419],
    quarter: [1085, 31, 355, 456],
    front: [89, 534, 354, 468],
    grab: [556, 551, 383, 440],
    cross: [1069, 534, 367, 462],
  };
  const turnFrames = ['back', 'side', 'quarter', 'front', 'quarter', 'side', 'back'];
  function airPose(name, height, mirror) {
    const frame = airFrames[name];
    const k = height / 460;
    const width = round(frame[2] * k);
    const size = round(frame[3] * k);
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(tricks, ...frame, round(-width / 2), round(-size / 2), width, size);
  }
  const round = Math.round,
    sin = Math.sin,
    min = Math.min,
    max = Math.max;
  const hash = (v) => {
    const n = sin(v * 124.65 + 8.72) * 3245;
    return n - Math.floor(n);
  };
  let w, h, unit, scaleX, horizon, dist, clock, lean, lastZ, tracks;
  let gifts, sparkleTime, snow, wall;
  const backdrop = document.createElement('canvas');
  function resize() {
    const zoom = min(920 / innerWidth, 780 / innerHeight, 1);
    w = canvas.width = round(innerWidth * zoom);
    h = canvas.height = round(innerHeight * zoom);
    unit = min(h, w * 1.42);
    scaleX = min(w * (w < h ? 0.063 : 0.055), h * 0.129);
    horizon = h * 0.312;
    ctx.imageSmoothingEnabled = false;
    backdrop.width = w;
    backdrop.height = h;
    const skyCtx = backdrop.getContext('2d', { alpha: false });
    skyCtx.imageSmoothingEnabled = false;
    const width = round(max(w * 1.26, horizon * 3.17));
    skyCtx.drawImage(sky, round((w - width) / 2), 0, width, round(horizon) + 3);
    // A distant treeline fills the spaces between the closer pines.
    skyCtx.fillStyle = '#b3c4f6';
    skyCtx.fillRect(0, round(horizon), w, h);
    skyCtx.globalAlpha = 0.56;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 24; i++) {
        const x = w / 2 + side * scaleX * (5.5 + i * 0.7);
        const y = horizon + scaleX * (0.36 + 0.58 * hash(i));
        const height = scaleX * (0.68 + hash(90 + i * side) * 0.98);
        skyCtx.drawImage(
          sprites,
          ...frames.tree,
          round(x - height * 0.38),
          round(y - height),
          round(height * 0.76),
          round(height),
        );
      }
    }
    snow = ctx.createLinearGradient(0, horizon, 0, h);
    snow.addColorStop(0, '#ffdbdf');
    snow.addColorStop(0.23, '#fff5ec');
    snow.addColorStop(0.67, '#e4f2ff');
    snow.addColorStop(1, '#c3dcff');
  }
  function reset() {
    gifts = lean = lastZ = 0;
    sparkleTime = -1;
    wall = -0.35;
    lightUntil = misses = 0;
    light = false;
    // Prepaint the snow shapes once. Dense mogul fields can have dozens
    // visible at a time, each with its own highlights and shadows.
    if (!bumps.length) {
      const main = ctx;
      for (let i = 0; i < 12; i++) {
        const tile = document.createElement('canvas');
        tile.width = 144;
        tile.height = 104;
        ctx = tile.getContext('2d');
        paintMogul(72, 56, 64, i);
        bumps.push(tile);
      }
      ctx = main;
    }
    tracks = [
      { x: 0, z: -14 },
      { x: 0, z: 0 },
    ];
  }
  function rect(x, y, width, height, color) {
    ctx.fillStyle = color;
    ctx.fillRect(round(x), round(y), max(1, round(width)), max(1, round(height)));
  }
  function poly(points, color) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(round(x), round(y));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  function oval(x, y, rx, ry, color) {
    ctx.beginPath();
    ctx.ellipse(round(x), round(y), rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function glint(x, y, size) {
    if (size < 1) return;
    rect(x - size, y, 2 * size, 1, '#fffce5');
    rect(x, y - size, 1, 2 * size, '#fffce5');
    rect(x - size / 4, y - size / 4, size / 2, size / 2, '#fff');
  }
  function sprite(type, x, y, height, flip = false) {
    const [sx, sy, sw, sh] = frames[type];
    const width = round((height * sw) / sh);
    if (x < -width || x > w + width) return;
    if (flip) {
      ctx.save();
      ctx.translate(round(x), 0);
      ctx.scale(-1, 1);
      x = 0;
    }
    ctx.drawImage(
      type === 'gift' ? props : sprites,
      sx,
      sy,
      sw,
      sh,
      round(x - width / 2),
      round(y - height),
      width,
      round(height),
    );
    if (flip) ctx.restore();
  }

  // Each cross-section of the hill moves as one, so obstacles, tracks and
  // takeoff lines stay attached to the snow through the bends and ridges.
  function project(x, z) {
    const d = z - dist;
    const s = 42 / (42 + d);
    // Fixed viewpoint. Only the hill bends, gently, in world space.
    // Keep the takeoff line centered on the skis and the whole face visible.
    const bend = (0.76 * sin(z / 56) + 0.23 * sin(z / 30)) * min(1, max(0, d / 62));
    const spread = s < 1 ? 0.29 + 0.71 * s : s;
    const u = (x + bend) * scaleX * spread;
    const roll = 0.02 * sin(z / 13) * min(1, Math.abs(d) / 21) * s;
    const y = horizon + h * (0.692 * (s - 0.28) + roll);
    return { x: w / 2 + u, y, s: spread };
  }
  let rows;
  function edge(z) {
    return skiWidthAt(rows, z) + 0.72 + 0.17 * sin(z / 9) + 0.19 * sin(z / 4.3);
  }
  // Fill a complete ribbon at once instead of drawing a separate polygon
  // for every metre. Reuse the cross sections for all the snowbank layers.
  function ribbon(a, b, color) {
    ctx.beginPath();
    for (let i = 0; i < a.length; i++) ctx.lineTo(round(a[i][0]), round(a[i][1]));
    for (let i = b.length - 1; i >= 0; i--) ctx.lineTo(round(b[i][0]), round(b[i][1]));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  function ground() {
    ctx.drawImage(backdrop, 0, 0);
    const sides = [[], []];
    const sections = [];
    for (let d = 110; d >= -12; d -= d > 36 ? 4 : 2) {
      const z = dist + d;
      const p = project(0, z);
      const size = p.s * scaleX;
      const width = edge(z) * size;
      sections.push({ size, shade: 0.5 + 0.5 * sin(z / 5.5) });
      sides[0].push([p.x - width, p.y]);
      sides[1].push([p.x + width, p.y]);
    }
    ribbon(sides[0], sides[1], snow);
    for (let i = 0; i < sections.length - 1; i++) {
      ctx.globalAlpha = 0.095 * sections[i].shade;
      poly([sides[0][i], sides[1][i], sides[1][i + 1], sides[0][i + 1]], '#869df3');
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const rim = sides[i];
      function band(width, lift, color, wave = 0) {
        const outer = rim.map(([x, y], n) => {
          const { size, shade } = sections[n];
          return [x + side * size * (width + wave * shade), y - lift * size];
        });
        ribbon(rim, outer, color);
      }
      band(1.3, 0.16, '#c7d7ff');
      band(0.36, 0.13, '#f7f3ff');
      band(-0.22, 0, '#859cee41', -0.14);
      band(-0.06, 0, '#94ade5');
    }
    // Batch the snow flecks by color and skip subpixel detail in the distance.
    for (let tint = 0; tint < 2; tint++) {
      ctx.fillStyle = tint ? '#fffaff' : '#8798d463';
      for (let i = Math.floor(dist * 8) - 76; i < dist * 8 + (light ? 180 : 436); i++) {
        if (light && i % 2) continue;
        if (Number(i % 3 !== 0) !== tint) continue;
        const p = project(hash(i) * 17 - 8.5, i / 8),
          size = p.s * scaleX;
        ctx.fillRect(
          round(p.x),
          round(p.y),
          max(1, round((0.012 + hash(i + 712) * 0.065) * size)),
          1,
        );
        if (i % 17 === 0) glint(p.x, p.y, size * 0.038 * sin(clock * 3 + i));
      }
    }
  }

  function crevasse(row) {
    const edges = Array.from({ length: 8 }, () => []);
    for (let i = 0; i <= 70; i++) {
      const x = (i - 35) * 0.21;
      const far = project(x, row.far + hash(i) * 1.2 - 0.6);
      const near = project(x, row.near + hash(-i) * 1.2 - 0.6);
      const fractions = [
        -0.06,
        0,
        0.1,
        0.19 + hash(i) * 0.32,
        0.46 + hash(i * 7) * 0.41,
        1,
        1.07,
        1.11,
      ];
      for (let n = 0; n < edges.length; n++) {
        const f = fractions[n];
        edges[n].push([far.x + (near.x - far.x) * f, far.y + (near.y - far.y) * f]);
      }
    }
    const colors = ['#819ae3', '#e1ffff', '#57cee9', '#3963af', '#201d52', '#63b5ea', '#ffffff'];
    ribbon(edges[0], edges[7], '#243c7d');
    colors.forEach((c, i) => ribbon(edges[i], edges[i + 1], c));
    for (let i = 0; i < 70; i += 2)
      poly([edges[3][i], edges[3][i + 1], edges[4][i + 1], edges[4][i]], '#284991');
  }

  function opening(gap) {
    // Project both rims at each depth. The dark interior follows the same
    // contour as the collision test, even on a diagonal or a long ravine.
    const layers = Array.from({ length: 9 }, () => []);
    const count = gap.fork ? 40 : 18;
    const top = project(gap.x, gap.far).y;
    const lower = project(gap.x, max(gap.near, dist - 14)).y;
    const lipDepth = min(scaleX * 0.94, (lower - top) * 0.48);
    for (let i = 0; i <= count; i++) {
      const z = gap.near + ((gap.far - gap.near) * i) / count;
      if (z < dist - 14) continue;
      const [left, right] = skiGapAt(gap, z);
      const a = project(left, z),
        b = project(right, z);
      const lip = a.s * scaleX;
      const depth = b.x - a.x;
      const face = min(lip * 0.58, depth * 0.35);
      const cut = hash(gap.near + i);
      const points = [
        a.x - lip * 0.14,
        a.x - lip * 0.085,
        a.x,
        a.x + face * (0.32 + cut * 0.45),
        a.x + face * (0.95 + hash(i) * 0.42),
        b.x - face * (0.34 + 0.56 * cut),
        b.x,
        b.x + lip * 0.085,
        b.x + lip * 0.14,
      ];
      // Ice sheets hanging under the far edge give each opening depth.
      const drop = min(lipDepth, (lower - a.y) * 0.42);
      const heights = [0, 0, 0, drop * 0.34, drop * (0.78 + 0.22 * cut), drop * 0.58, 0, 0, 0];
      for (let j = 0; j < points.length; j++) layers[j].push([points[j], a.y + heights[j]]);
    }
    if (layers[0].length < 2) return;
    ribbon(layers[0], layers[8], '#577acc');
    ribbon(layers[1], layers[7], '#fff');
    ribbon(layers[2], layers[6], '#56dbef');
    ribbon(layers[3], layers[5], '#3461a6');
    const abyss = ctx.createLinearGradient(0, top, 0, lower);
    abyss.addColorStop(0, '#3479b8');
    abyss.addColorStop(0.42, '#23235d');
    abyss.addColorStop(1, '#161536');
    ribbon(layers[4], layers[5], abyss);
    for (let i = 1; i < layers[0].length; i += 2)
      poly([layers[3][i - 1], layers[4][i], layers[3][i]], '#268ac8');
    if (!gap.fork) {
      // Gold chevrons lead into the jumpable gaps. Full crevasses use ramps.
      const p = project(gap.x - gap.slant, gap.near - 0.7);
      const w = scaleX * p.s * 0.36;
      for (const k of [1, 0.73]) {
        poly(
          [
            [-1, 0.34],
            [0, -0.08],
            [1, 0.34],
            [1, 0.68],
            [0, 0.29],
            [-1, 0.68],
          ].map(([x, y]) => [p.x + x * k * w, p.y + (0.27 + (y - 0.27) * k) * w]),
          k === 1 ? '#86334a' : '#ffcf32',
        );
      }
      return;
    }
    // Point away from the nose of the ravine. Match the rail and hop colors.
    const p = project(gap.x - gap.slant, gap.near);
    const size = min(scaleX, unit * 0.105) * p.s;
    rect(p.x - size * 0.048, p.y - size * 0.78, size * 0.096, size * 0.78, '#402045');
    for (const side of [-1, 1]) {
      const arrow = (k, color) =>
        poly(
          [
            [0.04, -0.22],
            [0.5, -0.22],
            [0.5, -0.36],
            [0.98, 0],
            [0.5, 0.36],
            [0.5, 0.22],
            [0.04, 0.22],
          ].map(([x, y]) => [
            p.x + side * size * (0.47 + (x - 0.47) * k),
            p.y + size * (y * k - 0.72),
          ]),
          color,
        );
      arrow(1.15, '#38204a');
      arrow(0.92, side === gap.railSide ? '#26f5d0' : '#ffbd33');
      arrow(0.54, '#fff8d6');
    }
  }

  function railBox(rail) {
    // Snow-park box with raised steel edges, a dark sidewall and gold end caps.
    const left = [],
      right = [],
      innerL = [],
      innerR = [],
      shade = [];
    const count = 15;
    for (let i = 0; i <= count; i++) {
      const z = rail.exit + ((rail.entry - rail.exit) * i) / count;
      const p = project(skiRailX(rail, z), z);
      const width = scaleX * p.s;
      const top = p.y - width * 0.22;
      left.push([p.x - width * 0.42, top]);
      right.push([p.x + width * 0.42, top]);
      innerL.push([p.x - width * 0.31, top]);
      innerR.push([p.x + width * 0.31, top]);
      shade.push([p.x - width * 0.55, p.y]);
    }
    ribbon(shade, right, '#6f7fbd77');
    ribbon(left, right, '#2b2056');
    ribbon(innerL, innerR, '#2be0cd');
    for (let i = 0; i < count; i++) {
      if (i % 3 === 0 || i === count - 1)
        poly(
          [innerL[i], innerR[i], innerR[i + 1], innerL[i + 1]],
          i === count - 1 ? '#ffcb44' : '#a5fff4',
        );
    }
    const [x, y] = left[count],
      width = right[count][0] - x;
    rect(x, y, width, width * 0.26, '#2c204e');
    rect(x + width * 0.09, y, width * 0.82, width * 0.17, '#078692');
    glint(x + width * 0.12, y, width * 0.09);
  }

  function ramp(row) {
    const p = project(row.x, row.z),
      base = project(row.x, row.z - 4.5);
    const width = scaleX * p.s * row.halfWidth,
      foot = scaleX * base.s * row.halfWidth;
    const lift = min(unit * 0.052, scaleX * 0.27) * p.s;
    const point = (u, v) => [
      p.x + (base.x - p.x) * v + u * (width + (foot - width) * v),
      p.y - lift + (base.y - p.y + lift) * v,
    ];
    poly([point(-1, 0), point(1, 0), point(1, 1), point(-1, 1)], '#642444');
    poly([point(-0.94, 0.05), point(0.94, 0.05), point(0.94, 0.94), point(-0.94, 0.94)], '#ec3639');
    for (const x of [-0.86, 0.86]) {
      poly(
        [
          point(x - 0.045, 0.04),
          point(x + 0.045, 0.04),
          point(x + 0.045, 0.93),
          point(x - 0.045, 0.93),
        ],
        '#ffad3f',
      );
    }
    for (const v of [0.1, 0.5]) {
      poly(
        [
          point(-0.67, v + 0.2),
          point(0, v),
          point(0.67, v + 0.2),
          point(0.67, v + 0.36),
          point(0, v + 0.16),
          point(-0.67, v + 0.36),
        ],
        '#fff780',
      );
    }
  }

  function post(p, side, flag) {
    const size = unit * p.s,
      height = min(size, scaleX * p.s * 13) * (flag ? 0.167 : 0.083),
      width = size * 0.012;
    rect(p.x - width * 0.6, p.y - height, width * 1.2, height, '#572443');
    for (let i = 0; i < 6; i++)
      rect(
        p.x - width * 0.35,
        p.y - (height * (i + 1)) / 6,
        width * 0.7,
        height / 6,
        i % 2 ? '#ef3146' : '#fff4cd',
      );
    if (!flag) return;
    const dx = side * height * 0.46,
      y = p.y - height;
    poly(
      [
        [p.x, y],
        [p.x + dx, y + height * 0.14],
        [p.x, y + height * 0.32],
      ],
      '#952044',
    );
    poly(
      [
        [p.x, y],
        [p.x + dx * 0.93, y + height * 0.13],
        [p.x, y + height * 0.27],
      ],
      '#ff3652',
    );
    glint(p.x + dx * 0.32, y + height * 0.13, size * 0.015);
  }

  function scenery(items) {
    for (let i = Math.floor((dist - 17) / 4); i * 4 < dist + 108; i++) {
      const z = i * 4;
      const inset = 6.4 - skiWidthAt(rows, z);
      for (const side of [-1, 1]) {
        const n = i * side + (side > 0 ? 123 : 0);
        const house = (n - 119) % 17 === 0;
        const x = ((house ? 8.52 : 7.61 + hash(n) * 1.45) - inset) * side;
        if (house || (hash(n * 9) > 0.22 && (n - 119) % 17 !== -1))
          items.push({
            z,
            x,
            type: house ? 'house' : 'tree',
            scenery: true,
            height: house ? 0.47 : 0.24 + hash(n * 3) * 0.29,
          });
        if (!light || i % 2 === 0)
          items.push({
            z,
            x: (9.6 + hash(-n) * 3.4 - inset) * side,
            type: 'tree',
            scenery: true,
            height: 0.38 + hash(n * 2) * 0.4,
          });
        if (i % 5 === 0)
          items.push({ z, x: (7.08 - inset) * side, type: 'post', flag: i % 10 === 0 });
      }
    }
  }

  function paintMogul(x, y, r, z) {
    const rise = 0.77 + 0.53 * hash(z);
    const skew = hash(z - 9) * 0.3 - 0.15;
    // Windblown cap, steep blue face, and a crescent of compacted snow
    // on the downhill side keep the bumps distinct from grey boulders.
    const shape = (points, color) =>
      poly(
        points.map(([u, v]) => [x + (u + skew * v) * r, y + v * r * rise]),
        color,
      );
    oval(x, y + r * 0.11, r * 1.09, r * 0.24, '#7892d855');
    shape(
      [
        [-1, 0.11],
        [-0.76, -0.22],
        [-0.55, -0.34],
        [-0.18, -0.49],
        [0.36, -0.44],
        [0.69, -0.24],
        [1, 0.11],
        [0.74, 0.22],
        [0.32, 0.32],
        [-0.39, 0.3],
      ],
      '#6389c9',
    );
    shape(
      [
        [-0.98, 0.08],
        [-0.71, -0.28],
        [-0.35, -0.51],
        [0.18, -0.55],
        [0.6, -0.38],
        [0.79, -0.18],
        [0.95, 0.09],
        [0.49, 0.02],
        [0.15, 0.14],
        [-0.35, 0.14],
      ],
      '#9ecbf6',
    );
    shape(
      [
        [-0.84, -0.11],
        [-0.62, -0.38],
        [-0.21, -0.58],
        [0.24, -0.57],
        [0.65, -0.36],
        [0.86, -0.1],
        [0.32, -0.24],
        [0.07, -0.21],
        [-0.34, -0.05],
      ],
      '#fdfcff',
    );
    shape(
      [
        [-0.63, -0.35],
        [-0.19, -0.61],
        [0.27, -0.59],
        [0.61, -0.36],
        [0.11, -0.47],
        [-0.28, -0.43],
      ],
      '#ffeadd',
    );
    shape(
      [
        [-0.74, 0.16],
        [-0.36, 0.19],
        [0.04, 0.17],
        [0.44, 0.05],
        [0.68, 0.05],
        [0.1, 0.24],
        [-0.42, 0.26],
      ],
      '#81afe2',
    );
    shape(
      [
        [-0.74, -0.06],
        [-0.27, -0.25],
        [0.22, -0.29],
        [-0.33, -0.17],
      ],
      '#e5f4ff',
    );
    for (let i = 0; i < 9; i++) {
      const u = hash(i + z) * 1.64 - 0.82;
      const v = 0.33 - 0.15 * u * u + 0.12 * hash(z - i);
      rect(x + u * r, y + v * r * rise, r * 0.1, r * 0.026, i % 3 ? '#fffdfd' : '#abccf3');
    }
  }

  // A snowy trunk lying across the trail. Its low, wide shape says hop,
  // where the boulders and trees stand tall enough to need a detour.
  function fallenLog(p) {
    const r = scaleX * p.s * 1.1,
      t = scaleX * p.s * 0.42;
    const bar = (x, y, width, height, color) =>
      rect(p.x + x * r, p.y - y * t, width * r, height * t, color);
    oval(p.x, p.y, r * 1.06, t * 0.3, '#53498063');
    bar(-1, 0.98, 2, 0.98, '#35203a');
    bar(-0.97, 0.9, 1.94, 0.8, '#7b4a35');
    bar(-0.97, 0.38, 1.94, 0.28, '#573247');
    for (let i = 0; i < 6; i++)
      bar(-0.72 + i * 0.27, 0.56 - 0.2 * (i % 2), 0.17, 0.08, i % 3 ? '#a36a43' : '#402638');
    for (const side of [-1, 1]) {
      oval(p.x + side * r * 0.97, p.y - t * 0.48, t * 0.33, t * 0.52, '#35203a');
      oval(p.x + side * r * 0.97, p.y - t * 0.48, t * 0.24, t * 0.41, '#e0a869');
      oval(p.x + side * r * 0.97, p.y - t * 0.48, t * 0.11, t * 0.2, '#a36a43');
    }
    bar(-0.84, 1.16, 0.74, 0.36, '#fdfcff');
    bar(-0.02, 1.12, 0.8, 0.3, '#fdfcff');
    bar(-0.76, 0.84, 0.5, 0.1, '#b0c8f1');
    bar(0.14, 0.86, 0.52, 0.1, '#b0c8f1');
  }

  // Lumpy, striped with old tracks, and turning as it comes off the bank.
  function snowball(item) {
    const away = Math.max(0, item.z - dist);
    const p = project(item.x + item.roll * Math.min(5, away * 0.13), item.z);
    const r = scaleX * p.s * 0.56;
    oval(p.x, p.y, r * 1.12, r * 0.28, '#53498063');
    const y = p.y - r * 0.88;
    oval(p.x, y, r, r, '#46538f');
    oval(p.x, y, r * 0.93, r * 0.93, '#a9c6f4');
    oval(p.x - r * 0.1, y - r * 0.14, r * 0.76, r * 0.74, '#fdfcff');
    for (let i = 0; i < 7; i++) {
      const a = hash(i) * 6.28 - item.roll * away * 0.35;
      const d = r * (0.25 + 0.5 * hash(i + 9));
      rect(p.x + Math.cos(a) * d, y + sin(a) * d, r * 0.24, r * 0.12, i % 2 ? '#81afe2' : '#c5dbfa');
    }
    for (let i = 0; i < 6; i++) {
      const t = (clock * 3 + hash(i)) % 1;
      const size = r * 0.24 * (1 - t);
      rect(p.x + item.roll * r * (0.7 + t), p.y - r * hash(i * 3) * t, size, size, '#ffffff');
    }
  }
  // The avalanche climbs the bottom of the screen as it closes in.
  function avalanche(s, crash, dt) {
    const caught = s.crash === 'avalanche';
    const target = caught ? 1.3 + crash * 5 : s.chase === null ? -0.35 : 1 - s.chase / 45;
    wall += (target - wall) * (1 - Math.exp(-dt * (caught ? 12 : 4)));
    if (wall < -0.25) return;
    const top = h * (1.005 - 0.155 * wall);
    const r = unit * 0.075;
    for (const [layer, color] of ['#7f93d6', '#b9cdf6', '#ffffff'].entries()) {
      const y = top + layer * r * 0.42;
      for (let x = -r; x < w + r; x += r * 0.9) {
        const k = x / r + layer * 11;
        const churn = sin(clock * (5 + 3 * hash(k)) + k * 2.1);
        oval(x + r * 0.3 * layer, y + r * (0.75 + 0.25 * churn), r * (0.8 + 0.3 * hash(k)), r * 0.9, color);
      }
      rect(0, y + r * 0.8, w, h, color);
    }
    for (let i = 0; i < (light ? 14 : 36); i++) {
      const t = (clock * (1.1 + hash(i)) + hash(-i)) % 1;
      const size = r * 0.2 * (1 - t);
      rect(hash(i * 5) * w, top - sin(t * Math.PI) * r * (0.5 + 1.5 * hash(i + 4)), size, size, '#fff');
    }
  }
  // Wind lines stream out from the valley as the speed builds.
  function wind(s) {
    const force = s.tumble ? 0 : max(0, min(1, (s.speed - 18) / 12)) + (s.turbo ? 0.7 : 0);
    const count = round((light ? 12 : 30) * force);
    for (let i = 0; i < count; i++) {
      const a = 0.12 + hash(i * 7) * 0.9;
      const side = i % 2 ? 1 : -1;
      const t = (clock * (1.3 + hash(i)) + hash(i * 2)) % 1;
      const reach = w * (0.3 + 0.45 * t);
      const x = w / 2 + side * reach * Math.cos(a),
        y = horizon + reach * 0.8 * sin(a);
      const length = w * 0.08 * (0.4 + t);
      const thick = max(2, unit * 0.0055);
      poly(
        [
          [x, y],
          [x + side * length * Math.cos(a), y + length * 0.8 * sin(a)],
          [x + side * length * Math.cos(a), y + length * 0.8 * sin(a) + thick],
          [x, y + thick],
        ],
        s.turbo ? ['#ffdd3d', '#ff7bb0', '#7df0d6'][i % 3] : y > horizon + h * 0.05 ? '#8facea90' : '#ffffffb0',
      );
    }
  }

  function object(item) {
    const { x, z, type, scenery } = item;
    const p = project(x, z),
      size = unit * p.s;
    if (p.x < -size || p.x > w + size) return;
    if (type === 'mogul') {
      const r = scaleX * p.s * 0.73;
      const variant = Math.floor(hash(z) * bumps.length);
      ctx.drawImage(
        bumps[variant],
        round(p.x - 1.125 * r),
        round(p.y - 0.875 * r),
        round(2.25 * r),
        round(1.625 * r),
      );
      if (!light) glint(p.x, p.y - 0.53 * r, r * 0.061 * sin(clock * 3 + z));
      return;
    }
    if (type === 'post') return post(p, item.side ?? Math.sign(x), item.flag);
    if (type === 'ramp') return ramp(item);
    if (type === 'log') return fallenLog(p);
    if (type === 'ball') return snowball(item);
    if (type === 'gift') {
      const height = min(unit * 0.061, scaleX * 0.8) * p.s;
      const y =
        p.y -
        (item.high
          ? h * 0.195 * p.s
          : height * ((item.rail ? 0.48 : 0.13) + 0.07 * sin(clock * 5 + z)));
      if (!item.high) oval(p.x, p.y, height * 0.45, height * 0.105, '#75619d5e');
      sprite(type, p.x, y, height);
      if (light && z > dist + 30) return;
      glint(p.x - height * 0.49, y - height * 0.7, height * (0.13 + sin(clock * 6 + z) * 0.06));
      glint(p.x + height * 0.46, y - height * 0.35, height * 0.09);
      return;
    }
    const height = scenery
      ? item.height * min(size, scaleX * p.s * 4.9)
      : type === 'tree'
        ? min(size * 0.21, scaleX * p.s * 1.62)
        : min(size * 0.13, scaleX * p.s * 1.05);
    const width = height * (type === 'tree' ? 0.35 : 0.65);
    if (!light || !scenery) oval(p.x - width * 0.22, p.y, width * 1.09, width * 0.22, '#686ec34f');
    oval(p.x, p.y, width * 0.73, width * 0.13, '#53498063');
    sprite(type, p.x, p.y + 1, height, scenery && x < 0);
  }

  function trails(s) {
    if (s.distance - lastZ > 0.23) {
      if (s.distance - lastZ > 12) tracks = [];
      tracks.push({
        x: s.x,
        z: s.distance,
        air: s.height > 0 || s.bump > 0.35 || s.hop > 0 || s.grinding,
      });
      lastZ = s.distance;
      while (tracks.length > 2 && tracks[1].z < lastZ - 12) tracks.shift();
    }
    for (let i = 1; i < tracks.length; i++) {
      const a = tracks[i - 1],
        b = tracks[i];
      if (a.air || b.air) continue;
      const p = project(a.x, a.z),
        q = project(b.x, b.z);
      for (const side of [-1, 1]) {
        const shift = side * min(unit * 0.023, scaleX * 0.18),
          width = min(unit * 0.009, scaleX * 0.052);
        const x = p.x + shift * p.s,
          y = q.x + shift * q.s;
        poly(
          [
            [x, p.y],
            [x + width, p.y],
            [y + width, q.y],
            [y, q.y],
          ],
          '#91aede',
        );
        poly(
          [
            [x - width, p.y],
            [x, p.y],
            [y, q.y],
            [y - width, q.y],
          ],
          '#ffffff',
        );
      }
    }
  }
  // All moves enter and exit on the same rear-facing, arms-out frame.
  // Bank around the hips continuously, even as a buffered move takes over.
  function freestyle(s, height) {
    const t = s.spin;
    const phase = t * t * (3 - 2 * t);
    const reach = sin(Math.PI * phase);
    const angle = phase * 2 * Math.PI;
    const second = s.moves === 2 && !s.buffered;
    ctx.rotate(lean * 0.22);
    if (s.activeMove === 'spin') {
      const frame = round(t * (turnFrames.length - 1));
      for (let i = 0; i < 14; i++) {
        const a = angle - i * 0.24;
        glint(
          height * 0.64 * Math.cos(a),
          height * (0.28 + 0.16 * sin(a)),
          height * (0.075 - i * 0.004) * reach,
        );
      }
      ctx.rotate(0.16 * sin(angle));
      airPose(turnFrames[frame], height, frame > 3);
    } else if (s.activeMove === 'grab') {
      const crossed = second && s.move === 'grab';
      const pose =
        t < 0.07 || t > 0.93 ? 'back' : t < 0.18 || t > 0.82 ? 'side' : crossed ? 'cross' : 'grab';
      ctx.rotate(-0.46 * reach);
      glint(height * 0.33, height * 0.03, height * 0.14 * reach);
      glint(-height * 0.4, -height * 0.4, height * 0.09 * reach);
      airPose(pose, height * (1 - 0.09 * reach), pose === 'side');
    } else {
      ctx.rotate(-angle - 0.24 * reach);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6 + clock * 3;
        const x = sin(a) * height * 0.56,
          y = Math.cos(a) * 0.59 * height;
        const r = height * reach * 0.038;
        if (r < 0.5) continue;
        rect(x - r, y - r, 2 * r, 2 * r, second ? '#ff4188' : '#ffae21');
        glint(x, y, r * 1.8);
      }
      const pose = t < 0.08 || t > 0.92 ? 'back' : t < 0.24 || t > 0.76 ? 'side' : 'quarter';
      airPose(pose, height * (1 - 0.1 * reach));
    }
  }

  function skier(s, crash, intro) {
    const p = project(s.x, dist);
    const base = min(unit * (intro ? 0.156 : 0.137), scaleX * 2.17);
    const hgt = base * (1 + s.height * 0.15 - 0.09 * s.landing);
    // Let the tips climb the face before the crest releases the skis.
    let rise = 0,
      lip = 0;
    for (const row of s.rows) {
      if (row.start > dist + 4.5) break;
      if (
        row.ramp &&
        row.z >= dist &&
        row.z - dist < 4.5 &&
        row.takeoffs.some((x) => Math.abs(x - s.x) <= row.halfWidth)
      ) {
        lip = 1 - (row.z - dist) / 4.5;
      }
      for (const item of row.obstacles) {
        const d = item.z - dist;
        if (item.type !== 'mogul' || d < 0 || d > 3) continue;
        const slope = max(0, 1 - (d / 3) ** 2 - ((item.x - s.x) / 0.71) ** 2);
        rise = max(rise, slope);
      }
    }
    if (s.launch) lip = max(0, 1 - s.progress * 2);
    const lift =
      lip * min(unit * 0.052, scaleX * 0.27) +
      s.height * h * (s.launch?.park ? 0.21 : 0.163) +
      base * (s.hop * 0.62 + s.bump * 0.37 + max(rise, s.takeoff) * 0.2) +
      (s.grinding ? scaleX * 0.22 : 0);
    const fall = ['crevasse', 'fork', 'hole'].includes(s.crash) ? min(1, crash * 3.4) : 0;
    if (!s.height && !fall) oval(p.x, p.y, base * (0.32 - 0.09 * s.bump), base * 0.07, '#52487e69');
    const turn = Math.abs(lean) > 0.29;
    const trick = s.pending > 0 && s.height > 0;
    const pose = s.hop > 0.5 ? 'leap' : s.dodge || turn || s.grinding ? 'turn' : 'tuck';
    ctx.save();
    ctx.translate(round(p.x), round(p.y - lift + base * 0.068 + fall * base * 0.3));
    // Blink while still protected after a fall.
    if (s.safe && !s.tumble && !crash && Math.floor(clock * 12) % 2) ctx.globalAlpha = 0.45;
    if (s.turbo && !crash) {
      // A trail of Christmas lights follows the skis through a rush.
      for (let i = 0; i < 26; i++) {
        const t = (clock * 2.2 + i / 26) % 1;
        const r = base * 0.055 * (1.2 - t);
        const x = (i % 2 ? 1 : -1) * base * (0.2 + 0.35 * t) + sin(i * 4 + clock * 9) * base * 0.07;
        const color = ['#ff3d5a', '#ffd23d', '#3ddc84', '#58b7ff'][i % 4];
        rect(x - r, base * t * 0.7 - r, 2 * r, 2 * r, color);
        glint(x, base * t * 0.7, r * 1.7);
      }
    }
    if (s.tumble && !crash) {
      ctx.translate(0, -hgt * (0.36 + 0.5 * sin(Math.PI * min(1, s.tumble / 0.9))));
      ctx.rotate((lean < 0 ? -1 : 1) * (1 - s.tumble / 0.9) * 4 * Math.PI);
      airPose(s.tumble > 0.45 ? 'front' : 'back', hgt * 0.9);
    } else if (s.launch && (trick || s.height > 0.22)) {
      ctx.translate(0, -hgt * 0.5);
      if (trick) freestyle(s, hgt);
      else {
        ctx.rotate(lean * 0.22 + (s.bailed ? s.height * 0.74 : 0));
        airPose('back', hgt);
      }
    } else {
      if (!fall && !crash) ctx.rotate(lean * 0.24 + 0.16 * s.bump + s.dodgeSide * 0.3 * sin(Math.PI * s.dodge));
      if (crash && !fall) ctx.rotate(min(1, crash * 4) * -1.18);
      ctx.scale(1 - fall, 1 - fall);
      sprite(pose, 0, intro ? sin(clock * 3) * 1.3 : 0, hgt, s.dodge ? s.dodgeSide < 0 : lean < 0);
    }
    ctx.restore();
    if (s.gifts > gifts) {
      gifts = s.gifts;
      sparkleTime = clock;
    }
    const flash = (clock - sparkleTime) / 0.3;
    if (flash < 1 && !crash && !trick) {
      for (let i = 0; i < 7; i++) {
        const x = p.x + sin(i * 2.7) * base * (0.25 + 0.27 * flash);
        const y = p.y - lift - base * (0.28 + hash(i) * 0.71 + flash * 0.34);
        const r = base * 0.056 * (1 - flash);
        rect(x - r, y - r, 2 * r, 2 * r, '#ffb431');
        glint(x, y, r * 1.75);
      }
    }
    if (s.grinding) {
      for (let i = 0; i < 16; i++) {
        const t = (clock * 3.8 + hash(i)) % 1;
        const x = p.x + (i % 2 ? 1 : -1) * base * (0.12 + t * hash(-i) * 0.48);
        const y = p.y - lift + base * (t * 0.38 - sin(t * Math.PI) * hash(i) * 0.25);
        rect(x, y, 2, 5 * (1 - t), i % 2 ? '#ff7d24' : '#ffdd3d');
      }
    } else if (!intro && !s.height && !s.hop && s.bump < 0.2 && !fall) {
      for (let i = 0; i < (crash || s.tumble ? 65 : 14 + 20 * Math.abs(lean) + 33 * s.landing + (s.dodge ? 40 : 0)); i++) {
        const t = (clock * 2.8 + hash(i)) % 1,
          side = i % 2 ? -1 : 1;
        const spread = (crash ? 0.75 : 0.29 + 0.2 * Math.abs(lean) + 0.42 * s.landing) * t;
        const x = p.x + base * (side * (0.15 + spread * hash(-i)) - lean * t * 0.36);
        const y = p.y + base * (t * 0.45 - sin(t * Math.PI) * hash(i * 3) * (crash ? 0.8 : 0.25));
        const size = base * 0.056 * (1 - t);
        rect(x, y, size, size, i % 4 ? '#fff' : '#b0c8f1');
      }
    }
  }
  function draw(s, time, crash, intro) {
    // Back off decorative overdraw if multiple refreshes are missed.
    // Restore it only after a sustained recovery. Never thin out hazards.
    const elapsed = time - clock;
    if (!intro && elapsed > 0) {
      misses = elapsed > 0.024 ? misses + 1 : max(0, misses - 0.13);
      if (misses >= 3) {
        lightUntil = time + 4;
        misses = 0;
      }
      light = time < lightUntil;
    }
    dist = s.distance;
    clock = time;
    lean = s.lean;
    rows = s.rows;
    ground();
    trails(s);
    const items = [];
    scenery(items);
    for (const gap of s.gaps) {
      if (gap.near > dist + 100 || gap.far < dist - 14) continue;
      ctx.globalAlpha = min(1, (dist + 100 - gap.near) / 33);
      opening(gap);
      ctx.globalAlpha = 1;
    }
    const rails = [];
    for (const row of s.rows) {
      if (row.rail && row.rail.entry < dist + 85 && row.rail.exit > dist - 14) rails.push(row.rail);
      if (row.z - dist > 105) continue;
      if (row.ramp) {
        if (!row.park && row.far > dist - 10) crevasse(row);
        if (row.z > dist - 9) {
          for (const x of row.takeoffs) {
            items.push({ type: 'ramp', z: row.z, x, halfWidth: row.halfWidth });
            for (const sign of [-1, 1])
              items.push({
                type: 'post',
                z: row.z + 0.12,
                x: x + sign * (row.halfWidth + 0.03),
                flag: true,
                side: sign,
              });
          }
        }
      } else {
        for (const o of row.obstacles) if (o.z > dist - 18) items.push(o);
      }
    }
    for (const rail of rails) {
      ctx.globalAlpha = min(1, (dist + 85 - rail.entry) / 35);
      railBox(rail);
      ctx.globalAlpha = 1;
    }
    for (const gift of s.pickups) {
      if (gift.z >= dist + 87) continue;
      const rail = rails.find((r) => r.entry <= gift.z && gift.z <= r.exit);
      for (const x of gift.options) {
        const high = gift.high && gift.flat !== x;
        if (high && (!s.launch || gift.z > s.launch.z + s.launch.flight || Math.abs(x - s.x) > 1.2))
          continue;
        items.push({
          x,
          z: gift.z,
          type: 'gift',
          high,
          rail: rail && Math.abs(x - skiRailX(rail, gift.z)) < 0.1,
        });
      }
    }
    items.sort((a, b) => b.z - a.z);
    for (const item of items) {
      const d = item.z - dist;
      if (d > 46)
        ctx.globalAlpha = max(0, ((item.scenery ? 108 : 94) - d) / (item.scenery ? 62 : 48));
      if (d < -3 && item.type !== 'ramp') ctx.globalAlpha = max(0, 1 + (d + 3) / 13);
      object(item);
      ctx.globalAlpha = 1;
    }
    if (!intro) wind(s);
    skier(s, crash, intro);
    if (!intro) avalanche(s, crash, max(0, min(0.1, elapsed || 0)));
    for (let i = 0; i < (light ? 24 : 68); i++) {
      const t = (hash(i) + time * (0.04 + hash(-i) * 0.1)) % 1;
      const x = hash(i * 3) * w + sin(i + 6 * t) * 12;
      const size = 1 + hash(i + 70) * 2;
      rect(x, t * h, size, size, '#fffdfaab');
    }
  }
  return { resize, reset, draw };
}
