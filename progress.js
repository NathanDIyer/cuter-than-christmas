'use strict';

// A delivery earns a shop credit. Buying gear spends the credit only.
const WORLD_GOAL = 2400000000;
const bankKey = 'cuter.presents';
const progressKey = 'cuter.progress';
const activities = [
  { id: 'wrap', name: 'Wrap Rush', gear: 'Start with a shield', price: 120, stars: [20, 60, 125], legacy: 'red.bestWrap' },
  { id: 'ski', name: 'Ski Game', gear: 'Catch gifts 40% farther away', price: 180, stars: [25, 75, 160], legacy: 'kasie.bestGifts' },
  { id: 'golf', name: 'Island Golf', gear: 'Land on 15% wider greens', price: 240, stars: [20, 40, 65], legacy: 'harrison.bestGlider' },
  { id: 'chop', name: 'Chop Chop', gear: 'Start with one free miss', price: 300, stars: [20, 60, 130], legacy: 'kallie.bestChop' },
  { id: 'fire', name: 'Rooftop Rescue', gear: 'Carry a fourth heart', price: 360, stars: [10, 24, 38] },
];
// Price in raw points at the current multiplier. Early levels come quickly.
// The final level leaves a last stretch of roughly 3,300 raw points.
const doublingCosts = [40, 180, 500, 1000, 1600, 2200, 2700, 3100, 3500,
  3800, 4100, 4400, 4700, 5000, 5300, 5600, 5900, 6200];
const starsNeeded = [0, 0, 0, 1, 1, 1, 3, 3, 3, 5, 5, 5, 7, 7, 7, 9, 9, 10];

function createProgress(storage, random = Math.random) {
  const read = key => {
    try { return storage.getItem(key); } catch { return null; }
  };
  const integer = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
  let total = 0, level = 0, classic = false, route = 1 + Math.floor(random() * 2147483645);
  const owned = new Set(), best = {}, clean = {};
  let saving = true;
  function refresh() {
    total = Math.min(WORLD_GOAL, Math.max(total, integer(Number(read(bankKey)))));
    let data;
    try { data = JSON.parse(read(progressKey)); } catch {}
    if (!data || typeof data !== 'object') return;
    const saved = integer(data.level);
    if (saved <= doublingCosts.length) level = Math.max(level, saved);
    if (integer(data.route) && data.route < 2147483647) route = data.route;
    classic = data.classic === true;
    for (const { id } of activities) {
      if (Array.isArray(data.owned) && data.owned.includes(id)) owned.add(id);
      clean[id] = Math.max(clean[id] || 0, integer(data.clean?.[id]));
      best[id] = Math.max(best[id] || 0, clean[id], integer(data.best?.[id]));
    }
  }
  refresh();
  for (const { id, legacy } of activities) {
    clean[id] ??= legacy ? integer(Number(read(legacy))) : 0;
    best[id] ??= clean[id];
  }
  function save() {
    try {
      storage.setItem(progressKey, JSON.stringify({ route, level, classic, owned: [...owned], best, clean }));
    } catch { saving = false; }
  }
  save();
  const multiplier = () => 2 ** level;
  const balance = () => total - doublingCosts.slice(0, level).reduce((sum, cost, i) => sum + cost * 2 ** i, 0)
    - activities.reduce((sum, a) => sum + (owned.has(a.id) ? a.price : 0), 0);
  const stars = () => activities.reduce((n, a) => n + a.stars.filter(t => best[a.id] >= t).length, 0);
  function offer() {
    if (level === doublingCosts.length) return null;
    return { price: doublingCosts[level] * multiplier(), required: starsNeeded[level] };
  }
  function buy(id) {
    if (saving) refresh();
    if (id === 'double') {
      const next = offer();
      if (!next || balance() < next.price || stars() < next.required) return false;
      level++;
    } else {
      const item = activities.find(a => a.id === id);
      if (!item || owned.has(id) || balance() < item.price) return false;
      owned.add(id);
    }
    save();
    return true;
  }
  function earn(amount, run) {
    if (saving) refresh();
    const payout = Math.min(WORLD_GOAL - total, amount * (run?.factor ?? multiplier()));
    total += payout;
    try { storage.setItem(bankKey, String(total)); } catch { saving = false; }
    if (run) {
      run.paid += payout;
      const { id, gear, raw } = run;
      if (raw > best[id] || (!gear && raw > clean[id])) {
        best[id] = Math.max(best[id], raw);
        if (!gear) clean[id] = raw;
        save();
      }
    }
    return payout;
  }
  return {
    buy, earn, offer, owned, clean, best, balance, multiplier, stars,
    refresh() { if (saving) refresh(); },
    toggle() { if (saving) refresh(); classic = !classic; save(); },
    start(id) { return { id, starsAtStart: stars(), factor: multiplier(), gear: !classic && owned.has(id), paid: 0, raw: 0 }; },
    get total() { return total; },
    get level() { return level; },
    get classic() { return classic; },
    get saving() { return saving; },
    get route() { return route; },
  };
}

// Recreate shipments from a single saved seed. Draw from the children still
// waiting, in growing batches, so a billion gifts need only a few thousand draws.
function deliveryRoute(cities, total, seed) {
  const stops = cities.map(([city, country, lon, lat, target]) => ({
    city, country, x: 360 + lon * 2, y: 176 - lat * 2, target, delivered: 0,
  }));
  let sent = 0, last = null, count = 0, untouched = WORLD_GOAL;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  while (sent < total) {
    // Half of all shipments prioritize a new area. Both draws are population weighted.
    const fresh = untouched > 0 && random() < .5;
    let pick = random() * (fresh ? untouched : WORLD_GOAL - sent);
    for (const stop of stops) {
      if (fresh && stop.delivered) continue;
      const waiting = stop.target - stop.delivered;
      if (pick >= waiting) { pick -= waiting; continue; }
      const batch = Math.min(waiting, total - sent, Math.max(1, Math.floor(sent / 80)));
      if (!stop.delivered) {
        count++;
        untouched -= stop.target;
      }
      stop.delivered += batch;
      sent += batch;
      last = stop;
      break;
    }
  }
  return { stops, last, count };
}
if (typeof module !== 'undefined') module.exports = { createProgress, activities, WORLD_GOAL, deliveryRoute };
