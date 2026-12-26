'use strict';

function createPost({ $, tone, progress: p, drawActor, ready, icon }) {
  const dialog = $('#post'), page = $('#postPage');
  const fmt = n => n.toLocaleString('en-US');
  const tabs = [...dialog.querySelectorAll('[data-page]')];
  const portrait = '<canvas width="96" height="108" aria-hidden="true"></canvas>';
  const gift = '<i>' + icon('gift') + '</i>';
  const stars = () => '<span class="gold">★ ' + p.stars() + ' / 15</span>';
  const canBuy = () => {
    const offer = p.offer();
    return (offer && p.balance() >= offer.price && p.stars() >= offer.required) ||
      activities.some(a => !p.owned.has(a.id) && p.balance() >= a.price);
  };

  function shop() {
    const next = p.offer(), balance = p.balance(), factor = p.multiplier();
    const locked = next && next.required > p.stars();
    function price(id, cost) {
      return '<button data-buy="' + id + '" ' + (balance < cost || (id === 'double' && locked) ? 'disabled' : '') +
        '>' + gift + fmt(cost) + '</button>';
    }
    page.innerHTML = `
      <div class="postHeading"><h2>Gift Shop</h2><div>${gift} ${fmt(balance)} to spend</div></div>
      <div class="purchase double">
        <div class="shopSign"></div>
        <div>Double presents <small>Level ${p.level} / ${doublingCosts.length}</small>
          <span>×${fmt(factor)}${next ? ' → ×' + fmt(factor * 2) : ' • Max level'} in every game and town</span>
        </div>
        ${next ? price('double', next.price) : '<strong>Maxed</strong>'}
      </div>
      <div class="shopHint">
        ${next ? '<progress max="' + next.price + '" value="' + Math.min(balance, next.price) + '"></progress>' : ''}
        <button id="toStars">${stars()} ${locked ? ' • Need ' + next.required + ' stars' : ' • Raw scores'} ›</button>
      </div>
      <div class="gearList">${activities.map(a => `
        <div class="purchase">${portrait}<div>${a.name}<span>${a.gear}</span></div>
          ${p.owned.has(a.id) ? '<strong>' + (p.classic ? 'Off' : 'Owned') + '</strong>' : price(a.id, a.price)}
        </div>`).join('')}</div>
      <div class="postNote">Each delivery earns one shop credit. Purchases last forever and keep your deliveries intact.</div>
      ${toggleButton()}`;
    $('#toStars').onclick = () => open('records');
    for (const button of page.querySelectorAll('[data-buy]')) {
      const id = button.dataset.buy;
      const title = id === 'double' ? 'Double presents' : activities.find(a => a.id === id).name;
      button.setAttribute('aria-label', 'Buy ' + title + ' for ' + button.textContent);
      button.onclick = () => {
        if (!p.buy(id)) return;
        tone(660);
        tone(988, .08);
        tone(1320, .16);
        repaint('shop', '[data-buy="' + id + '"]:enabled');
      };
    }
  }
  function toggleButton() {
    return p.owned.size ? `<button id="gearToggle" aria-pressed="${!p.classic}">Gear ${p.classic ? 'off • Equip upgrades' : 'on • Play without gear'}</button>` : '';
  }
  function records() {
    page.innerHTML = `
      <div class="postHeading"><h2>Raw scores</h2>${stars()}</div>
      <p>Reach these targets in a single run to unlock bigger multipliers.</p>
      <div class="recordRows">
        <div class="record"><span>Game</span><span>Best</span><span>No gear</span><span>Star targets</span></div>
        ${activities.map(a => `<div class="record">
          <div>${portrait}${a.name}</div><span>${fmt(p.best[a.id])}</span><span>${fmt(p.clean[a.id])}</span>
          <div>${a.stars.map(t => `<span class="${p.best[a.id] >= t ? 'won' : ''}">★<br>${t}</span>`).join('')}</div>
        </div>`).join('')}
      </div>
      <div class="postNote">Raw scores exclude the ×${fmt(p.multiplier())} payout. Best includes all runs. No gear compares runs without shop assists.</div>
      ${toggleButton()}`;
  }
  function world() {
    const total = p.total, complete = total === WORLD_GOAL;
    const { stops, last, count } = deliveryRoute(deliveryCities, total, p.route);
    page.innerHTML = `
      <div class="postHeading"><h2>${complete ? '★ Christmas delivered!' : 'World Post'}</h2>
        <div>${gift} ${fmt(total)} delivered</div>
      </div>
      <progress max="${WORLD_GOAL}" value="${total}" aria-label="Children reached"></progress>
      <div class="worldStats"><span>Goal • ${fmt(WORLD_GOAL)} kids</span>
        <span>${complete ? 'Every child has a gift!' : fmt(WORLD_GOAL - total) + ' to go'}</span></div>
      <div id="chart"><canvas id="globe" width="720" height="300" aria-label="World delivery routes from Palm Springs"></canvas><div id="pulse"></div><div id="airmail" aria-hidden="true">${gift}</div></div>
      <div class="legend"><span>★ Palm Springs</span><span>● Waiting</span><span>● Delivered to ${fmt(count)} of ${fmt(stops.length)} areas</span></div>
      <div id="stop"><button aria-label="Previous area">‹</button><div aria-live="polite"></div><button aria-label="Next area">›</button></div>
      <div class="postNote">One gift per child. Simulated routes use 2023 UNICEF child estimates and Natural Earth cities.</div>`;
    if (complete) {
      const heading = page.querySelector('.postHeading');
      heading.classList.add('complete');
      heading.insertAdjacentHTML('afterend', '<p class="victory">From Palm Springs to every corner of the world. Merry Christmas!</p>');
    }
    drawWorld(stops, last);
  }
  function drawWorld(stops, last) {
    const canvas = $('#globe'), ctx = canvas.getContext('2d');
    const land = new Path2D(landPath);
    const coast = ctx.createLinearGradient(0, 0, 0, 285);
    ['#ace2c8','#59b9ab','#37968e','#60b291','#3f9188'].forEach((c,i) => coast.addColorStop(i / 4,c));
    ctx.fillStyle = '#182444';
    ctx.fillRect(0, 0, 720, 300);
    for (let i = 0; i < 720; i += 4) {
      ctx.fillStyle = '#273859';
      for (let y = 56; y < 300; y += 60) ctx.fillRect(i,y,2,1);
      for (let x = 0; x < 720; x += 60) ctx.fillRect(x,i,1,2);
    }
    ctx.save();
    ctx.translate(0, 3);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#226778';
    ctx.stroke(land);
    ctx.restore();
    ctx.fillStyle = coast;
    ctx.fill(land,'evenodd');
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#91e0cb';
    ctx.stroke(land);
    ctx.save();
    ctx.clip(land, 'evenodd');
    // Tiny flecks break up broad expanses of solid land.
    let seed = 12;
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 6800; i++) {
      ctx.fillStyle = i % 2 ? '#d4ffc32a' : '#17416129';
      ctx.fillRect(Math.floor(rand()*720), Math.floor(rand()*300), 2 + Math.floor(rand()*4), 2);
    }
    ctx.restore();
    for (const { x, y, target } of stops) {
      const r = target > 4500000 ? 1.6 : target > 600000 ? 1.1 : .7;
      ctx.fillStyle = '#fff0a4';
      ctx.fillRect(x-r,y-r,2*r,2*r);
    }
    const base = ctx.getImageData(0,0,720,300);
    let selected = last;
    function focus(stop) {
      selected = stop;
      ctx.putImageData(base,0,0);
      const home = [127,108];
      const parcel = $('#airmail');
      for (const flight of parcel.getAnimations()) flight.cancel();
      if (stop && stop.delivered) {
        const midX = (home[0] + stop.x) / 2;
        const midY = Math.max(-16, Math.min(home[1], stop.y) - 94);
        ctx.strokeStyle = '#fff0b7';
        ctx.setLineDash([5,4]);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(...home);
        ctx.quadraticCurveTo(midX, midY, stop.x, stop.y);
        ctx.stroke();
        ctx.setLineDash([]);
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          const frames = Array.from({ length: 41 }, (_, i) => {
            const t = i / 40, u = 1 - t;
            const x = u * home[0] + t * stop.x;
            const y = u * u * home[1] + 2 * t * u * midY + t * t * stop.y;
            return { left: x / 7.2 + '%', top: y / 3 + '%', opacity: Math.min(1, u * 8, t * 8) };
          });
          parcel.animate(frames, { duration: 1750, easing: 'ease-in-out' });
        }
      }
      for (const s of stops) {
        if (!s.delivered) continue;
        const r = s.delivered >= 100000 ? 3 : 2.35;
        ctx.beginPath();
        ctx.arc(s.x,s.y,r,0,2*Math.PI);
        ctx.fillStyle = '#ff354e';
        ctx.fill();
        ctx.strokeStyle = '#931638';
        ctx.lineWidth = .85;
        ctx.stroke();
      }
      ctx.font = 'bold 20px sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#52223d';
      ctx.strokeText('★',home[0]-9,home[1]+7);
      ctx.fillStyle = '#ffdd59';
      ctx.fillText('★',home[0]-9,home[1]+7);
      const pulse = $('#pulse');
      pulse.hidden = !stop;
      if (stop) {
        pulse.style.left = stop.x / 7.2 + '%';
        pulse.style.top = stop.y / 3 + '%';
      }
      const label = $('#stop div');
      label.textContent = stop ? stop.city + ', ' + stop.country : 'The sleigh is ready in Palm Springs!';
      const detail = document.createElement('span');
      detail.textContent = stop ? fmt(stop.delivered) + ' / ' + fmt(stop.target) + ' gifts in this area'
        : 'Collect a present to light up the first stop.';
      label.append(detail);
    }
    // Each dot is inspectable, including areas waiting for their first gift.
    canvas.onclick = e => {
      const box = canvas.getBoundingClientRect();
      const x = (e.clientX - box.left) * 720 / box.width, y = (e.clientY - box.top) * 300 / box.height;
      const distance = s => Math.hypot(s.x-x,s.y-y);
      focus(stops.reduce((a,b) => distance(a) < distance(b) ? a : b));
    };
    const list = [...stops].sort((a,b) => b.delivered - a.delivered || a.city.localeCompare(b.city));
    [...page.querySelectorAll('#stop button')].forEach((button, i) => {
      button.onclick = () => {
        const index = selected ? list.indexOf(selected) : (i ? -1 : 0);
        focus(list[(index + list.length + (i ? 1 : -1)) % list.length]);
      };
    });
    focus(last);
  }
  function repaint(name, selector) {
    const scroll = dialog.scrollTop;
    open(name);
    dialog.scrollTop = scroll;
    ($(selector) || $('#toStars')).focus({ preventScroll: true });
  }
  function open(name) {
    for (const tab of tabs) tab.setAttribute('aria-pressed', tab.dataset.page === name);
    ({ shop, records, world })[name]();
    if (name !== 'world' && ready())
      page.querySelectorAll('canvas').forEach((c,i) => drawActor(c,i));
    if ($('#gearToggle')) $('#gearToggle').onclick = () => {
      p.toggle();
      repaint(name, '#gearToggle');
    };
    $('#savingNote').hidden = p.saving;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    dialog.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
  }
  for (const tab of tabs) tab.onclick = () => open(tab.dataset.page);
  $('#postClose').onclick = () => dialog.close();
  return { open, canBuy };
}
