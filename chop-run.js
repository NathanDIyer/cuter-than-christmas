'use strict';

// Times are in seconds. Every log reaches Kallie at its own beat, `at`, and
// is visible for `lead` seconds before it. The run ends on the first mistake.
function createChopRun(random = Math.random, emit = () => {}, gear = false) {
  const perfect = .09, tooSoon = .42, lock = .72;
  // Early logs forgive more. The window tightens as the pace picks up.
  const window = n => .17 + .1 * Math.exp(-n / 30);
  const opposite = { left: 'right', right: 'left', up: 'down', down: 'up' };
  const stages = { 10: 'Chop down!', 15: 'Let presents pass!', 20: 'Chop up!', 30: 'Two cuts!',
    45: 'Spinning logs!', 60: 'Watch the beaver!' };
  const state = {
    time: 0, score: 0, chopped: 0, perfects: 0, streak: 0, longest: 0,
    spare: gear, grace: 0, items: [], lost: '', swing: null,
  };
  let count = 0, beat = 1.9, sinceGift = 0;
  const choose = list => list[Math.floor(random() * list.length)];
  // The gap between logs keeps shrinking towards half a second.
  const pace = n => .5 + .75 * Math.exp(-n / 45);
  const leadTime = n => 1.15 + .75 * Math.exp(-n / 45);

  function slot(cut) {
    return cut === 'down' ? 'stump' : cut === 'up' ? 'top' : cut;
  }
  function plan() {
    const n = count, gap = pace(n), lead = leadTime(n);
    const item = { type: 'log', n, lead, good: window(n), cuts: [], step: 0, from: random() < .5 ? -1 : 1 };
    if (n === 15 && !sinceGift || (n > 15 && sinceGift > 5 && random() < .16)) {
      sinceGift = n === 15 ? 1 : 0;
      beat += Math.max(.65, gap);
      Object.assign(item, { type: 'gift', side: choose(['left', 'right', 'top']), at: beat });
      if (n === 15) item.stage = stages[15];
      state.items.push(item);
      beat += .12;
      return;
    }
    if (n >= 15) sinceGift++;
    const pool = ['left', 'right'];
    if (n >= 10) pool.push('down');
    if (n >= 20) pool.push('up');
    const cut = n === 10 ? 'down' : n === 20 ? 'up' : choose(pool);
    item.cuts.push(cut);
    // Until log 35, a log always arrives from the side it is cut towards.
    item.side = slot(n >= 35 && random() < .3 ? choose(pool) : cut);
    const roll = random();
    if (n === 30 || (n > 30 && roll < .17)) {
      item.cuts.push(choose(pool.filter(d => d !== cut)));
    } else if (n === 45 || (n > 45 && roll < .3)) item.spin = true;
    else if (n === 60 || (n > 60 && roll < .43)) item.beaver = true;
    item.gold = n > 0 && n % 25 === 0;
    if (n !== 15) item.stage = stages[n];
    // A log that changes its mind settles well after the previous beat.
    beat += item.spin || item.beaver ? Math.max(gap, lock + item.good + .08) : gap;
    item.at = beat;
    item.between = Math.max(.44, gap * .8);
    if (item.cuts.length > 1) beat += item.between;
    state.items.push(item);
    count++;
  }
  function fill() {
    while (beat < state.time + 3) plan();
  }
  fill();

  // The direction painted on the log right now.
  function shown(item) {
    const cut = item.cuts[item.step], left = item.at - state.time;
    if (item.step || left <= lock) return cut;
    if (item.beaver) return opposite[cut];
    if (item.spin) return ['up', 'right', 'down', 'left'][Math.floor(left / .16) % 4];
    return cut;
  }
  function award(points) {
    state.score += points;
    return points;
  }
  function fail(reason, item) {
    if (state.spare) {
      state.spare = false;
      state.grace = .35;
      state.streak = 0;
      state.items.shift();
      emit('save', item);
      return;
    }
    state.lost = reason;
    emit('lost', item);
  }
  function swing(cut) {
    if (state.lost) return;
    state.swing = { cut, time: state.time };
    const item = state.items[0], late = state.time - item.at;
    // Practice swings between logs are harmless.
    if (late < -tooSoon || state.grace > 0) return emit('whiff', item);
    if (item.type === 'gift') return fail('gift', item);
    if (cut !== item.cuts[item.step]) return fail('wrong', item);
    if (late < -item.good) return fail('early', item);
    const clean = Math.abs(late) <= perfect;
    let points = clean ? 3 : 1;
    if (clean) {
      state.perfects++;
      state.longest = Math.max(state.longest, ++state.streak);
    } else state.streak = 0;
    const combo = clean && state.streak % 5 === 0;
    if (combo) points += 5;
    award(points);
    const last = ++item.step === item.cuts.length;
    if (last) {
      state.items.shift();
      state.chopped++;
      if (item.gold) state.spare = true;
    }
    emit('chop', item, { cut, points, clean, combo, last });
    if (!last) item.at += item.between;
  }
  function advance(dt) {
    state.time += dt;
    state.grace = Math.max(0, state.grace - dt);
    for (const item of state.items) {
      if (item.stage && state.time >= item.at - item.lead) {
        emit('stage', item, item.stage);
        item.stage = '';
      }
    }
    const item = state.items[0];
    if (item.type === 'gift') {
      if (state.time > item.at + .1) {
        state.items.shift();
        emit('gift', item, { points: award(1) });
      }
    } else if (state.time > item.at + item.good) fail('late', item);
    fill();
  }
  function update(seconds) {
    while (seconds > 0 && !state.lost) {
      const dt = Math.min(seconds, 1 / 120);
      advance(dt);
      seconds -= dt;
    }
  }
  return { state, update, swing, shown, perfect, lock };
}
if (typeof module !== 'undefined') module.exports = createChopRun;
