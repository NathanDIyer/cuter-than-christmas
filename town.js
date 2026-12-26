'use strict';
function createTown({ drawActor, keys, collect, images, cityImages = {}, tone = () => {} }) {
  const world = createCityWorld(), city = world.city;
  const T = THREE,
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.2, 210);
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
    follow = { ...player, height: 15.8, distance: 13.4 },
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
  // Sixteen independent textures stay well below Safari's canvas area limit.
  const floors = [], pens = [], tileW = city.area.w / 4, tileH = city.area.h / 4;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const c = canvas(tileW * 24, tileH * 24), p = c.getContext('2d');
    const x = city.area.left + i * tileW, z = city.area.top + j * tileH;
    p.scale(24, 24); p.translate(-x, -z);
    floors.push({ c, x, z }); pens.push(p);
  }
  const g = new Proxy({}, {
    get: (_, key) => typeof pens[0][key] === 'function' ? (...args) => {
      let value; for (const p of pens) { const result = p[key](...args); value ??= result; } return value;
    } : pens[0][key],
    set: (_, key, value) => { pens.forEach(p => p[key] = value); return true; },
  });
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
  function plant(i, x, z, h) {
    // Nothing may grow on a street or in a parking bay.
    if (city.toCurb(x, z) < 0.7 || city.parking.some((p) => Math.abs(p.x - x) < 4.6 && Math.abs(p.z - z) < 2.6)) return;
    const w = (h * regions[i][2]) / regions[i][3],
      s = sprite(tiles[i], x, 0.035, z, w, h);
    shadow(x, z, i === 0 ? 2.1 : w);
    if (i === 4) {
      const gradient = g.createRadialGradient(x, z, 0, x, z, 2.5);
      gradient.addColorStop(0, '#ffdc7888');
      gradient.addColorStop(1, '#ffb33200');
      oval(x, z, 2.5, 2.5, gradient);
    }
    decor.push(s);
    return s;
  }
  rect(0, -1, 192, 158, '#e79576');
  for (let i = 0; i < 14000; i++) oval(random() * 192 - 96, random() * 158 - 80,
    .04 + random() * .14, .05, i % 2 ? '#a0455a35' : '#ffdf9560');
  function strokeRoad(r, width, color) {
    g.beginPath(); r.line.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.z));
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
  }
  for (const [extra, color] of [[5.1, '#a85e68'], [4.7, '#ffe5b0'], [4.25, '#f7b58e'], [0, '#60475f']]) {
    city.roads.forEach(r => strokeRoad(r, r.w + extra, color));
    oval(-68, -50, 8 + extra / 2, 8 + extra / 2, color);
  }
  for (const r of city.roads) r.line.forEach((p, i) => {
    const junction = i % 7 === 0 && city.roads.some(other => other !== r && city.closest(other.line, p.x, p.z)[1] < other.half + 2);
    if (!junction && i % 7 === 0) {
      g.save(); g.translate(p.x, p.z); g.rotate(Math.atan2(p.tz, p.tx));
      rect(0, 0, 1.6, .11, '#f6c782'); g.restore();
    }
    if (i % 4 === 0) {
      const x = p.x - p.tz * (r.half + 1.2), z = p.z + p.tx * (r.half + 1.2);
      if (city.toCurb(x, z) < 0.8) return;
      g.save(); g.translate(x,z); g.rotate(Math.atan2(p.tz,p.tx));
      rect(0,0,.035,1.7,'#c48578');
      if (r.name === 'Palm Canyon Dr' && i % 12 === 0) {
        g.beginPath(); for(let n=0;n<10;n++) { const a=n*Math.PI/5, d=n%2?.14:.34;
          g[n?'lineTo':'moveTo'](Math.cos(a)*d,Math.sin(a)*d); }
        g.closePath(); g.fillStyle='#ffda77'; g.fill();
      } g.restore();
    }
  });
  for (const [x,z] of [[-16,12],[17,12],[-13,33],[18,36]])
    for (const side of [-1,1]) for(let n=-3;n<=3;n++) rect(x+n*.8,z+side*6,.4,1.6,'#ffe6b8');
  rect(0,-4,24,23,'#f6b68e');
  for(let x=-12;x<12;x+=1.5) for(let z=-15;z<8;z+=1.5) rect(x,z,1.46,1.46,'#fac098');
  oval(60,-13,10,3,'#728b65'); oval(61,-13,7,2,'#9ca66d');
  for(const p of city.parking) { g.save();g.translate(p.x,p.z);g.rotate(p.angle);rect(0,0,7,3.4,'#776172');g.restore(); }
  const frameCache = new Map(), cityTextures = new Map();
  function art(name) {
    if (frameCache.has(name)) return frameCache.get(name);
    const f = CITY_FRAMES[name], image = f && cityImages[f.sheet];
    if (!image) return null;
    if(!cityTextures.has(f.sheet)) cityTextures.set(f.sheet,texture(image));
    const map = cityTextures.get(f.sheet).clone();
    map.offset.set(f.x / image.width, 1 - (f.y + f.h) / image.height);
    map.repeat.set(f.w / image.width, f.h / image.height);
    frameCache.set(name, map); return map;
  }
  function extra(name,x,z,w,h,y=0) {
    const map=art(name); if(!map) return null;
    const s=sprite(map,x,y,z,w,h); decor.push(s); return s;
  }
  for(const l of city.lots) {
    const map=art(l.kind) || tiles[7 + l.style % 4];
    const f=CITY_FRAMES[l.kind], s=sprite(map,l.x,.05,l.z,l.w,f?l.w*f.h/f.w:l.h); decor.push(s); shadow(l.x,l.z,l.w);
  }
  for(const p of city.pools) { oval(p.x,p.z,3.6,2,'#ffe1b0'); oval(p.x,p.z,3.2,1.7,'#35b4bd');
    extra('pool',p.x,p.z,7,3); }
  extra('fountain',46,-20,4.2,2.8);
  const rotors=[];
  for(let x=-68;x<=68;x+=17) {
    extra('turbine',x,-70,4,13);
    const rotor=extra('rotor',x,-70,8,8,11);
    if(rotor) { const f=CITY_FRAMES.rotor; rotor.center.set((f.hub[0]-f.x)/f.w,1-(f.hub[1]-f.y)/f.h); rotors.push(rotor); }
  }
  for(let x=-100;x<100;x+=24) extra('mountain',x,-77,37,19);
  for(let z=-55;z<65;z+=25) extra('mountain',-91,z,29,17);
  for(const r of city.roads) for(const [i,p] of r.line.entries()) {
    const edge=q=>q && q.x>city.bounds.left && q.x<city.bounds.right && q.z>city.bounds.top && q.z<city.bounds.bottom;
    if(edge(p)!==edge(r.line[i+1]??p)) extra('barricade',p.x,p.z,r.w,r.w*.6);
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
    decor.push(s);
    shadow(x, z + 2.4, width);
    rect(x, z + 3.06, 2.1, 1, '#b9534a');
    for (const d of [-1, 1]) {
      plant(0, x + d * 5.47, z - 1.2, 6.2 + random() * 1.6);
      plant(3, x + d * 5.04, z + 2.45, 1.6);
      plant(4, x + d * 3.6, z + 3.35, 3);
      plant(2, x + d * 5.55, z + 1, 1.6 + random());
    }
    points.push({ x, z, name });
  }
  city.sites.forEach(s => site(s.i,s.x,s.z,s.name));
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
    for (const d of [-1, 1]) {
      plant(0, d * 5.1, -7, 7.9);
      plant(0, d * 6.2, -3.24, 6.7);
      plant(4, d * 4.2, -1, 3.45);
      plant(3, d * 5.35, -1.6, 1.65);
      plant(3, d * 2, -3.63, 1.28);
      plant(2, d * 5, -3.5, 2.45);
      plant(3, d * 5.86, -7, 1.7);
    }
    sign('Palm Springs', 0, -2.88, 5.8, 0.04);
    points.push({ x: 0, z: -5, name: 'Town Plaza' });
  }
  plaza();
  // Tall palms sit north of the pavement, or on east/west banks of north-south roads.
  for(const r of city.roads) r.line.forEach((p,i) => {
    if(i % 24) return;
    for(const side of [-1,1]) {
      const x=p.x-p.tz*side*(r.half+1.5), z=p.z+p.tx*side*(r.half+1.5);
      if(!world.clear(x,z,1) || !city.openGround(x,z,.3)) continue;
      const tall=z<p.z-.2 || Math.abs(p.tz)>.8;
      plant(tall?0:i%48?3:4,x,z,tall?6.6:1.7);
    }
  });
  // Desert plants fill the open ground inside and beyond the blocks.
  for(let i=0;i<900;i++) {
    const x=random()*186-93,z=random()*146-76;
    if(city.toCurb(x,z)<3.2 || !city.openGround(x,z,1) || !world.clear(Math.max(-79,Math.min(79,x)),Math.max(-65,Math.min(61,z)),.6)) continue;
    const kind=[3,2,3,0][i%4];
    if(kind && random()<.45) continue;
    plant(kind,x,z,kind?1+random()*1.5:5+random()*2);
  }
  for(const [x,z,name] of [[-12,8,'Tahquitz Canyon'],[21,-43,'Alejo Rd'],[-19,29,'Palm Canyon'],[71,1,'Farrell Dr']])
    sign(name,x,z,4.3,1.8);
  for(const {c,x,z} of floors) {
    const terrain = new T.Mesh(new T.PlaneGeometry(tileW,tileH),new T.MeshBasicMaterial({map:texture(c)}));
    terrain.rotation.x=-Math.PI/2; terrain.position.set(x+tileW/2,0,z+tileH/2);scene.add(terrain);
  }
  const coords = world.presents;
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
  actorCanvas.dataset.role='walker';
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
    if (driven) driven.speed = 0;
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
  const clear = (x,z) => world.clear(x,z);
  const cars=city.parking.map((p,i)=>({...p,id:i,speed:0,driver:null}));
  city.routes.forEach((route,i)=> { const p=route[i*40 % route.length]; cars.push({x:p.x,z:p.z,angle:Math.atan2(p.tz,p.tx),speed:0,
    model:i%2?'cruiser':'roadster',paint:['#edbe55','#9b70b0','#619e65','#e89b72'][i],route,progress:i*40,driver:i+1,id:6+i}); });
  // The driver's head and shoulders show above the doors.
  const DRIVER={w:1.72,show:.6};
  const shadeShape=new T.CircleGeometry(1,28);
  const carSprites=cars.map(c=> {
    const map=art(c.model+'-right') || tiles[5];
    const body=sprite(map,c.x,.1,c.z,6.2,3);
    if(!c.original) body.material.onBeforeCompile=shader=> {
      shader.uniforms.bodyPaint={value:new T.Color(c.paint)};
      shader.uniforms.turquoise={value:c.model==='cruiser'?1:0};
      shader.fragmentShader='uniform vec3 bodyPaint; uniform float turquoise;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec3 rgb=diffuseColor.rgb;
        float mask=turquoise>.5 ? step(rgb.r*2.,min(rgb.g,rgb.b)) : step(rgb.g,rgb.r*.24)*step(rgb.b,rgb.r*.36);
        float bright=max(rgb.r,max(rgb.g,rgb.b));
        diffuseColor.rgb=mix(rgb,min(vec3(1.),bodyPaint*bright*2.1+bright*bright*.12),mask*step(.03,bright));`);
    };
    const cc=canvas(192,216), tex=texture(cc), driver=sprite(tex,c.x,1,c.z,DRIVER.w,DRIVER.w*216/192*DRIVER.show);
    tex.repeat.y=DRIVER.show;tex.offset.y=1-DRIVER.show;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
    const shadeUnder=new T.Mesh(shadeShape,new T.MeshBasicMaterial({color:'#230f38',transparent:true,opacity:.42,depthWrite:false}));
    shadeUnder.rotation.order='YXZ';shadeUnder.rotation.x=-Math.PI/2;shadeUnder.scale.set(3.15,1.55,1);scene.add(shadeUnder);
    cc.dataset.role='driver';
    return {body,driver,shadeUnder,cc,tex,pose:''};
  });
  let driven=null, engine=0, bumpWait=0, hornWait=0;
  const nearby=()=>cars.find(c=>!c.route && Math.hypot(c.x-player.x,c.z-player.z)<5);
  function freeCar(car,x,z,angle,traffic=true) {
    if(!world.carClear(x,z,angle)) return false;
    return cars.every(other=>other===car || (!traffic && other.route) || [-1,1].every(a=>[-1,1].every(b=>
      Math.hypot(x+a*DRIVE.axle*Math.cos(angle)-other.x-b*DRIVE.axle*Math.cos(other.angle),
      z+a*DRIVE.axle*Math.sin(angle)-other.z-b*DRIVE.axle*Math.sin(other.angle)) >= DRIVE.reach*2)));
  }
  function toggleCar() {
    if(driven) {
      for(let radius=3.2;radius<9;radius+=.8) for(let i=0;i<16;i++) {
        const angle=driven.angle+Math.PI/2+i*Math.PI/8, x=driven.x+Math.cos(angle)*radius,z=driven.z+Math.sin(angle)*radius;
        if(clear(x,z) && cars.every(c=>Math.hypot(c.x-x,c.z-z)>3)) {
          driven.speed=0;driven.driver=null;driven=null;Object.assign(player,{x,z});release();return true;
        }
      } return false;
    }
    const car=nearby(); if(!car) return false;
    driven=car; car.driver=index;Object.assign(player,{x:car.x,z:car.z});release();return true;
  }
  function honk() {
    if(!driven || hornWait>0) return;
    hornWait=.65; tone(185,0,.12,.13,'sawtooth');tone(148,.10,.12,.36,'sawtooth');tone(110,.25,.08,.25,'triangle');
  }
  function traffic(dt) { advanceTraffic(cars,player,index,dt,city,world.carClear); }
  function drawCars() {
    cars.forEach((c,i)=> {
      const s=carSprites[i], a=Math.atan2(Math.sin(c.angle),Math.abs(Math.cos(c.angle))), mirror=Math.cos(c.angle)<0;
      const view=Math.abs(a)<.27?'right': a>.0?(a>1.24?'front':'front-right'):(a< -1.24?'back':'back-right');
      const name=c.model+'-'+view, f=CITY_FRAMES[name], map=art(name);
      if(map) {
        s.body.material.map=map;
        s.body.scale.set(f.w/f.unit,f.h/f.unit,1);
        s.body.center.set(.5,1-(f.ground-f.y)/f.h);
        // SpriteMaterial rotation stays upright: horizontal mirroring happens in the UV transform.
        s.body.material.map=carMap(name,mirror,c.paint);
      }
      // The picture stands on its nearest wheels, which are south of the car's center.
      const near=1.15*Math.abs(Math.cos(c.angle))+2.5*Math.abs(Math.sin(c.angle));
      s.body.position.set(c.x,.09,c.z+near);
      s.shadeUnder.position.set(c.x+.25,.04,c.z);s.shadeUnder.rotation.y=-c.angle;s.shadeUnder.renderOrder=c.z+.01;
      s.body.renderOrder=c.z+.03;
      const hides=!driven && c.z>player.z && c.z-player.z<s.body.scale.y*1.62 && Math.abs(c.x-player.x)<s.body.scale.x*.47;
      s.body.material.opacity=hides?.18:1; s.driver.material.opacity=hides?.18:1;
      s.driver.visible=c.driver!==null;
      if(c.driver!==null) {
        const row=view.startsWith('back')?2:view==='right'?1:0, pose=[c.driver,row,mirror].join();
        if(pose!==s.pose) {drawActor(s.cc,c.driver,row,1,mirror);s.tex.needsUpdate=true;s.pose=pose;}
        const sx=f?(f.seat[0]-f.x-f.w/2)/f.unit*(mirror?-1:1):0;
        const sy=f?(f.ground-f.seat[1])/f.unit:1.1;
        s.driver.position.set(c.x+sx,.09,c.z+near);s.driver.center.y=-(sy-.3)/s.driver.scale.y;s.driver.renderOrder=c.z+.04;
      }
    });
  }
  const carMaps=new Map();
  function carMap(name,mirror,paint) {
    const key=[name,mirror,paint].join();if(carMaps.has(key)) return carMaps.get(key);
    const map=art(name).clone(), f=CITY_FRAMES[name], img=cityImages[f.sheet];
    if(mirror) {map.offset.x=(f.x+f.w)/img.width;map.repeat.x=-f.w/img.width;}
    carMaps.set(key,map);return map;
  }
  function update(dt, t, render = true) {
    const key = (a, b) => Number(keys.has(a) || keys.has(b));
    const u = key('d', 'arrowright') - key('a', 'arrowleft') + dx,
      v = key('s', 'arrowdown') - key('w', 'arrowup') + dz;
    const speed = (dt * 7.6) / Math.max(1, Math.hypot(u, v));
    const px = player.x,
      pz = player.z;
    hornWait=Math.max(0,hornWait-dt);bumpWait=Math.max(0,bumpWait-dt);
    if(driven) {
      driven.driver=index;
      const bump=driveCar(driven,u,v,dt,(x,z,a)=>freeCar(driven,x,z,a),city.toCurb(driven.x,driven.z)<0);
      if(bump>2 && !bumpWait) {tone(65,0,.10,.14,'triangle');bumpWait=.3;}
      engine-=dt;if(engine<=0 && dt) {tone(42+driven.speed*2,0,.025,.10,'triangle');engine=.25-driven.speed*.007;}
      Object.assign(player,{x:driven.x,z:driven.z});
    } else {
      if (clear(px + u * speed, pz)) player.x += u * speed;
      if (clear(player.x, pz + v * speed)) player.z += v * speed;
    }
    traffic(dt); if(render) drawCars(); rotors.forEach(s=>s.material.rotation=t*.65);
    const caption=document.querySelector('#streetName'), street=city.streetAt(player.x,player.z)||'Palm Springs';
    if(caption.textContent!==street) caption.textContent=street;
    const driveButton=document.querySelector('#driveButton'); driveButton.hidden=!driven&&!nearby();
    driveButton.textContent=driven?'Hop Out':'Drive';
    document.querySelector('#walkTips').hidden=!!driven;document.querySelector('#driveTips').hidden=!driven;document.querySelector('#honkButton').hidden=!driven;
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
    actor.visible=shade.visible=!driven;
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
      if (Math.hypot(x - s.position.x, z - s.position.z) < (driven ? 2.6 : 1)) {
        s.visible = false;
        readGifts();
        found.add(i);
        saveGifts();
        collect();
      }
    }
    const damping = 1 - Math.exp(-dt * 9);
    const lead=driven?driven.speed*.16:0;
    follow.x += (x + (driven?Math.cos(driven.angle)*lead:0) - follow.x) * damping;
    follow.z += (z + (driven?Math.sin(driven.angle)*lead:0) - follow.z) * damping;
    follow.height+=((driven?20.5:15.8)-follow.height)*damping;
    follow.distance+=((driven?18:13.4)-follow.distance)*damping;
    camera.position.set(follow.x, follow.height, follow.z + follow.distance);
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
    if(render) renderer.render(scene, camera);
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
      X = (x) => (x + 86) * 660 / 172,
      Z = (z) => (z + 72) * 480 / 140;
    p.fillStyle='#e79576';p.fillRect(0,0,660,480);
    p.lineJoin=p.lineCap='round';
    for(const [extra,color] of [[3,'#ffe1b0'],[0,'#60475f']]) {
      p.strokeStyle=p.fillStyle=color;
      for(const r of city.roads) {
        p.beginPath();r.line.forEach((q,i)=>p[i?'lineTo':'moveTo'](X(q.x),Z(q.z)));
        p.lineWidth=(r.w+extra)*3.6;p.stroke();
      }
      p.beginPath();p.arc(X(city.deadEnd.x),Z(city.deadEnd.z),(city.deadEnd.r+extra/2)*3.6,0,Math.PI*2);p.fill();
    }
    for(const car of cars) {p.save();p.translate(X(car.x),Z(car.z));p.rotate(car.angle);p.fillStyle=car.paint;
      p.strokeStyle='#30213e';p.lineWidth=2;p.fillRect(-7,-4,14,8);p.strokeRect(-7,-4,14,8);p.restore();}
    p.textAlign = 'center';
    p.font = '19px Jersey';
    p.lineWidth = 4;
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
  function at(i) {
    const s=city.sites[i];return Math.abs(player.x-s.x)<(driven?6.5:4) &&
      Math.abs(player.z-s.z-4)<(driven?4:2.5) && (!driven || driven.speed<2);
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
    clear, sites: city.sites, cars, toggleCar, honk,
    get driving() { return driven; },
    get atLodge() { return at(0); },
    get atGolfClub() { return at(2); },
    get atLumberMill() { return at(1); },
    get atWorkshop() { return at(3); },
    get atFirehouse() { return at(4); },
    get atShop() { return at(6); },
    get atPost() { return at(7); },
    get position() {
      return { ...player };
    },
  };
}
