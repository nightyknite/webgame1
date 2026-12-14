const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
function boot(width = 1200, height = 800) {
  const elements = {}, handlers = {}, noop = () => {};
  const context = new Proxy({ createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }) }, { get: (t, p) => t[p] || noop });
  const element = () => ({ textContent: '', dataset:{}, style: { setProperty: noop }, hidden: true, listeners: {}, addEventListener(name, fn) { this.listeners[name] = fn; }, setPointerCapture: noop, setAttribute: noop, getContext: () => context });
  const sandbox = { Math, Set, innerWidth: width, innerHeight: height, devicePixelRatio: 1, window: {}, addEventListener: (name, fn) => handlers[name] = fn, requestAnimationFrame: noop, localStorage: { getItem: () => 0, setItem: noop }, document: { querySelectorAll: () => [], getElementById: id => elements[id] ??= element(), body: { classList: { add: noop, remove: noop } } } };
  vm.createContext(sandbox); vm.runInContext(fs.readFileSync("missions.js","utf8"), sandbox); vm.runInContext(fs.readFileSync('game.js', 'utf8'), sandbox);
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
      if(mission?.warning)mission.tx=mission.warning.x>0?-.45:.45;
      if(attack) target=BOSS_LANES.find(l=>!attack.lanes.includes(l));
      else if(objects.find(o=>o.type==='boss')?.mode==='exposed') target=objects.find(o=>o.type==='boss').weakLane;
      else if(gate) target=gate.left.m?-.5:.5;
      else if(pickup) target=pickup.x;
      else if(barrier) target=-barrier.x;
      update(.02); if(tick%30===0) draw();
    }`);
    assert.equal(g.run('state'), stage === 2 ? 'end' : 'upgrade');
    assert.ok(g.run("objects.find(o=>o.type==='boss').round")>=1,'Normal fire should require more than one attack cycle');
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
  const g=boot(); g.run(`start();objects=[{type:'boss',z:17,x:0,hp:99999,max:99999}];Object.assign(objects[0],{mode:'windup',timer:.01,phase:1,round:0,armor:2});attack={lanes:[.62],width:.3,timer:.01};x=target=-.62;update(.02)`); assert.equal(g.run('count'),12);
  g.run(`objects[0].mode='windup';objects[0].timer=.01;attack={lanes:[-.62],width:.3,timer:.01};update(.02)`); assert.equal(g.run('state'),'end');
});
test('pause freezes simulation and restart resets upgrades', () => {
  const g=boot(); g.run('start();pause();update(1)'); assert.equal(g.run('distance'),0); g.run('pause();update(.02)'); assert.ok(g.run('distance')>0);
  g.run(`state='upgrade';chooseUpgrade('squad')`); assert.equal(g.run('shield'),25); assert.equal(g.run('count'),47);
  g.run('start()'); assert.equal(g.run('shield'),0); assert.equal(g.run('weapon'),1); assert.equal(g.run('stage'),0);
});
test('desktop, mobile and landscape render paths run without exceptions', () => {
  for(const [w,h] of [[1440,900],[390,844],[844,390]]) { const g=boot(w,h); g.run('draw();start();draw();count=250;shield=20;attack={lanes:[.62],width:.3,timer:1};draw()'); }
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
 const g=boot();g.run(`start();objects=[{type:'boss',x:0,z:17,hp:99999,max:99999,mode:'cooldown',timer:5,phase:1,armor:2}];shot=0;update(.01)`);const normal=g.run('shot');
 g.run('skillCharge=100;activateSkill();shot=0;update(.01)');assert.ok(g.run('shot')<normal*.6);
});
test('boss cannot be damaged before engagement or during its entrance',()=>{
 const g=boot();g.run('start();const b=objects.find(o=>o.type===\'boss\');hitBoss(b,{damage:99999,originX:0})');assert.equal(g.run('b.hp'),g.run('b.max'));
 g.run('b.z=18;updateBoss(b,.01);hitBoss(b,{damage:99999,originX:0})');assert.equal(g.run('b.hp'),g.run('b.max'));
});
test('correct weak lane deals more damage and breaks two armor parts',()=>{
 const g=boot();g.run(`start();const b=objects.find(o=>o.type==='boss');b.z=18;updateBoss(b,.01);b.mode='exposed';b.weakLane=.62;b.timer=3;hitBoss(b,{damage:20,originX:0})`);const wrong=g.run('b.max-b.hp');
 g.run('b.hp=b.max;hitBoss(b,{damage:20,originX:.62})');assert.ok(g.run('b.max-b.hp')>wrong*8);
 g.run('hitBoss(b,{damage:b.max*.08,originX:.62});hitBoss(b,{damage:b.max*.08,originX:.62})');assert.equal(g.run('b.armor'),0);assert.ok(g.run('score')>=400);
});
test('every monster attack preserves at least one safe lane at all phases',()=>{
 const g=boot();g.run('start()');
 for(let species=0;species<3;species++)for(let phase=1;phase<=3;phase++)for(let round=0;round<9;round++){
  const safe=g.run(`bossPattern({species:${species},phase:${phase},round:${round}}).lanes.length`);assert.ok(safe<3&&safe>0);
 }
});
test('sweep follow-up targets the previously safe lane and then opens the core',()=>{
 const g=boot();g.run(`start();const b=objects.find(o=>o.type==='boss');b.z=18;updateBoss(b,.01);b.mode='strike';b.timer=0;b.action='sweep';attack={kind:'sweep',lanes:[-.62,0],width:.3,active:true};updateBoss(b,.02)`);
 assert.equal(g.run('b.mode'),'windup');assert.equal(g.run('attack.lanes[0]'),.62);assert.equal(g.run('attack.followup'),true);
 g.run(`x=target=-.62;updateBoss(b,1);updateBoss(b,.6)`);assert.equal(g.run('b.mode'),'exposed');assert.equal(g.run('attack'),null);
});
test('monster death runs a defeat animation before stage clear',()=>{
 const g=boot();g.run(`start();const b=objects.find(o=>o.type==='boss');b.z=18;updateBoss(b,.01);b.mode='exposed';b.weakLane=0;hitBoss(b,{damage:99999,originX:0})`);
 assert.equal(g.run('b.mode'),'dying');assert.equal(g.run('state'),'play');g.run('updateBoss(b,.8)');assert.equal(g.run('state'),'play');g.run('updateBoss(b,.9)');assert.equal(g.run('state'),'upgrade');
});
test('boss strike deals damage once and pause freezes the telegraph timer',()=>{
 const g=boot();g.run(`start();count=100;const b=objects.find(o=>o.type==='boss');b.z=18;updateBoss(b,.01);b.mode='windup';b.timer=.01;attack={kind:'slam',lanes:[0],width:.3,timer:.01};pause();update(1)`);assert.equal(g.run('b.timer'),.01);
 g.run('pause();update(.02)');const after=g.run('count');assert.ok(after<100);g.run('update(.02)');assert.equal(g.run('count'),after);
});
test('daily route repeats and single runs stop after one sector',()=>{
 const g=boot();g.run("mode='daily';start()");
 const layout=g.run('JSON.stringify(objects)');
 g.run('start()');assert.equal(g.run('JSON.stringify(objects)'),layout);
 g.run('clearStage()');assert.equal(g.run('state'),'end');assert.equal(g.run('book.date'),g.run('dailyDate'));
 g.run("mode='single';entry=5;start();damage(1);clearStage()");assert.equal(g.run('state'),'end');assert.equal(g.run('book.rank5'),'A');
});
test('rush skips roads and endless continues past six sectors',()=>{
 const g=boot();g.run("mode='rush';start()");assert.equal(g.run('objects.length'),1);
 g.run("clearStage();chooseUpgrade('power');clearStage();chooseUpgrade('speed');clearStage()");
 assert.equal(g.run('book.ace'),true);
 g.run("mode='endless';start();for(let i=0;i<6;i++){clearStage();chooseUpgrade('power')}update(.02)");
 assert.equal(g.run('sector'),6);assert.equal(g.run('state'),'play');
});
test('overflow and chain explosions give shield and escalating points',()=>{
 const g=boot();g.run("start();count=240;x=-.5;applyGate({left:{n:20}})");
 assert.equal(g.run('shield'),10);
 g.run("objects=[100,30,10].map((hp,i)=>({type:'enemy',hp,max:hp,x:0,z:i*5}));kill(objects[0])");
 assert.equal(g.run('combo'),3);assert.equal(g.run('score'),950);
});
test('touch drag starts at the squad, tracks one finger and reverses at the edge',()=>{
 const g=boot(390,844);g.run('start();x=target=-.3');
 const input=g.elements.game.listeners;
 input.pointerdown({pointerType:'touch',pointerId:1,clientX:300});
 assert.equal(g.run('target'),-.3);
 input.pointermove({pointerId:2,clientX:40});
 assert.equal(g.run('target'),-.3);
 input.pointermove({pointerId:1,clientX:60});
 assert.equal(g.run('target'),-.78);
 input.pointermove({pointerId:1,clientX:80});
 assert.ok(g.run('target')>-.78);
 input.pointercancel({pointerId:1,type:'pointercancel'});
 input.pointerdown({pointerType:'touch',pointerId:3,clientX:195});
 input.pointerup({pointerId:3,type:'pointerup',clientX:195});
 assert.equal(g.run('target'),0);
});
test('keyboard responds immediately and does not drift after release',()=>{
 const g=boot();g.run("start();keys.add('d');update(.02)");
 const pos=g.run('x');assert.ok(pos>.05);
 g.run('keys.clear();update(.02)');assert.equal(g.run('x'),pos);
});
test('story epilogue keeps the score, displays survivors and ends automatically',()=>{
 const g=boot();g.run("start();stage=sector=2;count=42;clearStage()");
 assert.equal(g.elements.result.hidden,true);
 const best=g.run('best');
 g.run('update(3.5)');assert.match(g.elements.lastLine.textContent,/42人/);
 g.run('update(6)');assert.equal(g.elements.result.hidden,false);
 assert.equal(g.run('best'),best);
 g.run("start();finish(false)");assert.equal(g.elements.ending.hidden,true);
});
test('story missions pause the road, allow upgrades and return once',()=>{
 const g=boot();g.run('start();distance=57;update(.02);pause();update(5)');
 assert.equal(g.run('mission.time'),-2.4);
 g.run('pause();mission.time=20;mission.points=20;update(.02);selectPerk(1)');
 assert.equal(g.run('mission.armor'),24);
 assert.equal(g.run('distance'),57);
 g.run('mission.time=59.99;update(.02);update(.02)');
 assert.equal(g.run('mission'),null);assert.ok(g.run('distance')>57);
 g.run("mode='single';start();distance=57;update(.02)");
 assert.equal(g.run('mission'),null);
});
test('rescue, collision, and locking onto eight cores affect the run',()=>{
 const g=boot();g.run('start();stage=1;enterMission();mission.time=1;mission.next=9;mission.units=[{x:0,y:.67,good:true}];update(.02)');
 assert.equal(g.run('count'),16);
 g.run('mission.units=[{x:0,y:.67,good:false}];update(.02)');
 assert.equal(g.run('count'),11);
 g.run('stage=2;enterMission();mission.time=0;for(let i=0;i<500&&mission;i++){update(.02);const u=mission?.units[0];if(u){mission.tx=u.x;mission.ty=u.y;}}');
 assert.equal(g.run('mission'),null);assert.equal(g.run('shield'),24);
});

test('gate previews show resulting headcount, lethal choices and excess shield',()=>{
 const g=boot();g.run('start()');
 assert.equal(g.run('gatePreview({n:2,m:true})'),'24人');
 assert.equal(g.run('gatePreview({n:-20,buff:1})'),'全滅');
 assert.equal(g.run('count=240;gatePreview({n:25})'),'250人 盾+15');
 g.run('x=-.5;applyGate({left:{n:25}});damage(20);finish(false)');
 assert.equal(g.elements.peakCount.textContent,'250人');
});

test('a late dodge rewards the next weak point window once, then expires',()=>{
 const g=boot();
 g.run("mode='rush';start();const b=objects[0];updateBoss(b,.02);updateBoss(b,1.8);updateBoss(b,1.16)");
 assert.equal(g.elements.mark1.textContent,'× 危険');
 assert.equal(g.elements.lanes.dataset.bonus,'true');
 g.handlers.keydown({key:'3'});
 g.run('for(let i=0;i<13;i++)update(.02)');
 assert.equal(g.run('evades'),1);
 assert.equal(g.run('score'),300);
 assert.equal(g.run('skillCharge'),75);
 g.run('updateBoss(b,.56);b.hp=b.max;hitBoss(b,{originX:b.weakLane,damage:10})');
 assert.equal(g.run('b.max-b.hp'),39);
 g.run('updateBoss(b,4);updateBoss(b,1)');
 assert.equal(g.run('b.perfect'),false);
});

test('a safe start does not award a perfect dodge and pause locks lane buttons',()=>{
 const g=boot();
 g.run("mode='rush';start();const b=objects[0];updateBoss(b,.01);updateBoss(b,2);pause()");
 g.elements.lane2.onclick();
 assert.equal(g.run('target'),0);
 g.run('pause()');g.elements.lane2.onclick();
 g.run('for(let i=0;i<75;i++)update(.02)');
 assert.equal(g.run('count'),150);
 assert.equal(g.run('shield'),50);
 assert.equal(g.run('evades'),0);
 assert.equal(g.run('skillCharge'),60);
});

test('there is no unmarked gap between adjacent danger lanes',()=>{
 const g=boot();
 g.run("mode='rush';start();const b=objects[0];updateBoss(b,.01);b.mode='windup';b.timer=.01;attack={lanes:[0,.62],total:1};x=.31;updateBoss(b,.02)");
 assert.equal(g.run('shield'),32);
});
