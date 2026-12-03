const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
function boot(width = 1200, height = 800) {
  const elements = {}, handlers = {}, noop = () => {};
  const context = new Proxy({ createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }) }, { get: (t, p) => t[p] || noop });
  const element = () => ({ textContent: '', style: { setProperty: noop }, hidden: true, listeners: {}, addEventListener(name, fn) { this.listeners[name] = fn; }, setPointerCapture: noop, setAttribute: noop, getContext: () => context });
  const sandbox = { Math, Set, innerWidth: width, innerHeight: height, devicePixelRatio: 1, window: {}, addEventListener: (name, fn) => handlers[name] = fn, requestAnimationFrame: noop, localStorage: { getItem: () => 0, setItem: noop }, document: { querySelectorAll: () => [], getElementById: id => elements[id] ??= element(), body: { classList: { add: noop } } } };
  vm.createContext(sandbox); vm.runInContext(fs.readFileSync('game.js', 'utf8'), sandbox);
  return { run: code => vm.runInContext(code, sandbox), elements, handlers };
}
test('all three stages can be cleared with upgrades and a complete result', () => {
  const g = boot();
  g.run('start()');
  for (let stage = 0; stage < 3; stage++) {
    // Choose safe gates, collect power-ups and dodge telegraphed attacks.
    g.run(`for(let tick=0; tick<12000 && state==='play'; tick++) {
      const gate=objects.find(o=>o.type==='gate'&&!o.done&&o.z>0&&o.z<8);
      const pickup=objects.find(o=>o.type==='pickup'&&!o.done&&o.z>0&&o.z<8);
      const barrier=objects.find(o=>o.type==='barrier'&&!o.done&&o.z>0&&o.z<4);
      if(attack) target=-attack.x;
      else if(gate) target=gate.left.m?-.5:.5;
      else if(pickup) target=pickup.x;
      else if(barrier) target=-barrier.x;
      update(.02); if(tick%30===0) draw();
    }`);
    assert.equal(g.run('state'), stage === 2 ? 'end' : 'upgrade');
    if (stage < 2) g.run(`chooseUpgrade('${stage ? 'speed' : 'power'}')`);
  }
  assert.equal(g.elements.resultTitle.textContent, '完全制覇！');
  assert.ok(g.run('best') > 0);
});
test('gates apply once, respect the crowd cap and can cause defeat', () => {
  const g = boot(); g.run(`start();objects=[{type:'boss',z:155,hp:10,max:10},{type:'gate',z:.66,left:{n:3,m:true},right:{n:-20}}];count=100;x=target=-.5;update(.02)`);
  assert.equal(g.run('count'),250); g.run('update(.02)'); assert.equal(g.run('count'),250);
  g.run(`start();objects=[{type:'boss',z:155,hp:10,max:10},{type:'gate',z:.66,left:{n:3,m:true},right:{n:-20}}];x=target=.5;update(.02)`);
  assert.equal(g.run('state'),'end'); assert.equal(g.run('count'),0);
});
test('barriers only hit their lane; shields absorb damage first', () => {
  const g=boot(); g.run(`start();shield=25;damage(18)`); assert.equal(g.run('count'),12); assert.equal(g.run('shield'),7);
  g.run('damage(10)'); assert.equal(g.run('count'),9); assert.equal(g.run('shield'),0);
  g.run(`start();objects.push({type:'barrier',z:.61,x:-.5});x=target=.5;update(.02)`); assert.equal(g.run('count'),12);
});
test('boss telegraphs are avoidable and cause defeat on an occupied lane', () => {
  const g=boot(); g.run(`start();objects=[{type:'boss',z:17,x:0,hp:99999,max:99999}];attack={x:.5,timer:.01};x=target=-.5;update(.02)`); assert.equal(g.run('count'),12);
  g.run(`attack={x:-.5,timer:.01};update(.02)`); assert.equal(g.run('state'),'end');
});
test('pause freezes simulation and restart resets upgrades', () => {
  const g=boot(); g.run('start();pause();update(1)'); assert.equal(g.run('distance'),0); g.run('pause();update(.02)'); assert.ok(g.run('distance')>0);
  g.run(`state='upgrade';chooseUpgrade('squad')`); assert.equal(g.run('shield'),25); assert.equal(g.run('count'),47);
  g.run('start()'); assert.equal(g.run('shield'),0); assert.equal(g.run('weapon'),1); assert.equal(g.run('stage'),0);
});
test('desktop, mobile and landscape render paths run without exceptions', () => {
  for(const [w,h] of [[1440,900],[390,844],[844,390]]) { const g=boot(w,h); g.run('draw();start();draw();count=250;shield=20;attack={x:.5,timer:1};draw()'); }
});
test('pointer drag moves the squad and clamps at road edges', () => {
  const g=boot(390,844); g.run('start()');
  const c=g.elements.game;
  c.listeners.pointerdown({pointerId:1,clientX:390});g.run('update(.1)');assert.equal(g.run('target'),.78);
  c.listeners.pointermove({clientX:0});g.run('update(.1)');assert.equal(g.run('target'),-.78);
  c.listeners.pointerup();c.listeners.pointermove({clientX:390});assert.equal(g.run('target'),-.78);
});
test('upgrade clicks apply once and final HUD reflects damage', () => {
  const g=boot();g.run(`start();state='upgrade';chooseUpgrade('power');chooseUpgrade('power')`);assert.equal(g.run('weapon'),2);assert.equal(g.run('stage'),1);
  g.run('damage(999)');assert.equal(g.elements.count.textContent,0);
});
test('unavailable storage does not prevent starting or completing a run', () => {
  const g=boot();g.run(`localStorage.setItem=()=>{throw Error('blocked')};start();score=500;finish(true)`);assert.equal(g.run('state'),'end');
});
test('+20 recruits at visual front contact, updates HUD and adds exactly 20 rendered members', () => {
  const g=boot();
  g.run(`start();x=target=-.5;objects=[{type:'boss',z:155,hp:9999,max:9999},{type:'gate',z:formation().front+.6,left:{n:20},right:{n:2,m:true}}]`);
  assert.equal(g.run('squadMembers().length'),12);
  g.run('update(.02)');assert.equal(g.run('count'),12);
  g.run('update(.04)');assert.equal(g.run('count'),32);
  assert.equal(g.elements.count.textContent,32);assert.equal(g.run('squadMembers().length'),32);
  assert.equal(g.run('recruitFrom'),12);assert.ok(g.run('recruitPulse')>0);
  g.run('update(.04)');assert.equal(g.run('count'),32);
});
test('crowds above 100 continue growing visually up to the explicit 250 cap', () => {
  const g=boot();g.run(`start();count=110;x=-.5;applyGate({left:{n:20},right:{n:2,m:true}})`);
  assert.equal(g.run('count'),130);assert.equal(g.run('squadMembers().length'),130);
  g.run(`count=240;applyGate({left:{n:20},right:{n:2,m:true}})`);assert.equal(g.run('count'),250);assert.equal(g.run('squadMembers().length'),250);
  g.run(`applyGate({left:{n:20},right:{n:2,m:true}})`);assert.match(g.elements.toast.textContent,/MAX/);
});
test('one gate uses one chosen lane even if input moves after contact', () => {
  const g=boot();g.run(`start();x=target=-.5;const gate={left:{n:20},right:{n:3,m:true}};applyGate(gate);x=target=.5;applyGate(gate)`);
  assert.equal(g.run('count'),32);
});
test('Mina skill requires full charge, accelerates fire and expires during play only', () => {
  const g=boot();g.run('start();activateSkill()');assert.equal(g.run('overdrive'),0);
  g.run('skillCharge=100;activateSkill()');assert.equal(g.run('overdrive'),4);assert.equal(g.run('skillCharge'),0);
  g.run('pause();update(1)');assert.equal(g.run('overdrive'),4);
  g.run('pause();for(let i=0;i<210;i++)update(.02)');assert.equal(g.run('overdrive'),0);
  g.run('start()');assert.equal(g.run('skillCharge'),50);
});

test('overdrive produces a shorter interval between shots',()=>{
 const g=boot();g.run(`start();objects=[{type:'boss',x:0,z:25,hp:99999,max:99999}];shot=0;update(.01)`);const normal=g.run('shot');
 g.run('skillCharge=100;activateSkill();shot=0;update(.01)');assert.ok(g.run('shot')<normal*.6);
});
