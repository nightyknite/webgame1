const {test}=require('node:test');
const assert=require('node:assert/strict');
const {boot}=require('./game-harness.cjs');

test('jump lanes vary, every ramp resolves once and clean jumps pay on return',()=>{
  const g=boot();
  g.run(`start(42);stage=sector=1;count=80;makeLevel();enterMission();
    const m=mission,lanes=new Set();
    for(let tick=0;tick<1800&&mission;tick++){
      const next=m.units.find(u=>u.ramp&&!u.passed||u.good);
      if(next)m.tx=next.x;
      if(next?.ramp)lanes.add(next.x);
      update(.02);
    }`);
  assert.equal(g.run('mission'),null);
  assert.equal(g.run('lanes.size'),3);
  assert.ok(g.run('m.jumps')>=4);
  assert.equal(g.run('hits'),0);
  assert.equal(g.run('shield'),g.run('m.jumps*5+m.points*2'));
  assert.equal(g.run('score'),g.run('m.jumps*400+m.points*120+500'));
  g.run(`enterMission();mission.time=1;mission.next=9;
    mission.units=[{ramp:true,x:.62,y:.66}];
    for(let i=0;i<30;i++)update(.02)`);
  assert.equal(g.run('hits'),1);
  assert.equal(g.run('mission.jumps'),0);
});

test('evolutions change pursuit speed, ramp tolerance, storm discharge and siege targeting',()=>{
  const g=boot();
  g.run(`start();
    const create=kind=>new window.RushMission(kind,80,powers);
    const base=create(1),normal=create(2);
    for(const id of ['storm','vortex','legion'])powers.owned.add(id);
    const car=create(1),mech=create(2);
    for(const m of [base,car]){
      m.time=1;m.next=10;m.update(.02,0,0);
    }`);
  assert.ok(g.run('car.pursuit<base.pursuit'));
  g.run(`for(const m of [base,car]){
    m.units=[{ramp:true,x:.34,y:.66},{x:.55,y:0,good:false}];
    m.update(.02,0,0);
  }`);
  assert.equal(g.run('base.jumps'),0);
  assert.equal(g.run('car.jumps'),1);
  assert.equal(g.run('car.units.length'),1);
  assert.ok(g.run('mech.lockRadius>normal.lockRadius'));
  assert.equal(g.run('mech.units[0].ttl-normal.units[0].ttl'),2);
  g.run(`let drones=0;mech.ranks(()=>drones++);
    mech.time=0;mech.ty=-.75;let down=0;
    for(let i=0;i<44;i++)down+=mech.update(.02,0,0).kills`);
  assert.equal(g.run('drones'),224);
  assert.equal(g.run('down'),28);
  assert.equal(g.run('mech.units.filter(u=>u.charge>0).length'),2);
});

test('each breached front hits once and ends the siege even if some cores escaped',()=>{
  const g=boot();
  g.run(`start();stage=sector=2;count=200;makeLevel();enterMission();
    for(let i=0;i<1250&&mission;i++)update(.02)`);
  assert.equal(g.run('hits'),8);
  assert.equal(g.run('count'),104);
  assert.equal(g.run('kills'),0);
  assert.equal(g.run('mission'),null);
  assert.equal(g.run('shield'),0);
});

test('later story routes support every formation through a full run, drafts and both transformations',()=>{
  for(const build of ['legion','storm','vortex']){
    const g=boot();
    g.run(`start(712);
      const evolved='${build}';
      const forms=new Set(),crossings=new Set(),missions=new Set();
      for(let i=0;i<12000&&state!=='end';i++){
        if(state==='draft'){
          takePower(Math.max(0,powers.offer.findIndex(id=>powerCatalog.family(id).id===evolved)));continue;
        }
        if(state==='upgrade'){chooseUpgrade('power');continue;}
        const b=objects.at(-1);
        if(b.mode==='transform')forms.add(stage);
        if(mission){
          missions.add(mission.kind);
          const u=mission.kind===1?mission.units.find(u=>u.ramp&&!u.passed||u.good):mission.units[0];
          if(u){mission.tx=u.x;if(stage===2)mission.ty=u.y;}
        }else if(attack)target=BOSS_LANES.find(l=>!attack.lanes.includes(l));
        else if(b.mode==='exposed')target=b.weakLane;
        else{
          const next=objects.find(o=>!o.done&&['gate','pickup','barrier'].includes(o.type));
          if(next?.type==='barrier')target=next.x>0?-.78:.78;
          if(next?.type==='gate')target=next.left.n>next.right.n?-.55:.55;
          if(next?.type==='pickup')target=next.x;
        }
        update(.025);
        if(crossing){
          crossings.add(stage);
          if(squadMembers().length!==count||mission||state==='draft')throw Error('invalid formation');
        }
      }`);
    assert.equal(g.elements.resultTitle.textContent,'完全制覇！');
    assert.equal(g.run('powers.has(evolved)'),true);
    assert.equal(g.run('draftRound'),4);
    assert.equal(g.run('forms.size'),2);
    assert.equal(g.run('crossings.size'),3);
    assert.equal(g.run('missions.size'),2);
    assert.equal(g.run('hits'),0);
  }
});

test('phase change stops overkill once, then moves the safe lane after every strike',()=>{
  for(const k of [1,2]){
    const g=boot();
    g.run(`start();stage=sector=${k};makeLevel();count=100;
      const b=objects.at(-1);updateBoss(b,.02);
      b.mode='exposed';const shotAtCore={originX:0,damage:b.max};
      hitBoss(b,shotAtCore);hitBoss(b,shotAtCore)`);
    assert.equal(g.run('b.mode'),'transform');
    assert.equal(g.run('b.hp'),g.run('b.max/2'));
    g.run('updateBoss(b,1.4);const safe=new Set()');
    for(let step=0;step<=k;step++){
      assert.equal(g.run('attack.step'),step);
      g.run('x=BOSS_LANES.find(l=>!attack.lanes.includes(l));safe.add(x);updateBoss(b,2);updateBoss(b,.6)');
    }
    assert.equal(g.run('safe.size'),k+1);
    assert.equal(g.run('hits'),0);
    assert.equal(g.run('b.mode'),'exposed');
    g.run('shotAtCore.originX=b.weakLane;hitBoss(b,shotAtCore)');
    assert.equal(g.run('b.mode'),'dying');
  }
});

test('armor reduces ultimate damage and a last-moment counter adds 5% only once',()=>{
  const g=boot();
  g.run(`start();stage=sector=1;count=100;makeLevel();
    const b=objects.at(-1);updateBoss(b,.01);awaken(b);b.armor=1;
    updateBoss(b,1.4);updateBoss(b,2);updateBoss(b,.6)`);
  assert.equal(g.run('count'),73);
  g.run(`x=0;updateBoss(b,b.timer-.22);x=.62;updateBoss(b,.25);updateBoss(b,.6);
    const before=b.hp,bullet={originX:b.weakLane,damage:10};hitBoss(b,bullet);hitBoss(b,bullet);`);
  assert.equal(g.run('evades'),1);
  assert.equal(g.run('before-b.hp'),g.run('b.max*.05+78'));
});
