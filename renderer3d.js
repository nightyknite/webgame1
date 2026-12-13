import * as THREE from './vendor/three.module.js';
import { createMonster } from './monster3d.js';
export { createMonster };

const WORLD_WIDTH = 6;
const DEPTH = .75;
const palettes = [
  { sky: 0xa9d8e4, water: 0x4aadc5, road: 0x54768c, edge: 0x6cf1dd, sun: 0xfff0cc },
  { sky: 0xf0c2b7, water: 0x8a99be, road: 0x797a94, edge: 0xffd18d, sun: 0xffd1a8 },
  { sky: 0x677daf, water: 0x405986, road: 0x535f83, edge: 0xbfadff, sun: 0xe4d8ff }
];
const materials = new Map();
function material(color, roughness = .65, metalness = .05) {
  const key = `${color}:${roughness}:${metalness}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  return materials.get(key);
}
const cube = new THREE.BoxGeometry(1, 1, 1);
const sphere = new THREE.SphereGeometry(1, 16, 12);
const capsule = new THREE.CapsuleGeometry(.5, 1, 4, 8);
function mesh(parent, geo, color, position, size, name = '') {
  const m = new THREE.Mesh(geo, material(color)); m.position.set(...position); m.scale.set(...size);
  m.castShadow = true; m.receiveShadow = true; m.name = name; parent.add(m); return m;
}
function box(parent, color, p, s, name) { return mesh(parent, cube, color, p, s, name); }
function ellipsoid(parent, color, p, s, name) { return mesh(parent, sphere, color, p, s, name); }

// Models face the route (-Z). Mina's adult proportions and outfit are distinct from the squad.
export function createHuman({ captain = false, enemy = false, boss = false, variant = 0 } = {}) {
  const group = new THREE.Group();
  const coat = captain ? 0xeeeefa : enemy ? 0xd95e75 : [0x53a8c0, 0x6098b9, 0x488fa9][variant % 3];
  const pants = captain ? 0x665784 : enemy ? 0x65475f : 0x30435f;
  const skin = [0xeab38e, 0xb17a59, 0xf0c3a2, 0xcf9575][variant % 4];
  const torso = mesh(group, capsule, coat, [0, 1.18, 0], [.49, .35, .32]);
  box(group, pants, [0, .9, 0], [.48, .15, .31]);
  box(group, captain ? 0xb8a5e5 : 0x2f5065, [0, 1.23, .19], [.34, .39, .12]);
  box(group, 0x91e8db, [0, 1.29, .258], [.2, .045, .015]);
  for (const side of [-1, 1]) {
    box(group, 0xacc4ce, [side * .13, 1.08, -.18], [.13, .17, .07]);
    box(group, captain ? 0xa69ad6 : 0x42778e, [side * .29, 1.38, 0], [.15, .13, .3]);
  }
  const head = new THREE.Group(); head.position.y = 1.67; group.add(head);
  ellipsoid(head, skin, [0, 0, 0], [.215, .255, .2]);
  ellipsoid(head, skin, [-.215, -.02, 0], [.04, .065, .045]);
  ellipsoid(head, skin, [.215, -.02, 0], [.04, .065, .045]);
  ellipsoid(head, skin, [0, -.035, -.195], [.04, .055, .05]);
  for (const side of [-1,1]) {
    ellipsoid(head, 0xffffff, [side*.079,.032,-.179], [.047,.052,.025]);
    ellipsoid(head, captain ? 0x2c8e91 : 0x263b4e, [side*.079,.032,-.199], [.025,.035,.012]);
    box(head, 0x644747, [side*.08,.1,-.18], [.085,.014,.018]);
  }
  box(head, 0xba7769, [0,-.12,-.173], [.07,.012,.018]);
  const hair = captain ? 0xa38ace : enemy ? 0x593e56 : [0x393641, 0x543d31, 0x836443][variant % 3];
  ellipsoid(head, hair, [0, .16, .035], [.23, .15, .21]);
  if (captain) {
    for (const side of [-1,1]) ellipsoid(head,hair,[side*.19,-.025,.07],[.07,.25,.14]);
    const pony = new THREE.Group(); pony.position.set(.22,.08,.13); head.add(pony);
    ellipsoid(pony,hair,[.06,-.18,.08],[.11,.28,.12]);
    ellipsoid(pony,hair,[.05,-.36,.11],[.085,.17,.09]);
    ellipsoid(head,0x8ce7d7,[.22,.1,.14],[.07,.07,.07]);
    box(head,0xc6fff1,[.24,.1,.14],[.22,.045,.08]).rotation.z=.4;
    group.userData.pony=pony;
  } else {
    ellipsoid(head, coat, [0,.19,.015],[.245,.085,.22]);
    box(head,coat,[0,.16,-.15],[.35,.035,.26]);
  }
  box(head,0x253b51,[.23,-.02,0],[.05,.12,.1]);
  const legs = [], arms = [];
  for (const side of [-1,1]) {
    const leg = new THREE.Group(); leg.position.set(side*.14,.88,0); group.add(leg); legs.push(leg);
    mesh(leg,capsule,pants,[0,-.2,0],[.18,.25,.19]);
    const shin = new THREE.Group();shin.position.y=-.4;leg.add(shin);
    mesh(shin,capsule,pants,[0,-.16,0],[.15,.2,.16]);
    box(shin,0x667b8c,[0,-.02,-.08],[.16,.12,.06]);
    box(shin,0x233047,[0,-.34,-.055],[.2,.15,.33]);
    box(shin,0xa1aab4,[0,-.41,-.055],[.2,.025,.33]);
    leg.userData.shin=shin;
    const arm = new THREE.Group();arm.position.set(side*.32,1.38,0);group.add(arm);arms.push(arm);
    mesh(arm,capsule,coat,[0,-.16,0],[.17,.19,.17]);
    mesh(arm,capsule,coat,[0,-.35,-.12],[.14,.13,.14]).rotation.x=-.8;
    ellipsoid(arm,skin,[0,-.41,-.23],[.08,.08,.085]);
    box(arm,pants,[0,-.36,-.19],[.15,.11,.12]);
  }
  const rifle = new THREE.Group();rifle.position.set(.32,.95,-.38);group.add(rifle);
  box(rifle,0x283c4c,[0,0,0],[.12,.16,.5]);box(rifle,0x667f8a,[0,.025,-.37],[.055,.06,.3]);
  box(rifle,0x1d2e40,[0,-.13,.02],[.075,.2,.13]);box(rifle,0x9ef3de,[0,.095,-.1],[.06,.025,.12]);
  if (boss) { group.scale.setScalar(2.8);box(group,0x9566bd,[0,1.18,.3],[.65,.65,.28]); }
  group.userData.legs=legs;group.userData.arms=arms;group.userData.head=head;group.userData.torso=torso;
  group.userData.animate = (phase, firing = false) => {
    group.position.y = Math.abs(Math.sin(phase*2))*.035;
    legs.forEach((leg,i)=>{const stride=Math.sin(phase+i*Math.PI);leg.rotation.x=stride*.58;leg.userData.shin.rotation.x=Math.max(0,-stride)*.8;});
    arms.forEach((arm,i)=>arm.rotation.x=firing ? -.22 : Math.sin(phase+i*Math.PI)*.2);
    if(group.userData.pony) group.userData.pony.rotation.x=Math.sin(phase+1)*.2;
  };
  return group;
}

// One instanced batch per body part keeps 250 detailed squadmates affordable.
export class SquadBatch {
  constructor(scene, capacity = 250) {
    this.capacity=capacity;this.parts=[];this.dummy=createHuman();
    this.dummy.updateMatrixWorld(true);
    this.dummy.traverse(o=>{
      if(!o.isMesh)return;
      const batch=new THREE.InstancedMesh(o.geometry,o.material,capacity);
      batch.castShadow=true;batch.receiveShadow=true;batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      batch.frustumCulled=false;scene.add(batch);this.parts.push({source:o,batch});
    });
    this.matrix=new THREE.Matrix4();this.root=new THREE.Matrix4();this.q=new THREE.Quaternion();
    this.pos=new THREE.Vector3();this.size=new THREE.Vector3();
  }
  update(members,time,center,spawn=0,recruitFrom=0) {
    const n=Math.min(this.capacity,members.length);
    this.parts.forEach(p=>p.batch.count=n);
    for(let i=0;i<n;i++) {
      const m=members[i], born=m.index>=recruitFrom?Math.max(.01,Math.min(1,(1-spawn)*4)):1;
      this.dummy.userData.animate(time*10+i*1.7,true);this.dummy.updateMatrixWorld(true);
      const scale=(n>100?.52:.82)*born;
      this.pos.set(m.x*WORLD_WIDTH,0,-m.z*DEPTH);this.size.setScalar(scale);
      this.root.compose(this.pos,this.q,this.size);
      for(const p of this.parts){this.matrix.multiplyMatrices(this.root,p.source.matrixWorld);p.batch.setMatrixAt(i,this.matrix);}
    }
    this.parts.forEach(p=>p.batch.instanceMatrix.needsUpdate=true);
  }
}
function textTexture(text, color='#ffffff', width=512, height=256) {
  const c=document.createElement('canvas');c.width=width;c.height=height;
  const g=c.getContext('2d');g.clearRect(0,0,width,height);g.fillStyle=color;g.font='900 150px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(text,width/2,height/2,width-16);
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}
function sign(parent,text,color,p,size) {
  const texture=textTexture(text,color);const mat=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const m=new THREE.Mesh(new THREE.PlaneGeometry(...size),mat);m.position.set(...p);parent.add(m);return m;
}
function reinforcements(scene){
  const fleet=[];
  for(const limit of [30,60,100,150,200,250]){
    const group=new THREE.Group();scene.add(group);fleet.push({limit,group});
    const steel=0x243655,light=limit===250?0xffca58:0x56f5ff;
    for(const side of [-1,1]){
      const u=new THREE.Group();group.add(u);
      u.position.x=side*(limit===30?1.3:3.7);
      if(limit===30){
        u.add(createHuman());
        box(u,steel,[0,1.18,.2],[.72,.58,.23]);
        box(u,light,[0,1.32,.33],[.58,.08,.03]);
      }else if(limit===100){
        box(u,steel,[0,.65,0],[1.35,.78,2.5]);
        box(u,0x6689ae,[0,1.12,-.25],[1.1,.55,1.35]);
        box(u,light,[0,.8,1.26],[1.1,.11,.04]);
        for(const x of [-.67,.67])for(const z of [-.8,.8])ellipsoid(u,0x162239,[x,.4,z],[.2,.41,.41]);
      }else if(limit===150){
        box(u,steel,[0,1.95,0],[1.3,1.25,.9]);
        box(u,light,[0,2.72,0],[.72,.38,.6]);
        for(const d of [-1,1]){
          box(u,0x8ca7c9,[d*.8,1.9,0],[.48,1.25,.75]);
          box(u,steel,[d*.38,.75,0],[.5,1.4,.6]);
        }
      }else{
        ellipsoid(u,steel,[0,0,0],[.44,.33,.8]);
        box(u,light,[0,0,.69],[.45,.18,.22]);
        for(const d of [-1,1]){
          box(u,0xb1c7e3,[d*.78,0,0],[1.18,.12,.46]).rotation.y=d*-.42;
          if(limit===60)ellipsoid(u,light,[d*1.18,.1,0],[.48,.045,.48]);
        }
        if(limit===60)u.scale.setScalar(.65);
      }
    }
  }
  return fleet;
}
function gateModel(o) {
  const group=new THREE.Group();
  for(const side of [-1,1]) {
    const g=side<0?o.left:o.right, color=g.n<0?0xff647d:g.m?0xb8f86c:0x45dce8, xx=side*3;
    const pane=new THREE.Mesh(new THREE.PlaneGeometry(5.45,2.3),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.15,transparent:true,opacity:.35,side:THREE.DoubleSide,depthWrite:false,roughness:.25}));pane.position.set(xx,1.35,0);group.add(pane);
    for(const edge of [-1,1]) {box(group,0x2d475e,[xx+edge*2.74,1.25,0],[.14,2.5,.2]);box(group,color,[xx+edge*2.74,1.3,.12],[.055,2.35,.04]);}
    box(group,color,[xx,2.48,0],[5.6,.1,.18]);box(group,color,[xx,.08,0],[5.55,.06,.32]);
    sign(group,g.label||(g.m?'×':g.n>0?'+':'')+g.n,'#ffffff',[xx,1.42,.04],[g.label?5:3.3,1.6]);
  }
  return group;
}
export function disposeObject(root) {
  root.traverse(o=>{if(o.geometry && ![cube,sphere,capsule].includes(o.geometry))o.geometry.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material]){if(m.map){m.map.dispose();m.dispose();}else if(![...materials.values()].includes(m))m.dispose();}}});
}
export class WorldModel {
  constructor({withSigns=true}={}) {
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(palettes[0].sky);this.scene.fog=new THREE.Fog(palettes[0].sky,35,120);
    this.camera=new THREE.PerspectiveCamera(45,1,.1,180);
    this.scene.add(new THREE.HemisphereLight(0xe5f5ff,0x547181,2.4));
    const sun=new THREE.DirectionalLight(0xfff0d8,3.2);sun.position.set(-15,24,12);sun.castShadow=true;
    sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-18;sun.shadow.camera.right=18;sun.shadow.camera.top=20;sun.shadow.camera.bottom=-20;sun.shadow.camera.near=1;sun.shadow.camera.far=70;sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;this.scene.add(sun);this.sun=sun;
    this.fleet=reinforcements(this.scene);
    this.rubble=new THREE.InstancedMesh(cube,material(0x435476),36);
    this.rubble.frustumCulled=false;this.scene.add(this.rubble);
    this.ruins=new THREE.Group();this.scene.add(this.ruins);
    for(const side of [-1,1]){
      const tower=new THREE.Group();tower.position.set(side*8,0,-16);this.ruins.add(tower);
      box(tower,0x344668,[0,4,0],[2,8,2]);
      for(let i=1;i<8;i++)box(tower,0x82eaf8,[0,i,1],[1.7,.18,.05]);
      const strip=new THREE.Mesh(new THREE.PlaneGeometry(1.6,85),new THREE.MeshBasicMaterial({color:0x47fbff,transparent:true,opacity:.15,depthWrite:false,blending:THREE.AdditiveBlending}));
      strip.position.set(side*5,.025,-36);strip.rotation.x=-Math.PI/2;this.scene.add(strip);
    }
    this.water=new THREE.Mesh(new THREE.PlaneGeometry(300,300),new THREE.MeshStandardMaterial({color:palettes[0].water,roughness:.3,metalness:.25}));this.water.rotation.x=-Math.PI/2;this.water.position.set(0,-1.5,-50);this.water.receiveShadow=true;this.scene.add(this.water);
    this.road=box(this.scene,palettes[0].road,[0,-.3,-35],[12,.6,100]);
    for(const side of [-1,1]) {box(this.scene,0xf1f4ed,[side*6.2,.04,-35],[.35,.35,100]);box(this.scene,0x73e9d2,[side*6.15,.24,-35],[.1,.06,100]);}
    this.moving=new THREE.Group();this.scene.add(this.moving);
    for(let i=0;i<26;i++) {
      const zz=-i*4;
      for(const side of [-1,1]) {
        box(this.moving,0xbcd3d8,[side*5.7,.016,zz],[.08,.025,2.2]);
        if(i%3===0) {
          box(this.moving,0x38536b,[side*6.7,1.9,zz],[.13,3.8,.13]);
          box(this.moving,0x38536b,[side*6.3,3.8,zz],[.9,.12,.12]);
          box(this.moving,0xf5fff0,[side*5.93,3.72,zz],[.35,.08,.24]);
        }
      }
      box(this.moving,0x8fa9b6,[0,.015,zz],[.075,.025,1.3]);
    }
    // Harbour islands and a deliberately varied skyline.
    const city=new THREE.Group();this.scene.add(city);
    for(let i=0;i<38;i++)for(const side of [-1,1]) {
      const xx=side*(10+(i%3)*4),zz=-i*4.1-8,h=2+(Math.sin(i*27)+1)*5;
      const c=[0x92b6c9,0x698fa9,0xc2d3d8,0x799eb1][i%4];
      box(city,0x537c93,[xx,-.9,zz],[3.8,1,3.5]);
      box(city,c,[xx,h/2-1,zz],[2.8,h,2.7]);
      box(city,0xd6e6e7,[xx,h-1,zz],[3,.15,2.9]);
      for(let row=0;row<Math.min(7,h);row++) {
        box(city,0xc7efeb,[xx,-.3+row*.85,zz+1.36],[2.15,.25,.015]);
        box(city,0x567f99,[xx+1.41,-.3+row*.85,zz],[.015,.3,2]);
      }
    }
    const cityBatches=new Map();
    city.updateMatrixWorld(true);
    for(const source of [...city.children]) {
      const key=source.material.uuid;let batch=cityBatches.get(key);
      if(!batch){batch=[];cityBatches.set(key,batch);}batch.push(source);
    }
    for(const sources of cityBatches.values()) {
      const merged=new THREE.InstancedMesh(cube,sources[0].material,sources.length);
      sources.forEach((source,i)=>{merged.setMatrixAt(i,source.matrix);city.remove(source);});
      merged.castShadow=true;merged.receiveShadow=true;city.add(merged);
    }
    this.squad=new SquadBatch(this.scene);
    this.mina=createHuman({captain:true});this.scene.add(this.mina);
    this.ring=new THREE.Mesh(new THREE.TorusGeometry(.55,.025,6,48),new THREE.MeshBasicMaterial({color:0xdac8ff}));this.ring.rotation.x=Math.PI/2;this.ring.position.y=.035;this.scene.add(this.ring);
    this.objectModels=new Map();this.withSigns=withSigns;this.stage=-1;
    this.bulletBatch=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),new THREE.MeshBasicMaterial({color:0xffedac}),100);this.bulletBatch.frustumCulled=false;this.scene.add(this.bulletBatch);
    this.particleBatch=new THREE.InstancedMesh(cube,new THREE.MeshBasicMaterial({color:0xffffff}),400);this.particleBatch.frustumCulled=false;this.scene.add(this.particleBatch);
    this.temp=new THREE.Object3D();
    this.warnings=[];
    for(let i=0;i<3;i++) {
      const warning=new THREE.Mesh(new THREE.PlaneGeometry(3.6,20),new THREE.MeshBasicMaterial({color:0xff365f,transparent:true,opacity:.35,depthWrite:false}));
      warning.rotation.x=-Math.PI/2;warning.position.y=.03;warning.visible=false;this.scene.add(warning);this.warnings.push(warning);
    }
    this.weakLane=new THREE.Mesh(new THREE.PlaneGeometry(3.1,20),new THREE.MeshBasicMaterial({color:0x8dff77,transparent:true,opacity:.22,depthWrite:false}));this.weakLane.rotation.x=-Math.PI/2;this.weakLane.position.y=.035;this.weakLane.visible=false;this.scene.add(this.weakLane);
    this.beams=[];
    for(let i=0;i<2;i++){const beam=new THREE.Mesh(new THREE.CylinderGeometry(.18,.35,18,12),new THREE.MeshBasicMaterial({color:0xffa05b,transparent:true,opacity:.8}));beam.rotation.x=Math.PI/2;beam.visible=false;this.scene.add(beam);this.beams.push(beam);}
    this.recruitRing=new THREE.Mesh(new THREE.RingGeometry(.7,.76,48),new THREE.MeshBasicMaterial({color:0xc8ff94,transparent:true,side:THREE.DoubleSide,depthWrite:false}));this.recruitRing.rotation.x=-Math.PI/2;this.scene.add(this.recruitRing);
  }
  resize(w,h) {
    this.width=w;this.height=h;this.camera.aspect=w/h;
    const mobile=w/h<.8;
    this.camera.fov=mobile?52:43;
    this.camera.position.set(mobile?0:1.4,mobile?14.5:11.5,mobile?19:14);
    this.camera.lookAt(0,0,mobile?-9:-12);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
  }
  screen(x,z,height=0) {
    const p=new THREE.Vector3(x*WORLD_WIDTH,height,-z*DEPTH).project(this.camera);
    return {x:(p.x*.5+.5)*this.width,y:(-.5*p.y+.5)*this.height,s:1/(1+z*.04)};
  }
  pointer(clientX) {
    const a=this.screen(0,0),b=this.screen(1,0);return Math.max(-.78,Math.min(.78,(clientX-a.x)/(b.x-a.x)));
  }
  update(s) {
    const theme=palettes[s.stage];
    const mobile=this.width/this.height<.8;
    const monster=s.objects.find(o=>o.type==='boss');
    const intro=monster?.mode==='intro'?Math.sin(Math.PI*monster.timer/1.7):0;
    const fov=(mobile?52:43)+(monster?.z>18?s.stage+(s.sector>=3?2:0):0)-intro*6;
    this.camera.fov+=(fov-this.camera.fov)*.12;this.camera.updateProjectionMatrix();
    const collapse=monster?.deathProgress||0;
    this.rubble.visible=collapse>0;
    if(collapse){
      for(let i=0;i<36;i++){
        const t=collapse*(1+i%4*.15);
        this.temp.position.set((i%2?1:-1)*(2+i%5+t*2),Math.max(.01,t*(5+i%7)-10*t*t),-10+i%8);
        this.temp.scale.set(.7,.22,.55);this.temp.rotation.set(t*i,.1*i,t*5);this.temp.updateMatrix();
        this.rubble.setMatrixAt(i,this.temp.matrix);
      }
      this.rubble.instanceMatrix.needsUpdate=true;
    }
    this.ruins.children.forEach((tower,i)=>tower.rotation.z=(i? -1:1)*(monster?.deathProgress||0)*1.45);
    this.fleet.forEach(({limit,group},i)=>{
      group.visible=s.count>=limit;
      if(!group.visible)return;
      const air=[60,200,250].includes(limit);
      group.position.set(s.x*2,air?3.2+Math.sin(s.time*3+i)*.35:0,[1,-4,1,-4,-8,1][i]);
      for(const unit of group.children){
        if(limit===30)unit.children[0].userData.animate(s.time*9);
        if(limit===150)unit.children.forEach((part,j)=>{if(j===3||j===5)part.position.z=Math.sin(s.time*9)*(j===3?1:-1)*.35;});
      }
    });
    this.camera.position.x+=((mobile?0:1.4)+s.x*.8-this.camera.position.x)*.07;
    this.camera.lookAt(s.x*.4,0,mobile?-9:-12);this.camera.updateMatrixWorld();
    if(this.stage!==s.stage) {this.stage=s.stage;this.scene.background.set(theme.sky);this.scene.fog.color.set(theme.sky);this.water.material.color.set(theme.water);this.road.material=material(theme.road);this.sun.color.set(theme.sun);}
    this.moving.position.z=(s.distance*DEPTH)%4;
    this.squad.update(s.members.slice(1),s.time,s.x,s.recruitPulse,s.recruitFrom);
    this.mina.visible=s.count>0;
    this.mina.position.set(s.x*WORLD_WIDTH,.03,-(s.front+.15)*DEPTH);
    this.mina.scale.setScalar(.85);this.mina.userData.animate(s.time*10,true);
    this.mina.rotation.y=s.victory?Math.PI:0;
    this.mina.userData.arms[0].rotation.z=s.victory?-2.65:0;
    this.mina.userData.head.children[10].scale.y=s.victory?.042:s.flash?.03:.012;
    this.mina.userData.head.children[6].rotation.z=s.flash?-.45:s.overdrive?.38:0;
    this.mina.userData.head.children[9].rotation.z=-this.mina.userData.head.children[6].rotation.z;
    this.mina.children[2].material=material([0xb8a5e5,0xff8356,0x34efdb][s.skin||0]);
    this.ring.position.set(this.mina.position.x,.03,this.mina.position.z);this.ring.visible=this.mina.visible;
    this.recruitRing.visible=s.recruitPulse>0;
    this.recruitRing.position.set(s.x*WORLD_WIDTH,.04,-s.front*DEPTH*.5);this.recruitRing.scale.setScalar(1+(1-s.recruitPulse)*5);this.recruitRing.material.opacity=s.recruitPulse*.65;
    const current=new Set(s.objects);
    for(const [o,m] of this.objectModels)if(!current.has(o)){this.scene.remove(m);disposeObject(m);this.objectModels.delete(o);}
    for(const o of s.objects) {
      let m=this.objectModels.get(o);
      if(!m){
        if(o.type==='gate') m=this.withSigns?gateModel(o):new THREE.Group();
        else if(o.type==='boss')m=createMonster(o.species??s.stage);
        else if(o.type==='enemy')m=createHuman({enemy:true});
        else {m=new THREE.Group();if(o.type==='barrier'){box(m,0xf0796d,[0,.45,0],[3.8,.9,.6]);for(let i=-2;i<3;i++)box(m,0xffe5a0,[i*.65,.48,.31],[.25,.7,.025]).rotation.z=-.4;}
          else {box(m,0xffcf5b,[0,.6,0],[.75,.75,.75]);box(m,0xfff5bc,[0,.61,.4],[.16,.5,.02]);box(m,0xfff5bc,[0,.61,.4],[.5,.16,.02]);}}
        this.scene.add(m);this.objectModels.set(o,m);
      }
      m.visible=!o.done&&o.z>-.5&&o.z<95&&(!(o.type==='enemy'||o.type==='boss')||o.hp>0||o.mode==='dying');
      m.position.set((o.x||0)*WORLD_WIDTH,0,-o.z*DEPTH);
      if(o.type==='boss')m.userData.animate(s.time,o);
      else if(m.userData.animate){m.rotation.y=Math.PI;m.userData.animate(s.time*8);}
      if(o.type==='pickup'){m.rotation.y=s.time;m.position.y=.12+Math.sin(s.time*3)*.12;}
    }
    this.warnings.forEach((warning,i)=>{
      warning.visible=!!s.attack?.lanes?.[i] || (s.attack?.lanes?.[i]===0);
      if(warning.visible){warning.position.set(s.attack.lanes[i]*WORLD_WIDTH,.03,-5);warning.material.opacity=s.attack.active?.62:.2+Math.sin(s.time*20)*.09;}
    });
    const boss=s.objects.find(o=>o.type==='boss');
    this.weakLane.visible=boss?.mode==='exposed';
    if(this.weakLane.visible)this.weakLane.position.set(boss.weakLane*WORLD_WIDTH,.035,-5);
    this.beams.forEach((beam,i)=>{beam.visible=!!s.attack?.active&&['breath','nova','sweep'].includes(s.attack.kind)&&i<s.attack.lanes.length;if(beam.visible)beam.position.set(s.attack.lanes[i]*WORLD_WIDTH,.65,-5);});
    this.bulletBatch.count=Math.min(100,s.bullets.length);
    for(let i=0;i<this.bulletBatch.count;i++){const b=s.bullets[i];this.temp.position.set(b.x*WORLD_WIDTH,.9,-b.z*DEPTH);this.temp.scale.set(.045,.045,s.laser?1.35:.35);this.temp.updateMatrix();this.bulletBatch.setMatrixAt(i,this.temp.matrix);}this.bulletBatch.instanceMatrix.needsUpdate=true;
    this.particleBatch.count=Math.min(400,s.particles.length);
    for(let i=0;i<this.particleBatch.count;i++){const p=s.particles[i];this.temp.position.set(p.x*WORLD_WIDTH,Math.max(.05,p.y/50),-p.z*DEPTH);this.temp.scale.setScalar(.055*Math.min(1,p.life*2));this.temp.rotation.set(p.life*4,p.life*3,0);this.temp.updateMatrix();this.particleBatch.setMatrixAt(i,this.temp.matrix);this.particleBatch.setColorAt(i,new THREE.Color(p.color));}this.particleBatch.instanceMatrix.needsUpdate=true;if(this.particleBatch.instanceColor)this.particleBatch.instanceColor.needsUpdate=true;
  }
}

export function initialize3D() {
  const surface=document.createElement('canvas');surface.id='world3d';surface.setAttribute('aria-hidden','true');
  let renderer;
  try { renderer=new THREE.WebGLRenderer({canvas:surface,antialias:true,alpha:false,powerPreference:'high-performance'}); }
  catch { return null; }
  let quality=Math.min(window.devicePixelRatio||1,innerWidth<760?1.35:1.75),frames=0,stamp=performance.now();
  renderer.setPixelRatio(quality);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
  const world=new WorldModel();document.querySelector('main').prepend(surface);
  const resize=()=>{world.resize(innerWidth,innerHeight);renderer.setSize(innerWidth,innerHeight);};resize();window.addEventListener('resize',resize);
  surface.addEventListener('webglcontextlost',e=>{e.preventDefault();window.crowd3D=null;surface.hidden=true;});
  const api={world,renderer,screen:(...args)=>world.screen(...args),pointer:x=>world.pointer(x),render:s=>{
    if(++frames===90){
      const now=performance.now(),elapsed=now-stamp;frames=0;stamp=now;
      if(elapsed>2600&&elapsed<15000&&quality>.8){quality=Math.max(.8,quality-.25);renderer.setPixelRatio(quality);}
    }
    world.update(s);renderer.render(world.scene,world.camera);}};
  window.crowd3D=api;document.body.classList.add('has-3d');return api;
}
if(typeof window!=='undefined'&&typeof document!=='undefined')initialize3D();
