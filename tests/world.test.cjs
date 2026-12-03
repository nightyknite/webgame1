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
