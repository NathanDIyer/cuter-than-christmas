'use strict';
const $ = (s) => document.querySelector(s);
const names = ['Red', 'Kasie', 'Harrison', 'Kallie', 'Steve'];
const pictures = {
  gift: [
    '....rr....rr....',
    '...ryyr..ryyr...',
    '...rrrcrrcrrr...',
    '....c.rrrr.c....',
    '.wwwwwwyywwwwww.',
    '.rrrrrryyrrrrrr.',
    '.rcrrrryyrrrrcr.',
    '.ccccccggcccccc.',
    '..rhhrryyrrrrc..',
    '..rhhrryyrrrrc..',
    '..rrrrryyrrrrc..',
    '..rrrrryyrrrrc..',
    '..rrrrryyrrrrc..',
    '..cccccyyccccc..',
  ],
  sound: [
    '.....ww......',
    '....www...w..',
    '...wwww....w.',
    '..wwwww.w..w.',
    'wwwwwww..w..w',
    'wwwwwww..w..w',
    'wwwwwww..w..w',
    'wwwwwww..w..w',
    '..wwwww.w..w.',
    '...wwww....w.',
    '....www...w..',
    '.....ww......',
  ],
  muted: [
    '.....ww......',
    '....www......',
    '...wwww......',
    '..wwwww......',
    'wwwwwww.w...w',
    'wwwwwww..w.w.',
    'wwwwwww...w..',
    'wwwwwww..w.w.',
    '..wwwww.w...w',
    '...wwww......',
    '....www......',
    '.....ww......',
  ],
  full: [
    'wwwww...wwwww',
    'wwwww...wwwww',
    'ww.........ww',
    'ww.........ww',
    'ww.........ww',
    '.............',
    '.............',
    '.............',
    'ww.........ww',
    'ww.........ww',
    'ww.........ww',
    'wwwww...wwwww',
    'wwwww...wwwww',
  ],
  arrow: [
    'kkkkkkkkkkkkk',
    'kwwwwwwwwwwwk',
    'kgyyyyyyyyygk',
    '.kgyyyyyyygk.',
    '..kgyyyyygk..',
    '...kgyyygk...',
    '....kgggk....',
    '.....kgk.....',
    '......k......',
  ],
  holly: [
    '...kk...............',
    '...ktkk...kk........',
    '...ktttkkktk........',
    '...kltlttttk........',
    '....klllttdk........',
    '....kkllltdk...kk...',
    '...kttklltdkkkktk...',
    '..kttddklddkttttk...',
    '..kkkkdkkkkrkkdtk...',
    '.....kkrrrkrrrkdk...',
    '...kkkrrhrkrhrckk...',
    '..kttkrrrckrrck.....',
    '.ktltkccckkkck......',
    'ktttddkkkrhrck......',
    'kkkkktdkrrrrck......',
    '....ktdkkccck.......',
    '....kkk..kkk........',
  ],
};
function icon(type) {
  const palette = {
    w: '#fff5cd',
    k: '#39182d',
    r: '#ef3041',
    c: '#a31535',
    g: '#f19426',
    y: '#ffdf50',
    h: '#ffa694',
    l: '#8bdb68',
    t: '#29985f',
    d: '#126351',
  };
  const rows = pictures[type];
  return (
    '<svg aria-hidden="true" shape-rendering="crispEdges" viewBox="0 0 ' +
    rows[0].length +
    ' ' +
    rows.length +
    '">' +
    rows
      .map((row, y) =>
        [...row]
          .map((p, x) =>
            p === '.'
              ? ''
              : '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + palette[p] + '"/>',
          )
          .join(''),
      )
      .join('') +
    '</svg>'
  );
}
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
let seed = 7;
for (let i = 0; i < 76; i++) {
  const star = document.createElement('span'),
    rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  star.className = 'twinkle';
  star.style.cssText =
    'top:' +
    rnd() * 68 +
    '%;left:' +
    rnd() * 100 +
    '%;width:' +
    (rnd() * 0.85 + 0.25) +
    'vw;aspect-ratio:1;animation-delay:-' +
    rnd() * 3 +
    's';
  $('#stars').append(star);
}
let audio,
  muted = false;
function tone(f = 600, delay = 0, volume = .13, length = .25, type = 'triangle') {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime + delay;
  osc.type = type;
  osc.frequency.value = f;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(volume / 130, t + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + length + .01);
}
$('#sound').onclick = () => {
  muted = !muted;
  $('#sound i').innerHTML = icon(muted ? 'muted' : 'sound');
  $('#sound').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound');
  tone();
};
if (!document.fullscreenEnabled) $('#full').hidden = true;
$('#full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
let selected = 0,
  town,
  playing = false,
  ready = false,
  launching = false;
const keys = new Set(),
  modal = $('#modal');
// Each decode() call after a failure requests the file again on the same Image.
function loadImage(file) {
  const img = new Image();
  let request;
  img.decode = () => {
    if (!request) {
      img.src = 'assets/' + file + '.png';
      request = HTMLImageElement.prototype.decode.call(img).catch((e) => {
        request = null;
        throw e;
      });
    }
    return request;
  };
  img.decode().catch(() => {});
  return img;
}
const atlas = loadImage('players'),
  images = ['props', 'buildings', 'south'].map(loadImage);
const cityImages = Object.fromEntries([...new Set(Object.values(CITY_FRAMES).map(f => f.sheet))]
  .map(sheet => [sheet, loadImage(sheet.replace(/^assets\//, '').replace(/\.png$/, ''))]));
// Awaiting this retries a failed atlas. A missing font falls back to the browser's own.
const loaded = {
  then: (done, failed) =>
    Promise.all([atlas.decode(), document.fonts.load('40px Jersey').catch(() => {})])
      .then(showCast)
      .then(done, failed),
};
function drawActor(canvas, index, row = 0, col = 1, flip = false) {
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (flip) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(atlas, (index * 3 + col) * 192, row * 216, 192, 216, 0, 0, canvas.width, canvas.height);
  // Both profile strides on these two sheets lead with the same arm.
  // Draw the opposite sleeve in the near plane on the return step.
  if (row === 1 && col === 2 && (index === 0 || index === 4)) {
    ctx.scale(canvas.width / 384, canvas.height / 432);
    const steve = index === 4;
    if (steve) {
      ctx.clearRect(55, 218, 280, 92);
      ctx.drawImage(atlas, index * 576 + 192 + 50, 216 + 109, 100, 46, 80, 218, 200, 92);
    }
    const path = steve
      ? [
          [147, 208],
          [166, 187],
          [191, 194],
          [227, 208],
          [241, 223],
          [248, 228],
          [314, 237],
          [314, 303],
          [261, 305],
          [228, 296],
          [194, 279],
          [151, 243],
          [140, 230],
        ]
      : [
          [95, 263],
          [120, 250],
          [123, 241],
          [173, 197],
          [190, 198],
          [204, 221],
          [149, 280],
          [129, 305],
          [96, 305],
        ];
    ctx.translate(steve ? 379 : 390, 0);
    ctx.scale(-1, 1);
    ctx.beginPath();
    path.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(atlas, index * 576, 216, 192, 216, 0, 0, 384, 432);
  }
  ctx.restore();
}
const cast = names.map((name, i) => {
  const p = document.createElement('button'),
    s = document.createElement('button');
  p.className = 'person';
  p.style.left = [12, 30, 50, 70, 89][i] + '%';
  p.innerHTML =
    '<i class="arrow">' +
    icon('arrow') +
    '</i><span class="shadow"></span><canvas width="192" height="216"></canvas><span class="label">' +
    name +
    '</span>';
  s.innerHTML = '<canvas width="96" height="108"></canvas>';
  s.title = name + ' (' + (i + 1) + ')';
  s.setAttribute('aria-label', name);
  $('#roster').append(p);
  $('#switcher').append(s);
  p.onclick = s.onclick = () => pick(i);
  p.ondblclick = start;
  return { p, s, canvas: p.querySelector('canvas') };
});
function showCast() {
  if (ready) return;
  ready = true;
  cast.forEach(({ p, s }, i) => [p, s].forEach((el) => drawActor(el.querySelector('canvas'), i)));
}
loaded.then(null, () => {});
function pick(i, silent = false) {
  selected = (i + 5) % 5;
  if (!silent) tone([523, 587, 659, 784, 880][selected]);
  cast.forEach(({ p, s, canvas }, j) => {
    for (const btn of [p, s]) {
      btn.classList.toggle('selected', selected === j);
      btn.setAttribute('aria-pressed', selected === j);
    }
    if (ready) drawActor(canvas, j);
  });
  $('#play').textContent = 'Play as ' + names[selected];
  if (town) town.change(selected);
}
pick(0, true);
async function start() {
  if (playing || launching) return;
  launching = true;
  tone(659);
  tone(988, 0.1);
  $('#play').textContent = 'Loading…';
  let artLoaded = false;
  try {
    await Promise.all([loaded, ...images.map((img) => img.decode()), ...Object.values(cityImages).map(img => img.decode())]);
    artLoaded = true;
    town ??= createTown({ drawActor, keys, collect, images, cityImages, tone });
    playing = true;
    $('#select').hidden = true;
    $('#town').hidden = false;
    town.resize();
    town.change(selected);
    keys.clear();
    document.activeElement.blur();
  } catch (e) {
    console.error(e);
    modal.innerHTML =
      '<h2>Town could not load</h2><p>' +
      (artLoaded
        ? 'Open the game in a browser with WebGL enabled and reload.'
        : 'Some pictures did not load. Go back and press Play to try again.') +
      '</p><button class="primary">Back</button>';
    modal.querySelector('button').onclick = () => modal.close();
    modal.showModal();
  } finally {
    launching = false;
    $('#play').textContent = 'Play as ' + names[selected];
  }
}
function leave() {
  playing = false;
  keys.clear();
  $('#select').hidden = false;
  $('#town').hidden = true;
  pick(selected, true);
}
let storage;
try { storage = localStorage; } catch {}
const progress = createProgress(storage);
let score = progress.total, currentRun, celebration = false;
const post = createPost({ $, tone, progress, drawActor, ready: () => ready, icon });
function updateTotal() {
  score = progress.total;
  const hud = $('#score');
  hud.disabled = false;
  hud.classList.remove('raw');
  hud.setAttribute('aria-label', score.toLocaleString('en-US') + ' presents. Open World Post');
  $('#score span').textContent = score < 10000 ? score :
    new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 3, roundingMode: 'floor' }).format(score);
  $('#shopShortcut').classList.toggle('affordable', post.canBuy());
}
updateTotal();
function begin(id) {
  currentRun = progress.start(id);
  $('#score').classList.add('raw');
  $('#score span').textContent = '0';
  return currentRun.gear;
}
function showPayout() {
  const { id, factor, gear, paid } = currentRun;
  const panel = $('#' + id + 'Result');
  let payout = panel.querySelector('.payout');
  if (!payout) {
    payout = document.createElement('div');
    payout.className = 'payout';
    panel.querySelector('.primary').before(payout);
  }
  payout.textContent = '×' + factor.toLocaleString('en-US') + '  •  +' + paid.toLocaleString('en-US') +
    (paid === 1 ? ' present' : ' presents') + (gear ? '  •  Gear on' : '');
  const earned = progress.stars() - currentRun.starsAtStart;
  const next = progress.offer();
  const hints = [];
  if (earned) hints.push('★ ' + earned + (earned === 1 ? ' new star' : ' new stars'));
  if (score === WORLD_GOAL) hints.push('Every child has a gift!');
  else if (next && progress.balance() >= next.price) {
    hints.push(progress.stars() < next.required ? 'Need ' + next.required + ' stars to double' :
      '×' + (factor * 2).toLocaleString('en-US') + ' ready at the Gift Shop');
  }
  if (hints.length) {
    const note = document.createElement('span');
    note.textContent = hints.join('  •  ');
    payout.append(note);
  }
}
function collect(runScore, amount = 1, chime = true) {
  if (currentRun) currentRun.raw = runScore;
  progress.earn(amount, currentRun);
  if (score < WORLD_GOAL && progress.total === WORLD_GOAL) celebration = true;
  score = progress.total;
  if (currentRun) $('#score span').textContent = runScore;
  else updateTotal();
  if (chime && amount === 1) {
    tone(784);
    tone(988, 0.085);
    tone(1318, 0.17);
  }
  if (!currentRun) $('#score i').animate([{ scale: '1.34' }, { scale: '1' }], { duration: 350 });
}
function openPost(page) {
  if (minigame || launching) return;
  keys.clear();
  town?.release();
  if (modal.open) modal.close();
  progress.refresh();
  updateTotal();
  post.open(page);
}
$('#post').onclose = updateTotal;
$('#postShortcut').onclick = $('#postDoor').onclick = $('#score').onclick = () => openPost('world');
$('#shopShortcut').onclick = $('#shopDoor').onclick = () => openPost('shop');
function showMap() {
  keys.clear();
  modal.innerHTML =
    '<h2>Palm Springs</h2><canvas width="660" height="480"></canvas><p>' +
    town.found +
    ' / ' +
    town.total +
    ' presents found</p><div class="playChoices"><button class="primary">Back to town</button>' +
    '<button class="primary wrapButton">Red’s Wrap Rush</button>' +
    '<button class="primary skiButton">Kasie’s Ski Game</button>' +
    '<button class="primary golfButton">Harrison’s Golf</button>' +
    '<button class="primary chopButton">Kallie’s Chop Chop</button>' +
    '<button class="primary fireButton">Steve’s Fire Game</button></div>' +
    '<div class="mapLinks"><button>Gift Shop</button><button>World Post</button></div>';
  $('.mapLinks button').onclick = () => openPost('shop');
  $('.mapLinks button:last-child').onclick = () => openPost('world');
  modal.querySelector('button').onclick = () => modal.close();
  modal.querySelector('.wrapButton').hidden = !wrap;
  modal.querySelector('.wrapButton').onclick = () => {
    modal.close();
    openWrap();
  };
  modal.querySelector('.skiButton').onclick = () => {
    modal.close();
    openSki();
  };
  modal.querySelector('.fireButton').hidden = !fire;
  modal.querySelector('.golfButton').hidden = !golf;
  modal.querySelector('.golfButton').onclick = () => {
    modal.close();
    openGolf();
  };
  modal.querySelector('.chopButton').hidden = !chop;
  modal.querySelector('.chopButton').onclick = () => {
    modal.close();
    openChop();
  };
  modal.querySelector('.fireButton').onclick = () => {
    modal.close();
    openFire();
  };
  town.map(modal.querySelector('canvas'));
  modal.showModal();
}
$('#play').onclick = start;
$('#back').onclick = leave;
$('#mapButton').onclick = showMap;
$('#driveButton').onclick = () => town?.toggleCar();
$('#honkButton').onclick = () => town?.honk();
let minigame;
function exitGame() {
  minigame = null;
  $('#town').hidden = !playing;
  $('#select').hidden = playing;
  currentRun = null;
  updateTotal();
  if (playing) town.resize();
  keys.clear();
  document.activeElement.blur();
}
const shared = { $, tone, collect, begin, showPayout, props: images[0], exit: exitGame };
const ski = createSkiGame(shared);
const golf = typeof createGolfGame === 'function' ? createGolfGame({ ...shared, drawActor, loaded }) : null;
$('#golfChoice').hidden = !golf;
// A missing optional minigame must not block the town or another game.
const fire = typeof createFireGame === 'function' ? createFireGame(shared) : null;
const wrap = typeof createWrapGame === 'function'
  ? createWrapGame({ ...shared, drawActor, loaded, buildings: images[1] }) : null;
const chop = typeof createChopGame === 'function'
  ? createChopGame({ ...shared, loaded, buildings: images[1] }) : null;
$('#chopChoice').hidden = !chop;
$('#wrapChoice').hidden = !wrap;
$('#fireChoice').hidden = !fire;
function openGame(game) {
  if (!game || launching || minigame) return;
  progress.refresh();
  updateTotal();
  minigame = game;
  $('#score').disabled = true;
  keys.clear();
  town?.release();
  $('#town').hidden = $('#select').hidden = true;
  game.open(playing);
}
const openSki = () => openGame(ski);
const openFire = () => openGame(fire);
const openWrap = () => openGame(wrap);
const openGolf = () => openGame(golf);
const openChop = () => openGame(chop);
$('#chopChoice').onclick = $('#lumberMill').onclick = openChop;
if (new URLSearchParams(location.search).has('chop')) openChop();
$('#golfChoice').onclick = $('#golfClub').onclick = openGolf;
if (new URLSearchParams(location.search).has('golf')) openGolf();
$('#wrapChoice').onclick = $('#workshop').onclick = openWrap;
if (new URLSearchParams(location.search).has('wrap')) openWrap();
$('#skiChoice').onclick = $('#skiLodge').onclick = openSki;
$('#fireChoice').onclick = $('#fireHouse').onclick = openFire;
if (new URLSearchParams(location.search).has('ski')) openSki();
if (new URLSearchParams(location.search).has('fire')) openFire();
// Drop focus after a mouse or touch click, before the map dialog can remember it,
// so Enter reaches the storefront. Keyboard clicks have detail 0 and keep focus.
document.addEventListener(
  'click',
  (e) => {
    if (e.detail) e.target.closest('#town button, #hud button')?.blur();
  },
  true,
);
onkeydown = (e) => {
  const key = e.key.toLowerCase();
  if ($('#post').open) {
    if (key === 'm') $('#post').close();
    return;
  }
  if (modal.open) {
    if (key === 'm') modal.close();
    return;
  }
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  if (minigame) return minigame.keydown(e, key);
  if (key === ' ' && e.target.closest('button')) return;
  if (key.startsWith('arrow') || key === ' ') e.preventDefault();
  keys.add(key);
  if (e.repeat) return;
  if (/^[1-5]$/.test(key)) pick(+key - 1);
  if (!playing) {
    if (['a', 'arrowleft'].includes(key)) pick(selected - 1);
    if (['d', 'arrowright'].includes(key)) pick(selected + 1);
    if (
      key === ' ' ||
      (key === 'enter' && (!e.target.closest('button') || e.target.closest('.person')))
    ) {
      e.preventDefault();
      start();
    }
  } else {
    if (key === 'e') town.toggleCar();
    if (key === 'h' || key === ' ') town.honk();
    if (key === 'enter' && !e.target.closest('button') &&
      ![town.atLodge,town.atWorkshop,town.atLumberMill,town.atGolfClub,town.atFirehouse,town.atShop,town.atPost].some(Boolean)) town.toggleCar();
    if (key === 'escape') leave();
    if (key === 'm') showMap();
    if (key === 'enter' && !e.target.closest('button')) {
      if (!$('#shopDoor').hidden) openPost('shop');
      if (!$('#postDoor').hidden) openPost('world');
    }
    if (key === 'enter' && !$('#workshop').hidden && !e.target.closest('button')) openWrap();
    if (key === 'enter' && !$('#skiLodge').hidden && !e.target.closest('button')) openSki();
    if (key === 'enter' && !$('#lumberMill').hidden && !e.target.closest('button')) openChop();
    if (key === 'enter' && !$('#golfClub').hidden && !e.target.closest('button')) openGolf();
    if (key === 'enter' && !$('#fireHouse').hidden && !e.target.closest('button')) openFire();
  }
};
onkeyup = (e) => {
  const key = e.key.toLowerCase();
  keys.delete(key);
  minigame?.keyup(key);
};
onblur = () => {
  keys.clear();
  town?.release();
  minigame?.pause();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) minigame?.pause();
});
onresize = () => {
  if (minigame) return minigame.resize();
  town?.resize();
  if (playing && (modal.open || $('#post').open)) town.update(0, previous / 1000);
};
let previous = 0,
  lastFrame = -1,
  lastSelected = -1;
function tick(time) {
  const dt = Math.min(0.06, (time - previous) / 1000);
  previous = time;
  if (celebration && !minigame && !modal.open && !$('#post').open) {
    celebration = false;
    openPost('world');
    tone(784);
    tone(1175, .15);
  }
  if (minigame) {
    minigame.tick(dt);
  } else if (playing) {
    if (!modal.open && !$('#post').open) {
      town.update(dt, time / 1000);
      $('#shopDoor').hidden = !town.atShop;
      $('#postDoor').hidden = !town.atPost;
      $('#workshop').hidden = !wrap || !town.atWorkshop;
      $('#skiLodge').hidden = !town.atLodge;
      $('#lumberMill').hidden = !chop || !town.atLumberMill;
      $('#golfClub').hidden = !golf || !town.atGolfClub;
      $('#fireHouse').hidden = !fire || !town.atFirehouse;
    }
  } else if (ready) {
    const f = [1, 0, 1, 2, 1, 1, 1, 1][Math.floor(time / 160) % 8];
    if (lastFrame !== f || lastSelected !== selected) {
      drawActor(cast[selected].canvas, selected, 0, f);
      lastFrame = f;
      lastSelected = selected;
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
