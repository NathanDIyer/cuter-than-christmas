'use strict';

function createFireView(canvas, [sky, sprites, steve, extras, parcel, climber, landing, props]) {
  const c = canvas.getContext('2d', { alpha: false });
  // Four strides, then idle, jump, spray and victory. Each foot anchor is (128,254).
  const frames = Array.from({ length: 8 }, (_, i) => [i % 4 * 256, (i >> 2) * 256, 256, 254]);
  const tiles = [
    [76, 6, 417, 492], [557, 6, 417, 488], [1091, 10, 401, 480],
    [14, 586, 458, 414], [485, 542, 530, 462], [1040, 520, 488, 448],
  ];
  // Boxes in fire-extras.png.
  const extra = {
    cocoa: [64, 21, 266, 315], star: [412, 49, 275, 263],
    ember: [785, 31, 244, 297], bauble: [1143, 27, 245, 308],
    spiky: [[37, 405, 296, 267], [399, 405, 295, 267]],
    spring: [[787, 505, 236, 173], [1149, 388, 234, 290]],
    sway: [22, 847, 321, 123], ice: [384, 854, 319, 121],
    pole: [865, 743, 81, 318], flag: [1144, 806, 241, 198],
  };
  const ink = '#281632', gold = '#ffdb63';
  const lights = ['#ff5260', '#41fccc', '#ffdb52', '#78caff', '#ff79ca'];
  let w, h, base, camera = 0, lift = 0, time = 0, shake = 0, particles = [], floaters = [];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function resize() {
    const scale = Math.max(438 / canvas.clientHeight, 414 / canvas.clientWidth);
    w = Math.round(canvas.clientWidth * scale);
    h = Math.round(canvas.clientHeight * scale);
    canvas.width = 2 * w;
    canvas.height = 2 * h;
    c.setTransform(2, 0, 0, 2, 0, 0);
  }
  function rect(x, y, width, height, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
  }
  function glow(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    rect(x - r, y - r, 2 * r, 2 * r, g);
  }
  function sprite(img, box, x, bottom, height, mirror = false) {
    const width = Math.round(box[2] * height / box[3]);
    c.save();
    c.translate(Math.round(x), Math.round(bottom));
    if (mirror) c.scale(-1, 1);
    // The backing canvas is 2x, so half units keep odd-width frames centered on turns.
    c.drawImage(img, ...box, -width / 2, -height, width, height);
    c.restore();
  }
  function star(x, y, size, color) {
    rect(x - size, y - 1, 2 * size, 2, color);
    rect(x - 1, y - size, 2, 2 * size, color);
  }
  function skyLine(intro) {
    const height = Math.max(w / 2, base * 1.17);
    const drift = Math.min(height * 2 - w, camera * .065);
    const offset = w < h ? Math.min(height * 2 - w, height * 1.56 - w * .78 + drift * .36) : drift;
    rect(0, 0, w, h, '#241538');
    c.drawImage(sky, -Math.round(offset), 0, height * 2, height);
    const dusk = c.createLinearGradient(0, height - 30, 0, height);
    dusk.addColorStop(0, '#24153800');
    dusk.addColorStop(1, '#241538');
    rect(0, height - 30, w, 31, dusk);
    for (let i = 0; i < 46; i++) {
      const size = Math.sin(i * 36 + time * 2);
      if (size > .7) star((i * 167) % w, 10 + (i * 43) % (base * .54), size * 3, '#fff5bb');
    }
    // Palms on a closer layer scroll past the mountains.
    const spacing = intro ? w * .91 : 268;
    const dx = camera * .38 % spacing;
    c.globalAlpha = .86;
    for (let i = -1; i < w / spacing + 1; i++) {
      const index = i + Math.floor(camera * .38 / spacing);
      const x = (intro ? .05 * w : 15) + i * spacing - dx;
      const size = intro ? Math.min(w * .32, 228) : 170 + 46 * Math.sin(index * 18);
      if (!intro) {
        rect(x - size * .053, base + 45, size * .106, h, '#391f38');
        rect(x - size * .03, base + 47, size * .052, h, '#77403c');
        for (let k = 0; k < 9; k++) {
          rect(x + Math.sin(k * 2) * 6, base + 57 + k * 9, 3, 3, gold);
        }
      }
      sprite(props, [68, 5, 416, 487], x, base + 55, size);
    }
    c.globalAlpha = 1;
  }
  function sleigh(x, y, size) {
    y += 4 * Math.sin(time * 3);
    for (let i = 0; i < 10; i++) {
      const d = (i * 13 + time * 48) % 120;
      star(x - size * .5 - d, y - 6 + Math.sin(i + time) * 5, 3 - d / 55, '#fff396');
    }
    rect(x + .38 * size, y - size * .33, size * .63, 2, gold);
    sprite(sprites, tiles[4], x, y, size);
    sprite(sprites, tiles[5], x + size * 1.03, y - size * .13 + Math.sin(time * 6) * 3, size * .8);
  }

  function house(x, y, width, index) {
    const [wall, trim, shade] = [
      ['#49b7ac', '#cff9d7', '#20707a'], ['#ed8570', '#ffedbb', '#a54258'],
      ['#ba80b7', '#ffd2c7', '#723f79'], ['#f8ae51', '#fff6cd', '#b65945'],
    ][index % 4];
    rect(x + 8, y + 5, width - 16, h, ink);
    rect(x + 12, y + 20, width - 24, h, wall);
    rect(x + 12, y + 19, width - 24, 17, shade);
    // Midcentury picture windows, wood framing, and lit interiors.
    const bays = Math.max(1, Math.floor((width - 24) / 97));
    const step = (width - 32) / bays;
    for (let i = 0; i < bays; i++) {
      const a = x + 16 + i * step, b = y + 45, width = step - 18;
      rect(a + 5, b - 3, width + 8, 102, trim);
      rect(a + 8, b, width + 2, 96, ink);
      const gradient = c.createLinearGradient(0, b, 0, b + 93);
      gradient.addColorStop(0, '#fd6947');
      gradient.addColorStop(.55, '#ffcc60');
      gradient.addColorStop(1, '#fffabe');
      rect(a + 12, b + 4, width - 6, 88, gradient);
      if ((i + index) % 3 === 0) {
        sprite(props, [551, 0, 433, 496], a + step / 2, b + 92, 79);
      } else {
        for (const side of [-1, 1]) {
          for (let j = 0; j < 9; j++) {
            const len = Math.round(width * .23 - Math.min(6, j) * 2);
            rect(a + step / 2 + (side > 0 ? width / 2 - 3 - len : 3 - width / 2),
              b + 4 + j * 9, len, 10, '#c44050');
          }
        }
        rect(a + step / 2 - 1, b, 2, 39, '#72304a');
        rect(a + step / 2 - 8, b + 34, 16, 10, '#fff7bc');
        glow(a + step / 2, b + 41, 27, '#ffef99cf');
      }
      rect(a + 8, b + 20, width, 4, ink);
      for (const n of [.28, .72]) rect(a + 9 + width * n, b, 3, 95, ink);
      rect(a + 2, b + 97, width + 14, 6, shade);
      rect(a + 2, b + 96, width + 14, 3, trim);
      rect(a + 5, b + 110, width + 8, h, shade);
      for (let k = 0; k < width; k += 9) rect(a + k + 6, b + 110, 6, h, wall);
    }
    rect(x, y, width, 23, ink);
    rect(x + 3, y + 3, width - 6, 14, shade);
    rect(x + 3, y + 2, width - 6, 7, trim);
    rect(x + 3, y + 2, width - 6, 3, '#fffbe5');
    rect(x + 3, y + 11, width - 6, 3, wall);
    // Scalloped garland and individual bulbs.
    const n = Math.floor((width - 12) / 14);
    for (let j = 0; j <= n; j++) {
      const a = x + 6 + j * (width - 12) / n;
      const b = y + 19 + Math.round(7 * Math.sin(j / n * bays * Math.PI) ** 2);
      const color = lights[(index + j) % lights.length];
      rect(a - 7, b - 2, 15, 7, '#103446');
      rect(a - 6, b - 2, 12, 4, '#1b735f');
      rect(a - 3, b + 2, 6, 8, ink);
      rect(a - 2, b + 3, 4, 6, color);
      rect(a - 1, b + 3, 2, 3, '#fff9db');
      if (Math.sin(j + time * 3) > .1) glow(a, b + 6, 13, color + 'ad');
    }
  }
  function chimney(x, y, lit, flame = 1, warn = false) {
    if (lit) glow(x, y - 45 - 14 * flame, 30 + 32 * flame, '#ff831eef');
    sprite(sprites, tiles[3], x, y, 49);
    if (lit) {
      // A resting fire smolders, then spits sparks just before it flares.
      if (flame <= .05) {
        glow(x, y - 44, 22, '#ff6a1ee0');
        for (let i = 0; i < (warn ? 9 : 3); i++) {
          const t = (time * (warn ? 90 : 26) + 11 * i) % 34;
          rect(x + Math.sin(i * 34 + time * 4) * 13, y - 46 - t, 3, 3, i % 2 ? gold : '#ff7843');
        }
        return;
      }
      // The back rim sits behind the fire. Follow the snow along the
      // front of the opening so the base disappears just inside it.
      c.save();
      c.translate(Math.round(x), Math.round(y));
      c.beginPath();
      c.moveTo(-26, -102);
      c.lineTo(26, -102);
      c.lineTo(26, -49);
      c.lineTo(15, -44);
      c.lineTo(16, -36.5);
      c.lineTo(10, -36.5);
      c.lineTo(7, -35);
      c.lineTo(1, -36);
      c.lineTo(-8, -35.5);
      c.lineTo(-12, -36);
      c.lineTo(-16, -36);
      c.lineTo(-15, -44);
      c.lineTo(-26, -49);
      c.closePath();
      c.clip();
      glow(0, -38, 20, '#ff8414f0');
      c.scale(.78, 1);
      sprite(sprites, tiles[2], 0, -36 + 2 * flame,
        Math.round((57 + 5 * Math.sin(time * 16)) * flame), Math.sin(time * 9) > 0);
      c.restore();
      for (let i = 0; i < 6; i++) {
        const t = (time * 52 + 13 * i) % 61;
        rect(x + Math.sin(i * 34 + time * 4) * 16, y - 58 - t, 3, 4, t < 40 ? gold : '#ff7843');
      }
    } else {
      for (let i = 0; i < 3; i++) {
        const d = (i * 10 + time * 18) % 30;
        c.globalAlpha = .7 - d / 44;
        rect(x + Math.sin(d * .3 + i) * 7 - d / 4, y - 42 - d, 5 + d / 2, 5 + d / 3, '#bcfaff');
      }
      c.globalAlpha = 1;
    }
  }
  function gift(x, y) {
    y += 3 * Math.sin(x * .07 + time * 4);
    glow(x, y, 29, '#ffdb3ed6');
    sprite(props, [1075, 563, 379, 402], x, y + 16, 32);
    star(x + Math.cos(time * 3) * 16, y + Math.sin(time * 3) * 16, 4, '#fff8ac');
  }
  function ladder({ x, top, bottom, rescue }) {
    const y = top.y + (rescue ? -5 : 9);
    const length = bottom - y;
    // Brass treads between red enamel rails, with white reflective bands.
    for (let b = bottom - 12; b > y; b -= 18) {
      rect(x - 18, b - 3, 36, 7, ink);
      rect(x - 16, b - 2, 32, 4, '#cd6628');
      rect(x - 15, b - 2, 30, 2, '#ffdf77');
      rect(x - 12, b - 2, 9, 1, '#fff9dc');
    }
    for (const a of [x - 21, x + 13]) {
      rect(a, y, 8, length, ink);
      rect(a + 1, y + 2, 6, length - 5, '#a21e44');
      rect(a + 1, y + 2, 4, length - 5, '#ff4a38');
      rect(a + 2, y + 2, 1, length - 5, '#ffa456');
      for (let b = bottom - 12; b > y + 3; b -= 18) {
        rect(a + 2, b - 2, 4, 4, '#7e2a41');
        rect(a + 2, b - 2, 3, 2, '#fff2a8');
      }
      for (const b of [bottom - 7, y + 4]) {
        rect(a - 1, b - 4, 10, 10, ink);
        rect(a, b - 2, 8, 6, '#77a9ca');
        rect(a, b - 2, 8, 3, '#fff7dc');
      }
    }
  }
  function ledge(b, clock) {
    const x = b.left, width = b.end - x;
    if (b.sway || b.crumble) {
      const box = b.sway ? extra.sway : extra.ice;
      const shake = b.stood !== null && b.crumble ? Math.sin(clock * 70) * 2 : 0;
      const height = width * box[3] / box[2];
      c.drawImage(extras, ...box, Math.round(x + shake), Math.round(b.y - 3), width, height);
      return;
    }
    if (b.bonus) {
      if (b.hidden && b.hit === null) {
        // A rare twinkle gives the secret away.
        const t = (time + x) % 4;
        if (t < .5) star(x + 20, b.y + 20, 5 * Math.sin(t * Math.PI * 2), '#fff9bb');
        return;
      }
      const used = b.hit !== null, age = clock - b.hit;
      const y = b.y - (used && age < .22 ? 10 * Math.sin(age * 14) : 0);
      if (used) {
        rect(x, y, 40, 40, ink);
        rect(x + 3, y + 3, 34, 34, '#654465');
        rect(x + 3, y + 3, 31, 30, '#987294');
        rect(x + 4, y + 3, 31, 4, '#b58eaf');
        for (const a of [6, 29]) for (const d of [6, 29]) rect(x + a, y + d, 4, 4, '#53305b');
        if (age < .52 && b.prize === 'gift') gift(x + 20, y - 18 - 45 * Math.sin(age * 6));
      } else {
        // Line the lid up with the landing surface. The bow rises above it.
        glow(x + 20, y + 12, 36, '#ffbe3266');
        c.drawImage(parcel, 42, 34, 1037, 1243, x, y - 16, 40, 56);
        const glint = Math.sin(time * 4 + x);
        if (glint > .68) star(x + 29, y - 11, 12 * (glint - .68), '#fffde0');
      }
      return;
    }
    // Keep the snow at the collision height. Stretch only the side panels
    // so the fire badge stays round on both sizes of stationary ledge.
    const left = Math.round(x), y = Math.round(b.y) - 1, wing = (width - 26) / 2;
    c.save();
    c.imageSmoothingQuality = 'high';
    c.drawImage(landing, 32, 237, 874, 318, left, y, wing, 23);
    c.drawImage(landing, 906, 237, 358, 318, left + wing, y, 26, 23);
    c.drawImage(landing, 1264, 237, 877, 318, left + wing + 26, y, wing, 23);
    c.restore();
  }
  function bauble(x, y) {
    y += 4 * Math.sin(time * 3 + x);
    glow(x, y, 38, '#fff0a0e0');
    sprite(extras, extra.bauble, x, y + 20, 40);
    for (const a of [0, 2, 4]) star(x + Math.cos(time * 2 + a) * 24, y + Math.sin(time * 2 + a) * 24, 4, '#fff');
  }
  function fireball(x, y, size, down) {
    glow(x, y, size * 1.3, '#ff831ecf');
    c.save();
    c.translate(Math.round(x), Math.round(y));
    if (down) c.scale(1, -1);
    sprite(extras, extra.ember, 0, size / 2, size, Math.sin(time * 20) > 0);
    c.restore();
  }
  function water(x, y, dir) {
    for (let i = 0; i < 4; i++) {
      rect(x - dir * (14 + i * 5), y + Math.sin(time * 23 + i * 4) * 6, 4, 3, '#88ffff');
    }
    rect(x - 10, y - 5, 20, 10, '#104fa2');
    rect(x - 7, y - 8, 14, 16, '#104fa2');
    rect(x - 9, y - 3, 17, 6, '#51faff');
    rect(x - 6, y - 6, 12, 12, '#50d9ff');
    rect(x - 16 * dir - 3, y - 1, 12, 3, '#73f7ff');
    rect(x - 4, y - 5, 7, 3, '#fff');
    glow(x, y, 19, '#54eaff70');
  }
  function intro() {
    const size = Math.min(w / 610, 1.2);
    const y = base, gap = Math.min(120, w * .17);
    house(-10, y, w * .48 - gap / 2 + 10, 0);
    house(w * .48 + gap / 2, y - 12, w * .52 - gap / 2 + 10, 1);
    c.save();
    c.translate(w * .48, y);
    c.scale(size, size);
    const span = w / size;
    sprite(steve, frames[6], -span * .34, 0, 116);
    const bolt = (time * 220) % (span * .19 - 66);
    water(-span * .34 + 49 + bolt, -73 - bolt * .10, 1);
    chimney(-span * .14, 0, true);
    for (let i = -1; i <= 1; i++) gift(i * 44, -108 + i * i * 23);
    const patrol = Math.sin(time * 2) * 19;
    sprite(sprites, tiles[Math.floor((patrol + 19) / 10) % 2],
      span * .21 + patrol, -12 / size, 67, Math.cos(time * 2) > 0);
    chimney(span * .37, -12 / size, true);
    c.restore();
    const wide = w > h * 1.2;
    sleigh(w * (.24 + Math.sin(time * .55) * .026), y * (wide ? .525 : .67),
      Math.min(49, w * .076, y * .143));
  }
  function gingerbread(x, y, step, flip) {
    const bob = Math.sin(step * .25) * 3;
    c.save();
    c.translate(Math.round(x), Math.round(y));
    if (flip) c.scale(-1, 1);
    const body = (grow, color) => {
      rect(-13 - grow, -50 - grow, 26 + 2 * grow, 22 + 2 * grow, color);
      rect(-9 - grow, -54 - grow, 18 + 2 * grow, 30 + 2 * grow, color);
      rect(-20 - grow, -27 - grow + bob, 14 + 2 * grow, 9 + 2 * grow, color);
      rect(6 - grow, -27 - grow - bob, 14 + 2 * grow, 9 + 2 * grow, color);
      rect(-10 - grow, -29 - grow, 20 + 2 * grow, 22 + 2 * grow, color);
      rect(-12 - grow, -10 - grow - Math.max(0, bob), 9 + 2 * grow, 10 + grow, color);
      rect(3 - grow, -10 - grow - Math.max(0, -bob), 9 + 2 * grow, 10 + grow, color);
    };
    body(2, ink);
    body(0, '#c9773a');
    rect(-9, -53, 16, 3, '#e79a55');
    // Icing trim, gumdrop buttons and a cross little face.
    for (const a of [-19, 15]) rect(a, -27 + (a < 0 ? bob : -bob), 3, 9, '#fff8ee');
    rect(-12, -5 - Math.max(0, bob), 9, 2, '#fff8ee');
    rect(3, -5 - Math.max(0, -bob), 9, 2, '#fff8ee');
    rect(-9, -43, 4, 6, ink);
    rect(1, -43, 4, 6, ink);
    rect(-11, -47, 6, 2, ink);
    rect(1, -47, 6, 2, ink);
    rect(-7, -34, 10, 2, '#fff8ee');
    rect(-2, -25, 4, 4, '#ff5260');
    rect(-2, -17, 4, 4, '#41fccc');
    c.restore();
  }
  function cloud(x, y) {
    for (const [a, b, width, height] of [[-30, 0, 60, 12], [-22, -5, 26, 12], [2, -7, 20, 14]])
      rect(x + a - 2, y + b - 2, width + 4, height + 4, '#7884bd');
    for (const [a, b, width, height] of [[-30, 0, 60, 12], [-22, -5, 26, 12], [2, -7, 20, 14]])
      rect(x + a, y + b, width, height, '#fff');
    rect(x - 27, y + 8, 54, 4, '#cbdcff');
  }
  function sofa(x, y, age) {
    const dip = age < .3 ? 9 * Math.sin(age / .3 * Math.PI) : 0;
    rect(x - 62, y - 48, 124, 44, ink);
    rect(x - 59, y - 45, 118, 36, '#d6573f');
    rect(x - 59, y - 45, 118, 5, '#ff8a62');
    for (const a of [-20, 20]) rect(x + a, y - 42, 2, 20, '#a13a38');
    rect(x - 56, y - 24 + dip, 112, 16 - dip, '#f27a52');
    rect(x - 56, y - 24 + dip, 112, 4, '#ffb27c');
    for (const a of [-64, 50]) {
      rect(x + a, y - 34, 14, 28, ink);
      rect(x + a + 2, y - 32, 10, 24, '#e8664a');
      rect(x + a + 2, y - 32, 10, 4, '#ffa777');
    }
    for (const a of [-52, 46]) rect(x + a, y - 6, 5, 6, '#7a4326');
  }
  function fireplace(x) {
    // The way out. Chevrons climb the chute.
    rect(x - 54, -176, 108, 176, ink);
    for (let j = 0; j < 14; j++) for (let i = -1; i < 4; i++) {
      const a = Math.max(-51, -51 + i * 28 + (j % 2) * 14), b = Math.min(51, -25 + i * 28 + (j % 2) * 14);
      if (b > a) rect(x + a, -173 + j * 12.4, b - a, 10, (i + j) % 3 ? '#b8434a' : '#d4605a');
    }
    rect(x - 62, -122, 124, 16, ink);
    rect(x - 60, -120, 120, 11, '#fff3da');
    rect(x - 60, -112, 120, 3, '#d9b48a');
    rect(x - 36, -98, 72, 98, ink);
    glow(x, -40, 54, '#ffcf5aa0');
    for (let i = 0; i < 3; i++) {
      const a = (time * 46 + i * 30) % 90;
      c.globalAlpha = Math.min(1, a / 20, (90 - a) / 25);
      for (const n of [0, 1, 2]) {
        rect(x - 4 - n * 6, -8 - a + n * 5, 7, 6, gold);
        rect(x - 3 + n * 6, -8 - a + n * 5, 7, 6, gold);
      }
      c.globalAlpha = 1;
    }
    [-46, 46].forEach((a, i) => {
      rect(x + a - 8, -108, 16, 28, ink);
      rect(x + a - 6, -108, 12, 20, i ? '#2b9a78' : '#e2404f');
      rect(x + a - 6, -90, 14, 8, i ? '#2b9a78' : '#e2404f');
      rect(x + a - 7, -108, 14, 6, '#fff');
    });
  }
  function interior(room) {
    const x = room.left, width = room.end - x, top = -290;
    const [wall, stripe, shade] = {
      parlor: ['#2f8d8b', '#3a9f98', '#1f6470'], kitchen: ['#f3b48b', '#f9c69b', '#c9705c'],
      attic: ['#7b4a4d', '#875456', '#532f42'],
    }[room.kind];
    // Everything outside the room is dark, with a few lights far away.
    rect(camera - 9, -h * 2, w + 18, h * 4, '#190f2c');
    rect(x - 12, top - 14, width + 24, 14 - top + 26, ink);
    rect(x, top, width, -top, wall);
    if (room.kind === 'attic') {
      for (let a = 0; a < width; a += 38) {
        rect(x + a, top, 3, -top, shade);
        rect(x + a + 3, top, 12, -top, stripe);
      }
      for (let a = 60; a < width; a += 180) {
        rect(x + a - 9, top, 18, -top, ink);
        rect(x + a - 6, top, 12, -top, '#a8653f');
        rect(x + a - 6, top, 4, -top, '#cd8650');
      }
      rect(x, top + 34, width, 16, ink);
      rect(x, top + 37, width, 10, '#a8653f');
    } else if (room.kind === 'kitchen') {
      for (let a = 0; a < width; a += 24) for (let b = 0; b < 5; b++)
        rect(x + a, -120 + b * 24, 22, 22, (a / 24 + b) % 2 ? '#fff0d6' : '#8fd5c5');
      rect(x, -126, width, 6, shade);
      for (let a = 0; a < width; a += 48) rect(x + a, top, 24, 164, stripe);
    } else {
      // Midcentury diamonds.
      for (let a = 24; a < width; a += 48) for (let b = top + 26; b < -60; b += 48) {
        for (let i = -8; i <= 8; i += 4) {
          const n = 8 - Math.abs(i);
          rect(x + a - n, b + i, 2 * n + 2, 4, stripe);
        }
      }
      rect(x, -52, width, 52, shade);
      for (let a = 0; a < width; a += 30) rect(x + a + 3, -46, 24, 42, '#2a7780');
      rect(x, -56, width, 6, '#d9f4dc');
    }
    // A window on the night, then what makes each room itself.
    const pane = (a, b) => {
      rect(x + a - 34, b - 34, 68, 68, ink);
      rect(x + a - 30, b - 30, 60, 60, '#32235f');
      rect(x + a - 30, b + 6, 60, 24, '#6b3a78');
      for (const [i, j] of [[-18, -18], [6, -22], [19, -6], [-7, -4]]) star(x + a + i, b + j, 3, '#fff6bf');
      rect(x + a - 2, b - 30, 4, 60, '#fff3da');
      rect(x + a - 30, b - 2, 60, 4, '#fff3da');
      rect(x + a - 36, b + 30, 72, 7, '#fff');
    };
    if (room.kind === 'parlor') {
      pane(110, -170);
      glow(x + 393, -90, 110, '#ffdf7a90');
      sprite(props, [551, 0, 433, 496], x + 393, 0, 176);
      rect(x + 60, -3, 200, 3, '#ffdb63');
    } else if (room.kind === 'kitchen') {
      pane(250, -206);
      pane(520, -206);
      // An oven glowing behind the runaway cookies.
      rect(x + 356, -92, 92, 92, ink);
      rect(x + 360, -88, 84, 84, '#ffe2bd');
      rect(x + 370, -62, 64, 42, ink);
      rect(x + 374, -58, 56, 34, '#ff8a37');
      glow(x + 402, -40, 48, '#ffb64ec0');
      for (let i = 0; i < 4; i++) rect(x + 371 + i * 18, -80, 8, 8, '#d4503f');
    } else {
      pane(108, -196);
      for (const [a, size, color] of [[36, 46, '#d49a5c'], [88, 34, '#c08049'], [596, 1, '#d49a5c']]) {
        if (size < 9) continue;
        rect(x + a, -size, size + 4, size, ink);
        rect(x + a + 2, 2 - size, size, size - 2, color);
        rect(x + a + size * .4, 2 - size, size * .2, size - 2, '#f6dca2');
      }
    }
    for (let j = 0; j * 26 < width; j++) {
      const a = x + 13 + j * 26, b = top + 6 + 7 * Math.sin(j * 1.3) ** 2, color = lights[j % 5];
      rect(a - 13, b - 3, 27, 4, '#1b735f');
      rect(a - 3, b, 6, 9, color);
      if (Math.sin(j + time * 3) > .1) glow(a, b + 5, 15, color + 'ad');
    }
    rect(x, 0, width, 12, room.kind === 'kitchen' ? '#fff0d6' : '#c57a45');
    rect(x, 0, width, 3, room.kind === 'kitchen' ? '#fff' : '#f0ab69');
    for (let a = 0; a < width; a += 44) rect(x + a, 3, 2, 9, '#8a4b3d');
    // Steve drops in here.
    rect(x + 40, top - 14, 60, 22, ink);
    fireplace(room.end - 46);
  }
  function floater(a) {
    c.globalAlpha = Math.min(1, a.life * 3);
    c.font = (17 + a.size * 4) + 'px Jersey, sans-serif';
    c.textAlign = 'center';
    c.lineWidth = 6;
    c.lineJoin = 'round';
    c.strokeStyle = ink;
    c.strokeText(a.text, a.x, a.y);
    c.fillStyle = a.color;
    c.fillText(a.text, a.x, a.y);
    c.globalAlpha = 1;
  }
  // Black closes around Steve, then opens on wherever he comes out.
  function iris(t, x, y) {
    const into = t.age - t.sink;
    if (into <= 0) return;
    const open = Math.abs(1 - into / t.shut);
    const r = Math.hypot(w, h) * open * open;
    c.fillStyle = '#12081f';
    c.beginPath();
    c.rect(-9, -9, w + 18, h + 18);
    c.arc(x, y, Math.max(0, r), 0, Math.PI * 2, true);
    c.fill();
  }
  function burst(name, x, y, n = 0) {
    if (name === 'hit' || name === 'fall') shake = .3;
    if (name === 'pop') shake = .16;
    if (name === 'chain') {
      const pay = [1, 2, 3, 5][Math.min(n, 4) - 1];
      floaters.push({ x, y: y - 14, size: Math.min(n, 5), life: .95, color: lights[(n + 1) % 5],
        text: n < 4 ? '+' + pay : '+' + pay + ' ♥' });
      return;
    }
    if (name === 'land' || name === 'pop') {
      const count = name === 'pop' ? 26 : 8;
      for (let i = 0; i < count; i++) {
        const side = i % 2 ? 1 : -1;
        particles.push({ x: x + side * 8, y: y - 3, vx: side * (30 + Math.random() * 90),
          vy: name === 'pop' ? -120 - Math.random() * 260 : -Math.random() * 55,
          color: i % 3 ? '#fff' : '#cfe4ff', life: .24 + Math.random() * .2 });
      }
      return;
    }
    if (['water', 'fall', 'jump', 'throw', 'enter', 'leave'].includes(name)) return;
    const colors = name === 'crack' ? ['#fff', '#bce9fc'] : name === 'elf' || name === 'douse' ? ['#40d7ff', '#ddffff', '#65f1fd'] : lights;
    for (let i = 0; i < (name === 'won' ? 54 : 14); i++) {
      particles.push({ x, y, vx: Math.random() * 200 - 100, vy: -Math.random() * 210,
        color: colors[i % colors.length], life: .48 + Math.random() * .28 });
    }
  }
  function draw(s, dt, ready, victory) {
    time += dt;
    base = Math.round(h * (ready ? .645 : h > w ? .62 : .71));
    const p = s.player;
    const anchor = p.dir < 0 ? .66 : .34;
    const room = s.room;
    // Center a room that fits on screen. Follow Steve through a wider one.
    const target = !room ? Math.max(0, Math.min(s.finish + 93 - w * .76, p.x - w * anchor))
      : room.end - room.left + 24 < w ? (room.left + room.end - w) / 2
      : Math.max(room.left - 12, Math.min(room.end + 12 - w, p.x - w * anchor));
    camera = ready ? 0 : camera + (target - camera) * (1 - Math.exp(-dt * 8));
    if (Math.abs(camera - target) > w * .8 && !ready) camera = target;
    skyLine(ready);
    if (ready) return intro();
    c.save();
    const rise = room ? 0 : Math.max(0, -p.y - 115);
    lift += (rise - lift) * (1 - Math.exp(-dt * 13));
    if (room) lift = 0;
    shake = Math.max(0, shake - dt);
    const jolt = calm.matches ? 0 : shake * 22;
    c.translate(Math.round(Math.sin(time * 71) * jolt) - Math.round(camera),
      base + Math.round(lift + Math.cos(time * 59) * jolt));
    if (room) interior(room);
    s.roofs.forEach((r, i) => {
      if (r.end < camera || r.left > camera + w) return;
      house(r.left, r.y, r.end - r.left, i);
      chimney(r.chimney, r.y, r.lit, r.flame, r.warn);
      if (r.room && !r.lit && !s.travel) {
        // This one goes somewhere.
        const y = r.y - 74 + 5 * Math.sin(time * 6);
        glow(r.chimney, r.y - 46, 38, '#ffdb63b0');
        for (const [grow, color] of [[2, ink], [0, gold]]) {
          rect(r.chimney - 4 - grow, y - 12 - grow, 8 + 2 * grow, 12 + 2 * grow, color);
          for (let i = 0; i < 4; i++)
            rect(r.chimney - 11 + i * 3 - grow, y + i * 3 - grow, 22 - i * 6 + 2 * grow, 3 + 2 * grow, color);
        }
      }
      if (s.time - r.doused < .3) {
        const dx = r.chimney - p.x;
        for (let j = 0; j < 14; j++) {
          const t = j / 14;
          const x = p.x + 30 * p.dir * (1 - t) + dx * t;
          const y = (p.y - 31) * (1 - t) + (r.y - 40) * t - Math.sin(t * Math.PI) * 26;
          rect(x, y, 6, 6, j % 2 ? '#9bffff' : '#22beff');
        }
      }
    });
    for (const l of s.ladders) if (l.x + 24 > camera && l.x - 24 < camera + w) ladder(l);
    for (const b of s.ledges) if (b.end > camera && b.left < camera + w && !b.floor) ledge(b, s.time);
    const end = s.roofs.at(-1);
    if (end.left < camera + w) {
      sprite(extras, extra.pole, s.finish, end.y, 184);
      // The flag comes down the pole with Steve.
      const flag = end.y - 160 + Math.min(118, victory * 150);
      const width = 42 * extra.flag[2] / extra.flag[3];
      c.drawImage(extras, ...extra.flag, Math.round(s.finish - 4 - width),
        Math.round(flag + Math.sin(time * 5) * 1.5), Math.round(width), 42);
      sleigh(s.finish - 70 + Math.max(0, victory - .5) * 130, end.y - 212 - Math.max(0, victory - .5) * 80, 66);
    }
    for (const g of s.gifts) if (!g.taken && Math.abs(g.x - camera - w / 2) < w / 2 + 24) gift(g.x, g.y);
    const seen = x => x > camera - 60 && x < camera + w + 60;
    for (const b of s.baubles) if (!b.taken && seen(b.x)) bauble(b.x, b.y);
    for (const a of s.springs) {
      if (a.sofa) {
        if (seen(a.x)) sofa(a.x, a.y, s.time - a.sprung);
        continue;
      }
      const up = s.time - a.sprung < .25;
      sprite(extras, extra.spring[+up], a.x, a.y, up ? 44 : 24);
    }
    for (const i of s.items) {
      glow(i.x, i.y - 16, 32, '#fff0a0d0');
      sprite(extras, extra[i.kind], i.x, i.y, 34);
    }
    for (const f of s.leapers) if (f.y < 200) fireball(f.x, f.y, 38, !f.rising);
    for (const e of s.embers) fireball(e.x, e.y, 22, e.vy > 0);
    for (const e of s.elves) {
      // Beaten elves flatten under a boot or tumble away from the water.
      const age = s.time - e.died;
      if (e.dead && age < .45 && seen(e.x)) {
        c.save();
        c.translate(e.x, e.y + (e.dead === 'stomp' ? 0 : age * 420 * (age * 2 - .5)));
        c.scale(e.dead === 'stomp' ? 1.3 : 1, e.dead === 'stomp' ? .3 : -1);
        if (e.cookie) gingerbread(0, e.dead === 'stomp' ? 0 : 52, 0, e.dir > 0);
        else sprite(e.spiky ? extras : sprites, e.spiky ? extra.spiky[0] : tiles[0], 0,
          e.dead === 'stomp' ? 0 : 52, 52, e.dir > 0);
        c.restore();
      }
      if (!e.dead && e.reload !== null && e.reload < .4) fireball(e.x, e.y - 62, 12 + 18 * (1 - e.reload / .4));
      if (!e.dead && e.cloud && seen(e.x)) cloud(e.x, e.y);
      if (!e.dead && e.x > camera - 40 && e.x < camera + w + 40)
        if (e.cookie) gingerbread(e.x, e.y, e.stride, e.dir > 0);
        else if (e.spiky) sprite(extras, extra.spiky[Math.floor(e.stride / 13) % 2], e.x, e.y, 48, e.dir > 0);
        else sprite(sprites, tiles[Math.floor(e.stride / 13) % 2], e.x, e.y, 52, e.dir > 0);
    }
    const frame = victory ? 7 : !p.roof ? 5 : Math.abs(p.vx) > 5 ? Math.floor(p.stride / 20) % 4
      : s.cooldown > .07 ? 6 : 4;
    for (const b of s.bolts) {
      // Ease the first few pixels of spray from the raised nozzle into the bolt's arc.
      const t = Math.max(0, 1 - b.age / .095);
      const atMuzzle = t > 0 && p.dir === b.dir;
      water(atMuzzle ? b.x + (p.x + p.dir * 35 - b.x) * t : b.x,
        atMuzzle ? b.y + (p.y - 47 - b.y) * t : b.y, b.dir);
    }
    if (p.star > 0) {
      // The glow blinks as the star runs out.
      if (p.star > 1.6 || Math.sin(time * 22) > 0) {
        glow(p.x, p.y - 36, 62, lights[Math.floor(time * 10) % 5] + 'e0');
        for (let i = 0; i < 5; i++) star(p.x + Math.cos(time * 5 + i * 1.26) * 36,
          p.y - 36 + Math.sin(time * 5 + i * 1.26) * 38, 5, lights[i]);
      }
    }
    if (p.skid) for (let i = 0; i < 4; i++)
      rect(p.x + Math.sign(p.vx) * (10 + i * 6), p.y - 4 - Math.random() * 12, 5, 5, '#fff8f1');
    c.save();
    const trip = s.travel;
    let sunk = 0;
    if (trip && !(trip.leaving && !trip.moved) && !(trip.moved && !trip.leaving)) {
      // Clip at the snowy front rim so Steve slides down behind it.
      sunk = trip.leaving ? 90 : 84 * Math.min(1, trip.age / trip.sink) ** 2;
      c.beginPath();
      c.rect(p.x - 90, p.y - 200, 180, 207);
      c.clip();
    }
    // Squash on a landing and stretch on the way up.
    const since = s.time - p.landed;
    const squash = p.roof && since < .16 ? .2 * (1 - since / .16) : p.vy < -420 ? -.07 : 0;
    c.translate(p.x, p.y + sunk);
    c.scale(1 + squash * .7, 1 - squash);
    c.translate(-p.x, -p.y);
    if (p.shield > 0) c.globalAlpha = .72 + .22 * Math.sin(time * 24);
    if (p.ladder && s.cooldown <= .07) {
      const rung = (p.ladder.bottom - p.y) / 18;
      sprite(climber, [232, 40, 735, 1244], p.x, p.y + 2 * Math.sin(rung * Math.PI * 2), 81,
        Math.floor(rung) % 2 !== 0);
    } else sprite(steve, frames[p.ladder ? 6 : frame], p.x,
      victory ? Math.min(s.roofs.at(-1).y, p.y + victory * 150) : p.y, 78, !victory && p.dir < 0);
    c.globalAlpha = 1;
    c.restore();
    particles = particles.filter(a => {
      a.x += dt * a.vx;
      a.y += dt * a.vy;
      a.vy += dt * 540;
      rect(a.x, a.y, 4, 5, a.color);
      return (a.life -= dt) > 0;
    });
    floaters = floaters.filter(a => {
      a.y -= dt * 58;
      floater(a);
      return (a.life -= dt) > 0;
    });
    c.restore();
    if (trip) iris(trip, p.x - camera, base + lift + p.y - 36);
  }
  return { draw, resize, burst, reset() { camera = time = lift = shake = 0; particles = []; floaters = []; } };
}
