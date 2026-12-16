const {test}=require('node:test');
const assert=require('node:assert/strict');
const {boot}=require('./game-harness.cjs');

test('three distinct families in draft one, replayable offers, and guaranteed fusion partners',()=>{
  const g=boot();
  const seen=new Set();
  for(let seed=0;seed<24;seed++){
    const pick=g.run(`(()=>{
      const build=powerCatalog.create(${seed}), repeat=powerCatalog.create(${seed});
      const first=build.draft(), copy=repeat.draft();
      if(first.join()!==copy.join()||new Set(first.map(id=>powerCatalog.family(id))).size!==3)return false;
      for(let i=0;i<4;i++){
        const ids=build.draft();
        if(new Set(ids).size!==3||ids.some(id=>build.has(id)))return false;
        const opened=ids.findIndex(id=>build.partner(id));
        if(i%2&&opened<0)return false;
        build.take(i%2?opened:0);
      }
      return build.evolved.length===2?first:false;
    })()`);
    assert.ok(pick);
    for(const id of pick)seen.add(id);
  }
  assert.equal(seen.size,6);
});

test('draft pauses timers, takes one input, survives upgrades and resets on replay',()=>{
  const g=boot();
  g.run('start(91);openDraft();const first=powers.offer.join();update(1)');
  assert.equal(g.run('distance'),0);
  assert.equal(g.run('state'),'draft');
  g.handlers.keydown({key:'2',preventDefault(){}});
  g.elements.pick0.onclick();
  assert.equal(g.run('powers.owned.size'),1);
  assert.equal(g.run('state'),'play');
  g.run("clearStage();chooseUpgrade('speed')");
  assert.equal(g.run('powers.owned.size'),1);
  g.run('start(91);openDraft()');
  assert.equal(g.run('powers.offer.join()'),g.run('first'));
  assert.equal(g.run('powers.owned.size'),0);
  for(const mode of ['single','endless','daily','rush']){
    g.run(`mode='${mode}';start();openDraft()`);
    assert.equal(g.run('state'),'play');
    assert.equal(g.run('objects.some(o=>o.kind||o.draft)'),false);
  }
});

test('storm discharges on every volley, chains twice and adds damage on armor break',()=>{
  const g=boot();
  g.run(`start();powers.owned.add('arc');
    const mob=[2,5,7,8].map(z=>({type:'enemy',z,x:0,hp:100,max:100}));
    objects=mob;shots=1;volley(mob[0],false)`);
  assert.equal(g.run('bullets[0].shock'),0);
  g.run("shots=3;volley(mob[0],false);discharge(bullets.at(-1))");
  assert.equal(g.run('mob.filter(m=>m.hp<100).length'),2);
  g.run("powers.owned.add('burst');powers.owned.add('storm');shots=4;volley(mob[0],false)");
  assert.ok(g.run('bullets.at(-1).shock')>0);
  g.run(`const boss={hp:1000,max:1000,weakLane:0,x:0,z:18,mode:'exposed',armor:2,armorDamage:0,timer:2};
    hitBoss(boss,{originX:0,damage:100})`);
  assert.equal(g.run('boss.hp'),680);
  assert.equal(g.run('boss.armor'),1);
});

test('gravity rewards center, frost disables tracking and armor, vortex extends the core',()=>{
  const g=boot();
  g.run(`start();const guard={type:'enemy',kind:'guard',hp:200,max:200,x:.5,z:20},
    chaser={type:'enemy',kind:'seeker',hp:100,x:.55,z:12};
    strikeEnemy(guard,100,.5);advanceEnemy(chaser,.5)`);
  assert.equal(g.run('guard.hp'),176);
  assert.ok(g.run('chaser.x')<.55);
  g.run("powers.owned.add('frost');strikeEnemy(guard,100,.5);strikeEnemy(chaser,5,0);const oldX=chaser.x;advanceEnemy(chaser,.3)");
  assert.equal(g.run('chaser.x'),g.run('oldX'));
  assert.equal(g.run('guard.hp'),76);
  g.run(`powers.owned.add('gravity');powers.owned.add('vortex');
    advanceEnemy(chaser,.5);x=.6;volley(guard,false);x=0;volley(guard,false);
    const boss=objects.at(-1);updateBoss(boss,1.8)`);
  assert.ok(g.run('chaser.x')<.1);
  assert.equal(g.run('bullets[1].damage/bullets[0].damage'),1.4);
  assert.equal(g.run('attack.total'),1.9);
  g.run('updateBoss(boss,2);updateBoss(boss,.6)');
  assert.equal(g.run('boss.timer'),4.8);
});

test('legion creates two independent echoes and safely merges delayed recruits after a wall',()=>{
  const g=boot();
  g.run(`start();powers.owned.add('growth');powers.owned.add('echo');powers.owned.add('legion');
    x=target=.78;rowCenters.fill(x);
    const wall={type:'barrier',x:0,z:1,width:.24};
    objects=[wall,objects.at(-1)];crossBarrier(wall);
    const prism={type:'enemy',kind:'prism',x:0,z:7,hp:1,max:1};
    volley(prism,false);kill(prism);kill(prism);update(.02)`);
  assert.equal(g.run('echoPositions().length'),2);
  assert.equal(g.run('bullets.length'),3);
  assert.equal(g.run('shield'),12);
  assert.equal(g.run('count'),12);
  assert.equal(g.run('powers.pending'),4);
  g.run('for(let i=0;i<24;i++)update(.02)');
  assert.equal(g.run('count'),16);
  assert.equal(g.run('squadMembers().length'),16);
  assert.equal(g.run('powers.pending'),0);
});

test('a chain reaction shows one combo with the rare shield payout',()=>{
  const g=boot();
  g.run(`start();powers.owned.add('burst');
    objects=[1,2,3,4].map(z=>({type:'enemy',x:0,z,hp:10,max:10}));
    objects[1].kind='prism';kill(objects[0])`);
  assert.equal(g.run('floats.length'),1);
  assert.match(g.run('floats[0].text'),/4 HIT.*盾 \+12/);
  assert.equal(g.run('shield'),12);
});
