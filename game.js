'use strict';
const $ = id => document.getElementById(id);
const canvas = $('game'), ctx = canvas.getContext('2d');
const themes = [
  { name: 'NEON HARBOR', sky: '#0d1734', glow: '#38dfed', road: '#334b70' },
  { name: 'SUNSET INDUSTRY', sky: '#301b38', glow: '#ffb276', road: '#654457' },
  { name: 'MIDNIGHT CORE', sky: '#171238', glow: '#b59cff', road: '#443f72' }
];
let W, H, scale, state = 'menu', paused = false, time = 0, last = 0;
let x = 0, target = 0, count = 12, distance = 0, stage = 0, score = 0, kills = 0;
let objects = [], bullets = [], particles = [], floats = [], shot = 0, shake = 0, flash = 0;
let weapon = 1, fireRate = 1, shield = 0, bossClock = 0, attack = null, toastTime = 0;
let best = 0, muted = false, audio;
const keys = new Set(), END = 155;
try { best = Number(localStorage.getItem('crowdrush-best')) || 0; } catch {}
$('best').textContent = best.toLocaleString();
function resize() {
  W = innerWidth; H = innerHeight; scale = Math.min(W * .46, 420);
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();
function project(px, z, height = 0) {
  const s = 1 / (1 + Math.max(-1.5, z) * .075);
  const center = state === 'menu' && W > 760 ? W * .70 : W / 2;
  return { x: center + px * scale * s, y: H * .24 + H * .59 * s - height * s, s };
}
function tone(freq, length = .08, type = 'sine', volume = .035) {
  if (muted || !audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, audio.currentTime);
  o.frequency.exponentialRampToValueAtTime(Math.max(45, freq * .45), audio.currentTime + length);
  g.gain.setValueAtTime(volume, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + length);
  o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + length);
}
function enableSound() {
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {}
}
function label(txt, px, py, size, color = '#fff') {
  ctx.fillStyle = color; ctx.font = `900 ${size}px "Arial", sans-serif`; ctx.textAlign = 'center'; ctx.fillText(txt, px, py);
}
function poly(points, color) {
  ctx.fillStyle = color; ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill();
}
function line(a, b, color, width = 2) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}
function box(px, z, width, depth, height, color, top = '#a9d9e5') {
  const a = project(px - width / 2, z), b = project(px + width / 2, z);
  const c = project(px + width / 2, z + depth), d = project(px - width / 2, z + depth);
  const aa = project(px - width / 2, z, height), bb = project(px + width / 2, z, height);
  const cc = project(px + width / 2, z + depth, height), dd = project(px - width / 2, z + depth, height);
  poly([a, b, bb, aa], color); poly([b, c, cc, bb], '#172440'); poly([aa, bb, cc, dd], top);
}
function burst(px, z, color, amount = 18) {
  for (let i = 0; i < amount; i++) particles.push({ x: px, z, y: 20, vx: (Math.random() - .5) * 1.5, vz: (Math.random() - .5) * 9, vy: 30 + Math.random() * 100, life: .5 + Math.random() * .4, color });
  if (particles.length > 400) particles.splice(0, particles.length - 400);
}
function announce(text) { $('toast').textContent = text; toastTime = 1.6; }
function floating(text, px, z, color = '#b6ff76') { floats.push({ text, x: px, z, life: 1, color }); }
function makeLevel() {
  objects = []; bullets = []; particles = []; floats = []; distance = 0; bossClock = 0; attack = null;
  for (let i = 0; i < 5; i++) {
    const z = 20 + i * 25;
    objects.push({ type: 'gate', z, left: i % 2 ? { n: 2, m: true } : { n: 15 + stage * 5 }, right: i % 2 ? { n: -18 - stage * 4 } : { n: 2, m: true } });
    const hp = (35 + i * 16) * (1 + stage * .65);
    objects.push({ type: 'enemy', z: z + 11, x: i % 2 ? -.5 : .5, hp, max: hp });
    if (i > 0) objects.push({ type: 'barrier', z: z + 17, x: i % 2 ? .5 : -.5 });
  }
  objects.push({ type: 'pickup', z: 53, x: -.5 });
  objects.push({ type: 'pickup', z: 103, x: .5 });
  const hp = 1300 * (1 + stage * .9);
  objects.push({ type: 'boss', z: END, x: 0, hp, max: hp });
  $('stage').textContent = `0${stage + 1} / 03 · ${themes[stage].name}`;
  $('bossHud').hidden = true; updateHud();
}
function start() {
  enableSound(); stage = 0; count = 12; weapon = 1; fireRate = 1; shield = 0; score = 0; kills = 0;
  x = target = 0; shot = 0; state = 'play'; paused = false; shake = flash = 0;
  document.body.classList.add('playing'); $('result').hidden = true; $('upgrade').hidden = true;
  $('pause').textContent = 'Ⅱ'; $('pausePanel').hidden = true; keys.clear(); makeLevel(); announce('STAGE 01 · NEON HARBOR');
}
function updateHud() {
  $('count').textContent = count; $('weapon').textContent = `LV.${weapon} ${weapon > 2 ? 'PLASMA' : weapon > 1 ? 'BLASTER' : 'RIFLE'}`;
  $('shield').textContent = shield ? `SHIELD ${shield}` : 'AUTO FIRE';
  $('progress').style.width = Math.min(100, distance / (END - 17) * 100) + '%';
  $('score').textContent = score.toLocaleString();
}
function finish(win) {
  state = 'end'; updateHud(); $('bossHud').hidden = true;
  const total = score + count * 25;
  if (total > best) { best = total; try { localStorage.setItem('crowdrush-best', best); } catch {} }
  $('best').textContent = best.toLocaleString(); $('result').hidden = false;
  $('resultLabel').textContent = win ? 'ALL SECTORS CLEARED' : 'SQUAD LOST';
  $('resultTitle').textContent = win ? '完全制覇！' : 'もう一度、突破しよう。';
  $('resultText').innerHTML = `<strong class="finalscore">${total.toLocaleString()}</strong><br>STAGE ${stage + 1} / 3 · 残り ${count}人 · 撃破 ${kills}体`;
  tone(win ? 900 : 140, .5, 'triangle');
}
function clearStage() {
  score += 1000 * (stage + 1); updateHud(); attack = null; $('bossHud').hidden = true;
  if (stage === 2) return finish(true);
  state = 'upgrade'; $('upgrade').hidden = false; $('clearStage').textContent = `SECTOR 0${stage + 1} CLEAR`;
  tone(1000, .4, 'triangle');
}
function chooseUpgrade(kind) {
  if (state !== 'upgrade') return;
  if (kind === 'power') weapon++;
  if (kind === 'speed') fireRate += .5;
  if (kind === 'squad') { count = Math.min(250, count + 35); shield += 25; }
  stage++; count = Math.max(15, count); state = 'play'; $('upgrade').hidden = true; makeLevel(); announce(themes[stage].name);
}
function damage(amount) {
  const absorbed = Math.min(shield, amount); shield -= absorbed; count = Math.max(0, count - (amount - absorbed));
  flash = .18; shake = 9; burst(x, 0, '#ff7189', 25); tone(85, .16, 'sawtooth');
  floating(`−${amount - absorbed}`, x, 0, '#ff8e9d'); if (!count) finish(false);
}
function pause() {
  if (state !== 'play') return;
  paused = !paused; $('pause').textContent = paused ? '▶' : 'Ⅱ'; $('pausePanel').hidden = !paused;
}
$('start').onclick = start; $('restart').onclick = start; $('pause').onclick = pause; $('resume').onclick = pause;
$('sound').onclick = () => { enableSound(); muted = !muted; $('sound').textContent = muted ? '音 OFF' : '音 ON'; $('sound').setAttribute('aria-pressed', String(!muted)); };
document.querySelectorAll('[data-upgrade]').forEach(el => el.onclick = () => chooseUpgrade(el.dataset.upgrade));
addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', ' ', 'a', 'd', 'A', 'D'].includes(e.key)) { e.preventDefault(); keys.add(e.key.toLowerCase()); if (e.key === ' ' && !e.repeat) pause(); }
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => { keys.clear(); if (state === 'play' && !paused) pause(); });
let dragging = false;
function move(e) { target = Math.max(-.78, Math.min(.78, (e.clientX - W / 2) / scale)); }
canvas.addEventListener('pointerdown', e => { dragging = true; canvas.setPointerCapture(e.pointerId); move(e); });
canvas.addEventListener('pointermove', e => { if (dragging) move(e); });
canvas.addEventListener('pointerup', () => dragging = false); canvas.addEventListener('pointercancel', () => dragging = false);
function update(dt) {
  if (paused) return;
  time += dt; shake = Math.max(0, shake - dt * 35); flash = Math.max(0, flash - dt);
  particles.forEach(p => { p.life -= dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.vy -= dt * 230; });
  particles = particles.filter(p => p.life > 0); floats.forEach(p => p.life -= dt); floats = floats.filter(p => p.life > 0);
  if (toastTime > 0) { toastTime -= dt; if (toastTime <= 0) $('toast').textContent = ''; }
  if (state !== 'play') return;
  if (keys.has('arrowleft') || keys.has('a')) target -= dt * 1.7;
  if (keys.has('arrowright') || keys.has('d')) target += dt * 1.7;
  target = Math.max(-.78, Math.min(.78, target)); x += (target - x) * Math.min(1, dt * 12);
  const boss = objects.find(o => o.type === 'boss');
  const speed = boss.z <= 17 ? 0 : 5.5 + stage * .5;
  distance += speed * dt;
  for (const o of objects) {
    o.z -= speed * dt;
    if (o.done) continue;
    if (o.type === 'gate' && o.z < .65) {
      o.done = true; const g = x < 0 ? o.left : o.right, before = count;
      count = Math.max(0, Math.min(250, g.m ? count * g.n : count + g.n));
      floating(`${count >= before ? '+' : ''}${count - before}`, x, 0); announce(`${g.m ? '×' : g.n > 0 ? '+' : ''}${g.n} · ${count}人`);
      burst(x, 0, '#a9ff65', 30); tone(650, .15, 'sine'); score += 50;
      if (!count) { finish(false); return; }
    }
    if ((o.type === 'barrier' || o.type === 'pickup') && o.z < .6) {
      o.done = true;
      if (Math.abs(x - o.x) < .38) {
        if (o.type === 'pickup') { weapon++; floating('POWER UP!', x, 0, '#ffda71'); announce(`武器レベル ${weapon}`); burst(x, 0, '#ffda71'); tone(1200, .2); }
        else { damage(18 + stage * 7); if (state !== 'play') return; }
      }
    }
    if (o.type === 'enemy' && o.hp > 0 && o.z < .8) {
      o.done = true;
      if (Math.abs(x - o.x) < .4) { damage(Math.ceil(o.hp / 4)); if (state !== 'play') return; }
    }
  }
  if (boss.z <= 17 && boss.hp > 0) {
    $('bossHud').hidden = false; $('bossHealth').style.width = Math.max(0, boss.hp / boss.max * 100) + '%';
    boss.x = Math.sin(time * .7) * .4; bossClock += dt;
    if (!attack && bossClock > 2.2) { attack = { x: x < 0 ? -.5 : .5, timer: 1.25 }; bossClock = 0; announce('赤いエリアを避けろ！'); }
    if (attack) { attack.timer -= dt; if (attack.timer <= 0) { burst(attack.x, 0, '#ff526f', 45); if (Math.abs(x - attack.x) < .48) damage(22 + stage * 8); attack = null; if (state !== 'play') return; } }
  }
  shot -= dt;
  if (shot <= 0) {
    shot = .23 / fireRate;
    const enemy = objects.filter(o => !o.done && (o.type === 'enemy' || o.type === 'boss') && o.hp > 0 && o.z > 0 && o.z < 32).sort((a, b) => a.z - b.z)[0];
    if (enemy) {
      const volleys = Math.min(7, Math.ceil(count / 15));
      for (let i = 0; i < volleys; i++) bullets.push({ x: x + (i - (volleys - 1) / 2) * .055, z: 1, enemy, damage: (count * .13 + 2) * (1 + (weapon - 1) * .45) / volleys });
      tone(180 + weapon * 60, .035, 'square', .012);
    }
  }
  for (const b of bullets) {
    b.z += dt * 55; b.x += (b.enemy.x - b.x) * Math.min(1, dt * 7);
    if (b.z >= b.enemy.z) {
      b.dead = true;
      if (b.enemy.hp > 0 && !b.enemy.done) {
        b.enemy.hp -= b.damage; b.enemy.hit = .08; burst(b.enemy.x, b.enemy.z, '#ffdc8d', 2);
        if (b.enemy.hp <= 0) {
          kills++; score += b.enemy.type === 'boss' ? 1000 : 150;
          burst(b.enemy.x, b.enemy.z, '#ff7f93', 40); tone(100, .2, 'sawtooth'); shake = 4;
          if (b.enemy.type === 'boss') { clearStage(); return; }
        }
      }
    }
  }
  objects.forEach(o => o.hit = Math.max(0, (o.hit || 0) - dt)); bullets = bullets.filter(b => !b.dead && b.z < 80); updateHud();
}
function runner(px, z, size, color, phase, gun = false, hit = false) {
  const p = project(px, z), s = p.s * size, bob = Math.sin(phase * 2) * 1.4 * s;
  ctx.fillStyle = '#06132666'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, 13 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
  const cy = p.y + bob, walk = Math.sin(phase) * 5 * s;
  ctx.lineCap = 'round';
  function limb(ax, ay, bx, by, tint, width) { line({ x: p.x + ax * s, y: cy + ay * s }, { x: p.x + bx * s, y: cy + by * s }, tint, width * s); }
  limb(0, -18, -7, walk / s, '#167dba', 6); limb(1, -18, 7, -walk / s, color, 6);
  limb(0, -31, 0, -16, hit ? '#fff' : color, 11);
  limb(-3, -29, -10, -19, color, 5); limb(4, -29, 11, -24, color, 5);
  const g = ctx.createRadialGradient(p.x - 3 * s, cy - 41 * s, 0, p.x, cy - 38 * s, 9 * s);
  g.addColorStop(0, '#e7ffff'); g.addColorStop(.35, hit ? '#fff' : color); g.addColorStop(1, gun ? '#1978ac' : '#a8315f');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, cy - 40 * s, 8 * s, 0, Math.PI * 2); ctx.fill();
  limb(-4, -39, 4, -39, '#132e4e', 3);
  if (gun) { limb(10, -23, 10, -38, '#14243b', 5); limb(10, -38, 10, -42, '#8ceeff', 3); if (shot > .23 / fireRate - .05 && state === 'play') { ctx.fillStyle = '#fff0a0'; ctx.beginPath(); ctx.arc(p.x + 10 * s, cy - 45 * s, 4 * s, 0, 7); ctx.fill(); } }
}
function scenery() {
  const theme = themes[stage], bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, theme.sky); bg.addColorStop(.55, '#294b68'); bg.addColorStop(1, '#142b47'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const sun = ctx.createRadialGradient(W * .7, H * .25, 5, W * .7, H * .25, H * .35);
  sun.addColorStop(0, theme.glow + '40'); sun.addColorStop(1, theme.glow + '00'); ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = theme.glow + '60'; ctx.beginPath(); ctx.arc(W * .7, H * .25, 42, 0, 7); ctx.fill();
  for (let i = 0; i < 35; i++) {
    const xx = i * W / 34, height = 25 + (Math.sin(i * 71) + 1) * 45;
    ctx.fillStyle = i % 2 ? '#172c47' : '#20344e'; ctx.fillRect(xx, H * .4 - height, W / 32, height + 20);
    ctx.fillStyle = theme.glow + '40'; for (let j = 0; j < 4; j++) ctx.fillRect(xx + 6, H * .4 - height + 12 + j * 14, 3, 4);
  }
  for (let i = 0; i < 20; i++) { const yy = H * .43 + (i / 20) ** 2 * H * .6; line({ x: 0, y: yy }, { x: W, y: yy }, '#75c6dd0c'); }
  for (let z = 85; z > -8; z -= 6) {
    const zz = z - (distance % 6), a = project(-1, zz), b = project(1, zz), c = project(1, zz + 6), d = project(-1, zz + 6);
    poly([a, b, c, d], Math.round(z / 6) % 2 ? theme.road : '#3b5676');
    line(a, b, '#a4daff12', 1);
    for (const side of [-1, 1]) {
      box(side * 1.06, zz, .08, 5.9, 12, '#182c46', theme.glow);
      if (z % 12 === 1) box(side * 1.8, zz, .45, 2, 70, '#172d49', '#345775');
    }
    const p = project(0, zz + 1), q = project(0, zz + 3); line(p, q, '#cae8ff35', Math.max(1, 3 * p.s));
  }
  if (attack) {
    const left = attack.x < 0 ? -1 : 0, right = left + 1;
    poly([project(left, -2), project(right, -2), project(right, 18), project(left, 18)], `rgba(255,45,90,${.2 + Math.sin(time * 20) * .08})`);
    const p = project(attack.x, 2); label('!', p.x, p.y, 50, '#ff8a9e');
  }
}
function drawObject(o) {
  if (o.z < -.5 || o.z > 80 || o.done) return;
  const p = project(o.x || 0, o.z);
  if (o.type === 'gate') {
    for (const side of [-1, 1]) {
      const gate = side < 0 ? o.left : o.right, px = side * .5, p = project(px, o.z), color = gate.n < 0 ? '#ff647e' : gate.m ? '#aaed6d' : '#51def6';
      const a = project(px - .46, o.z), b = project(px + .46, o.z), aa = project(px - .46, o.z, 115), bb = project(px + .46, o.z, 115);
      const g = ctx.createLinearGradient(0, aa.y, 0, a.y); g.addColorStop(0, color + 'a0'); g.addColorStop(1, color + '15'); poly([a, b, bb, aa], g);
      line(a, aa, color, 4 * p.s); line(b, bb, color, 4 * p.s); line(aa, bb, color, 5 * p.s);
      label((gate.m ? '×' : gate.n > 0 ? '+' : '') + gate.n, p.x, p.y - 45 * p.s, 42 * p.s);
      label(gate.m ? 'MULTIPLY' : gate.n > 0 ? 'RECRUIT' : 'DANGER', p.x, p.y - 88 * p.s, 10 * p.s, color);
    }
  } else if (o.type === 'barrier') {
    box(o.x, o.z, .65, 1.4, 30, '#d45d67', '#ffb77a'); label('≋', p.x, p.y - 9 * p.s, 28 * p.s, '#402d40');
  } else if (o.type === 'pickup') {
    box(o.x, o.z, .28, .7, 28 + Math.sin(time * 3) * 6, '#da9e32', '#ffe599'); label('↑', p.x, p.y - 35 * p.s, 30 * p.s, '#ffdd77');
  } else if (o.hp > 0) {
    const boss = o.type === 'boss', size = boss ? 3.8 : 1.3;
    runner(o.x, o.z, size, boss ? '#d887ff' : '#ff7797', time * 8, false, o.hit > 0);
    if (!boss) { ctx.fillStyle = '#142239'; ctx.fillRect(p.x - 24 * p.s, p.y - 76 * p.s, 48 * p.s, 5); ctx.fillStyle = '#ff7896'; ctx.fillRect(p.x - 24 * p.s, p.y - 76 * p.s, 48 * p.s * Math.max(0, o.hp / o.max), 5); }
    else { label('WARDEN 0' + (stage + 1), p.x, p.y - 195 * p.s, 20 * p.s, '#e5b6ff'); }
  }
}
function draw() {
  ctx.save(); if (shake) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  scenery();
  const visible = state === 'menu' ? [{ type: 'gate', z: 13, left: { n: 20 }, right: { n: 3, m: true } }, { type: 'enemy', z: 29, x: .4, hp: 60, max: 60 }, { type: 'pickup', z: 5, x: -.6 }] : objects;
  [...visible].sort((a, b) => b.z - a.z).forEach(drawObject);
  for (const b of bullets) { const p = project(b.x, b.z, 25), q = project(b.x, b.z - 1.5, 25); line(p, q, weapon > 2 ? '#d0a0ff' : '#fff3a2', 3 * p.s); }
  const n = state === 'menu' ? 40 : Math.min(count, 100), cols = Math.min(10, Math.ceil(Math.sqrt(n * 1.4)));
  for (let i = n - 1; i >= 0; i--) {
    const row = Math.floor(i / cols), col = i % cols;
    runner((state === 'menu' ? .1 : x) + (col - (cols - 1) / 2) * .065, row * .45 - .25, .72, '#63d6f7', time * 12 + i, true);
  }
  if (shield && state === 'play') { const p = project(x, 0); ctx.strokeStyle = '#a6ffb0aa'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y - 25, scale * .28, 50, 0, 0, 7); ctx.stroke(); }
  const p = project(state === 'menu' ? .1 : x, -.8);
  ctx.fillStyle = '#102438dd'; ctx.beginPath(); ctx.roundRect(p.x - 30, p.y + 10, 60, 30, 15); ctx.fill(); label(state === 'menu' ? '40' : String(count), p.x, p.y + 32, 21, '#b5f5ff');
  for (const part of particles) { const p = project(part.x, part.z, part.y); ctx.globalAlpha = Math.min(1, part.life * 2); ctx.fillStyle = part.color; ctx.fillRect(p.x, p.y, 4 * p.s, 4 * p.s); }
  ctx.globalAlpha = 1;
  for (const f of floats) { const p = project(f.x, f.z, 80 + (1 - f.life) * 70); ctx.globalAlpha = f.life; label(f.text, p.x, p.y, 30, f.color); } ctx.globalAlpha = 1;
  ctx.restore();
  const vignette = ctx.createLinearGradient(0, 0, 0, H); vignette.addColorStop(0, '#090e2570'); vignette.addColorStop(.4, '#00000000'); vignette.addColorStop(1, '#050c2830'); ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  if (flash) { ctx.fillStyle = `rgba(255,50,80,${flash})`; ctx.fillRect(0, 0, W, H); }
}
function frame(now) { const dt = Math.min(.04, (now - last) / 1000 || 0); last = now; update(dt); draw(); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
