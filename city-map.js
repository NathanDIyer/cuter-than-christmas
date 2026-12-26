'use strict';
// Streets, lots and driving rules for Palm Springs. No page code, so Node can test it.
// x runs east and z runs south. A distance of 1 is about half a character's height.
const createCity = () => {
  const bounds = { left: -80, right: 80, top: -66, bottom: 62 };
  const area = { left: -96, top: -80, w: 192, h: 158 };
  const SIDEWALK = 2.2;
  let seed = 2026;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // Each street passes through its points as a smooth curve. Shared points are junctions.
  const plans = [
    ['Palm Canyon Dr', 9, [[-62, -82], [-50, -66], [-36, -52], [-22, -38], [-16, -20], [-17, -2], [-16, 12],
      [-14, 30], [-4, 44], [18, 51.5], [50, 53], [82, 47], [98, 43]]],
    ['Indian Canyon Dr', 8, [[10, -82], [12, -66], [15, -46], [19, -28], [17, -8], [17, 12], [18, 36], [11, 49.6]]],
    ['Tahquitz Canyon Way', 9, [[-70, 9], [-44, 14], [-16, 12], [17, 12], [44, 8], [75, 5], [98, 2]]],
    ['Alejo Rd', 8, [[-22, -38], [-4, -42], [15, -46], [44, -50], [70, -42]]],
    ['Farrell Dr', 8, [[70, -42], [77, -22], [75, 5], [69, 32], [62, 51.8]]],
    ['Ramon Rd', 7.5, [[-13, 33], [2, 35], [18, 36], [42, 34], [69, 32]]],
    ['Las Palmas Rd', 7, [[-22, -38], [-44, -35], [-62, -18], [-70, 9], [-62, 34], [-38, 44], [-6, 42]]],
    ['Vista Ln', 7, [[-63.5, -16], [-44, -12], [-16.5, -10]]],
    ['Tram Way', 7, [[-44, -35], [-56, -44], [-68, -50]]],
    ['Movie Colony Cir', 7, Array.from({ length: 17 }, (_, i) => [
      46 + 8 * Math.cos((i * Math.PI) / 8), -20 + 8 * Math.sin((i * Math.PI) / 8)])],
    ['Tamarisk Rd', 7, [[18.5, -20], [28, -18.5], [38, -20]]],
    ['Tamarisk Rd', 7, [[54, -20], [66, -23], [77, -22]]],
    ['Via Miraleste', 7, [[44, -50], [48, -39], [46, -28]]],
    ['Via Miraleste', 7, [[46, -12], [43, -2], [44, 8]]],
    ['Smoke Tree Ln', 7, [[42, 34], [39, 44], [40, 53]]],
  ];
  function curve(points) {
    const dense = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b, c, d] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
      for (let n = 0; n < 40; n++) {
        const t = n / 40;
        dense.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
      }
    }
    dense.push(points.at(-1));
    return spaced(dense, 0.6);
  }
  // Even spacing, with the direction of travel at each sample.
  function spaced(points, gap) {
    const out = [];
    let left = 0;
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i], len = Math.hypot(bx - ax, bz - az);
      if (!len) continue;
      const tx = (bx - ax) / len, tz = (bz - az) / len;
      for (; left < len; left += gap) out.push({ x: ax + tx * left, z: az + tz * left, tx, tz });
      left -= len;
    }
    return out;
  }
  const roads = plans.map(([name, w, points]) => ({ name, w, half: w / 2, line: curve(points) }));
  const deadEnd = { x: -68, z: -50, r: 8 };

  // Distance to the nearest curb, negative on the asphalt and capped at 12.
  const CELL = 0.5, cols = area.w / CELL + 1, rows = area.h / CELL + 1;
  const curb = new Float32Array(cols * rows).fill(12);
  function stamp(x, z, half) {
    const reach = half + 12;
    const i0 = Math.max(0, Math.ceil((x - reach - area.left) / CELL)), i1 = Math.min(cols - 1, (x + reach - area.left) / CELL);
    const j0 = Math.max(0, Math.ceil((z - reach - area.top) / CELL)), j1 = Math.min(rows - 1, (z + reach - area.top) / CELL);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(area.left + i * CELL - x, area.top + j * CELL - z) - half, at = j * cols + i;
      if (d < curb[at]) curb[at] = d;
    }
  }
  for (const { line, half } of roads) line.forEach((p, i) => i % 2 || stamp(p.x, p.z, half));
  stamp(deadEnd.x, deadEnd.z, deadEnd.r);
  function toCurb(x, z) {
    const i = Math.round((x - area.left) / CELL), j = Math.round((z - area.top) / CELL);
    return i < 0 || j < 0 || i >= cols || j >= rows ? 12 : curb[j * cols + i];
  }
  function closest(line, x, z) {
    let best = 0, d = Infinity;
    line.forEach((p, i) => {
      const e = Math.hypot(p.x - x, p.z - z);
      if (e < d) [d, best] = [e, i];
    });
    return [best, d];
  }
  function streetAt(x, z) {
    let name = null, best = 1.5;
    for (const r of roads) {
      const d = closest(r.line, x, z)[1] - r.half;
      if (d < best) [best, name] = [d, r.name];
    }
    return name;
  }

  // The number is the building's picture. The door faces south, 4 units below the center.
  const sites = [
    { i: 0, x: -68, z: -62.6, name: 'Ski Lodge' },
    { i: 1, x: -2, z: -51.4, name: 'Lumber Mill' },
    { i: 2, x: 60, z: -3.4, name: 'Golf Club' },
    { i: 3, x: -28, z: 3.9, name: 'Workshop' },
    { i: 4, x: 30, z: 0.6, name: 'Firehouse' },
    { i: 5, x: -36, z: 35.6, name: 'Star Diner' },
    { i: 6, x: 0, z: 26.2, name: 'Gift Shop' },
    { i: 7, x: 30, z: 26.4, name: 'World Post' },
  ];

  // Upright pictures cover the ground behind them by about 1.47 times their height.
  const COVER = 1.47;
  const taken = [[-12.4, 12.4, -16, 9]];
  for (const s of sites) taken.push([s.x - 6.9, s.x + 6.9, s.z - 11.4, s.z + 7]);
  taken.push([49, 72, -17, -13.5]);
  const overlaps = ([a, b, c, d]) => taken.some(([e, f, g, h]) => a < f && b > e && c < h && d > g);
  function offRoad(x0, x1, z0, z1, min) {
    for (let x = x0; ; x = Math.min(x1, x + 1)) {
      for (let z = z0; ; z = Math.min(z1, z + 1)) {
        if (toCurb(x, z) < min) return false;
        if (z >= z1) break;
      }
      if (x >= x1) break;
    }
    return true;
  }
  const kinds = {
    butterfly: [10, 4.6], flat: [12, 4.3], zigzag: [11, 4.9], aframe: [8.4, 6.4], spanish: [11, 5.2],
    shops: [13, 5.4], hotel: [13, 9], theater: [11, 8], motel: [14, 5.6], bank: [12, 6], gas: [13, 5.6],
    store: [7, 5.2], cottage: [7.4, 4.4],
  };
  const lots = [], built = {};
  function build(kind, x, z) {
    const [w, h] = kinds[kind];
    const plot = [x - w / 2 - 0.35, x + w / 2 + 0.35, z - Math.max(5, h * 0.95), z + 1.2];
    if (plot[0] < -94 || plot[1] > 94 || z > 74 || z < -64) return;
    if (overlaps(plot)) return;
    if (!offRoad(x - w / 2, x + w / 2, z - 4.8, z + 0.6, SIDEWALK + 0.1)) return;
    if (!offRoad(x - w / 2, x + w / 2, z - h * COVER * 0.82, z, 0.2) || overlaps(plot)) return;
    taken.push(plot);
    const lot = { kind, x, z, w, h, style: lots.filter((l) => l.kind === kind).length };
    lots.push(lot);
    built[kind] = (built[kind] ?? 0) + 1;
    return lot;
  }
  const downtown = (x, z) => x > -36 && x < (z > 10 ? 64 : 36) && z > -37 && z < 50;
  const pick = (list) => list[Math.floor(random() * list.length)];
  const spots = [];
  for (let z = bounds.top + 4; z < 74; z += 0.6)
    for (let x = -90; x < 90; x += 0.9) {
      const gap = toCurb(x, z + 1);
      if (gap >= SIDEWALK && gap < 11.5) spots.push({ x: x + random(), z, order: gap + random() * 1.5 });
    }
  spots.sort((a, b) => a.order - b.order);
  // The row behind the plaza, with its doors facing the big tree.
  spots.some(({ x, z }) => downtown(x, z) && z < 0 && build('hotel', x, z));
  build('theater', -2.8, -17.5);
  build('store', 6.8, -17.5);
  build('hotel', 3.6, -27);
  // One of each landmark next, then shops downtown and homes farther out.
  for (const [kind, inTown] of [['shops', true], ['motel', false], ['bank', true], ['gas', false], ['gas', true]])
    spots.some(({ x, z }) => downtown(x, z) === inTown && build(kind, x, z));
  const homes = ['butterfly', 'flat', 'zigzag', 'aframe', 'spanish', 'cottage', 'motel'];
  const shops = ['shops', 'store', 'bank', 'gas', 'theater', 'motel'];
  const count = kind => built[kind] ?? 0;
  for (const { x, z, order } of spots) {
    if (order >= 5.5 && random() >= 0.6) continue;
    const choices = [...(downtown(x, z) ? shops : homes)].sort((a, b) => count(a) - count(b));
    choices.some(kind => count(kind) < 10 && build(kind, x, z));
  }
  const pools = [];
  for (const { x, z, order } of spots) {
    if (pools.length > 11) break;
    if (order < 4.5 || downtown(x, z) || Math.abs(x) > 76 || z > 58 || random() < 0.5) continue;
    const plot = [x - 3.8, x + 3.8, z - 2.6, z + 2.4];
    if (!offRoad(...plot, SIDEWALK + 0.4) || overlaps(plot)) continue;
    taken.push(plot);
    pools.push({ x, z, style: pools.length });
  }
  // Narrow buildings fill what is left.
  for (const { x, z } of spots)
    [...(downtown(x, z) ? shops : homes)].sort((a, b) => count(a) - count(b))
      .some(kind => count(kind) < 10 && build(kind, x, z));
  const openGround = (x, z, r = 0.8) => !overlaps([x - r, x + r, z - r, z + r]);

  // Traffic keeps right. A route is a list of streets with the points to drive between.
  const street = (name) => roads.find((r) => r.name === name);
  function route(...legs) {
    const points = [];
    for (const [name, from, to] of legs) {
      const { line, w } = street(name), a = closest(line, ...from)[0], b = closest(line, ...to)[0], dir = Math.sign(b - a);
      for (let i = a + dir * 7; (b - dir * 7 - i) * dir >= 0; i += dir * 3) {
        const p = line[i];
        points.push([p.x - p.tz * dir * w * 0.25, p.z + p.tx * dir * w * 0.25]);
      }
    }
    // Two rounds of corner cutting turn each junction into a gentle bend.
    let loop = points;
    for (let n = 0; n < 3; n++) loop = loop.flatMap((p, i) => {
      const q = loop[(i + 1) % loop.length];
      return [0.25, 0.75].map((t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    });
    return spaced([...loop, loop[0]], 0.5);
  }
  const PC = 'Palm Canyon Dr', IC = 'Indian Canyon Dr', TC = 'Tahquitz Canyon Way';
  const routes = [
    route([PC, [-16, 12], [-13, 33]], ['Ramon Rd', [-13, 33], [18, 36]], [IC, [18, 36], [17, 12]], [TC, [17, 12], [-16, 12]]),
    route([TC, [-16, 12], [-70, 9]], ['Las Palmas Rd', [-70, 9], [-22, -38]], [PC, [-22, -38], [-16, 12]]),
    route([IC, [17, 12], [15, -46]], ['Alejo Rd', [15, -46], [70, -42]], ['Farrell Dr', [70, -42], [75, 5]], [TC, [75, 5], [17, 12]]),
    route(['Ramon Rd', [18, 36], [69, 32]], ['Farrell Dr', [69, 32], [62, 51.8]], [PC, [62, 51.8], [11, 49.6]], [IC, [11, 49.6], [18, 36]]),
  ];

  // Cars wait in bays cut into the sidewalk, clear of the traffic lanes.
  const parking = [
    { x: 8.4, z: 6.1, angle: 0, model: 'roadster', paint: '#c92a35', original: true },
    { x: -60.4, z: -57.4, angle: 2.6, model: 'cruiser', paint: '#3a7fd0' },
    { x: 50.6, z: 2.2, angle: -0.1, model: 'cruiser', paint: '#f07f9c' },
    { x: -26, z: 39.2, angle: 0, model: 'roadster', paint: '#2c8a5c' },
    { x: 8.6, z: -49.6, angle: -0.1, model: 'roadster', paint: '#e8a52c' },
    { x: 21.5, z: 30.4, angle: 0, model: 'cruiser', paint: '#27aba6', original: true },
  ];
  for (const p of parking) taken.push([p.x - 4, p.x + 4, p.z - 2, p.z + 2]);

  return { kinds, bounds, area, SIDEWALK, roads, deadEnd, sites, lots, pools, routes, parking, taken,
    toCurb, streetAt, closest, openGround };
};

const DRIVE = { top: 20, sand: 11, gain: 15, brake: 13, axle: 1.65, reach: 1.42 };
const turnBetween = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// Hold the way you want to go: the car swings around and follows.
// free(x, z, angle) reports whether the whole car fits. Returns the speed of a bump, or 0.
function driveCarStep(car, u, v, dt, free, onRoad) {
  const push = Math.min(1, Math.hypot(u, v));
  let stuck = false;
  if (push > 0.05) {
    const off = turnBetween(car.angle, Math.atan2(v, u));
    const most = (2.3 + 1.3 * Math.min(1, car.speed / 9)) * dt;
    const angle = car.angle + Math.max(-most, Math.min(most, off));
    if (free(car.x, car.z, angle)) car.angle = angle;
    else {
      stuck = true;
      for (let i = 0; i < 8 && stuck; i++) {
        const x = car.x + 0.2 * Math.cos(i * Math.PI / 4), z = car.z + 0.2 * Math.sin(i * Math.PI / 4);
        if (free(x, z, angle)) {
          Object.assign(car, { x, z, angle });
          stuck = false;
        }
      }
      // No room to swing around, so back out first.
      if (stuck && Math.abs(off) > 1.2) {
        car.speed = 0;
        const x = car.x - Math.cos(car.angle) * 4 * dt, z = car.z - Math.sin(car.angle) * 4 * dt;
        if (free(x, z, car.angle)) Object.assign(car, { x, z });
        return 0;
      }
    }
    const goal = (onRoad ? DRIVE.top : DRIVE.sand) * push * (Math.cos(off) > 0.2 ? 1 : 0.3);
    const change = (car.speed < goal ? DRIVE.gain : DRIVE.brake * 1.6) * dt;
    car.speed += Math.max(-change, Math.min(change, goal - car.speed));
  } else car.speed = Math.max(0, car.speed - DRIVE.brake * dt);
  const dx = Math.cos(car.angle) * car.speed * dt, dz = Math.sin(car.angle) * car.speed * dt;
  if (free(car.x + dx, car.z + dz, car.angle)) {
    car.x += dx;
    car.z += dz;
    return 0;
  }
  const hit = car.speed;
  if (Math.abs(dx) > Math.abs(dz) * 0.4 && free(car.x + dx, car.z, car.angle)) car.x += dx;
  else if (Math.abs(dz) > Math.abs(dx) * 0.4 && free(car.x, car.z + dz, car.angle)) car.z += dz;
  else {
    car.speed = 0;
    return hit;
  }
  car.speed *= Math.max(0, 1 - 2.5 * dt);
  return 0;
}
// Remember a short, already-clear approach so tight corners always have a way back out.
function driveCar(car,u,v,dt,free,onRoad) {
  const push=Math.hypot(u,v)>.05;
  car.trail ??= [{x:car.x,z:car.z,angle:car.angle}];
  if(!push) {car.recover=0;car.blocked=0;return driveCarStep(car,u,v,dt,free,onRoad);}
  if(car.recover>0 && car.trail.length) {
    const p=car.trail.pop();
    if(free(p.x,p.z,p.angle)) {Object.assign(car,p);car.speed=0;car.recover--;}
    else car.recover=0;
    car.check={x:car.x,z:car.z};car.blocked=0;return 0;
  }
  const bump=driveCarStep(car,u,v,dt,free,onRoad);
  const last=car.trail.at(-1);
  if(!last || Math.hypot(last.x-car.x,last.z-car.z)>.5) {
    car.trail.push({x:car.x,z:car.z,angle:car.angle});if(car.trail.length>120)car.trail.shift();
  }
  car.check ??= {x:car.x,z:car.z};car.blocked=(car.blocked||0)+dt;
  if(Math.hypot(car.x-car.check.x,car.z-car.check.z)>1) {car.check={x:car.x,z:car.z};car.blocked=0;}
  else if(car.blocked>1.2) {car.recover=Math.min(7,car.trail.length);car.blocked=0;}
  return bump;
}
function carsOverlap(a,b,padding=0) {
  return [-1,1].some(i=>[-1,1].some(j=>Math.hypot(
    a.x+i*DRIVE.axle*Math.cos(a.angle)-b.x-j*DRIVE.axle*Math.cos(b.angle),
    a.z+i*DRIVE.axle*Math.sin(a.angle)-b.z-j*DRIVE.axle*Math.sin(b.angle))<DRIVE.reach*2+padding));
}
function advanceTraffic(cars,player,selected,dt,city,carClear) {
  const drivers=[0,1,2,3,4].filter(i=>i!==selected);
  cars.filter(c=>c.route).forEach((c,i)=> {
    c.driver=drivers[i];const line=c.route;
    const [nearest]=city.closest(line,c.x,c.z);c.progress=nearest;
    const target=line[(nearest+12)%line.length];
    let u=target.x-c.x,v=target.z-c.z;
    const playerAhead=(player.x-c.x)*Math.cos(c.angle)+(player.z-c.z)*Math.sin(c.angle);
    if(Math.hypot(player.x-c.x,player.z-c.z)<6 && playerAhead>-2) {c.speed=0;return;}
    const obstacle=cars.find(o=>o!==c && Math.hypot(o.x-c.x,o.z-c.z)<12 &&
      (o.x-c.x)*Math.cos(c.angle)+(o.z-c.z)*Math.sin(c.angle)>-2);
    if(obstacle && !obstacle.route && !c.detour) {
      const [at]=city.closest(line,obstacle.x,obstacle.z);
      for(const offset of [3.5,4,4.5,-3.5,-4]) {
        const waypoints=[-16,0,18,30].map((n,i)=> {
          const p=line[(at+n+line.length)%line.length],shift=i===3?0:offset;
          return {x:p.x+p.tz*shift,z:p.z-p.tx*shift,angle:Math.atan2(p.tz,p.tx)};
        });
        if(waypoints.every(p=>carClear(p.x,p.z,p.angle) && city.toCurb(p.x,p.z)<0 &&
          cars.every(o=>o===c || o.route || !carsOverlap(p,o,.1)))) {c.detour=waypoints;break;}
      }
    }
    if(c.detour?.length) {
      while(c.detour.length && Math.hypot(c.x-c.detour[0].x,c.z-c.detour[0].z)<1.8)c.detour.shift();
      if(c.detour.length) {u=c.detour[0].x-c.x;v=c.detour[0].z-c.z;}
      else c.detour=null;
    } else if(obstacle) {
      // The opposing lane is a passing lane only when its full footprint is clear.
      const nx=Math.sin(c.angle),nz=-Math.cos(c.angle);
      const ahead={x:c.x+Math.cos(c.angle)*4+nx*3.6,z:c.z+Math.sin(c.angle)*4+nz*3.6,angle:c.angle};
      if(carClear(ahead.x,ahead.z,ahead.angle) && city.toCurb(ahead.x,ahead.z)<0 &&
        cars.every(o=>o===c || !carsOverlap(ahead,o,.15))) {u=ahead.x-c.x;v=ahead.z-c.z;}
      else if(obstacle.route && c.id>obstacle.id) {
        // Back away before retrying, breaking symmetric stand-offs at junctions.
        c.yielding=(c.yielding||0)+dt;
        if(c.yielding>.8) {u=-Math.cos(c.angle)*3;v=-Math.sin(c.angle)*3;}
        else {c.speed=0;return;}
      } else if(!obstacle.route) {
        // Keep steering toward the clear side while stopped; the car can pivot out.
        u=nx*5;v=nz*5;
      }
    } else c.yielding=0;
    driveCar(c,u*.18,v*.18,dt,(x,z,angle)=>carClear(x,z,angle) && city.toCurb(x,z)<0 &&
      cars.every(o=>o===c || !carsOverlap({x,z,angle},o)),true);
    c.speed=Math.min(c.speed,7);
  });
}
function createCityWorld(city = createCity()) {
  const walls = city.sites.map(s => ({ x: s.x, z: s.z - .45, w: (s.i === 5 ? 10 : 9.2) * .405, d: 2.7 }));
  walls.push(...city.lots.map(l => ({ x: l.x, z: l.z - 2.1, w: l.w * .46, d: 2.4 })));
  walls.push({ x: 0, z: -5, w: 2.3, d: 1.55 }, { x: 46, z: -20, w: 1.9, d: 1.9 });
  const clear = (x, z, r = .38) => x >= city.bounds.left + r && x <= city.bounds.right - r &&
    z >= city.bounds.top + r && z <= city.bounds.bottom - r &&
    !walls.some(b => Math.abs(x - b.x) < b.w + r && Math.abs(z - b.z) < b.d + r);
  const carClear = (x, z, angle) => [-1, 1].every(dir => clear(
    x + dir * DRIVE.axle * Math.cos(angle), z + dir * DRIVE.axle * Math.sin(angle), DRIVE.reach));
  const presents = [[-3, 2.7], [2.45, 3.5], ...city.sites.map(s => [s.x, s.z + 4])];
  for (const r of city.roads) {
    const p = r.line[Math.floor(r.line.length * .52)];
    if (clear(p.x, p.z) && presents.length < 24) presents.push([p.x, p.z]);
  }
  return { city, walls, clear, carClear, presents };
}
if (typeof module !== 'undefined') module.exports = { createCity, createCityWorld, driveCar, DRIVE, turnBetween, carsOverlap, advanceTraffic };
