const {test}=require('node:test');
const assert=require('node:assert/strict');
const {boot}=require('./game-harness.cjs');

function passage(n,side,fps=60,shield=0,mirror=1,width=.53){
  const g=boot();
  return g.run(`(()=>{
    start(7);
    count=${n};shield=${shield};x=target=${side*mirror};rowCenters.fill(x);
    const wall={type:'barrier',z:10,x:${mirror*.265},narrow:${mirror},width:${width}};
    objects=[wall,{type:'boss',z:155,hp:1,max:1}];
    let consistent=true;
    while(!wall.done&&state==='play'){
      update(1/${fps});
      const crew=squadMembers();
      if(crew.length!==count||crew.some(m=>Math.abs(m.x)>1))consistent=false;
    }
    return {count,shield,hits,consistent,state};
  })()`);
}

test('wide route fits a full squad and small squads gain more from the narrow route',()=>{
  for(const dir of [-1,1]){
    for(const n of [12,30,100,250]){
      const wide=passage(n,-.78,60,0,dir),narrow=passage(n,.78,60,0,dir);
      assert.ok(wide.consistent&&narrow.consistent);
      assert.equal(wide.hits,0);
      assert.equal(wide.count+wide.shield,n+15);
      assert.ok(n<=30?narrow.count>wide.count:narrow.count<wide.count);
    }
  }
});

test('each contact costs at most one runner, shields absorb first, rank counts one hit per wall',()=>{
  const base=passage(100,.78);
  const loss=140-base.count;
  assert.ok(loss>25&&loss<100);
  for(const fps of [30,60,120]){
    const partial=passage(100,.78,fps,10);
    assert.equal(partial.count,base.count+10);
    assert.equal(partial.hits,1);
    assert.equal(partial.shield,0);
    assert.ok(partial.consistent);
    const armored=passage(100,.78,fps,100);
    assert.equal(armored.count,140);
    assert.equal(armored.shield,100-loss);
    assert.equal(armored.hits,1);
    const wipe=passage(30,0,fps,0,1,3);
    assert.equal(wipe.state,'end');
    assert.equal(wipe.count,0);
  }
});

test('replay resets strength and restores the entire layout and arrival comparison',()=>{
  const g=boot();
  g.run("start(12345);const layout=JSON.stringify(objects);count=44;updateBoss(objects.at(-1),.01);finish(false)");
  g.elements.sameRoad.onclick();
  assert.equal(g.run('JSON.stringify(objects)'),g.run('layout'));
  assert.equal(g.run('count'),12);
  g.run('count=76;updateBoss(objects.at(-1),.01);clearStage()');
  assert.match(g.elements.firstArrival.textContent,/76人.*\+32人/);
  g.elements.retryHarbor.onclick();
  assert.equal(g.run('runSeed'),12345);
  assert.equal(g.run('previousArrival'),76);
  g.run('start(12346)');
  assert.notEqual(g.run('JSON.stringify(objects)'),g.run('layout'));
  assert.equal(g.run('previousArrival'),null);
});

test('rescue is optional, capped at 15 active seconds and pays once before upgrades',()=>{
  const g=boot();
  g.run('start();clearStage()');
  assert.equal(g.elements.rescueOffer.hidden,false);
  g.elements.rescueOffer.onclick();
  assert.equal(g.run('mission.limit'),15);
  g.run('pause();update(4)');
  assert.equal(g.run('mission.time'),-2.4);
  g.run('pause();mission.time=6;mission.points=12;update(.02);selectPerk(1)');
  assert.equal(g.run('mission.armor'),24);
  g.run('for(let i=0;i<600;i++)update(.02)');
  assert.equal(g.run('state'),'upgrade');
  assert.equal(g.run('count'),12);
  const reward=g.run('shield');
  assert.ok(reward>=10&&reward<=40);
  g.elements.rescueOffer.onclick();
  assert.equal(g.run('mission'),null);
  g.run("chooseUpgrade('speed')");
  assert.equal(g.run('sector'),1);
  assert.equal(g.run('shield'),reward);
  g.run("start();clearStage();chooseUpgrade('speed')");
  assert.equal(g.run('shield'),0);
  assert.equal(g.run('sector'),1);
});

test('tucking into the edge rewards accurate steering, no rescue through the wall',()=>{
  for(const dir of [-1,1]){
    const tucked=passage(40,.78,60,0,dir),off=passage(40,.69,60,0,dir);
    assert.equal(tucked.count,80);
    assert.equal(tucked.hits,0);
    assert.ok(off.count<tucked.count);
    assert.ok(passage(40,.35,60,0,dir).count<40);
  }
});

test('active runs reward both harbor builds, and two pickups shorten the boss fight',()=>{
  const {simulate}=require('./harbor-balance.cjs');
  for(const seed of [1827,413]){
    const idle=simulate(seed,'idle');
    assert.equal(idle.cleared,false);
    const center=simulate(seed,'center');
    for(const policy of ['wide','narrow']){
      const full=simulate(seed,policy);
      const base=simulate(seed,policy,false);
      assert.equal(full.cleared,true);
      assert.equal(base.cleared,true);
      assert.equal(full.hits,0);
      assert.ok(full.arrival>center.arrival);
      assert.equal(full.arrival,base.arrival);
      assert.ok(full.windows>=1);
      assert.ok(base.bossTime-full.bossTime>=1);
    }
  }
});

test('only the story harbor scales back the bonus boss health',()=>{
  const g=boot();
  for(const mode of ['story','single','rush','endless']){
    g.run(`mode='${mode}';start();count=250;weapon=5;updateBoss(objects.at(-1),.01)`);
    const bonus=34.5*2.8*1.36/.23*15-4200;
    assert.ok(Math.abs(g.run('objects.at(-1).max')-4200-bonus*(mode==='story' ? .35 : 1))<.001);
  }
});
