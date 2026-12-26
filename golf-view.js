'use strict';

function createGolfView(canvas, sky, props, drawActor) {
  const c = canvas.getContext('2d', { alpha: false });
  const course = document.createElement('canvas');
  const water = document.createElement('canvas');
  const actor = document.createElement('canvas');
  actor.width = 192;
  actor.height = 216;
  drawActor(actor, 2, 1);
  const ink = '#311931', gold = '#ffe075', cream = '#fff8d9';
  const wing = document.createElement('canvas');
  wing.width = 31;
  wing.height = 12;
  const paint = wing.getContext('2d');
  const rows = [
    '                         ######',
    '                  #######YYYY#',
    '           #######YYYYYYWWRR#',
    '    #######YYYYYYWWWRRRWWRR#',
    '    #YYYYYYWWWRRRWWWRRRWWR#',
    '    #WWWRRRWWWRRRWWWRRRWW#',
    '    #WWWRRRWWWRRRWWW#####',
    '    #WWWRRRWWWRRR###',
    '    #WWWRRRWWW###',
    '    #WWWRRR###',
    '    #WWW###',
    '    ####',
  ];
  rows.forEach((row, y) => [...row].forEach((cell, x) => {
    if (cell === ' ') return;
    paint.fillStyle = { '#': ink, Y: gold, W: cream, R: '#ed3a58' }[cell];
    paint.fillRect(x, y, 1, 1);
  }));
  const lights = [gold, '#ff6e86', '#6effe8', '#fff5c7'];
  const regions = [
    [68, 5, 416, 487], [551, 0, 433, 496], [1096, 4, 365, 483],
    [27, 526, 475, 477], [666, 504, 204, 509], [1075, 563, 379, 402],
  ];
  let w, h, span, tee, size, time = 0, intro;
  function oval(g, x, y, rx, ry, color) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  }
  function line(g, x, y, X, Y, color, width) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(X, Y);
    g.stroke();
  }
  function prop(g, i, x, bottom, height) {
    const r = regions[i], width = height * r[2] / r[3];
    g.drawImage(props, ...r, Math.round(x - width / 2), Math.round(bottom - height), Math.round(width), Math.round(height));
  }
  function label(text, x, y, font, color = cream) {
    c.font = Math.round(font) + 'px Jersey';
    c.lineJoin = 'round';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = Math.max(3, font * .2);
    c.strokeStyle = ink;
    c.strokeText(text, x, y + 1);
    c.fillStyle = color;
    c.fillText(text, x, y);
  }
  function star(x, y, r, color) {
    c.fillStyle = color;
    for (const [a, b] of [[1, .19], [.19, 1], [.43, .43]])
      c.fillRect(Math.round(x - r * a), Math.round(y - r * b), Math.ceil(2 * r * a), Math.ceil(2 * r * b));
  }
  function resize(ready) {
    intro = ready;
    const scale = Math.min(1.5, 1960 / canvas.clientWidth, 1450 / canvas.clientHeight);
    w = course.width = canvas.width = Math.round(canvas.clientWidth * scale);
    h = course.height = canvas.height = Math.round(canvas.clientHeight * scale);
    span = Math.min(w, 2 * h);
    size = Math.min(h, 1.33 * w);
    tee = h * .792;
    c.imageSmoothingQuality = 'high';
    landscape();
    water.width = w;
    water.height = h;
    const g = water.getContext('2d');
    const gradient = g.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#355a9e');
    gradient.addColorStop(.6, '#188fac');
    gradient.addColorStop(1, '#41c5b0');
    g.fillStyle = gradient;
    g.fillRect(0, 0, w, h);
  }
  function landscape() {
    const g = course.getContext('2d');
    g.imageSmoothingQuality = 'high';
    let seed = 38;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const horizon = h * (intro ? .32 : .24);
    const skyW = Math.max(w, horizon * 4.94);
    // Keep the setting sun in frame, including when the phone is upright.
    const left = (w - skyW) * .185;
    g.drawImage(sky, 0, 0, sky.width, sky.height * .303, left, 0, skyW, horizon);
    const lakeTint = g.createLinearGradient(0, horizon, 0, tee);
    lakeTint.addColorStop(0, '#d76588');
    lakeTint.addColorStop(.12, '#9468b0');
    lakeTint.addColorStop(.47, '#376dac');
    lakeTint.addColorStop(.84, '#189fad');
    lakeTint.addColorStop(1, '#54dab6');
    g.fillStyle = lakeTint;
    g.fillRect(0, horizon - 1, w, h);
    for (let i = 0; i < 4400; i++) {
      const x = rnd() * w, v = rnd(), y = horizon + v * h * .64;
      const hot = Math.abs(x - w * .188) < (rnd() * .19 + .02) * span * (1 - v);
      const length = size * (.004 + v * .022) * (1 + rnd() * 3);
      g.fillStyle = hot ? ['#fff39cd9', '#ff93868c', '#ffbe72bf'][i % 3]
        : ['#d4f9ff48', '#ffe8ea36', '#3b215a28', '#35255a1e'][i % 4];
      g.fillRect(x, y, length, 1 + size * v * .003);
    }
    // A low band of desert hills separates the mountain backdrop from the lake.
    for (let x = 0; x < w; x += 3) {
      const ridge = size * (.014 + Math.sin(x / w * 29) * .006 + rnd() * .006);
      g.fillStyle = '#652a55';
      g.fillRect(x, horizon - ridge, 3, ridge + 2);
      g.fillStyle = '#ee9170';
      g.fillRect(x, horizon - 1, 3, 2);
      if (rnd() < .21) {
        g.fillStyle = lights[Math.floor(rnd() * 4)];
        g.fillRect(x, horizon - ridge * .6, 2, 2);
      }
    }
    for (const [edge, level, scale] of [[.96,.064,.19],[.035,.12,.225],[.88,.077,.11]]) {
      const x = w * edge, y = horizon + h * level, a = size * scale;
      oval(g, x, y, a * .53, a * .06, '#ffdb88');
      oval(g, x, y - a * .03, a * .5, a * .05, '#618438');
      prop(g, 0, x, y - 3, a);
      prop(g, 3, x + .2 * a, y, a * .34);
      prop(g, 2, x - .26 * a, y, a * .31);
    }
  }
  function shore() {
    const a = Math.min(w * .57, size * .79);
    const y = tee + .206 * h;
    for (const [r, color] of [[1.08, '#affff1'], [1.056, '#f59258'], [1.036, '#ffe19c'],
      [1, '#265840'], [.982, '#c0e66c'], [.952, '#68af58'], [.89, '#288767'], [.75, '#1b735d']])
      oval(c, w / 2, y, a * r, h * .29 * r, color);
    for (let i = 0; i < 170; i++) {
      const x = Math.sin(23 * i) * .94, dy = Math.sqrt(1 - x * x);
      c.fillStyle = i % 3 ? '#fff8a742' : '#04284240';
      c.fillRect(w / 2 + a * x, y - h * .27 * dy + (i % 13) * .006 * h, 3 + size * .006, size * .003);
    }
    for (const side of [-1, 1]) {
      const x = w / 2 + side * Math.min(w * .44, size * .67);
      prop(c, 0, x + side * size * .105, tee + h * .079, size * .426);
      prop(c, 3, x + side * size * .056, tee + .136 * h, size * .21);
      prop(c, 4, x, tee + .06 * h, size * .264);
      for (let i = 0; i < 2; i++)
        prop(c, 5, x - side * (.078 - i * .054) * size, tee + (.096 + i * .03) * h, (.099 - .03 * i) * size);
    }
    const shade = c.createLinearGradient(0, tee, 0, h);
    shade.addColorStop(0, '#24133400');
    shade.addColorStop(1, '#241334d9');
    c.fillStyle = shade;
    c.fillRect(0, tee, w, h - tee);
  }
  function powerMeter(power, charging) {
    const unit = Math.min(size * .035, w * .049);
    const x = w / 2 + size * .16, y = tee - size * .09;
    const width = unit * 7, left = x - width / 2;
    const full = power === 100;
    label('POWER  ' + Math.round(power) + '%', x, y - .93 * unit, unit, full ? gold : cream);
    c.fillStyle = ink;
    c.fillRect(left - .13 * unit, y - .5 * unit, width + .26 * unit, unit);
    for (let i = 0; i < 10; i++) {
      const dx = left + i * width / 10, cell = width * .1 - .065 * unit;
      c.fillStyle = '#604667';
      c.fillRect(dx, y - .34 * unit, cell, .68 * unit);
      const fill = cell * clamp(power / 10 - i);
      c.fillStyle = full ? gold : i < 6 ? '#68ecdb' : i < 9 ? gold : '#ff895f';
      c.fillRect(dx, y - .34 * unit, fill, .68 * unit);
      c.fillStyle = '#fff8d980';
      c.fillRect(dx, y - .34 * unit, fill, .15 * unit);
    }
    if (charging) {
      const end = left + width * power / 100;
      line(c, end, y - .48 * unit, end, y + .48 * unit, cream, unit * .10);
      if (full) {
        const r = unit * (.28 + .09 * Math.sin(time * 14));
        star(left + unit, y - unit, r, gold);
        star(left + width - unit, y - unit, r, gold);
      }
    }
  }
  function golfer(shot, charge) {
    const a = Math.min(size * .218, w * .245);
    const x = w / 2 - a * .82, y = tee + .027 * size;
    oval(c, x, y, .33 * a, a * .055, '#23133d88');
    const t = shot?.elapsed ?? 0;
    const windup = charge * clamp(1 - t * 16);
    const swing = shot ? Math.min(1, t * 4) * Math.min(1, Math.max(0, (1.15 - t) * 4)) : 0;
    c.drawImage(actor, x - a * .444, y - a, a * .889, a);
    const hx = x + a * (.185 - .07 * windup);
    const hy = y - a * (.327 + .24 * swing + .08 * windup);
    const angle = .31 - swing * 1.76 - windup * .98;
    const cx = hx + .661 * a * Math.cos(angle), cy = hy + .661 * a * Math.sin(angle);
    c.lineCap = 'round';
    line(c, x - a * .044, y - a * .267, hx, hy, ink, a * .104);
    line(c, x - a * .044, y - a * .267, hx, hy, '#ac172b', a * .081);
    line(c, x + a * .02, y - a * .4, hx, hy, ink, a * .136);
    line(c, x + a * .02, y - a * .4, hx, hy, '#d32630', a * .101);
    line(c, hx, hy, cx, cy, ink, a * .039);
    line(c, hx, hy, cx, cy, '#d5f5ff', a * .018);
    oval(c, hx, hy, .047 * a, .047 * a, cream);
    oval(c, cx, cy, .065 * a, .039 * a, ink);
    oval(c, cx, cy - .01 * a, .05 * a, .021 * a, '#b0adca');
    line(c, w / 2, tee, w / 2, tee + a * .08, ink, .028 * a);
    line(c, w / 2, tee, w / 2, tee + a * .07, gold, .014 * a);
  }
  function impact(result, elapsed, bx, by, r) {
    if (!result.points) {
      const age = elapsed;
      c.save();
      c.globalAlpha = Math.max(0, 1 - age);
      oval(c, bx, by, r * (2 + 5 * age), r * (1 + age), '#c7ffff');
      oval(c, bx, by, r * (1 + 5 * age), r * (.5 + age), '#36a6c9');
      for (let i = -7; i <= 7; i++) {
        const rise = Math.max(0, age * (1 - 1.4 * age)) * (1.4 + Math.cos(i * 4));
        oval(c, bx + i * age * r * 2, by - size * .19 * rise, .28 * r, .57 * r, cream);
      }
      c.restore();
      return;
    }
    for (let i = 0; i < (result.doubled ? 44 : 22); i++) {
      const a = i * 2.4, spread = size * elapsed * (.072 + .016 * (i % 8));
      star(bx + spread * Math.cos(a), by + spread * Math.sin(a) - size * .19 * elapsed * (1 - elapsed),
        Math.max(0, (1 - elapsed) * r * .65), lights[i % 4]);
    }
  }
  // The town and range share Three's perspective convention. Golf's positive
  // downrange axis points along world -Z. Canvas paints the projected sprites.
  const camera = new THREE.PerspectiveCamera(55, 1, .5, 800);
  const clip = new THREE.Matrix4();
  const clamp = x => Math.max(0, Math.min(1, x));
  function smooth(x) {
    const t = clamp(x);
    return t * t * (3 - 2 * t);
  }
  function chase(s, hole) {
    const follow = smooth(((s?.elapsed || 0) - .08) / 1.08);
    // At first bounce the camera stops following. Spin is easy to read
    // against the fixed scoring bands even when the ball rolls backwards.
    const focus = s?.contact || s;
    const x = focus?.x || 0, z = focus?.z || 0, height = focus?.height || 0;
    const focal = Math.min(.94 * h, 1.08 * w);
    const start = Math.atan((intro ? .18 : .26) * h / focal);
    const cruise = Math.atan(.205 * h / focal);
    // Steer past the near island on the gold line without looking straight
    // down at it. Blend between the two approaches as the player banks.
    const [near, far] = hole.greens;
    const line = far ? smooth((x - near.x) / (far.x - near.x)) : 0;
    const targetZ = near.z + (far ? line * (far.z - near.z) : 0);
    const gap = targetZ - z;
    let approach = smooth((90 - gap) / 80);
    if (s?.folded) {
      const end = s.landed || s.ended || s.elapsed;
      approach += (1 - approach) * smooth((end - s.folded) / .65);
    }
    const turn = (s?.bank || 0) * (1 - approach);
    const yaw = .26 * turn * follow;
    const dive = (s?.pitch || 0) * .062 * (1 - approach);
    const pitch = start + follow * (cruise + (1.245 - cruise) * approach + dive - start);
    // Orbit above the flight path while keeping the ball below the center
    // of the frame. The tilt lifts the horizon out of view on final approach.
    const anchor = .292 + follow * (-.174 - .045 * approach);
    const boom = pitch + Math.atan(anchor * h / focal);
    const distance = 46 + follow * (-26 + 14 * approach);
    const back = distance * Math.cos(boom);
    const rise = distance * Math.sin(boom);
    camera.fov = 2 * Math.atan(h / (2 * focal)) * 180 / Math.PI;
    camera.aspect = w / h;
    camera.position.set(x - back * Math.sin(yaw), height + rise, -z + back * Math.cos(yaw));
    camera.rotation.set(-pitch, -yaw, 0, 'YXZ');
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    return { follow, approach, z, x, focal, horizon: h / 2 - focal * Math.tan(pitch), yaw };
  }
  function screen(x, z, height = 0) {
    const m = clip.elements;
    const depth = m[3] * x + m[7] * height - m[11] * z + m[15];
    const inv = 1 / Math.max(.5, depth);
    return {
      x: (1 + (m[0] * x + m[4] * height - m[8] * z + m[12]) * inv) * w / 2,
      y: (1 - (m[1] * x + m[5] * height - m[9] * z + m[13]) * inv) * h / 2,
      scale: camera.projectionMatrix.elements[5] * h * .5 * inv, depth,
    };
  }
  function lake(pose) {
    const skyline = (intro ? .32 : .24) * h;
    const pan = -pose.yaw * pose.focal * .48;
    const extra = .13 * pose.follow * pose.focal;
    const top = Math.max(-h, pose.horizon);
    const skyHeight = Math.max(top, skyline);
    const left = pan - extra;
    // Pan a slightly overscanned panorama. The sky moves out of frame
    // as pitch increases, while the lake extends to the bottom edge.
    if (top > 0) c.drawImage(course, 0, 0, w, skyline, left, top - skyHeight, w + 2 * extra, skyHeight);
    c.drawImage(course, 0, skyline, w, h - skyline, left, Math.floor(top), w + 2 * extra, h - Math.floor(top));
    // Rows of short, world-anchored reflections stream past under the ball.
    // Near the targets the camera looks steeply down into deeper blue water.
    c.globalAlpha = smooth(pose.approach * 1.38);
    c.drawImage(water, 0, 0);
    c.globalAlpha = 1;
    const start = Math.floor(pose.z / 8) - 7;
    for (let j = start; j <= start + 36; j++) {
      for (let i = -15; i <= 15; i++) {
        const col = Math.floor(pose.x / 8) + i;
        const hash = (Math.imul(j + 55, 1597334677) ^ Math.imul(col + 72, 3812015801)) >>> 0;
        const x = col * 8 + (hash & 255) / 32;
        const z = j * 8 + ((hash >> 8) & 255) / 32;
        const p = screen(x, z, -2);
        if (p.depth < 2 || p.x < -70 || p.x > w || p.y < 0 || p.y > h) continue;
        const width = p.scale * (.5 + ((hash >> 16) & 63) / 18);
        const flicker = Math.sin(time * 2 + hash % 200);
        c.fillStyle = flicker > .86 ? '#fffadca6' : hash % 2 ? '#c5fff673' : '#19377433';
        c.fillRect(p.x, p.y, width, Math.max(1, p.scale * .16));
      }
    }
  }
  function glideCourse(run) {
    const { shot: s, phase, hole, number, spin, backspin } = run.state;
    const t = s?.elapsed || 0;
    const pose = chase(s, hole);
    const { follow: ease, approach, z: cameraZ } = pose;
    const font = Math.min(h * .036, w * .05);
    lake(pose);
    for (const g of [...hole.greens].reverse()) {
      if (g.z + g.radius < cameraZ - 32) continue;
      const high = g.value === 10, p = screen(g.x, g.z);
      if (p.depth < 1) continue;
      function ring(r, color, dy = 0) {
        c.beginPath();
        for (let i = 0; i < 80; i++) {
          const a = i * Math.PI / 40;
          const dot = screen(g.x + Math.cos(a) * g.radius * r, g.z + Math.sin(a) * g.radius * r, -dy);
          c.lineTo(dot.x, dot.y);
        }
        c.fillStyle = color;
        c.fill();
      }
      ring(1.1, '#75ffe5aa', 2.5);
      ring(1.04, '#fff8d9', 2);
      ring(1.02, '#993750', 1.8);
      ring(1.02, '#ff965c', 1.3);
      ring(1.02, '#ffde8b', .85);
      ring(1, ink, .45);
      ring(1, high ? '#ff9744' : '#218c66');
      ring(.94, high ? '#ffd455' : '#65c677');
      ring(.66, cream);
      ring(.63, high ? '#d9345a' : '#137c72');
      ring(.59, high ? '#fc5f67' : '#24ad91');
      ring(.31, ink);
      ring(.28, gold);
      ring(.23, '#ffb330');
      for (let i = 0; i < 36; i++) {
        const a = i * Math.PI / 18;
        const dot = screen(g.x + Math.cos(a) * g.radius * .97, g.z + Math.sin(a) * g.radius * .97);
        const r = Math.max(1.6, dot.scale * .33);
        oval(c, dot.x, dot.y, r, r, (i + Math.floor(time * 6)) % 4 ? lights[i % 4] : 'white');
      }
      const tree = screen(g.x, g.z + .82 * g.radius);
      const ht = Math.min(.23 * size, 20 * tree.scale + .028 * size) * (1 - .56 * approach);
      prop(c, 1, tree.x, tree.y, ht);
      star(tree.x, tree.y - ht * .92, ht * .078, gold);
      const multiplier = number === run.count ? 2 : 1;
      const value = g.value * multiplier;
      if (tree.y - ht > .16 * h && g.z > cameraZ + g.radius && tree.x > font * 1.6 && tree.x < w - font * 1.6) {
        label((high ? 'Gold ' : 'Green ') + '+' + value, tree.x, tree.y - ht - font * .44,
          font, high ? gold : '#acffe4');
      }
      // Mark the scoring bands off the flight line on the approach.
      const width = p.scale * g.radius;
      if (width > font * 3.9 && g.z > cameraZ - g.radius) {
        for (const side of [-1, 1]) {
          for (const [fraction, loss] of [[.46, 2], [.8, 4]]) {
            const dot = screen(g.x + g.radius * fraction * side, g.z);
            label(String(value - loss * multiplier), dot.x, dot.y, font * .83);
          }
        }
      }
      if (width > font * 1.65 && (!s || g.z > cameraZ + g.radius))
        label(String(value), p.x, p.y, Math.min(font * 1.2, width * .42));
    }
    if (ease < 1) {
      c.save();
      c.translate(0, ease * h * .65);
      shore();
      golfer(s, run.state.windup);
      c.restore();
    }
    if (!intro && !s) powerMeter(run.state.power, run.state.charging);
    if (s && (phase === 'launch' || phase === 'glide')) {
      for (const a of [...hole.stars].reverse()) {
        if (a.taken || a.z < s.z - 3) continue;
        const p = screen(a.x, a.z, a.height);
        if (p.depth < 1) continue;
        const r = Math.min(size * .058, 1.65 * p.scale);
        c.strokeStyle = '#fff8c999';
        c.lineWidth = Math.max(1.5, .15 * p.scale);
        c.beginPath();
        for (let i = 0; i <= 48; i++) {
          const angle = i * Math.PI / 24;
          const edge = screen(a.x + Math.cos(angle) * 4.4, a.z, a.height + Math.sin(angle) * 4.4);
          c.lineTo(edge.x, edge.y);
        }
        c.stroke();
        c.save();
        c.translate(p.x, p.y);
        c.scale(.84 + .16 * Math.sin(6 * time), 1);
        for (const [scale, color] of [[1.13, ink], [1, '#ff9d25'], [.78, '#fff475']]) {
          c.fillStyle = color;
          c.beginPath();
          for (let j = 0; j < 10; j++) {
            const theta = Math.PI * j / 5;
            const length = r * scale * (j % 2 ? .56 : 1);
            c.lineTo(length * Math.sin(theta), -length * Math.cos(theta));
          }
          c.fill();
        }
        star(-r * .2, -r * .23, r * .27, 'white');
        c.restore();
      }
    }
    const ground = screen(s?.x || 0, s?.z || 0);
    const pos = screen(s?.x || 0, s?.z || 0, s?.height || 0);
    const hop = s?.contact ? s.height : 0;
    const radius = size * (.015 + .021 * ease - .014 * approach) * (1 + .13 * hop);
    if (s?.result) {
      impact(s.result, t - s.ended, pos.x, pos.y, radius);
      if (!s.result.points) return;
    }
    if (s && ground.depth > 0) {
      const softness = clamp(s.height / (s.contact ? 1.8 : 34));
      oval(c, ground.x, ground.y + 3, radius * (1.16 + .32 * softness),
        radius * (.42 + .5 * approach), softness > .45 ? '#20162d4d' : '#20162d77');
    }
    if (s?.impact && t - s.impact.time < .28) {
      const point = screen(s.impact.x, s.impact.z);
      const age = (t - s.impact.time) / .28;
      const energy = clamp(s.impact.speed / 48);
      c.save();
      c.globalAlpha = (1 - age) * energy;
      for (let i = 0; i < 9; i++) {
        const dist = radius * (.6 + age * (1.7 + i % 4));
        const dx = Math.cos(2.4 * i) * dist;
        const dy = Math.sin(2.4 * i) * dist * .67 - radius * 2 * Math.sin(Math.PI * age);
        star(point.x + dx, point.y + dy, radius * .19, i % 2 ? cream : '#6fcf68');
      }
      c.restore();
    }
    if (s && !s.result) {
      s.trail.forEach((a, i) => {
        const r = radius * (i + 1) / 32, p = screen(a.x, a.z, a.height);
        if (p.y > .81 * h || p.depth < 1) return;
        const rolling = phase === 'roll' || phase === 'drop';
        const color = rolling && backspin ? '#ff799e' : rolling && spin ? '#6ffaff' : '#ffeda9cc';
        oval(c, p.x, p.y, r, r, i % 2 ? color : '#efffffaa');
      });
    }
    if (phase === 'glide' && approach > .18) {
      const marker = run.bouncePoint();
      const m = screen(marker.x, marker.z);
      const a = size * .024;
      const onGreen = hole.greens.some(g => Math.hypot(marker.x - g.x, marker.z - g.z) <= g.radius);
      if (onGreen) oval(c, m.x, m.y, a, a * .53, '#fff995ae');
      for (const [width, color] of [[.34, ink], [.17, 'white']]) {
        c.beginPath();
        c.ellipse(m.x, m.y, a, .53 * a, 0, 0, 2 * Math.PI);
        c.strokeStyle = color;
        c.lineWidth = a * width;
        c.stroke();
        line(c, m.x, m.y - a * .82, m.x, m.y + a * .82, color, width * a);
        line(c, m.x - a * 1.26, m.y, m.x + a * 1.26, m.y, color, width * a);
      }
    }
    c.save();
    c.translate(pos.x, pos.y);
    if (phase === 'glide') {
      c.rotate(s.tilt || 0);
      // Stepped, candy-striped wings with a brass leading edge.
      const spread = Math.min(1, (t - s.opened) * 7);
      for (const sign of [-1, 1]) {
        c.save();
        c.scale(sign * spread * radius / 7, radius / 7);
        c.imageSmoothingEnabled = false;
        c.drawImage(wing, 0, -7);
        c.restore();
      }
    }
    oval(c, 0, 0, radius * 1.17, radius * 1.17, ink);
    oval(c, 0, 0, radius, radius, '#95aae2');
    oval(c, -radius * .12, -radius * .18, .85 * radius, .81 * radius, 'white');
    if (s) {
      const { x, y, z } = s.mark;
      const face = z < 0 ? -1 : 1;
      c.beginPath();
      c.arc(0, 0, radius * .98, 0, Math.PI * 2);
      c.clip();
      c.translate(.84 * radius * x * face, .84 * radius * y * face);
      const angle = Math.atan2(y, x);
      c.rotate(angle);
      c.scale(Math.max(.1, Math.abs(z)), 1);
      c.rotate(-angle);
      star(0, 0, radius * .61, face > 0 ? '#d82951' : '#118064');
      star(0, 0, radius * .28, gold);
    }
    c.restore();
    if ((phase === 'drop' || phase === 'roll') && (spin || backspin)) {
      const slip = Math.hypot(s.sx - s.vx, s.sz - s.vz);
      c.save();
      c.globalAlpha = clamp(slip / 12);
      const a = t * 12 * (spin || -1);
      c.strokeStyle = backspin ? '#ff87aa' : '#8fffff';
      c.lineWidth = radius * .22;
      for (const start of [a, a + Math.PI]) {
        c.beginPath();
        c.arc(pos.x, pos.y, radius * 1.55, start, start + 2.32);
        c.stroke();
      }
      c.restore();
    }
    if (phase === 'glide' || phase === 'drop') {
      const bottom = h * .63, step = size * .016;
      function gauge(x, value, max, title, units, color) {
        label(title, x, bottom - step * 12 - font * .63, font * .76, gold);
        c.fillStyle = ink;
        c.fillRect(x - .41 * font, bottom - 12 * step, .82 * font, 13 * step + 1);
        for (let i = 0; i < 13; i++) {
          c.fillStyle = i * max >= value * 13 ? '#634967' : i < 3 ? '#ff8656' : color;
          c.fillRect(x - .32 * font, bottom - i * step + step * .12, font * .64, step * .76);
        }
        label(Math.round(value) + units, x, bottom + step + font * .65, font * .82);
      }
      gauge(font * 1.65, s.height, 38, 'ALT', ' yd', '#87fff4');
      if (phase === 'glide') gauge(w - font * 1.65, s.airspeed ?? s.vz, 33, 'SPEED', ' yd/s', '#ffda62');
    }
    // On a narrow screen a long turn can put both targets outside the
    // camera. Point back to the closest island still ahead of the ball.
    if (phase === 'glide') {
      const ahead = hole.greens.filter(g => g.z + g.radius > s.z);
      const targets = ahead.map(g => screen(g.x, g.z));
      if (targets.length && targets.every(p => p.x < 0 || p.x > w)) {
        const nearest = targets.reduce((a, b) => Math.abs(a.x - w / 2) < Math.abs(b.x - w / 2) ? a : b);
        const left = nearest.x < 0;
        label(left ? '← Island' : 'Island →', left ? 2.1 * font : w - 2.1 * font, h * .32, font, gold);
      }
    }
    if (s && t - s.collected < .55) {
      label('+1', pos.x + .13 * size, pos.y - size * (.05 + .13 * (t - s.collected)), font * 1.35, gold);
    }
  }
  function draw(run, dt) {
    time += dt;
    glideCourse(run);
  }
  return { resize, draw };
}
