'use strict';

function createWrapView(canvas, sky, props, buildings, drawActor, sheet) {
  const c = canvas.getContext('2d', { alpha: false });
  const backdrop = document.createElement('canvas');
  const ink = '#311730', gold = '#ffdf71', cream = '#fff5d4';
  // Trim each illustration once and keep a high-resolution copy for the
  // intro, retiring the tiny glyphs formerly enlarged for the playfield.
  const crops = {
    box: [76, 67, 370, 386], boot: [541, 66, 473, 399], can: [1127, 15, 299, 460],
    snow: [48, 527, 405, 452], shield: [552, 545, 384, 431], pirate: [996, 550, 517, 421],
  };
  const sprites = {};
  for (const [name, crop] of Object.entries(crops)) {
    const tile = document.createElement('canvas');
    tile.width = Math.round(192 * crop[2] / crop[3]);
    tile.height = 192;
    const ctx = tile.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sheet, ...crop, 0, 0, tile.width, tile.height);
    sprites[name] = tile;
  }
  for (const el of document.querySelectorAll('#wrap [data-art]')) {
    const sprite = sprites[el.dataset.art];
    el.width = sprite.width;
    el.height = sprite.height;
    el.getContext('2d').drawImage(sprite, 0, 0);
  }
  const red = document.createElement('canvas');
  red.width = 192;
  red.height = 216;
  const tiles = [[68,5,416,487], [551,0,433,496], [1096,4,365,483],
    [27,526,475,477], [666,504,204,509], [1075,563,379,402]];
  let w, h, time = 0, effects = [], lastFrame;
  function rect(x, y, width, height, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
  }
  function oval(x, y, rx, ry, color) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    c.fill();
  }
  function label(value, x, y, size, color = cream) {
    c.font = size + 'px Jersey';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = size * .23;
    c.strokeStyle = ink;
    c.strokeText(value, x, y);
    c.fillStyle = color;
    c.fillText(value, x, y);
  }
  function prop(which, x, bottom, size) {
    const tile = tiles[which];
    const width = size * tile[2] / tile[3];
    c.drawImage(props, ...tile, x - width / 2, bottom - size, width, size);
  }
  function sprite(name, x, y, height, flip = false) {
    const img = sprites[name], width = img.width * height / img.height;
    c.save();
    c.translate(Math.round(x), Math.round(y));
    if (flip) c.scale(-1, 1);
    c.imageSmoothingQuality = 'medium';
    c.drawImage(img, -width / 2, -height / 2, width, height);
    c.restore();
  }
  function star(x, y, radius, color) {
    rect(x-radius, y-1, radius*2, 2, color);
    rect(x-1, y-radius, 2, radius*2, color);
    rect(x-2, y-2, 4, 4, color);
  }
  function actor(x, y, height, row = 0, col = 1, flip = false) {
    const frame = row * 6 + col * 2 + Number(flip);
    if (frame !== lastFrame) drawActor(red, 0, row, col, flip);
    lastFrame = frame;
    oval(x, y + height * .46, height * .29, height * .066, '#1f0d327e');
    c.drawImage(red, x - height * 4 / 9, y - height / 2, height * 8 / 9, height);
  }

  function scenery() {
    const middle = w / 2;
    const horizon = h * .56;
    // Use the town skyline above the shop, then build out the terrace.
    const sourceWidth = Math.min(sky.width, w * 293 / horizon);
    c.drawImage(sky, (sky.width - sourceWidth) / 2, 0, sourceWidth, 293, 0, 0, w, horizon + 2);
    rect(0, horizon, w, h, '#c06c67');
    for (let y = Math.round(horizon), i = 0; y < h; y += 24, i++) {
      for (let x = i % 2 ? -32 : 0; x < w; x += 64) {
        rect(x, y, 63, 23, '#f29578');
        rect(x, y, 63, 2, '#ffb887');
        rect(x, y, 2, 23, '#ffad7c');
      }
    }
    const floor = horizon + .05 * h;
    rect(0, horizon - 10, w, 12, '#a04e60');
    rect(0, horizon - 13, w, 5, '#ffbf8a');
    const size = Math.min(h * .42, w * .53);
    c.drawImage(buildings, 64, 540, 401, 460, middle - size * .435, floor - size, size * .87, size);
    for (const dir of [-1, 1]) {
      const edge = dir < 0 ? 0 : w;
      const side = (distance) => edge - dir * distance;
      prop(0, side(.078 * w), floor, Math.min(.68 * h, w * .92));
      prop(2, side(.03 * w), floor + 6, .23 * h);
      prop(3, side(.13 * w), floor + 10, .135 * h);
      prop(1, middle + dir * size * .75, floor + 4, size * .69);
      prop(4, middle + dir * size * 1.1, floor + 3, size * .85);
      prop(3, side(36), h + 18, 122);
      prop(2, side(4), h + 48, 200);
      prop(5, side(90), h + 12, 65);
    }
    const fade = c.createLinearGradient(0, h * .6, 0, h);
    fade.addColorStop(0, '#39133800');
    fade.addColorStop(1, '#250f32e8');
    rect(0, 0, w, h, fade);
  }

  function floor() {
    const band = h / 3;
    // Look out over Palm Springs from the edge of the wrapping floor.
    const crop = Math.min(sky.width, w / band * 520);
    const depth = Math.min(642, crop * band / w * 1.14);
    c.drawImage(sky, (sky.width - crop) * .72, 0, crop, depth, 0, 0, w, band + 1);
    const dusk = c.createLinearGradient(0, 0, 0, band);
    dusk.addColorStop(0, '#47144a42');
    dusk.addColorStop(1, '#2b123e99');
    rect(0, 0, w, band + 1, dusk);
    for (let i = 1; i <= 2; i++) {
      const y = i * band;
      const shade = c.createLinearGradient(0, y, 0, y + band);
      shade.addColorStop(0, i === 1 ? '#236669' : '#394563');
      shade.addColorStop(1, i === 1 ? '#1a4959' : '#282644');
      rect(0, y, w, band + 1, shade);
      for (let j = 0; j < band; j += 5) rect(0, y+j, w, 1, '#1913351c');
      const rows = Math.round(band / 60);
      for (let j = 0; j < rows; j++) {
        const yy = y + band * (j + .5) / rows;
        for (let x = w/2 + (j%2)*30; x < w + 15; x += 60) {
          for (const xx of x === w/2 ? [x] : [x, w-x]) {
            for (let k = -4; k <= 4; k++) {
              const d = (4 - Math.abs(k)) * 3;
              rect(xx-d-1, yy+k*3-1, 3, 3, '#fbdbb112');
              if (d) rect(xx+d-1, yy+k*3-1, 3, 3, '#fbdbb112');
            }
            star(xx, yy, 5, '#fbdbb114');
          }
        }
      }
      rect(0, y-1, w, 2, ink);
      for (let x = 0; x < w; x += 12) rect(x, y, 6, 1, '#ffdc96ab');
    }
    // Trim the far edge with a strand of tiny Christmas lights.
    rect(0, band-3, w, 5, ink);
    for (let i = 0; i * 15 < w; i++) {
      const x = i * 15 + 6, color = ['#ff797c', '#64faca', gold, '#a6bcff'][i%4];
      oval(x, band, 5, 5, color + '33');
      rect(x-2, band-2, 4, 4, color);
      rect(x-1, band-2, 2, 2, cream);
    }
    for (const x of [0, w]) {
      for (let i = 0; i < 3; i++) {
        const y = band * (i + .5), color = [gold, '#89f6bc', '#a5e9ff'][i];
        const sign = x === 0 ? 10 : w - 10;
        rect(sign-13, y-10, 26, 21, ink);
        rect(sign-11, y-8, 22, 17, color);
        rect(sign-10, y-7, 20, 15, '#392640');
        label('+' + (5 - i * 2), sign, y+1, 15, color);
      }
      prop(3, x, h + 26, 81);
    }
    rect(0, h-4, w, 4, ink);
    for (let x = 0; x < w; x += 8) rect(x, h-4, 4, 3, '#ff7966');
  }

  function resize(intro, s) {
    if (intro) {
      const scale = Math.max(486 / innerWidth, 454 / innerHeight);
      w = Math.round(innerWidth * scale);
      h = Math.round(innerHeight * scale);
    } else {
      w = s.width / s.unit;
      h = s.height / s.unit;
    }
    const density = Math.min(4, Math.max(2, innerHeight * devicePixelRatio / h));
    canvas.width = backdrop.width = Math.round(w * density);
    canvas.height = backdrop.height = Math.round(h * density);
    c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    if (intro) scenery();
    else floor();
    backdrop.getContext('2d').drawImage(canvas, 0, 0);
  }

  const progress = (t, start, end) => Math.min(1, Math.max(0, (t - start) / (end - start)));

  // Sweep a curl of satin up the carton. Clip both sprites against the
  // same fold so the finished present has a single, clean silhouette.
  function gift(x, y, size, t) {
    const fold = progress(t, .06, .53);
    const rise = fold * fold * (3 - 2 * fold);
    const pop = Math.sin(Math.PI * progress(t, .43, .72));
    const flash = progress(t, .44, .91);
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    c.imageSmoothingQuality = 'high';
    c.translate(0, -.055 * pop);
    c.scale(1 + .1 * pop, 1 + .1 * pop);
    const seam = .54 - 1.33 * rise;
    const curl = .105 * Math.sin(fold * Math.PI * 3);
    const curve = () => {
      c.moveTo(-.6, seam - curl);
      c.bezierCurveTo(-.33, seam + .14, .33, seam + .14, .6, seam + curl);
    };
    if (fold < 1) {
      c.save();
      c.beginPath();
      curve();
      c.lineTo(.6, -1);
      c.lineTo(-.6, -1);
      c.clip();
      c.drawImage(sprites.box, -.43, -.45, .86, .9);
      c.restore();
    }
    if (fold > 0) {
      c.save();
      if (fold < 1) {
        c.beginPath();
        curve();
        c.lineTo(.6, 1);
        c.lineTo(-.6, 1);
        c.clip();
      }
      prop(5, 0, .45, 1.09);
      c.restore();
    }
    if (fold > 0 && fold < 1) {
      const satin = c.createLinearGradient(-.6, 0, .6, 0);
      for (const [stop, color] of [[0, '#e5771400'], [.15, '#f59316'], [.32, '#fff9b1'],
        [.55, '#ffab13'], [.78, '#fff49d'], [1, '#e5771400']]) satin.addColorStop(stop, color);
      c.beginPath();
      curve();
      c.lineWidth = .11 * Math.sin(Math.PI * fold);
      c.strokeStyle = satin;
      c.stroke();
    }
    c.restore();
    if (flash > 0 && flash < 1) {
      for (let i = 0; i < 6; i++) {
        const a = (i + .5) * Math.PI / 3 + .24 * flash;
        const radius = size * (.48 + flash * .31);
        const sx = x + Math.cos(a) * radius, sy = y + Math.sin(a) * radius;
        const r = size * (i % 2 ? .08 : .13) * Math.sin(flash * Math.PI);
        c.fillStyle = i % 2 ? gold : cream;
        c.beginPath();
        for (let j = 0; j < 8; j++) {
          const d = j % 2 ? r * .32 : r;
          c.lineTo(sx + Math.cos(j * Math.PI / 4) * d, sy + Math.sin(j * Math.PI / 4) * d);
        }
        c.fill();
      }
    }
  }

  function title() {
    const middle = w / 2, size = Math.min(h * .28, w * .32);
    const base = h * .64, bob = Math.sin(time * 4) * 3;
    const offset = size * .83;
    actor(middle - offset, base - size / 2, size, 0, [1,1,1,0,1,2][Math.floor(time*4)%6]);
    oval(middle + offset, base, size * .33, size * .06, '#31133088');
    sprite('pirate', middle + offset, base - size * .36 + bob, size * .72);
    const t = (time % 2.6) / 2.6;
    const drop = progress(t, 0, .32);
    const wrap = progress(t, .32, .93);
    const leave = progress(t, .92, 1);
    const y = base - size * (.216 + .48 * (1 - drop * drop) + .12 * leave ** 2);
    c.save();
    c.globalAlpha = progress(t, 0, .045) * (1 - leave ** 2);
    oval(middle, base - size * .014, size * (.12 + .09 * drop), size * .033, '#31133077');
    gift(middle, y, size * .48, wrap);
    c.restore();
  }
  function burst(event, item, points, width) {
    effects.push({ event, x: item.x / width, y: item.y, age: 0, points });
  }
  function drawEffects(dt, unit) {
    for (const fx of effects) {
      fx.age += dt;
      const t = Math.min(1, fx.age / 1.05);
      const x = fx.x * w, y = fx.y / unit;
      const side = x > w/2 ? -1 : 1;
      const lift = 1 - (1 - progress(t, 0, .28)) ** 3;
      const fy = y + (y < 90 ? 43 : -50) * lift - progress(t, .72, 1) * 15;
      c.globalAlpha = Math.min(1, (1-t)*5);
      if (fx.event === 'wrap') {
        const fxX = x + side * (y < 90 ? 61 : 32) * lift;
        gift(fxX, fy, 38 + 5 * lift, t);
        if (t > .43) label('+' + fx.points, fxX + side*39, fy-8, 26, gold);
      } else {
        label({ shield: 'Shield!', snow: 'Slow time!', save: 'Saved!' }[fx.event],
          Math.max(45, Math.min(w-45, x)), fy, 22, '#9effdf');
      }
      c.globalAlpha = 1;
    }
    effects = effects.filter(fx => fx.age < 1.05);
  }
  function draw(s, dt, intro) {
    time += dt;
    c.drawImage(backdrop, 0, 0, w, h);
    if (intro) return title();
    const { player: p, pirate, unit } = s;
    // Live drops and Red stay visible over the previous catch.
    drawEffects(dt, unit);
    for (const item of s.items) {
      const x = item.x / unit, y = item.y / unit;
      if (y <= -17) continue;
      const good = item.type !== 'junk';
      const tint = item.type === 'box' ? gold : good ? '#99faff' : '#ff475a';
      oval(x, y+14, 16, 4, '#24133266');
      const glow = c.createRadialGradient(x, y, 6, x, y, 24);
      glow.addColorStop(0, tint + '9a');
      glow.addColorStop(1, tint + '00');
      oval(x, y, 24, 24, glow);
      if (good) {
        c.save();
        c.translate(x, y);
        if (item.flight === 'fly') {
          // Short contrails point back along the actual approach.
          c.save();
          c.rotate(-Math.atan(item.slope));
          for (const offset of [-9, 0, 9]) {
            const length = offset ? 9 : 15;
            rect(offset - 1, -17 - length, 2, length, '#ffe689aa');
            rect(offset - 1, -22, 2, 5, '#fff6da');
          }
          c.restore();
        }
        if (item.flight) c.rotate(item.slope * (item.flight === 'float' ? .23 : .32));
        sprite(item.type, 0, 0, 34);
        c.restore();
        star(x + 15, y - 15, 4 + Math.round(Math.sin(time * 6)), tint);
      } else {
        c.save();
        c.translate(x, y);
        c.rotate(.24 * Math.sin(time * 5 + x));
        sprite(item.art, 0, 0, item.art === 'can' ? 36 : 31);
        c.restore();
      }
    }
    if (pirate) {
      const x = pirate.x / unit, y = pirate.y / unit, dir = pirate.dir;
      oval(x, y+20, 17, 4, '#21113077');
      for (let k = 0; k < 3; k++)
        rect(x - dir * (27 + (time * 96 + k*5) % 13) - 5, y + k*8, 10, 2, '#ffd3a9');
      sprite('pirate', x, y - Math.abs(Math.sin(time * 17)) * 4, 47, dir === 1);
      if (s.lost === 'pirate') sprite('box', x + dir * 13, y + 12, 27);
    }
    const px = p.x / unit, py = p.y / unit;
    if (s.shield || s.grace > 0) {
      oval(px, py, 29, 29, '#65ffc43a');
      c.strokeStyle = s.grace ? cream : '#8effc9';
      c.lineWidth = 2;
      c.stroke();
    }
    const col = [1,0,1,2][Math.floor(p.stride / 17)%4];
    actor(Math.round(px), Math.round(py), 54, p.row, col, p.flip);
  }
  return { draw, resize, burst, reset() { effects = []; } };
}
