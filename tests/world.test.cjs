const {test}=require('node:test');const assert=require('node:assert/strict');
const modulePromise=import('../renderer3d.js');
function state(n=12){const cols=Math.min(16,Math.ceil(Math.sqrt(n*1.1))),rows=Math.ceil(n/cols);return{stage:0,time:1,distance:0,x:0,count:n,members:Array.from({length:n},(_,i)=>({index:i,x:(i%cols-(cols-1)/2)*Math.min(.12,.95/cols),z:Math.floor(i/cols)*.48})),front:(rows-1)*.48,objects:[],bullets:[],particles:[],attack:null,recruitPulse:0,recruitFrom:n};}
test('3D scene draws exactly the squad count, including captain Mina',async()=>{
 const {WorldModel}=await modulePromise;const w=new WorldModel({withSigns:false});w.resize(1200,800);
 for(const n of [1,12,32,130,250]){w.update(state(n));assert.equal(w.squad.parts[0].batch.count+Number(w.mina.visible),n);assert.ok(w.squad.parts.every(p=>p.batch.count===n-1));}
 w.update(state(0));assert.equal(w.mina.visible,false);
});
test('mobile and desktop cameras project squad and respond to input within road bounds',async()=>{
 const {WorldModel}=await modulePromise;const w=new WorldModel({withSigns:false});
 for(const [width,height]of[[390,844],[1200,800],[844,390]]){w.resize(width,height);w.update(state());const p=w.screen(0,0);assert.ok(p.x>0&&p.x<width);assert.ok(p.y>0&&p.y<height);assert.ok(Math.abs(w.pointer(p.x))<.001);assert.equal(w.pointer(-10000),-.78);assert.equal(w.pointer(10000),.78);}
});
test('enemy models disappear after defeat and are removed between stages',async()=>{
 const {WorldModel}=await modulePromise;const w=new WorldModel({withSigns:false});w.resize(1200,800);const s=state();const enemy={type:'enemy',x:0,z:20,hp:20};s.objects=[enemy];w.update(s);assert.equal(w.objectModels.get(enemy).visible,true);enemy.hp=0;w.update(s);assert.equal(w.objectModels.get(enemy).visible,false);s.objects=[];w.update(s);assert.equal(w.objectModels.size,0);
});
test('captain has distinct hair and articulated animation; instance matrices stay finite',async()=>{
 const {WorldModel,createHuman}=await modulePromise;const m=createHuman({captain:true});assert.ok(m.userData.pony);m.userData.animate(1,true);assert.notEqual(m.userData.legs[0].rotation.x,0);
 const w=new WorldModel({withSigns:false});w.resize(390,844);w.update({...state(250),recruitPulse:.8,recruitFrom:230});for(const p of w.squad.parts)assert.ok([...p.batch.instanceMatrix.array].every(Number.isFinite));
});
test('three monsters have distinct anatomy, animated limbs and removable armor',async()=>{
 const {createMonster}=await modulePromise;
 for(let species=0;species<3;species++){
  const m=createMonster(species);assert.equal(m.userData.species,species);assert.equal(m.userData.plates.length,2);assert.ok(m.userData.legs.length>=4);
  m.userData.animate(1,{mode:'windup',armor:2});assert.equal(m.userData.core.visible,false);
  m.userData.animate(2,{mode:'exposed',armor:1,weakLane:.62});assert.equal(m.userData.core.visible,true);assert.equal(m.userData.plates.filter(p=>p.visible).length,1);
  m.userData.animate(3,{mode:'dying',armor:0,deathProgress:.8});assert.ok(m.scale.x<1);
 }
});
test('3D monster stays visible during defeat and warning geometry matches danger lanes',async()=>{
 const {WorldModel}=await modulePromise;const w=new WorldModel({withSigns:false});w.resize(390,844);const s=state();const boss={type:'boss',species:1,x:0,z:18,hp:0,mode:'dying',deathProgress:.5,armor:0};s.objects=[boss];s.attack={lanes:[-.62,.62],kind:'breath',active:true};w.update(s);
 assert.equal(w.objectModels.get(boss).visible,true);assert.equal(w.warnings.filter(o=>o.visible).length,2);assert.equal(w.beams.filter(o=>o.visible).length,2);
 s.attack=null;boss.mode='exposed';boss.hp=10;boss.weakLane=0;w.update(s);assert.equal(w.weakLane.visible,true);assert.equal(w.warnings.filter(o=>o.visible).length,0);
});
test('squad blends to idle and supports all reinforcements during boss combat',async()=>{
 const {WorldModel}=await modulePromise;
 const w=new WorldModel({withSigns:false});w.resize(390,844);
 const s=state(250);s.objects=[{type:'boss',species:2,z:18,mode:'windup',timer:.6,hp:100}];
 w.update(s);assert.equal(w.pace,0);assert.ok(w.fleet.every(f=>f.group.visible));
 s.time+=.04;s.lean=1;w.update(s);assert.ok(w.pace>0);assert.ok(w.mina.rotation.z<0);
});
test('skinned pilot has weighted limbs and a moving hair chain',async()=>{
 const {GLTFLoader}=await import('../vendor/gltf.js');
 const {createPilot}=await import('../pilot.js');
 const data=require('node:fs').readFileSync('assets/mina.glb');
 const result=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
 const hero=createPilot(result.scene);
 let blended=0;
 hero.traverse(o=>{
   if(o.isSkinnedMesh){
     const w=o.geometry.getAttribute('skinWeight');
     for(let i=0;i<w.count;i++)if(w.getY(i)>0)blended++;
   }
 });
 assert.ok(blended>100);
 const b=hero.userData.bones;
 hero.userData.animate(1,true,1);
 assert.ok(b.HipL.rotation.x>b.HipR.rotation.x);
 assert.ok(b.Tip.rotation.x!==0);
});
test('curved route aligns gates with projection and stays flat near the player',async()=>{
 const {WorldModel}=await modulePromise;
 const w=new WorldModel({withSigns:false});w.resize(390,844);
 const s=state();const gate={type:'gate',z:36};s.objects=[gate];w.update(s);
 const p=w.objectModels.get(gate).position;
 assert.ok(Math.abs(p.x)>0);assert.ok(p.y>0);
 gate.z=7;w.update(s);assert.equal(Math.abs(p.x),0);assert.equal(p.y,0);
});

test('crowd detail switches with hysteresis and retains all runners',async()=>{
 const {WorldModel}=await modulePromise;
 const w=new WorldModel({withSigns:false});w.resize(390,844);
 const geometryCost=()=>w.squad.parts.reduce((sum,p)=>sum+p.batch.geometry.index.count,0);
 w.update(state(12));const full=geometryCost();
 w.update(state(150));const compact=geometryCost();
 assert.ok(compact<full*.6);
 assert.ok(w.squad.parts.every(p=>p.batch.count===149));
 w.update(state(90));assert.equal(geometryCost(),compact);
 w.update(state(12));assert.equal(geometryCost(),full);
});

test('Mina retains exported fabric and skin colors, coordinated outfits and moving ribbons',async()=>{
 const {GLTFLoader}=await import('../vendor/gltf.js');
 const {createPilot}=await import('../pilot.js');
 const data=require('node:fs').readFileSync('assets/mina.glb');
 const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
 const mats={};
 scene.traverse(o=>{if(o.isSkinnedMesh)mats[o.material.name]=o.material;});
 assert.ok(mats.ink.color.r<mats.snow.color.r*.2);
 assert.ok(mats.skin.color.r>mats.skin.color.b);
 const {animate,bones}=createPilot(scene).userData;
 const hair=[],coats=[],trim=[];
 for(let skin=0;skin<3;skin++){
   animate(1,true,1,{skin,time:1});
   hair.push(mats.lilac.color.getHex());coats.push(mats.violet.color.getHex());trim.push(mats.mint.color.getHex());
 }
 for(const palette of [hair,coats,trim])assert.equal(new Set(palette).size,3);
 const before=[bones.RibbonL.rotation.x,bones.RibbonR.rotation.x];
 animate(2,true,0);
 assert.notEqual(before[0],bones.RibbonL.rotation.x);
 assert.notEqual(before[1],bones.RibbonR.rotation.x);
 assert.equal(mats.lilac.color.getHex(),hair[0]);
});

test('dragon jaw opens on windup and abyss pupil tracks independently',async()=>{
 const {createMonster}=await modulePromise;
 const dragon=createMonster(1).userData,eye=createMonster(2).userData;
 dragon.animate(1,{mode:'windup',timer:1.6});
 const angle=dragon.lowerJaw.rotation.x;
 dragon.animate(1,{mode:'windup',timer:.05});
 assert.ok(dragon.lowerJaw.rotation.x>angle+.3);
 eye.animate(1,{mode:'exposed'});
 const x=eye.pupil.position.x;
 eye.animate(2,{mode:'exposed'});
 assert.notEqual(eye.pupil.position.x,x);
});

test('harbor walls match their collision widths and portrait view contains the squad',async()=>{
 const {WorldModel}=await modulePromise;
 const world=new WorldModel({withSigns:false});
 world.resize(390,844);
 const s=state(85),wall={type:'barrier',z:10,x:-.265,width:.53};
 s.objects=[wall,{type:'boss',z:70,hp:4200,species:0}];
 s.x=.78;
 for(let i=0;i<12;i++){s.time+=.1;world.update(s);}
 const model=world.objectModels.get(wall);
 assert.equal(model.children[0].scale.x,wall.width*6);
 for(const edge of [-.97,.97]){
   const px=world.screen(edge,0).x;
   assert.ok(px>=0&&px<=390);
 }
});

test('special enemies have distinct animated parts, and echoes leave with the build',async()=>{
  const {WorldModel}=await modulePromise;
  const world=new WorldModel({withSigns:false});
  world.resize(1100,750);
  const s=state(40);
  s.objects=['guard','seeker','prism'].map((kind,i)=>({type:'enemy',kind,x:.4*(i-1),z:16+i,hp:20,max:20}));
  s.echoes=[-.32,.32];world.update(s);
  const [guard,seeker,prism]=s.objects.map(o=>world.objectModels.get(o).userData.trim);
  assert.equal(guard.children.length,2);
  assert.equal(seeker.children.length,6);
  assert.equal(prism.children.length,2);
  assert.equal(world.echoes.filter(m=>m.visible).length,2);
  const angle=prism.rotation.y;
  s.objects[0].freeze=1;s.time+=.3;s.echoes=[];world.update(s);
  assert.ok(guard.rotation.x<0);
  assert.notEqual(prism.rotation.y,angle);
  assert.equal(world.echoes.filter(m=>m.visible).length,0);
});
