'use strict';
function createTown({ drawActor, keys, collect, images }) {
  const T = THREE,
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.2, 105);
  const renderer = new T.WebGLRenderer({
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  });
  const view = renderer.domElement;
  document.querySelector('#town').prepend(view);
  scene.background = new T.Color('#ffad8a');
  scene.fog = new T.FogExp2('#ffab89', 0.013);
  const player = { x: 0, z: 5.65 },
    follow = { ...player },
    walls = [],
    decor = [],
    gifts = [],
    points = [];
  let seed = 255;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function texture(c) {
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.magFilter = T.NearestFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    return t;
  }
  const atlasFiles = images.map(texture);
  // Insets exclude transparent padding and neighboring decorations.
  const regions = [
    [68, 5, 416, 487],
    [551, 0, 433, 496],
    [1096, 4, 365, 483],
    [27, 526, 475, 477],
    [666, 504, 204, 509],
    [1075, 563, 379, 402],
    [45, 14, 435, 468],
    [555, 25, 426, 455],
    [1039, 10, 458, 470],
    [64, 540, 401, 460],
    [558, 507, 421, 493],
    [1033, 527, 490, 473],
    [30, 52, 860, 794],
    [897, 49, 850, 797],
  ];
  const tiles = regions.map(([x, y, w, h], i) => {
    const base = atlasFiles[Math.floor(i / 6)],
      { width, height } = base.image,
      tile = base.clone();
    tile.offset.set(x / width, 1 - (y + h) / height);
    tile.repeat.set(w / width, h / height);
    return tile;
  });
  function sprite(map, x, y, z, w, h) {
    const mat = new T.SpriteMaterial({ map, alphaTest: 0.035, transparent: true, depthWrite: false });
    const s = new T.Sprite(mat);
    s.center.set(0.5, 0);
    s.scale.set(w, h, 1);
    s.position.set(x, y, z);
    scene.add(s);
    return s;
  }
  function block(x, z, w, d) {
    walls.push({ x, z, w: w * 0.5 + 0.38, d: d * 0.5 + 0.38 });
  }
  const floor = canvas(3840, 3360),
    g = floor.getContext('2d');
  g.translate(1920, 1680);
  g.scale(32, 32);
  function rect(x, z, w, d, color) {
    g.fillStyle = color;
    g.fillRect(x - w / 2, z - d / 2, w, d);
  }
  function oval(x, z, w, d, color) {
    g.beginPath();
    g.ellipse(x, z, w, d, 0, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
  }
  function path(x, z, r, color, thickness) {
    g.strokeStyle = color;
    g.lineWidth = thickness;
    g.beginPath();
    g.arc(x, z, r, 0, Math.PI * 2);
    g.stroke();
  }
  function shadow(x, z, w) {
    oval(x + w * 0.21, z - 0.13, w * 0.49, w * 0.132, '#55234c40');
    oval(x, z, w * 0.39, w * 0.082, '#46163b58');
  }
  function plant(i, x, z, h, solid = false) {
    const w = (h * regions[i][2]) / regions[i][3],
      s = sprite(tiles[i], x, 0.035, z, w, h);
    shadow(x, z, i === 0 ? 2.1 : w);
    if (solid) block(x, z, i === 0 || i === 4 ? 0.48 : w * 0.57, 0.55);
    if (i === 4) {
      const gradient = g.createRadialGradient(x, z, 0, x, z, 2.5);
      gradient.addColorStop(0, '#ffdc7888');
      gradient.addColorStop(1, '#ffb33200');
      oval(x, z, 2.5, 2.5, gradient);
    }
    decor.push(s);
    return s;
  }
  rect(0, 0, 120, 105, '#e79576');
  for (let i = 0; i < 12000; i++)
    oval(
      random() * 120 - 60,
      random() * 105 - 52,
      random() * 0.18,
      0.06,
      i % 2 ? '#a0455a40' : '#ffdf9570',
    );
  const cols = [-20, 0, 20],
    rows = [-21, -5, 11],
    streets = [-13, 3, 19],
    avenues = [-30, -10, 10, 30];
  // The road network is continuous. Crosswalks sit just outside intersections.
  rect(0, -5, 66, 55, '#674357');
  for (const x of cols)
    for (const z of rows) {
      rect(x, z, 15.2, 11.2, '#462644');
      rect(x, z - 0.12, 15, 11, '#ac5e64');
      rect(x, z - 0.22, 15, 10.96, '#ffe7ae');
      rect(x, z - 0.24, 14.82, 10.7, '#c57c72');
      for (let a = -6; a <= 6; a++)
        for (let b = -4; b <= 4; b++)
          rect(
            x + a * 1.14,
            z + b * 1.18 - 0.24,
            1.111,
            1.15,
            ['#f5b189', '#f8b990', '#f8b792', '#f6b391'][Math.floor(random() * 4)],
          );
      rect(x, z - 0.28, 12, 8, '#cb7464');
      rect(x, z - 0.28, 11.85, 7.84, '#e59773');
    }
  for (const z of [-29, ...streets])
    for (const x of cols) {
      for (let j = -2; j <= 2; j++) rect(x + j * 2.5, z, 1.42, 0.118, '#ffc375');
      for (const dir of [-1, 1])
        for (let j = -3; j <= 3; j++) rect(x + dir * 6.52, z + j * 0.62, 1.28, 0.3, '#ffdeb1');
    }
  for (const x of avenues)
    for (const z of rows) {
      for (let j = -1; j <= 1; j++) rect(x, z + j * 2.45, 0.12, 1.32, '#ffc375');
      for (const dir of [-1, 1])
        for (let j = -3; j <= 3; j++) rect(x + j * 0.62, z + dir * 4.5, 0.31, 1.35, '#ffdeb1');
    }
  for (let i = 0; i < 29000; i++) {
    const x = random() * 66 - 33,
      z = random() * 55 - 32;
    rect(x, z, 0.06 + random() * 0.15, 0.045, i % 2 ? '#38123324' : '#fff4c527');
  }
  function sign(text, x, z, w, y = 0, color = '#214c53') {
    const c = canvas(480, 94),
      p = c.getContext('2d');
    p.fillStyle = '#371b39';
    p.fillRect(0, 0, 480, 94);
    p.fillStyle = '#ffce76';
    p.fillRect(6, 6, 468, 78);
    p.fillStyle = color;
    p.fillRect(10, 10, 460, 70);
    p.fillStyle = '#fff5cd';
    p.font = '64px Jersey';
    p.textAlign = 'center';
    p.fillText(text, 240, 63, 428);
    for (let tx of [24, 456]) {
      p.fillStyle = '#ffd765';
      p.fillRect(tx - 5, 41, 10, 10);
    }
    const s = sprite(texture(c), x, y + 0.1, z, w, w * 0.196);
    decor.push(s);
    return s;
  }
  function site(i, x, z, name) {
    const width = i === 5 ? 10 : 9.2,
      h = (width * regions[i + 6][3]) / regions[i + 6][2];
    const s = sprite(tiles[i + 6], x, 0.05, z + 2.5, width, h);
    block(x, z - 0.45, width * 0.81, 5.4);
    decor.push(s);
    shadow(x, z + 2.4, width);
    rect(x, z + 3.06, 2.1, 1, '#b9534a');
    for (const d of [-1, 1]) {
      plant(0, x + d * 5.47, z - 1.2, 6.2 + random() * 1.6, true);
      plant(3, x + d * 5.04, z + 2.45, 1.6);
      plant(4, x + d * 3.6, z + 3.35, 3, true);
      plant(2, x + d * 5.55, z + 1, 1.6 + random(), true);
    }
    points.push({ x, z, name });
  }
  site(0, -20, -21, 'Ski Lodge');
  site(1, 0, -21, 'Lumber Mill');
  site(2, 20, -21, 'Golf Club');
  site(3, -20, -5, 'Workshop');
  site(4, 20, -5, 'Firehouse');
  site(5, -20, 11, 'Star Diner');
  function plaza() {
    oval(0, -5, 5.9, 4.6, '#954f60');
    oval(0, -5, 5.8, 4.48, '#ffcb92');
    for (let i = 0; i < 24; i++) {
      g.save();
      g.translate(0, -5);
      g.rotate((i * Math.PI) / 12);
      rect(0, 3.1, 0.04, 2.5, '#d98465');
      g.restore();
    }
    for (let r of [2.2, 2.4, 3.95, 4.16]) path(0, -5, r, '#c55c5b', 0.08);
    oval(0, -5, 2, 2, '#a84f4c');
    oval(0, -5, 1.83, 1.83, '#4c7560');
    plant(1, 0, -4.5, 6.35);
    block(0, -5, 4.6, 3.1);
    for (const d of [-1, 1]) {
      plant(0, d * 5.1, -7, 7.9, true);
      plant(0, d * 6.2, -3.24, 6.7, true);
      plant(4, d * 4.2, -1, 3.45, true);
      plant(3, d * 5.35, -1.6, 1.65);
      plant(3, d * 2, -3.63, 1.28);
      plant(2, d * 5, -3.5, 2.45, true);
      plant(3, d * 5.86, -7, 1.7);
    }
    sign('Palm Springs', 0, -2.88, 5.8, 0.04);
    points.push({ x: 0, z: -5, name: 'Town Plaza' });
  }
  plaza();
  site(6, 0, 11, 'Gift Shop');
  site(7, 20, 11, 'World Post');
  for (let i = 0; i < 178; i++) {
    const x = random() * 90 - 45,
      z = random() * 74 - 42;
    if (x > -33 && x < 33 && z > -32 && z < 23) continue;
    plant([0, 2, 3][i % 3], x, z, i % 3 ? 1 + random() * 2.8 : 5 + random() * 4);
  }
  // Warm stucco boundary, with a second ring of desert plants beyond it.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      plant(i % 3 === 0 ? 0 : 2, side * 33.5, -30 + i * 4, i % 3 === 0 ? 7 : 2.8);
      plant(i % 3 === 0 ? 0 : 3, -32 + i * 5, side > 0 ? 23 : -32.5, i % 3 === 0 ? 7 : 2.4);
    }
  }
  const terrain = new T.Mesh(
    new T.PlaneGeometry(120, 105),
    new T.MeshBasicMaterial({ map: texture(floor) }),
  );
  terrain.rotation.x = -Math.PI / 2;
  scene.add(terrain);
  const coords = [
    [-3, 2.7],
    [2.45, 3.5],
    [-20, -1],
    [20, -1],
    [-20, -17],
    [0, -17],
    [20, -17],
    [-10, -9],
    [10, 10],
    [-20, 15],
    [0, 15.3],
    [20, 15.3],
  ];
  const giftKey = 'cuter.townGifts',
    found = new Set();
  function readGifts() {
    try {
      const saved = JSON.parse(localStorage.getItem(giftKey));
      if (Array.isArray(saved)) saved.filter((i) => Number.isInteger(i) && coords[i]).forEach((i) => found.add(i));
    } catch { /* The session still works without local storage. */ }
  }
  function saveGifts() {
    try { localStorage.setItem(giftKey, JSON.stringify([...found])); } catch {}
  }
  readGifts();
  // A finished set starts over the next time the page loads.
  if (found.size === coords.length) {
    found.clear();
    saveGifts();
  }
  for (const [i, [x, z]] of coords.entries()) {
    const s = sprite(tiles[5], x, 0.12, z, 1.12, 1.19);
    s.visible = !found.has(i);
    gifts.push(s);
    s.renderOrder = z;
  }
  for (const s of decor) s.renderOrder = s.position.z;
  // Glints travel across the town tree, street lanterns and present bows.
  const sparkleCanvas = canvas(24, 24),
    pen = sparkleCanvas.getContext('2d');
  pen.fillStyle = '#fff7b9';
  for (const [w, h] of [
    [4, 24],
    [8, 12],
    [12, 8],
    [24, 4],
  ])
    pen.fillRect(12 - w / 2, 12 - h / 2, w, h);
  const glow = texture(sparkleCanvas);
  const glints = [];
  function sparkle(x, y, z, size) {
    const s = sprite(glow, x, y, z, size, size);
    s.center.y = 0.5;
    s.renderOrder = z + 0.01;
    s.material.fog = false;
    glints.push({ s, size, offset: random() * 6 });
  }
  for (let i = 0; i < 19; i++) {
    const h = random() * 4.8;
    sparkle((random() - 0.5) * (4 - h * 0.65), 0.86 + h, -4.5, 0.25 + random() * 0.26);
  }
  for (const s of decor)
    if (s.material.map === tiles[4]) sparkle(s.position.x, s.scale.y * 0.81, s.position.z, 0.38);
  const actorCanvas = canvas(192, 216),
    frame = texture(actorCanvas);
  frame.generateMipmaps = false;
  frame.minFilter = T.LinearFilter;
  const actor = sprite(frame, 0, 0, 0, 2.21, 2.49);
  actor.material.fog = false;
  const shadeCanvas = canvas(96, 24),
    ctx = shadeCanvas.getContext('2d');
  ctx.fillStyle = '#230f38';
  ctx.beginPath();
  ctx.ellipse(48, 12, 48, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  const shade = sprite(texture(shadeCanvas), 0, 0, 0, 1.54, 0.4);
  shade.material.opacity = 0.44;
  shade.center.y = 0.5;
  let index = 0,
    row = 0,
    flip = false,
    step = 0,
    lastPose = '';
  const joystick = document.querySelector('#joystick');
  let origin = null,
    dx = 0,
    dz = 0;
  function release() {
    origin = null;
    dx = dz = 0;
    joystick.hidden = true;
  }
  view.onpointerdown = (e) => {
    // Extra fingers must not take over a run that is already being steered.
    if (origin && view.hasPointerCapture(origin.pointerId)) return;
    view.setPointerCapture(e.pointerId);
    origin = e;
    joystick.hidden = false;
    joystick.style.left = e.clientX + 'px';
    joystick.style.top = e.clientY + 'px';
    joystick.firstElementChild.style.translate = '0 0';
  };
  view.onpointermove = (e) => {
    if (!origin || origin.pointerId !== e.pointerId) return;
    const u = e.clientX - origin.clientX,
      v = e.clientY - origin.clientY;
    const len = Math.hypot(u, v),
      r = Math.max(38, len);
    dx = len < 6 ? 0 : u / r;
    dz = len < 6 ? 0 : v / r;
    joystick.firstElementChild.style.translate = dx * 36 + 'px ' + dz * 36 + 'px';
  };
  view.onlostpointercapture = view.onpointerup = view.onpointercancel = (e) => {
    if (origin?.pointerId === e.pointerId) release();
  };
  function clear(x, z) {
    return (
      Math.abs(x) <= 32.25 &&
      z >= -31.25 &&
      z <= 21.25 &&
      !walls.some((b) => Math.abs(x - b.x) < b.w && Math.abs(z - b.z) < b.d)
    );
  }
  function update(dt, t) {
    const key = (a, b) => Number(keys.has(a) || keys.has(b));
    const u = key('d', 'arrowright') - key('a', 'arrowleft') + dx,
      v = key('s', 'arrowdown') - key('w', 'arrowup') + dz;
    const speed = (dt * 7.6) / Math.max(1, Math.hypot(u, v));
    const px = player.x,
      pz = player.z;
    if (clear(px + u * speed, pz)) player.x += u * speed;
    if (clear(player.x, pz + v * speed)) player.z += v * speed;
    const { x, z } = player,
      dist = Math.hypot(x - px, z - pz);
    const moving = dist > 0.0001;
    if (u || v) {
      row = Math.abs(u) >= Math.abs(v) ? 1 : v > 0 ? 0 : 2;
      flip = row === 1 && u < 0;
    }
    // Advance by distance so partial joystick deflection slows both feet and travel.
    step = moving ? (step + dist / 3.04) % 1 : 0;
    const col = moving ? [0, 1, 2, 1][Math.floor(step * 4)] : 1,
      pose = [index, row, col, flip].join();
    if (lastPose !== pose) {
      drawActor(actorCanvas, index, row, col, flip);
      frame.needsUpdate = true;
      lastPose = pose;
    }
    const lift = moving ? 0.116 * Math.pow(Math.cos(step * Math.PI * 2), 2) : 0;
    actor.position.set(x, 0.055 + lift, z);
    actor.renderOrder = z + 0.012;
    actor.scale.y = 2.5 + (moving ? 0 : 0.022 * Math.sin(t * 3.8));
    shade.position.set(x, 0.045, z);
    shade.renderOrder = z;
    for (const { s, size, offset } of glints) {
      const light = Math.max(0, Math.sin(t * 2.2 + offset)) ** 7;
      s.visible = light > 0.05 && Math.abs(s.position.x - x) < 22 && s.position.z < z + 1;
      s.scale.set(size * light, size * light, 1);
    }
    for (const [i, s] of gifts.entries()) {
      if (!s.visible) continue;
      s.position.y = 0.22 + 0.11 * Math.sin(t * 3 + i);
      if (Math.hypot(x - s.position.x, z - s.position.z) < 1) {
        s.visible = false;
        readGifts();
        found.add(i);
        saveGifts();
        collect();
      }
    }
    const damping = 1 - Math.exp(-dt * 9);
    follow.x += (x - follow.x) * damping;
    follow.z += (z - follow.z) * damping;
    camera.position.set(follow.x, 15.8, follow.z + 13.4);
    camera.lookAt(follow.x, 0, follow.z - 3.6);
    camera.updateMatrixWorld();
    // Fade props in the player’s sight line, including the tops of foreground roofs.
    for (const s of decor) {
      const diff = s.position.z - z;
      const hides =
        diff > 0.01 &&
        diff < s.scale.y * 1.62 + 0.22 &&
        Math.abs(s.position.x - x) < s.scale.x * 0.47 + 0.46;
      const target = hides ? 0.08 : 1;
      s.material.opacity += (target - s.material.opacity) * (1 - Math.exp(-dt * 22));
      s.visible = diff > -42 && diff < 16 && Math.abs(s.position.x - x) < 40;
    }
    renderer.render(scene, camera);
  }
  function resize() {
    const w = innerWidth,
      h = innerHeight;
    camera.aspect = w / h;
    camera.fov = Math.max(42, Math.min(67, 34 / camera.aspect));
    camera.updateProjectionMatrix();
    const scale = Math.min(1, 1060 / h, 1920 / w);
    renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
  }
  function map(c) {
    const p = c.getContext('2d'),
      X = (x) => 330 + x * 9.6,
      Z = (z) => 282 + z * 8.5;
    p.drawImage(floor, 800, 624, 2200, 1808, 0, 0, 660, 480);
    p.textAlign = 'center';
    p.font = '29px Jersey';
    p.lineWidth = 6;
    p.lineJoin = 'round';
    for (const { x, z, name } of points) {
      p.strokeStyle = '#3c203f';
      p.fillStyle = '#fff4d1';
      p.strokeText(name, X(x), Z(z) + 7);
      p.fillText(name, X(x), Z(z) + 7);
    }
    for (const s of gifts)
      if (s.visible) {
        p.fillStyle = '#b5203a';
        p.fillRect(X(s.position.x) - 6, Z(s.position.z) - 6, 12, 12);
        p.fillStyle = '#ffff87';
        p.fillRect(X(s.position.x) - 1, Z(s.position.z) - 6, 3, 12);
        p.fillRect(X(s.position.x) - 6, Z(s.position.z) - 2, 12, 3);
      }
    p.beginPath();
    p.arc(X(player.x), Z(player.z), 10, 0, Math.PI * 2);
    p.fillStyle = 'white';
    p.fill();
    p.stroke();
    p.beginPath();
    p.arc(X(player.x), Z(player.z), 6, 0, Math.PI * 2);
    p.fillStyle = '#14848b';
    p.fill();
  }
  function change(i) {
    index = i;
    row = 0;
    flip = false;
    step = 0;
  }
  return {
    update,
    resize,
    map,
    release,
    change,
    total: gifts.length,
    get found() {
      return found.size;
    },
    get atLodge() {
      const lodge = points[0];
      return Math.abs(player.x - lodge.x) < 4 && Math.abs(player.z - lodge.z - 4) < 2.5;
    },
    get atGolfClub() {
      const club = points[2];
      return Math.abs(player.x - club.x) < 4 && Math.abs(player.z - club.z - 4) < 2.5;
    },
    get atLumberMill() {
      const mill = points[1];
      return Math.abs(player.x - mill.x) < 4 && Math.abs(player.z - mill.z - 4) < 2.5;
    },
    get atWorkshop() {
      const shop = points[3];
      return Math.abs(player.x - shop.x) < 4 && Math.abs(player.z - shop.z - 4) < 2.5;
    },
    get atFirehouse() {
      const station = points[4];
      return Math.abs(player.x - station.x) < 4 && Math.abs(player.z - station.z - 4) < 2.5;
    },
    get atShop() { return Math.abs(player.x) < 4 && Math.abs(player.z - 15) < 2.5; },
    get atPost() { return Math.abs(player.x - 20) < 4 && Math.abs(player.z - 15) < 2.5; },
    get position() {
      return { ...player };
    },
  };
}
