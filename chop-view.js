'use strict';

function createChopView(canvas, [sky, kallie, sprites, props, buildings]) {
  const c = canvas.getContext('2d', { alpha: false });
  const backdrop = document.createElement('canvas');
  const ink = '#2c1630', gold = '#ffdf71', cream = '#fff5d4';
  const colors = { left: '#6cf0ff', right: '#ff8fc4', up: '#8dff9a', down: '#ffd84f' };
  const angles = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };
  // Each pose is [x, y, width, height, foot x], so feet stay planted.
  const poses = {
    idle: [148, 105, 184, 322, 96],
    side: [599, 126, 339, 298, 103],
    up: [1157, 63, 197, 366, 98],
    down: [120, 617, 283, 303, 87],
    oops: [664, 570, 203, 350, 86],
    proud: [1157, 570, 225, 350, 112],
  };
  const [plainLog, thickLog, goldLog, beaver, stump, woodpile] = [
    [44, 183, 424, 181], [533, 124, 463, 276], [1061, 193, 433, 169],
    [86, 544, 375, 425], [538, 619, 456, 341], [1050, 589, 452, 367],
  ];
  const size = 132, poseScale = size / poses.idle[3];
  let w, h, ground, reach, time = 0, effects = [], shake = 0, facing = 1;

  function rect(x, y, width, height, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
  }
  function oval(x, y, rx, ry, color) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
  }
  function star(x, y, r, color) {
    rect(x - r, y - 1, 2 * r, 2, color);
    rect(x - 1, y - r, 2, 2 * r, color);
    rect(x - 2, y - 2, 4, 4, color);
  }
  function label(text, x, y, font, color = cream) {
    c.font = font + 'px Jersey';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = font * .24;
    c.strokeStyle = ink;
    c.strokeText(text, x, y);
    c.fillStyle = color;
    c.fillText(text, x, y);
  }
  function stand(img, box, x, bottom, height) {
    const width = height * box[2] / box[3];
    c.drawImage(img, ...box.slice(0, 4), x - width / 2, bottom - height, width, height);
  }

  function resize() {
    const scale = Math.max(372 / canvas.clientWidth, 440 / canvas.clientHeight);
    w = Math.round(canvas.clientWidth * scale);
    h = Math.round(canvas.clientHeight * scale);
    canvas.width = backdrop.width = w * 2;
    canvas.height = backdrop.height = h * 2;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.imageSmoothingQuality = 'high';
    ground = Math.round(h > w ? h * .62 : h * .755);
    reach = Math.min(132, w * .345);
    scenery();
    backdrop.getContext('2d').drawImage(canvas, 0, 0);
  }
  function scenery() {
    const horizon = ground - 34;
    const cut = Math.min(sky.width, w * 293 / horizon);
    c.drawImage(sky, (sky.width - cut) / 2, 0, cut, 293, 0, 0, w, horizon + 2);
    // Packed desert ground, scattered with sawdust and bark.
    const sand = c.createLinearGradient(0, horizon, 0, h);
    sand.addColorStop(0, '#d9835f');
    sand.addColorStop(1, '#8b4458');
    rect(0, horizon, w, h, sand);
    rect(0, horizon, w, 3, '#ffc489');
    let seed = 91;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 620; i++) {
      const y = horizon + 5 + rnd() * (h - horizon);
      rect(rnd() * w, y, 2 + rnd() * 4, 1 + rnd(), ['#ffcf8f', '#6e3148', '#f3a873', '#a65552'][i % 4]);
    }
    const mill = Math.min(h * .56, w * .82);
    c.drawImage(buildings, 555, 25, 426, 455, w / 2 - mill * .468, ground + 2 - mill, mill * .936, mill);
    for (const dir of [-1, 1]) {
      const edge = dir < 0 ? 0 : w;
      stand(props, [68, 5, 416, 487], edge - dir * w * .06, ground + 6, Math.min(h * .62, w * .85));
      stand(props, [551, 0, 433, 496], edge - dir * w * .16, ground + 12, Math.min(h * .33, w * .36));
      stand(props, [1096, 4, 365, 483], edge - dir * 12, h + 26, 96);
    }
    if (w > 560) for (const dir of [-1, 1]) stand(sprites, woodpile, w / 2 + dir * w * .29, ground + 20, 84);
    // Quiet the scene behind the logs so their arrows stand out.
    const shade = c.createRadialGradient(w / 2, ground - 60, 40, w / 2, ground - 60, Math.max(w, h) * .7);
    shade.addColorStop(0, '#2b123b85');
    shade.addColorStop(1, '#2b123b38');
    rect(0, 0, w, h, shade);
  }

  // Where a log meets the axe.
  function spot(side) {
    if (side === 'top') return [w / 2, ground - size - 58];
    if (side === 'stump') return [w / 2, ground + 27];
    return [w / 2 + (side === 'left' ? -reach : reach), ground - 62];
  }
  function place(item, now) {
    const t = Math.min(1, 1 - (item.at - now) / item.lead);
    const [x, y] = spot(item.side);
    if (item.step) return [x, y];
    if (item.side === 'top') return [x, y - (1 - t) * (y + 60)];
    if (item.side === 'stump') {
      const start = w / 2 + item.from * (w / 2 + 50);
      return [start + (x - start) * t, y - Math.sin(t * Math.PI) * 70];
    }
    const start = item.side === 'left' ? -50 : w + 50;
    return [start + (x - start) * t, y - Math.sin(t * Math.PI) * 24];
  }
  function logBox(item) {
    return item.gold ? goldLog : item.cuts.length > 1 ? thickLog : plainLog;
  }
  function logWidth(item) {
    return item.cuts.length > 1 ? 86 : 78;
  }
  // Up and down cuts cross a lying log. Left and right cuts cross a standing one.
  function drawLog(item, x, y, turn, half) {
    const box = logBox(item), width = logWidth(item), height = width * box[3] / box[2];
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    if (half !== undefined) {
      c.beginPath();
      c.rect(half ? 0 : -width, -height, width, height * 2);
      c.clip();
    }
    c.drawImage(sprites, ...box, -width / 2, -height / 2, width, height);
    if (half !== undefined) rect(half ? 0 : -3, -height * .4, 3, height * .8, '#ffe0a0');
    c.restore();
  }
  function arrow(cut, x, y, r, color = colors[cut]) {
    c.save();
    c.translate(x, y);
    c.rotate(angles[cut]);
    const shape = [[0, -1], [.88, -.04], [.36, -.04], [.36, .95], [-.36, .95], [-.36, -.04], [-.88, -.04]];
    c.beginPath();
    for (const [u, v] of shape) c.lineTo(u * r, v * r);
    c.closePath();
    c.lineJoin = 'round';
    c.lineWidth = r * .55;
    c.strokeStyle = ink;
    c.stroke();
    c.fillStyle = color;
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = '#fff';
    c.stroke();
    c.restore();
  }
  const sideways = cut => cut === 'left' || cut === 'right';

  function item(o, run, first) {
    const now = run.state.time, left = o.at - now;
    const [x, y] = place(o, now);
    if (o.type === 'gift') {
      const bob = Math.sin(time * 7 + o.at) * 3;
      oval(x, y, 33, 33, '#fff3a044');
      stand(props, [1075, 563, 379, 402], x, y + 24 + bob, 46);
      star(x + 20, y - 20 + bob, 5, cream);
      if (first) label('Let it pass!', x, y - 42, 17, '#b8ffd9');
      return;
    }
    const cut = run.shown(o), settled = o.step || left <= run.lock;
    let turn = sideways(cut) ? Math.PI / 2 : 0;
    if (o.spin && !settled) turn = time * 9;
    if (o.gold) {
      oval(x, y, 46, 46, '#ffe05a3d');
      for (let i = 0; i < 4; i++) star(x + Math.cos(time * 3 + i * 1.57) * 42, y + Math.sin(time * 3 + i * 1.57) * 42, 4, gold);
    }
    drawLog(o, x, y, turn);
    if (o.beaver) {
      const hop = settled ? Math.max(0, .3 - (run.lock - left)) * 60 : Math.sin(time * 16) * 2;
      const away = settled ? Math.min(1, (run.lock - left) * 3) : 0;
      c.globalAlpha = 1 - away;
      stand(sprites, beaver, x + away * 50, y - 14 - hop - away * 30, 46);
      c.globalAlpha = 1;
      if (!settled) label('!', x + 30, y - 46, 26, Math.floor(time * 7) % 2 ? gold : cream);
    }
    // The cut line glows across the log, with an arrow for the way to swing.
    c.save();
    c.translate(x, y);
    if (sideways(cut)) c.rotate(Math.PI / 2);
    for (let i = -3; i <= 3; i++) rect(-1.5, i * 10 - 3, 3, 6, '#fffbe0');
    c.restore();
    arrow(cut, x, y, first ? 19 : 15, settled || !(o.spin || o.beaver) ? colors[cut] : '#e8dcf2');
    const after = o.cuts[o.step + 1];
    if (after) arrow(after, x + 40, y - 34, 9);
  }

  // A fixed target waits where the next log will land. The closing ring crosses
  // its glowing band exactly while a cut counts, and meets the inner edge on the beat.
  function target(o, run) {
    if (o.type === 'gift') return;
    const left = o.at - run.state.time, cut = run.shown(o);
    const [x, y] = spot(o.side), inner = 45, rate = 100, band = o.good * rate;
    const hot = Math.abs(left) <= o.good;
    c.save();
    c.globalAlpha = hot ? .85 : .34;
    c.beginPath();
    c.arc(x, y, inner + band / 2, 0, Math.PI * 2);
    c.lineWidth = band;
    c.strokeStyle = hot ? '#fff6b0' : colors[cut];
    c.stroke();
    c.globalAlpha = 1;
    for (const [width, color] of [[6, ink], [3, '#fff']]) {
      c.beginPath();
      c.arc(x, y, inner, 0, Math.PI * 2);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    }
    if (left < .95) {
      for (const [width, color] of [[10, ink], [6, hot ? '#fff' : colors[cut]]]) {
        c.beginPath();
        c.arc(x, y, inner + Math.max(0, left) * rate, 0, Math.PI * 2);
        c.lineWidth = width;
        c.strokeStyle = color;
        c.stroke();
      }
    }
    c.restore();
    if (hot && o.n < 20) label('CHOP!', x, y - inner - band - 13, 25, '#fff6b0');
  }

  function person(run) {
    const { swing, time: now, lost } = run.state;
    const age = swing ? now - swing.time : 9;
    let pose = 'idle', lean = 0, hop = Math.sin(time * 4) * .8;
    if (swing && age < .24) {
      if (sideways(swing.cut)) facing = swing.cut === 'left' ? -1 : 1;
      pose = sideways(swing.cut) ? 'side' : swing.cut;
      const snap = Math.max(0, 1 - age / .12);
      lean = snap * 5;
      hop = swing.cut === 'up' ? snap * 7 : 0;
    }
    if (lost) pose = 'oops';
    const [sx, sy, sw, sh, foot] = poses[pose];
    const x = w / 2 + facing * lean;
    oval(w / 2, ground, 42, 8, '#1f0d3280');
    c.save();
    c.translate(x, ground + 4 - hop);
    if (facing < 0 && pose !== 'oops') c.scale(-1, 1);
    c.drawImage(kallie, sx, sy, sw, sh, -foot * poseScale, -sh * poseScale, sw * poseScale, sh * poseScale);
    c.restore();
    // A bright arc follows the blade for a moment.
    if (swing && age < .16 && !lost) {
      const [tx, ty] = spot({ left: 'left', right: 'right', up: 'top', down: 'stump' }[swing.cut]);
      const dir = angles[swing.cut], t = age / .16;
      c.save();
      c.globalAlpha = 1 - t;
      c.translate(tx, ty);
      c.rotate(dir);
      for (const [width, color] of [[11, colors[swing.cut]], [5, '#fff']]) {
        c.beginPath();
        c.moveTo(0, 52);
        c.lineTo(0, 52 - 110 * Math.min(1, t * 2 + .35));
        c.lineWidth = width * (1 - t * .6);
        c.lineCap = 'round';
        c.strokeStyle = color;
        c.stroke();
      }
      c.restore();
    }
  }

  function effect(name, o, info, s) {
    if (name === 'stage' || name === 'whiff') return;
    const [x, y] = place(o, s.time);
    if (name === 'lost') shake = .3;
    if (name === 'save') shake = .18;
    const chips = [];
    if (name === 'chop') {
      if (info.clean) shake = Math.max(shake, .09);
      for (let i = 0; i < (info.clean ? 20 : 11); i++)
        chips.push([Math.random() * 300 - 150, -Math.random() * 240, 2 + Math.random() * 4,
          o.gold ? gold : ['#ffdc9a', '#d98e4a', '#8d4f2f'][i % 3]]);
    }
    effects.push({ name, o, info, x, y, chips, age: 0 });
  }
  function drawEffect(e) {
    const { name, o, info, x, y, age } = e, t = age / .8;
    if (name === 'chop') {
      const flat = !sideways(info.cut);
      if (info.last) {
        c.globalAlpha = Math.min(1, (1 - t) * 2.5);
        for (const half of [0, 1]) {
          const way = half ? 1 : -1;
          // Halves part across the cut, carried a little along the swing.
          const push = { left: -70, right: 70 }[info.cut] || 0, rise = { up: -190, down: 40 }[info.cut] || -30;
          const dx = (flat ? way * 105 : push) * age, dy = (flat ? 0 : way * 80) * age + rise * age + 330 * age * age;
          drawLog(o, x + dx, y + dy, (flat ? 0 : Math.PI / 2) + way * age * 2.6, half);
        }
      }
      for (const [vx, vy, r, color] of e.chips) rect(x + vx * age, y + vy * age + 420 * age * age, r, r, color);
      c.globalAlpha = Math.min(1, (1 - t) * 3);
      const lift = y - 46 - 26 * t;
      label((info.clean ? 'Perfect! +' : '+') + info.points, Math.max(64, Math.min(w - 64, x)), lift, info.clean ? 24 : 21, info.clean ? gold : cream);
    } else if (name === 'gift') {
      c.globalAlpha = 1 - t;
      const k = Math.min(1, age * 2.4);
      stand(props, [1075, 563, 379, 402], x + (w / 2 - x) * k, y + 24 + (ground - 60 - y) * k, 46 * (1 - k * .5));
      label('+' + info.points, x, y - 40 - 20 * t, 21, '#b8ffd9');
    } else if (name === 'save') {
      c.globalAlpha = 1 - t;
      label('Saved!', x, y - 40 - 20 * t, 24, '#b8ffd9');
      for (let i = 0; i < 8; i++) star(x + Math.cos(i * .785) * 90 * t, y + Math.sin(i * .785) * 90 * t, 5, gold);
    }
    c.globalAlpha = 1;
  }

  function draw(run, dt, intro) {
    time += dt;
    shake = Math.max(0, shake - dt);
    const s = run.state;
    c.save();
    c.drawImage(backdrop, 0, 0, w, h);
    if (shake) c.translate(Math.sin(time * 90) * shake * 22, Math.cos(time * 70) * shake * 14);
    person(run);
    const [sx, sy] = spot('stump');
    stand(sprites, stump, sx, sy + 58, 50);
    const seen = s.items.filter(o => s.time >= o.at - o.lead);
    // Draw the next log last, so it stays on top.
    if (seen[0] && !s.lost) target(seen[0], run);
    for (let i = seen.length - 1; i >= 0; i--) item(seen[i], run, i === 0 && !s.lost);
    if (s.lost && s.items[0]) {
      const [x, y] = place(s.items[0], s.time);
      label({ wrong: 'Wrong way!', early: 'Too early!', late: 'Too late!', gift: 'Not the present!' }[s.lost],
        w / 2, Math.max(h * .2, ground - size - 30), 34, '#ff8b80');
      star(x, y, 12, '#ff6a62');
    }
    for (const e of effects) {
      e.age += dt;
      drawEffect(e);
    }
    effects = effects.filter(e => e.age < .8);
    c.restore();
    if (intro) {
      const fade = c.createLinearGradient(0, h * .66, 0, h);
      fade.addColorStop(0, '#250f3200');
      fade.addColorStop(1, '#250f32e8');
      rect(0, 0, w, h, fade);
    }
  }
  function portrait(target, happy) {
    const [x, y, width, height] = poses[happy ? 'proud' : 'oops'];
    target.width = width;
    target.height = height;
    target.getContext('2d').drawImage(kallie, x, y, width, height, 0, 0, width, height);
  }
  return { draw, resize, effect, portrait, reset() { effects = []; shake = 0; facing = 1; } };
}
