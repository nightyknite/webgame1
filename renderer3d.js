import {loadPilot} from './pilot.js?v=19';
import {Route,routePoint} from './route.js?v=17';
import * as THREE from './vendor/three.module.js';
import { createMonster } from './monster3d.js?v=22';
export { createMonster };

const WORLD_WIDTH = 6;
const DEPTH = .75;
const palettes = [
  { sky: 0x465998, water: 0x102440, road: 0x223452, edge: 0x6cf1dd, sun: 0xfff0cc },
  { sky: 0xc16278, water: 0x442946, road: 0x462c46, edge: 0xffd18d, sun: 0xffd1a8 },
  { sky: 0x472e87, water: 0x190f3b, road: 0x332650, edge: 0xbfadff, sun: 0xe4d8ff }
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

// Cross sections describe the fitted jacket, flared hem and padded boots.
function profile(rows,segments=16){
  const vertices=[],indices=[];
  rows.forEach(([height,width,depth,offset=0],j)=>{
    for(let i=0;i<segments;i++){
      const a=i*2*Math.PI/segments;
      vertices.push(Math.sin(a)*width,height,offset+Math.cos(a)*depth);
      if(j){
        const b=(j-1)*segments+i,c=(j-1)*segments+(i+1)%segments;
        indices.push(b,c,b+segments,c,c+segments,b+segments);
      }
    }
  });
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
const jacket=profile([[-.36,.01,.01],[-.35,.26,.18],[-.31,.265,.18],[-.19,.2,.15],[.05,.265,.18],[.16,.29,.16],[.22,.24,.145],[.26,.11,.1],[.27,.01,.01]],24);
const boot=profile([[-.41,.01,.01],[-.39,.107,.175,-.055],[-.32,.11,.164,-.055],[-.27,.094,.1],[-.16,.106,.108],[-.135,.096,.095],[-.13,.01,.01]]);
const lock=profile([[-.56,.001,.001,.15],[-.4,.065,.07,.11],[-.2,.098,.095,.06],[0,.065,.065],[.04,.01,.01]],20);
const fineSphere=new THREE.SphereGeometry(1,36,24);
const crowdSphere=new THREE.SphereGeometry(1,10,7);
const crowdLimb=new THREE.CapsuleGeometry(.5,1,3,6);
const sharedGeometry=new Set([cube,sphere,capsule,jacket,boot,lock,fineSphere,crowdSphere,crowdLimb]);

function createRoadEnemy(kind){
  const model=createHuman({enemy:true});
  if(!kind)return model;
  const trim=new THREE.Group();
  model.add(trim);model.userData.trim=trim;
  if(kind==='guard'){
    model.scale.setScalar(1.24);
    for(const d of [-1,1]){
      const panel=new THREE.Group();panel.position.set(d*.34,1,-.51);
      panel.rotation.y=-d*.28;trim.add(panel);
      box(panel,0x331733,[0,0,0],[.66,1.48,.15]);
      box(panel,0xff6732,[0,0,-.09],[.59,1.38,.05]);
      box(panel,0x542643,[0,.04,-.13],[.51,1.06,.05]);
      for(const y of [-.23,.16])box(panel,0xffd77c,[0,y,-.17],[.53,.125,.02]).rotation.z=-d*.49;
    }
  }else if(kind==='seeker'){
    for(const d of [-1,1]){
      for(let i=0;i<3;i++){
        const fin=mesh(trim,new THREE.ConeGeometry(.14,.92-i*.12,5),i===0?0xff3269:0xc52c6b,
          [d*(.65-i*.08),1.69-i*.23,.2],[1,1,1]);
        fin.rotation.z=-d*1.08;
      }
    }
  }else if(kind==='prism'){
    trim.position.y=2.72;
    mesh(trim,new THREE.OctahedronGeometry(.44),0xffd342,[0,0,0],[.85,1.45,.85]);
    mesh(trim,new THREE.TorusGeometry(.64,.04,6,32),0xfff0a4,[0,0,0],[1,1,1]).rotation.x=.68;
    for(const d of [-1,1])ellipsoid(model,0xffda56,[d*.40,1.38,0],[.23,.21,.23]);
  }
  return model;
}

// Models face the route (-Z). Mina's adult proportions and outfit are distinct from the squad.
export function createHuman({ captain = false, enemy = false, boss = false, variant = 0 } = {}) {
  const group = new THREE.Group();
  const coat = captain ? 0xeeeefa : enemy ? 0xcf2947 : [0x53a8c0, 0x6098b9, 0x488fa9][variant % 3];
  const pants = captain ? 0x665784 : enemy ? 0x371c3a : 0x152345;
  const skin = [0xeab38e, 0xb17a59, 0xf0c3a2, 0xcf9575][variant % 4];
  const torso = mesh(group,jacket,coat,[0,1.22,0],[1,1,1],'jacket');
  box(group, pants, [0, .9, 0], [.48, .15, .31]);
  box(group, captain ? 0xb8a5e5 : pants, [0, 1.23, .19], [.39, .4, .13]);
  for(const side of [-1,1]){
    box(group,enemy?0xff953e:0x7bfffc,[side*.074,1.25,.268],[.19,.075,.025]).rotation.z=side*.54;
    box(group,pants,[side*.17,1.29,.16],[.052,.34,.065]).rotation.z=-side*.2;
  }
  ellipsoid(group,captain?0xa291f5:pants,[0,1.47,.02],[.25,.092,.219]);
  for (const side of [-1, 1]) {
    box(group, 0xacc4ce, [side * .13, 1.08, -.18], [.13, .17, .07]);
    ellipsoid(group,captain?0xd1c2ff:enemy?0xff683a:0xc9ddff,[side*.295,1.36,0],[.145,.142,.181]);
  }
  const head = new THREE.Group(); head.position.y = 1.67; group.add(head);
  if (captain) {
    ellipsoid(head, skin, [0, 0, 0], [.215, .255, .2]);
    ellipsoid(head, skin, [-.215, -.02, 0], [.04, .065, .045]);
    ellipsoid(head, skin, [.215, -.02, 0], [.04, .065, .045]);
    ellipsoid(head, skin, [0, -.035, -.195], [.04, .055, .05]);
    for (const side of [-1,1]) {
      ellipsoid(head, 0xffffff, [side*.079,.032,-.179], [.047,.052,.025]);
      ellipsoid(head, 0x2c8e91, [side*.079,.032,-.199], [.025,.035,.012]);
      box(head, 0x644747, [side*.08,.1,-.18], [.085,.014,.018]);
    }
    box(head, 0xba7769, [0,-.12,-.173], [.07,.012,.018]);
    const hair = 0xa38ace;
    ellipsoid(head,hair,[0,.09,.055],[.232,.211,.213]);
    head.traverse(o=>{if(o.geometry===sphere)o.geometry=fineSphere;});
    for(let i=-4;i<=4;i++){
      const fringe=mesh(head,lock,i%2?0xb59cde:hair,[i*.04,.22,-.135],[.6,.31+Math.abs(i)*.06,.65]);
      fringe.rotation.z=.28-i*.12;fringe.rotation.x=.54;
      const strand=mesh(head,lock,i%2?hair:0x967aca,[i*.047,.18,.15],[.75,.65+.13*Math.cos(i),.8]);
      strand.rotation.z=i*.09;
    }
    for (const side of [-1,1]) ellipsoid(head,hair,[side*.19,-.025,.07],[.07,.25,.14]);
    const pony = new THREE.Group(); pony.position.set(.22,.08,.13); head.add(pony);
    for(let i=-2;i<=2;i++){
      const strand=mesh(pony,lock,[0x9872c9,0xb79bea,0xd9c9ff,0xae88da,0x8962bf][i+2],[.04,i*.022,.05],[.8,1.35-Math.abs(i)*.12,.88]);
      strand.rotation.z=.17+i*.16;strand.rotation.x=-.3+i*.15;
    }
    const tails=[];
    for(const side of [-1,1]){
      const hem=mesh(group,lock,0xf5f0ff,[side*.13,1.02,.15],[1.7,.88,.52]);
      hem.rotation.z=side*.25;tails.push(hem);
    }
    group.userData.tails=tails;
    ellipsoid(head,0x8ce7d7,[.22,.1,.14],[.07,.07,.07]);
    box(head,0xc6fff1,[.24,.1,.14],[.22,.045,.08]).rotation.z=.4;
    group.userData.pony=pony;
  } else {
    // A continuous visor, inset ear pieces and a swept crown read at squad scale.
    const signal=enemy?0xff922c:0x57ffef;
    ellipsoid(head,pants,[0,.035,0],[.269,.265,.253],'visor');
    ellipsoid(head,coat,[0,.155,.024],[.287,.193,.267],'helmet');
    box(head,enemy?0x42172f:0xdcefff,[0,.289,.085],[.093,.058,.242]).rotation.x=.39;
    box(head,signal,[0,.103,.258],[.272,.055,.025]);
    for(const side of [-1,1]){
      ellipsoid(head,coat,[side*.246,0,.015],[.059,.125,.123]);
      box(head,signal,[side*.108,.026,-.232],[.224,.052,.058],'visor-light').rotation.z=side*.28;
      if(enemy)box(head,coat,[side*.234,.192,.046],[.088,.388,.125]).rotation.z=-side*.46;
    }
    if(enemy)head.traverse(o=>{if(o.geometry===sphere)o.geometry=fineSphere;});
  }
  const legs = [], arms = [];
  for (const side of [-1,1]) {
    const leg = new THREE.Group(); leg.position.set(side*.14,.88,0); group.add(leg); legs.push(leg);
    mesh(leg,capsule,pants,[0,-.2,0],[.18,.25,.19]);
    const shin = new THREE.Group();shin.position.y=-.4;leg.add(shin);
    mesh(shin,capsule,pants,[0,-.16,0],[.15,.2,.16]);
    box(shin,0x667b8c,[0,-.02,-.08],[.16,.12,.06]);
    mesh(shin,boot,0x233047,[0,0,0],[1,1,1]);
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
  group.userData.animate = (phase, firing = false, running=1) => {
    const swing=Math.sin(phase)*running, lift=Math.cos(phase*2)*running;
    group.position.y=.033+lift*.032;
    torso.rotation.y=-swing*.16;
    torso.rotation.x=.13;
    head.rotation.y=swing*.055;
    head.rotation.x=-.04+lift*.025;
    legs.forEach((leg,i)=>{
      const t=phase+i*Math.PI;
      leg.rotation.x=.08+running*(.13+.61*Math.sin(t));
      leg.userData.shin.rotation.x=-.12-running*1.02*Math.pow((1+Math.sin(t+1.3))*.5,2);
    });
    arms.forEach((arm,i)=>arm.rotation.x=(firing?.36:.12)-running*Math.sin(phase+i*Math.PI)*(firing?.28:.55));
    if(group.userData.pony){
      group.userData.tails.forEach((hem,i)=>hem.rotation.x=-.24-running*.55+Math.sin(phase+i*3)*.14);
      group.userData.pony.rotation.x=-.48+Math.sin(phase*2-.7)*.23;
      group.userData.pony.rotation.z=swing*.22;
    }
  };
  return group;
}

// At dense formations a runner is only a few pixels wide. Keep the same
// silhouette, materials and rig but swap in fewer rings for small surfaces.
const compactShapes=new Map([
  [crowdSphere,new THREE.SphereGeometry(1,6,4)],
  [crowdLimb,new THREE.CapsuleGeometry(.5,1,1,5)],
  [jacket,profile([[-.36,.255,.17],[-.19,.20,.15],[.16,.29,.16],[.25,.11,.1]],8)],
  [boot,profile([[-.41,.107,.175,-.055],[-.32,.11,.164,-.055],[-.16,.099,.098]],6)]
]);

export class SquadBatch {
  constructor(scene, capacity = 250) {
    this.capacity=capacity;this.parts=[];this.dummy=createHuman();
    this.dummy.updateMatrixWorld(true);
    this.dummy.traverse(o=>{
      if(o.name==='visor-light')return;
      if(!o.isMesh)return;
      const geometry=o.geometry===sphere?crowdSphere:o.geometry===capsule?crowdLimb:o.geometry;
      const colors={
        0x53a8c0:[0x09a7ba,0x396ede,0xd4e8ff,0x7662cd,0x10779e],
        0xeab38e:[0xeab38e,0x9b6349,0xf8cfac,0xc28365],
      }[o.material.color.getHex()];
      const batch=new THREE.InstancedMesh(geometry,colors?material(0xffffff):o.material,capacity);
      if(colors)for(let i=0;i<capacity;i++)batch.setColorAt(i,new THREE.Color(colors[(i*7+Math.floor(i/3))%colors.length]));
      batch.castShadow=true;batch.receiveShadow=true;batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      batch.frustumCulled=false;scene.add(batch);this.parts.push({source:o,batch,geometry,compact:compactShapes.get(geometry)??geometry});
    });
    this.matrix=new THREE.Matrix4();this.root=new THREE.Matrix4();this.q=new THREE.Quaternion();
    this.pos=new THREE.Vector3();this.size=new THREE.Vector3();
  }
  update(members,time,center,spawn=0,recruitFrom=0,lean=0,pace=1) {
    const n=Math.min(this.capacity,members.length);
    // Hysteresis prevents repeated geometry swaps around the threshold.
    if(n>=96)this.compact=true;
    if(n<80)this.compact=false;
    for(const p of this.parts){
      p.batch.count=n;
      p.batch.geometry=this.compact?p.compact:p.geometry;
    }
    this.q.setFromEuler(new THREE.Euler(.07,-lean*.28,-lean*.19));
    for(let i=0;i<n;i++) {
      const m=members[i], born=m.index>=recruitFrom?Math.max(.01,Math.min(1,(1-spawn)*4)):1;
      this.dummy.rotation.x=(pace-1)*.05;
      const rhythm=time*(9.6+.56*Math.sin(i*37))+i*1.7;
      this.dummy.userData.animate(rhythm,true,pace);this.dummy.updateMatrixWorld(true);
      const scale=(.87-.33*THREE.MathUtils.smoothstep(n,45,150))*born*(.96+.06*Math.sin(i*23));
      const sway=.05*Math.sin(rhythm*.5)*pace;
      this.pos.set(m.x*WORLD_WIDTH+sway,0,-m.z*DEPTH+.085*Math.cos(i*32));this.size.setScalar(scale);
      this.root.compose(this.pos,this.q,this.size);
      for(const p of this.parts){this.matrix.multiplyMatrices(this.root,p.source.matrixWorld);p.batch.setMatrixAt(i,this.matrix);}
    }
    this.parts.forEach(p=>p.batch.instanceMatrix.needsUpdate=true);
  }
}
// Paint the lettering and luminous frame in one pass per gate panel.
function gateTexture(g,color){
  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=256;
  const c=canvas.getContext('2d');
  const light='#'+color.toString(16).padStart(6,'0');
  const fill=c.createLinearGradient(0,0,0,256);
  fill.addColorStop(0,light+'aa');fill.addColorStop(.24,light+'26');
  fill.addColorStop(.65,light+'0c');fill.addColorStop(1,light+'99');
  c.fillStyle='#07152bed';c.fillRect(0,0,640,256);
  c.fillStyle=fill;c.fillRect(0,0,640,256);
  c.fillStyle=light+'14';
  for(let i=0;i<256;i+=8)c.fillRect(0,i,640,2);
  c.strokeStyle=c.fillStyle=light;c.lineWidth=6;c.strokeRect(4,4,632,248);
  for(const side of [-1,1]){
    c.save();c.translate(320,128);c.scale(side,1);
    for(const d of [-1,1]){
      c.fillRect(218,d*116-6,99,12);c.fillRect(300,d*93-25,15,50);
    }
    for(let j=0;j<2;j++){
      const x=242+j*25;
      c.beginPath();c.moveTo(x+17,-32);c.lineTo(x,0);c.lineTo(x+17,32);
      c.lineWidth=10;c.stroke();
    }
    c.restore();
  }
  c.textAlign='center';c.textBaseline='middle';c.font='900 italic 157px Arial';
  c.fillStyle='white';c.shadowBlur=22;c.shadowColor=light;
  c.fillText(g.label||(g.m?'×':g.n>0?'+':'')+g.n,316,140,416);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;return texture;
}
function reinforcements(scene){
  const fleet=[];
  for(const limit of [30,60,100,150,200,250]){
    const group=new THREE.Group();scene.add(group);fleet.push({limit,group});
    const steel=0x17213e,light=limit===250?0xffca58:0x2af8ee;
    material(light).emissive.set(light);
    for(const side of [-1,1]){
      const u=new THREE.Group();group.add(u);
      u.position.x=side*(limit===30?1.3:3.7);
      if(limit===30){
        u.add(createHuman());
        box(u,steel,[0,1.18,.2],[.72,.58,.23]);
        box(u,light,[0,1.32,.33],[.58,.08,.03]);
      }else if(limit===100){
        // Faceted canopy and twin tail fins on the escort skimmers.
        box(u,steel,[0,.59,0],[1.28,.48,2.12]);
        box(u,0x355886,[0,.872,-.05],[1.18,.27,1.97]).rotation.x=.065;
        box(u,0x0b2349,[0,1.05,-.14],[.98,.32,1.22]).rotation.x=.15;
        box(u,0xbcceef,[0,1.22,-.04],[.84,.07,.8]).rotation.x=.14;
        box(u,steel,[0,.995,.45],[.99,.11,.38]).rotation.x=.44;
        box(u,0x5683b5,[0,1.13,.93],[1.62,.085,.28]).rotation.x=-.13;
        for(const d of [-1,1]){
          box(u,light,[d*.385,.69,1.071],[.43,.085,.06]);
          box(u,0x76a8d7,[d*.674,.8,0],[.245,.34,2.2]).rotation.x=-.06;
          box(u,steel,[d*.58,1,.9],[.092,.48,.57]).rotation.z=-d*.28;
          box(u,light,[d*.395,1.266,-.04],[.046,.021,.76]).rotation.x=.14;
          for(const z of [-.78,.78])ellipsoid(u,0x121731,[d*.67,.4,z],[.2,.41,.41]);
        }
      }else if(limit===150){
        mesh(u,jacket,steel,[0,2.06,0],[2.36,1.8,2.5]);
        ellipsoid(u,0x152644,[0,2.67,0],[.41,.37,.36]);
        mesh(u,jacket,0x82a5d9,[0,2.89,-.02],[1.37,.79,2.12]);
        box(u,0x295687,[0,2.14,.44],[1,.79,.27]);
        box(u,light,[0,2.68,.32],[.44,.063,.08]);
        u.userData.legs=[];
        for(const d of [-1,1]){
          const leg=new THREE.Group();leg.position.set(d*.36,1.56,0);u.add(leg);
          u.userData.legs.push(leg);
          mesh(leg,capsule,steel,[0,-.47,0],[.44,.52,.44]);
          mesh(leg,boot,0x557395,[0,-.22,0],[2.43,3.25,2.1]);
          box(leg,light,[0,-.95,.245],[.25,.055,.055]);
          box(u,0x8ca7c9,[d*.76,2.47,0],[.79,.44,.84]).rotation.z=d*.25;
          box(u,0x2a5797,[d*.79,2.72,0],[.24,.12,.87]).rotation.z=d*.25;
          box(u,light,[d*.8,2.42,.43],[.51,.064,.034]).rotation.z=d*.25;
          box(u,0x436190,[d*.315,2.9,0],[.115,.57,.25]).rotation.z=-d*.3;
          box(u,0x365978,[d*.911,1.56,0],[.44,.51,.44]).rotation.z=d*.16;
          mesh(u,capsule,steel,[d*.86,1.82,0],[.43,.54,.48]);
          box(u,steel,[d*.285,2.15,.57],[.34,.93,.38]).rotation.z=-d*.16;
          box(u,light,[d*.285,2.14,.77],[.095,.59,.05]).rotation.z=-d*.16;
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
      // Static hull panels share one draw call per unit. Keep moving joints separate.
      if(limit===100||limit===150){
        const panels=u.children.filter(child=>child.geometry===cube);
        const hull=new THREE.InstancedMesh(cube,material(0xffffff),panels.length);
        panels.forEach((panel,i)=>{
          panel.updateMatrix();hull.setMatrixAt(i,panel.matrix);
          hull.setColorAt(i,panel.material.color.clone().add(panel.material.emissive));
          u.remove(panel);
        });
        hull.castShadow=hull.receiveShadow=true;u.add(hull);
      }
    }
  }
  return fleet;
}
function gateModel(o) {
  const group=new THREE.Group();
  for(const side of [-1,1]) {
    const g=side<0?o.left:o.right, color=g.n<0?0xff4264:g.m?0xb8ff35:0x11efff, xx=side*3;
    const panel=new THREE.MeshBasicMaterial({map:gateTexture(g,color),toneMapped:false,
      transparent:true,side:THREE.DoubleSide,depthWrite:false});
    const pane=new THREE.Mesh(new THREE.PlaneGeometry(5.52,2.4),panel);
    pane.position.set(xx,1.29,.12);group.add(pane);
    for(const edge of [-1,1])box(group,0x2d475e,[xx+edge*2.74,1.25,0],[.15,2.5,.2]);
    box(group,0x16233f,[xx,2.49,0],[5.6,.14,.18]);
    box(group,0x16233f,[xx,.08,0],[5.55,.1,.32]);
  }
  return group;
}
export function disposeObject(root) {
  root.traverse(o=>{if(o.geometry && !sharedGeometry.has(o.geometry))o.geometry.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material]){if(m.map){m.map.dispose();m.dispose();}else if(![...materials.values()].includes(m))m.dispose();}}});
}
// Tile a wet deck and window lights in world space, without external assets.
function surfaceMap(road,variant=0){
  const canvas=document.createElement('canvas');
  canvas.width=road?512:128;canvas.height=512;
  const c=canvas.getContext('2d');
  let seed=123+variant;
  function rand(){seed=(seed*16807)%2147483647;return seed/2147483647;}
  if(road){
    c.fillStyle='#202b47';c.fillRect(0,0,512,512);
    for(let side=0;side<2;side++){
      c.save();if(side){c.translate(512,0);c.scale(-1,1);}
      const glow=c.createLinearGradient(0,0,145,0);
      glow.addColorStop(0,'#4256af44');glow.addColorStop(1,'#a879ff00');
      c.fillStyle=glow;c.fillRect(0,0,145,512);
      for(let i=0;i<1300;i++){
        c.fillStyle='rgba(120,225,255,'+rand()*.18+')';c.fillRect(rand()**3*96,rand()*512,rand()*22,1);
      }
      c.fillStyle='#0c192f';c.fillRect(26,0,2,512);c.fillRect(164,0,1,512);
      for(let y=0;y<512;y+=32){
        c.fillStyle='#b8d8ff88';c.fillRect(31,y,3,12);
        c.fillStyle='#14223b';c.fillRect(3,y,14,5);
      }
      for(let y=0;y<512;y+=128){
        c.fillStyle='#0c152e';c.fillRect(38,y+5,11,3);c.fillRect(38,y+119,11,3);
        c.fillStyle='#a0b8df77';c.fillRect(38,y+5,3,2);c.fillRect(38,y+119,3,2);
        for(let j=0;j<5;j++){
          c.fillStyle='#bddfff55';c.fillRect(10,y+55+j*5,9,2);
        }
      }
      c.restore();
    }
    for(let y=0;y<512;y+=128){
      c.fillStyle='#101c33';c.fillRect(0,y,512,2);
      c.fillStyle='#6682a4';c.fillRect(0,y+2,512,1);
    }
    for(let i=0;i<16000;i++){
      c.fillStyle=rand()>.5?'#ffffff10':'#00000022';c.fillRect(rand()*512,rand()*512,rand()*4,1);
    }
  }else{
    const light=['#61ddff','#fc76d7','#709fff','#ffb97d'][variant];
    c.fillStyle='#081331';c.fillRect(0,0,128,512);
    for(let y=8;y<505;y+=16){
      const office=rand();
      for(let x=7;x<123;x+=14){
        c.fillStyle=rand()+office*.38<.94?'#192a47':rand()<.12?'#ffd1a6':light;
        c.globalAlpha=.3+.64*rand();c.fillRect(x,y,variant%2?9:12,variant%2?10:6);
      }
      c.globalAlpha=1;
    }
    c.shadowColor=light;c.shadowBlur=10;c.fillStyle=light;
    c.fillRect(4,0,2,512);c.fillRect(120,0,2,512);
    for(const y of [4,24,450])c.fillRect(0,y,128,3);
    if(variant!==2){
      c.fillStyle='#0c1531';c.fillRect(16,42,31,228);
      c.fillStyle=light;c.fillRect(16,42,3,228);c.fillRect(44,42,3,228);
      c.textAlign='center';c.font='bold 22px sans-serif';
      Array.from(['NOVA','RUSH','','港湾区'][variant]).forEach((ch,i)=>c.fillText(ch,31,89+i*47));
    }
    c.shadowBlur=0;
    const fade=c.createLinearGradient(0,140,0,512);
    fade.addColorStop(0,'#090c2400');fade.addColorStop(1,'#0b163f99');
    c.fillStyle=fade;c.fillRect(0,0,128,512);
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;return map;
}

// The bridge bends after projection into route coordinates. Use its original
// UVs for light pools so the wet shoulder follows the curve at every distance.
function harbourLighting(deck,water){
  const grain=new Uint8Array(128*128);
  let seed=19;
  for(let i=0;i<grain.length;i++){
    seed=(seed*16807)%2147483647;
    grain[i]=seed%256;
  }
  const noise=new THREE.DataTexture(grain,128,128,THREE.RedFormat);
  noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
  noise.magFilter=noise.minFilter=THREE.LinearFilter;noise.needsUpdate=true;
  const uniforms={
    grainMap:{value:noise}, flow:{value:new THREE.Vector2()}, neon:{value:new THREE.Color()},
    bossDepth:{value:-100}, formation:{value:new THREE.Vector3()},
    gates:{value:[new THREE.Vector3(),new THREE.Vector3()]}
  };
  function paint(mat,code){
    mat.customProgramCacheKey=()=>code;
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader='varying vec2 surfaceUV;\n'+shader.vertexShader.replace(
        '#include <uv_vertex>','#include <uv_vertex>\n surfaceUV=uv;');
      shader.fragmentShader=`
        varying vec2 surfaceUV;
        uniform sampler2D grainMap;
        uniform vec2 flow;
        uniform vec3 neon, formation, gates[2];
        uniform float bossDepth;
        float grain(vec2 p){return texture2D(grainMap,p).r;}
      `+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+code);
    };
  }
  paint(water,`
    vec2 p=(surfaceUV-.5)*300.;
    float ripple=grain(p*vec2(.013,.12)+flow.y*.025);
    ripple+=grain(p*vec2(.004,.04)-flow.y*.012)-1.;
    float x=abs(p.x)+ripple*.93;
    float pier=abs(fract((p.y+flow.x-70.)/12.3+.5)-.5)*2.;
    float lights=grain(vec2(x*.04,ripple*.012));
    vec3 tint=mix(neon,vec3(.36,.18,.88),smoothstep(.64,.96,lights));
    totalEmissiveRadiance+=tint*(.006+.29*pow(lights,5.)+.07*pow(1.-pier,6.))*
      (.15+1.5*pow(.5+.5*ripple,2.));
  `);
  paint(deck,`
    vec2 p=vec2((surfaceUV.x-.5)*12.,surfaceUV.y*100.-15.);
    float lane=p.y+flow.x;
    vec2 st=vec2(p.x,lane);
    float wet=grain(st*vec2(.025,.23))*.55+grain(st*vec2(.035,.019))*.45;
    float edge=6.-abs(p.x);
    float lamp=abs(fract(lane/12.+.5)-.5)*12.;
    vec3 light=neon*(.025+.45*exp(-lamp*lamp*.24))*exp(-edge*1.36);
    light+=mix(vec3(.19,.08,.48),neon,step(0.,p.x))*.045*exp(-abs(edge-1.65)*1.7);
    for(int j=0;j<2;j++){
      vec3 gate=gates[j];
      float dz=p.y-gate.x;
      float kind=p.x<0.?gate.y:gate.z;
      vec3 hue=kind<0.?vec3(1.,.035,.15):kind>0.?vec3(.51,1.,.03):vec3(.01,.78,1.);
      light+=hue*(.26*exp(-abs(dz)*1.55)+.07*exp(-abs(dz+1.3)*.54))*
        smoothstep(0.,.9,edge)*smoothstep(0.,.45,abs(p.x));
    }
    vec2 squad=(p-formation.xy)/vec2(formation.z,1.6+formation.y);
    vec2 boss=vec2(p.x*.31,(p.y-bossDepth)*.45);
    float shade=max(.78*exp(-dot(squad,squad)),.91*exp(-dot(boss,boss)));
    diffuseColor.rgb*=1.-shade;
    totalEmissiveRadiance+=light*(.14+wet*wet*3.)*(1.-shade);
  `);
  return (state,travel,color,boss)=>{
    uniforms.flow.value.set(travel,state.calm?0:state.time);
    uniforms.neon.value.set(color);
    uniforms.bossDepth.value=boss?boss.z*DEPTH:-100;
    uniforms.formation.value.set(state.x*WORLD_WIDTH,state.front*DEPTH*.5,Math.min(3.6,.55+Math.sqrt(state.count)*.32));
    let j=0;
    const tint=g=>g.n<0?-1:g.m?1:0;
    for(const o of state.objects){
      if(o.type!=='gate'||o.done||o.z<0||o.z>=40)continue;
      uniforms.gates.value[j++].set(o.z*DEPTH,tint(o.left),tint(o.right));
      if(j===2)break;
    }
    while(j<2)uniforms.gates.value[j++].set(-100,0,0);
  };
}

// One transparent batch for the lamps, collectible lights and exposed core.
class LightGlints {
  constructor(scene){
    const c=document.createElement('canvas');c.width=c.height=96;
    const g=c.getContext('2d'),falloff=g.createRadialGradient(48,48,0,48,48,48);
    for(const [r,a] of [[0,1],[.07,.8],[.21,.37],[.52,.11],[1,0]])falloff.addColorStop(r,'rgba(255,255,255,'+a+')');
    g.fillStyle=falloff;g.fillRect(0,0,96,96);
    const material=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,
      blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
    this.batch=new THREE.InstancedMesh(new THREE.PlaneGeometry(),material,48);
    this.batch.frustumCulled=false;
    this.batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.point=new THREE.Vector3();this.temp=new THREE.Object3D();this.color=new THREE.Color();
    scene.add(this.batch);
  }
  place(x,y,z,width,height,color,intensity){
    const {batch,temp}=this;
    if(batch.count>=batch.instanceMatrix.count)return;
    temp.position.set(x,y,z);temp.scale.set(width,height,1);temp.updateMatrix();
    batch.setMatrixAt(batch.count,temp.matrix);
    batch.setColorAt(batch.count++,this.color.set(color).multiplyScalar(intensity));
  }
  update(world,travel,theme,stage){
    const batch=this.batch;batch.count=0;
    this.temp.quaternion.copy(world.camera.quaternion);
    for(let z=-(travel%12);z<55;z+=12){
      const p=routePoint(z,travel,stage);
      for(const side of [-1,1])this.place(p.x+side*5.93,p.y+3.75,-z+.18,2.45,1.4,theme.edge,.87);
    }
    for(const [o,model] of world.objectModels){
      if(!model.visible)continue;
      if(o.type==='pickup'){
        const p=model.position;
        this.place(p.x,p.y+.62,p.z+.49,2.8,2.8,0xffa626,.85);
      }
      if(o.type==='boss'&&model.userData.core.visible){
        const p=model.userData.core.getWorldPosition(this.point);
        this.place(p.x,p.y,p.z+.36,3.5,3.5,0x5bffb6,.82);
      }
    }
    batch.instanceMatrix.needsUpdate=true;
    batch.instanceColor.needsUpdate=true;
  }
}

export class WorldModel {
  constructor({withSigns=true}={}) {
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(palettes[0].sky);this.scene.fog=new THREE.Fog(palettes[0].sky,24,89);
    this.camera=new THREE.PerspectiveCamera(45,1,.1,180);
    this.scene.add(new THREE.HemisphereLight(0xdae9ff,0x72519c,1.85));
    const sun=new THREE.DirectionalLight(0xfff0d8,2.85);sun.position.set(-15,24,12);sun.castShadow=true;
    sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-18;sun.shadow.camera.right=18;sun.shadow.camera.top=20;sun.shadow.camera.bottom=-20;sun.shadow.camera.near=1;sun.shadow.camera.far=70;sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;this.scene.add(sun);this.sun=sun;
    const rim=new THREE.DirectionalLight(0x72eaff,4.1);
    rim.position.set(6,5,-10);this.scene.add(rim);this.rim=rim;
    this.fleet=reinforcements(this.scene);
    this.rubble=new THREE.InstancedMesh(cube,material(0x435476),36);
    this.rubble.frustumCulled=false;this.scene.add(this.rubble);
    this.ruins=new THREE.Group();this.scene.add(this.ruins);
    for(const side of [-1,1]){
      const tower=new THREE.Group();tower.position.set(side*8,0,-16);this.ruins.add(tower);
      box(tower,0x152441,[0,3.15,0],[1.56,9.7,1.65]);
      box(tower,0x233651,[0,7.88,0],[1.85,.39,2]);
      for(let i=0;i<3;i++){
        const brace=box(tower,0x82eaf8,[side*.312,5.5+i*.66,.85],[.74,.14,.07]);
        brace.rotation.z=side*.55;
        const mirror=brace.clone();mirror.position.x*=-1;mirror.rotation.z*=-1;tower.add(mirror);
      }
      box(tower,0x82eaf8,[side*.73,3.15,.829],[.055,9.1,.06]);
      box(tower,0x355377,[0,1.7,.829],[.3,4.66,.06]);
    }
    this.water=new THREE.Mesh(new THREE.PlaneGeometry(300,300),new THREE.MeshStandardMaterial({color:palettes[0].water,roughness:.86,metalness:.55}));this.water.rotation.x=-Math.PI/2;this.water.position.set(0,-1.5,-50);this.water.receiveShadow=true;this.scene.add(this.water);
    if(withSigns){
      this.glints=new LightGlints(this.scene);
      this.deck=surfaceMap(true);this.deck.repeat.y=100/12;
      this.deckMaterial=new THREE.MeshStandardMaterial({map:this.deck,roughness:.54,metalness:.27});
      this.lightSurfaces=harbourLighting(this.deckMaterial,this.water.material);
    }
    this.road=box(this.scene,palettes[0].road,[0,-.3,-35],[12,.6,100]);
    this.moving=new THREE.Group();this.scene.add(this.moving);
    for(let i=-4;i<32;i++) {
      const zz=-i*4;
      for(const side of [-1,1]) {
        box(this.moving,0xbcd3d8,[side*5.7,.016,zz],[.08,.025,2.2]);
        if(i%3===0) {
          box(this.moving,0x38536b,[side*6.7,1.84,zz],[.13,3.98,.13]);
          box(this.moving,0x38536b,[side*6.31,-.074,zz],[1,.2,.32]);
          box(this.moving,0x38536b,[side*6.3,3.8,zz],[.9,.12,.12]);
          box(this.moving,0xf5fff0,[side*5.93,3.72,zz],[.35,.08,.24]);
        }
      }
      box(this.moving,0x8fa9b6,[0,.015,zz],[.075,.025,1.3]);
    }
    // Harbour islands and a deliberately varied skyline.
    const city=this.city=new THREE.Group();this.scene.add(city);
    for(let i=0;i<62;i++)for(const side of [-1,1]) {
      const xx=side*(12+(i%3)*4),zz=-i*4.1+20,h=2+(Math.sin(i%24*27)+1)*5;
      const c=[0x192749,0x243250,0x182544,0x253450][i%4];
      box(city,0x10203f,[xx,-1.22,zz],[3.65,1.5,3.4]);
      box(city,0x364767,[xx,-.5,zz],[3.84,.15,3.55]);
      box(city,0x82eaf8,[xx,-.69,zz+1.71],[3.24,.065,.04]);
      box(city,c,[xx,h/2-1,zz],[2.8,h,2.7]);
      box(city,0x263553,[xx,h-1,zz],[3,.15,2.9]);
      box(city,0x1b2943,[xx+.4,h-.7,zz],[1.3,.6,1.5]);
      const mast=i%2===0?1.7:.52;
      box(city,0x1b2943,[xx+.4,h-.4+mast*.5,zz],[.07,mast,.07]);
      box(city,0xff487c,[xx+.4,h-.4+mast,zz],[.12,.16,.12]);
    }
    for(const color of [0x82eaf8,0xff487c,0xf5fff0]){
      const light=material(color);light.emissive.set(color);light.emissiveIntensity=1.5;
    }
    const towers=[0x192749,0x243250,0x182544,0x253450];
    if(withSigns)towers.forEach((color,i)=>{
      const mat=material(color);
      mat.map=mat.emissiveMap=surfaceMap(false,i);
      mat.color.set(0x536088);mat.emissive.set(0xffffff);mat.emissiveIntensity=.82;
    });
    for(const city of [this.moving,this.city]){
    const cityBatches=new Map();
    city.updateMatrixWorld(true);
    for(const source of city.children) {
      const key=source.material.uuid;let batch=cityBatches.get(key);
      if(!batch){batch=[];cityBatches.set(key,batch);}batch.push(source);
    }
    for(const sources of cityBatches.values()) {
      const merged=new THREE.InstancedMesh(cube,sources[0].material,sources.length);
      sources.forEach((source,i)=>{merged.setMatrixAt(i,source.matrix);city.remove(source);});
      merged.castShadow=true;merged.receiveShadow=true;city.add(merged);
    }
    }
    this.route=new Route(this.scene,this.road,this.moving);
    this.squad=new SquadBatch(this.scene);
    this.echoes=[];
    this.mina=createHuman({captain:true});this.scene.add(this.mina);
    this.ring=new THREE.Mesh(new THREE.TorusGeometry(.55,.025,6,48),new THREE.MeshBasicMaterial({color:0xdac8ff}));this.ring.rotation.x=Math.PI/2;this.ring.position.y=.035;this.scene.add(this.ring);
    this.objectModels=new Map();this.withSigns=withSigns;this.stage=-1;
    this.bulletBatch=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),new THREE.MeshBasicMaterial({color:0xffedac}),100);this.bulletBatch.frustumCulled=false;this.scene.add(this.bulletBatch);
    this.particleBatch=new THREE.InstancedMesh(cube,new THREE.MeshBasicMaterial({color:0xffffff}),400);this.particleBatch.frustumCulled=false;this.scene.add(this.particleBatch);
    this.temp=new THREE.Object3D();
    this.warnings=[];
    for(let i=0;i<3;i++) {
      const warning=new THREE.Mesh(new THREE.PlaneGeometry(3.66,20),new THREE.MeshBasicMaterial({color:0xff365f,transparent:true,opacity:.35,depthWrite:false}));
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
    const offset=routePoint(z*DEPTH,this.route.travel??0,this.route.stage??0);
    const p=new THREE.Vector3(x*WORLD_WIDTH+offset.x,height+offset.y,-z*DEPTH).project(this.camera);
    return {x:(p.x*.5+.5)*this.width,y:(-.5*p.y+.5)*this.height,s:1/(1+z*.04)};
  }
  pointer(clientX) {
    const a=this.screen(0,0),b=this.screen(1,0);return Math.max(-.78,Math.min(.78,(clientX-a.x)/(b.x-a.x)));
  }
  update(s) {
    const theme=palettes[s.stage];
    const mobile=this.width/this.height<.8;
    const monster=s.objects.find(o=>o.type==='boss');
    const intro=!s.calm&&monster?.mode==='intro'?Math.sin(Math.PI*monster.timer/1.7):0;
    const damping=1-Math.exp(-8*Math.min(.1,Math.max(0,s.time-(this.lastTime??s.time))));
    const bend=routePoint(25,s.distance*DEPTH,s.stage);
    const surge=!s.calm&&monster?.mode==='transform'?Math.sin(Math.PI*monster.timer/1.35):0;
    const action=!s.calm&&s.overdrive>0?3:0;
    const lift=s.calm?0:(s.transition||0);
    const roadFov=mobile&&monster?.z>18?2*Math.atan(.30/this.camera.aspect)*180/Math.PI:0;
    const fov=Math.max(roadFov,mobile?52+Math.max(0,s.count-80)*.026:43)+action+(monster?.z>18?s.stage+(s.sector>=3?2:0):0)-intro*6-surge*4;
    this.camera.fov+=(fov-this.camera.fov)*damping;this.camera.updateProjectionMatrix();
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
        if(limit===30)unit.children[0].userData.animate(s.time*9,false,this.pace??1);
        if(limit===150)unit.userData.legs.forEach((leg,j)=>leg.rotation.x=Math.sin(s.time*9+j*Math.PI)*.34*(this.pace??1));
      }
    });
    this.camera.position.x+=((mobile?0:1.4)+s.x*.8-this.camera.position.x)*damping;
    this.camera.position.y+=((mobile?14.5:11.5)-intro*1.55-surge*1.4-(action?1:0)+lift*10-this.camera.position.y)*damping;
    this.camera.lookAt(s.x*.4+bend.x*.23+(s.calm?0:s.lean||0)*.32,bend.y*.09,mobile?-9:-12);if(!s.calm)this.camera.rotateZ((s.lean||0)*-.014+Math.sin(s.time*86)*(s.shake||0)*.0009);this.camera.updateMatrixWorld();
    if(this.stage!==s.stage) {this.stage=s.stage;this.scene.background.set(theme.sky);this.scene.fog.color.set(theme.sky);this.water.material.color.set(theme.water);this.road.material=this.deckMaterial||material(theme.road);this.sun.color.set(theme.sun);this.rim.color.set(theme.edge);}
    if(s.endingTime!=null){
      const dawn=THREE.MathUtils.smoothstep(s.endingTime,0,6);
      this.scene.background.set(theme.sky).lerp(new THREE.Color(0xffccb0),dawn);
      this.scene.fog.color.copy(this.scene.background);
      this.sun.color.set(theme.sun).lerp(new THREE.Color(0xffc090),dawn);
      this.stage=-1;
    }
    const travel=s.distance*DEPTH;
    const dt=Math.max(0,Math.min(.1,s.time-(this.lastTime??s.time)));
    this.lastTime=s.time;
    const follow=1-Math.exp(-7*dt);
    if(this.deck)this.deck.offset.y=travel/12;
    this.lightSurfaces?.(s,travel,theme.edge,monster);
    this.moving.position.z=travel%12;
    this.route.update(travel,s.stage,theme.edge);
    this.city.position.z=travel%98.4;
    const desiredPace=s.victory?0:monster?.z<=18?Math.abs(s.lean||0):1+s.stage*.08;
    this.pace=(this.pace??desiredPace)+(desiredPace-(this.pace??desiredPace))*follow;
    this.stride=(this.stride??0)+dt*this.pace;
    const lean=s.lean||0;
    this.squad.update(s.members.slice(1),this.stride,s.x,s.recruitPulse,s.recruitFrom,lean,this.pace);
    this.mina.visible=s.count>0;
    this.mina.position.set(s.x*WORLD_WIDTH,.03,-(s.front+.95)*DEPTH);
    this.mina.scale.setScalar(1.24);this.mina.rotation.z=-lean*.24;
    this.victory=(this.victory||0)+((s.victory?1:0)-(this.victory||0))*follow;
    this.mina.rotation.y=this.victory*Math.PI-lean*.32;
    this.mina.userData.animate(this.stride*10,true,this.pace,{victory:this.victory,lean,skin:s.skin,time:s.time,overdrive:s.overdrive});
    while(this.echoes.length<(s.echoes?.length||0)){
      const clone=createHuman({captain:true});
      const glow=new THREE.MeshBasicMaterial({color:0xff94ee,transparent:true,opacity:.42,depthWrite:false});
      clone.traverse(part=>{
        if(part.isMesh){part.material=glow;part.castShadow=false;part.receiveShadow=false;}
      });
      this.scene.add(clone);this.echoes.push(clone);
    }
    this.echoes.forEach((clone,i)=>{
      clone.visible=s.echoes?.[i]!=null&&s.count>0;
      if(!clone.visible)return;
      clone.userData.animate(this.stride*10+i,true,this.pace);
      clone.position.set(s.echoes[i]*WORLD_WIDTH,.18+Math.sin(s.time*4+i)*.06,this.mina.position.z+.22);
      clone.rotation.y=this.mina.rotation.y;
    });
    if(!this.mina.userData.bones){
      this.mina.userData.arms[0].rotation.z=-2.65*this.victory;
      this.mina.userData.head.children[10].scale.y=s.victory?.042:s.flash?.03:.012;
      this.mina.userData.head.children[6].rotation.z=s.flash?-.45:s.overdrive?.38:0;
      this.mina.userData.head.children[9].rotation.z=-this.mina.userData.head.children[6].rotation.z;
      this.mina.children[2].material=material([0xb8a5e5,0xff8356,0x34efdb][s.skin||0]);
    }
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
        else if(o.type==='enemy')m=createRoadEnemy(o.kind);
        else {m=new THREE.Group();if(o.type==='barrier'){
          const w=o.width?o.width*WORLD_WIDTH:3.8;
          box(m,0x481732,[0,.5,0],[w,1,.64]);
          box(m,0xff4057,[0,.54,.31],[w,.76,.08]);
          const stripes=Math.floor(w/.55);
          for(let i=0;i<stripes;i++)box(m,0xffe7c2,[(i-(stripes-1)/2)*.55,.54,.36],[.2,.7,.025]).rotation.z=-.38;
          box(m,0xff8a77,[0,1.02,0],[w,.09,.64]);
        }
          else {box(m,0xffcf5b,[0,.6,0],[.75,.75,.75]);box(m,0xfff5bc,[0,.61,.4],[.16,.5,.02]);box(m,0xfff5bc,[0,.61,.4],[.5,.16,.02]);}}
        this.scene.add(m);this.objectModels.set(o,m);
      }
      m.visible=!o.done&&o.z>-.5&&o.z<95&&(!(o.type==='enemy'||o.type==='boss')||o.hp>0||o.mode==='dying');
      const offset=routePoint(o.z*DEPTH,travel,s.stage);
      m.position.set((o.x||0)*WORLD_WIDTH+offset.x,0,-o.z*DEPTH);
      if(o.type==='gate'){
        m.visible=m.visible&&o.z<40;
        m.scale.y=1-THREE.MathUtils.smoothstep(o.z,33,40);
      }
      if(o.type==='boss'){
        m.userData.animate(s.time,o);
        m.scale.setScalar(1.18*(1-.7*(o.deathProgress||0)));
      }
      else if(m.userData.animate){
        m.rotation.y=Math.PI;
        if(!o.freeze)m.userData.animate(s.time*(o.kind==='seeker'?13:8));
        else m.position.y=.04;
        const trim=m.userData.trim;
        if(o.kind==='prism')trim.rotation.y=s.time*3;
        if(o.kind==='guard')trim.rotation.x=o.freeze?-1.2:0;
        if(o.kind==='seeker')trim.rotation.y=o.freeze?0:Math.sin(s.time*11)*.22;
      }
      if(o.type==='pickup'){m.rotation.y=s.time;m.position.y=.12+Math.sin(s.time*3)*.12;}
      m.position.y+=offset.y;
    }
    this.glints?.update(this,travel,theme,s.stage);
    this.warnings.forEach((warning,i)=>{
      warning.visible=!!s.attack?.lanes?.[i] || (s.attack?.lanes?.[i]===0);
      if(warning.visible){warning.position.set(s.attack.lanes[i]*WORLD_WIDTH,.03,-5);warning.material.opacity=s.attack.active?.65:.29;}
    });
    this.bulletBatch.material.color.set(s.overdrive>0?0x94fffa:s.laser?0xff86ec:0xffedac);
    const boss=s.objects.find(o=>o.type==='boss');
    this.weakLane.visible=boss?.mode==='exposed';
    if(this.weakLane.visible)this.weakLane.position.set(boss.weakLane*WORLD_WIDTH,.035,-5);
    this.beams.forEach((beam,i)=>{beam.visible=!!s.attack?.active&&['breath','nova','sweep','inferno','eclipse'].includes(s.attack.kind)&&i<s.attack.lanes.length;if(beam.visible)beam.position.set(s.attack.lanes[i]*WORLD_WIDTH,.65,-5);});
    this.bulletBatch.count=Math.min(100,s.bullets.length);
    for(let i=0;i<this.bulletBatch.count;i++){const b=s.bullets[i];this.temp.rotation.set(0,0,0);const offset=routePoint(b.z*DEPTH,travel,s.stage);this.temp.position.set(b.x*WORLD_WIDTH+offset.x,.9+offset.y,-b.z*DEPTH);this.temp.scale.set(.059,.059,s.laser?1.35:.49);this.temp.updateMatrix();this.bulletBatch.setMatrixAt(i,this.temp.matrix);}this.bulletBatch.instanceMatrix.needsUpdate=true;
    this.particleBatch.count=Math.min(400,s.particles.length);
    for(let i=0;i<this.particleBatch.count;i++){const p=s.particles[i];const offset=routePoint(p.z*DEPTH,travel,s.stage);this.temp.position.set(p.x*WORLD_WIDTH+offset.x,Math.max(.05,p.y/50)+offset.y,-p.z*DEPTH);this.temp.scale.setScalar(.055*Math.min(1,p.life*2));this.temp.rotation.set(p.life*4,p.life*3,0);this.temp.updateMatrix();this.particleBatch.setMatrixAt(i,this.temp.matrix);this.particleBatch.setColorAt(i,new THREE.Color(p.color));}this.particleBatch.instanceMatrix.needsUpdate=true;if(this.particleBatch.instanceColor)this.particleBatch.instanceColor.needsUpdate=true;
  }
}

// Orthographic arena. Ground z is adjusted for the camera's 3:4 elevation
// so a unit on the ground projects onto the exact same point as the HUD.
// Eight columns of assault drones. Separate body, visor and walking struts
// share four draw calls, regardless of how many columns are still attacking.
function siegeColumns(parent){
  const body=new THREE.InstancedMesh(crowdSphere,material(0xc02b54),224);
  const visor=new THREE.InstancedMesh(cube,new THREE.MeshBasicMaterial({color:0xffbf70}),224);
  const legs=[-1,1].map(()=>new THREE.InstancedMesh(cube,material(0x513157),224));
  const parts=[body,visor,...legs],temp=new THREE.Object3D();
  parent.add(...parts);
  for(const part of parts)part.frustumCulled=false;
  return (m,t)=>{
    const set=(part,i,x,y,z,w,h,d)=>{
      temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.updateMatrix();
      part.setMatrixAt(i,temp.matrix);
    };
    m.ranks((i,x,y,u)=>{
      const step=Math.sin(t*11+i*1.9);
      const height=.39+.05*Math.abs(step),px=x*10,pz=y*12.5+.24;
      temp.rotation.set(0,Math.atan2(-u.dx,-u.dy),0);
      set(body,i,px,height,pz,.22,.23,.225);
      set(visor,i,px-u.dx*.17,height+.12,pz-u.dy*.17,.27,.08,.1);
      for(let side=0;side<2;side++){
        const d=side?1:-1;
        temp.rotation.x=d*step*.54;
        set(legs[side],i,px+d*u.dy*.12,.19,pz-d*u.dx*.12,.095,.34,.15);
      }
    });
    for(const part of parts){
      part.count=m.units.length*m.troops;
      part.instanceMatrix.needsUpdate=true;
    }
  };
}

class MissionWorld {
  constructor(){
    this.camera=new THREE.OrthographicCamera(-10,10,10,-10,.1,150);
    this.camera.position.set(0,40,30);
    this.camera.lookAt(0,0,0);
    this.scene=new THREE.Scene();
    this.scene.background=new THREE.Color(0x080f25);
    this.scene.fog=new THREE.FogExp2(0x152447,.007);
    this.scene.add(new THREE.HemisphereLight(0xeafaff,0x66508f,2.1));
    const light=new THREE.DirectionalLight(0xffdec7,3);
    light.position.set(-7,14,5);this.scene.add(light);
    const rim=new THREE.DirectionalLight(0x59afff,3);
    rim.position.set(6,4,-10);this.scene.add(rim);
    this.layers=[0,1,2].map(()=>{
      const layer=new THREE.Group();this.scene.add(layer);return layer;
    });
    const [arena,highway,reactor]=this.layers;
    const deck=surfaceMap(true);
    this.drawColumns=siegeColumns(reactor);
    const road=box(highway,0x283e61,[0,-.22,0],[20,.4,90]);
    road.material=new THREE.MeshStandardMaterial({map:deck});
    const far=road.clone();
    far.material=new THREE.MeshStandardMaterial({map:deck.clone()});
    highway.add(far);
    this.spans=[road,far];
    const gap=this.gap=new THREE.Group();highway.add(gap);
    this.ramp=new THREE.Group();gap.add(this.ramp);
    box(this.ramp,0x128ba4,[0,.34,.65],[5.3,.26,3]).rotation.x=.23;
    for(const sign of [-1,1]){
      box(this.ramp,0x75ffea,[sign*2.58,.52,.65],[.18,.17,3]).rotation.x=.23;
      box(gap,0xfe5a27,[0,-.18,sign*2.6-3.4],[19.6,.36,.28]);
    }
    this.chunks=[];
    for(let i=0;i<17;i++){
      const fragment=box(gap,i%3?0x475171:0xbc574c,[(i-8)*1.13,-.5,-2-i%4],[1.08,.55,1.8]);
      this.chunks.push(fragment);
    }
    this.markings=new THREE.Group();highway.add(this.markings);
    for(let side of [-1,1]){
      box(highway,0x73faff,[side*9.8,.08,0],[.16,.2,90]);
      for(let i=-12;i<=12;i++){
        box(this.markings,0xdfeaff,[side*3.1,.04,i*4],[.12,.04,2]);
        box(this.markings,0x427496,[side*10.4,.5,i*4],[.66,1,3.95]);
        box(this.markings,0x65ffff,[side*10.4,1.04,i*4],[.42,.08,1.8]);
      }
    }
    for(const group of [arena,reactor]){
      const tint=group===arena?0x42b7bd:0xaa72ff;
      box(group,group===arena?0x142b42:0x2b1e43,[0,-.3,0],[20,.54,25]);
      for(let i=-5;i<=5;i++){
        box(group,0x385277,[i*2,0,0],[.027,.025,25]);
        box(group,0x385277,[0,0,i*2.5],[20,.025,.027]);
      }
      for(const r of [2.5,5,7.5,9.7]){
        const ring=new THREE.Mesh(new THREE.RingGeometry(r-.06,r,96),new THREE.MeshBasicMaterial({color:tint,transparent:true,opacity:.44}));
        ring.rotation.x=-Math.PI/2;ring.position.y=.04;group.add(ring);
      }
      for(let side of [-1,1])for(let i=-4;i<=4;i++){
        box(group,0x405576,[10.55*side,.18,i*2.8],[1,.8,2.6]);
        box(group,tint,[10.55*side,.61,i*2.8],[.23,.06,1.7]);
      }
    }
    // A single batch for the skyline outside the playable area.
    const towers=new THREE.InstancedMesh(cube,material(0x34446f),160);
    const temp=new THREE.Object3D();
    for(let i=0;i<160;i++){
      const angle=i*2.4,r=18+i%13*2;
      temp.position.set(Math.cos(angle)*r,-8,Math.sin(angle)*r*1.3);
      temp.scale.set(2,4+Math.sin(i*57)*3,2);temp.updateMatrix();
      towers.setMatrixAt(i,temp.matrix);
    }
    this.scene.add(towers);
    const lights=new THREE.InstancedMesh(cube,new THREE.MeshBasicMaterial({color:0x5397ca}),160);
    for(let i=0;i<160;i++){
      towers.getMatrixAt(i,temp.matrix);
      temp.matrix.decompose(temp.position,temp.quaternion,temp.scale);
      temp.position.y+=temp.scale.y*.5+.02;
      temp.scale.set(1.6,.04,.08);
      temp.updateMatrix();lights.setMatrixAt(i,temp.matrix);
    }
    this.scene.add(lights);
    this.player=new THREE.Group();arena.add(this.player);
    this.mina=createHuman({captain:true});this.player.add(this.mina);
    loadPilot().then(pilot=>{
      this.player.remove(this.mina);this.mina=pilot;this.player.add(pilot);
    }).catch(error=>console.warn('Arena fallback',error));
    this.guards=new SquadBatch(this.player,8);
    const fleet=reinforcements(new THREE.Group());
    this.car=fleet.find(f=>f.limit===100).group.children[0];
    this.mech=fleet.find(f=>f.limit===150).group.children[0];
    this.pursuer=this.car.clone();
    this.pursuer.scale.setScalar(1.6);
    // The skimmers share geometry. Tint only the pursuing car's hull.
    const hull=this.pursuer.children.find(part=>part.isInstancedMesh);
    hull.material=material(0xff495f);
    for(const side of [-1,1]){
      box(this.pursuer,0xf95855,[side*.66,1.12,.01],[.15,.16,1.8]);
      box(this.car,0x67efff,[side*.62,1.03,-.1],[.13,.14,1.7]);
    }
    box(this.pursuer,0xff2749,[0,1.44,-.24],[1.1,.2,.24]);
    highway.add(this.pursuer);
    highway.add(this.car);reactor.add(this.mech);
    this.car.scale.setScalar(1.55);this.mech.scale.setScalar(1.46);
    this.mech.position.set(0,.1,2.22);
    for(const side of [-1,1]){
      const fin=box(this.car,0x46e5ff,[side*.55,1.1,.63],[.13,.12,1]);
      fin.rotation.y=side*.18;
      box(this.car,0xff4b58,[side*.46,.83,1.18],[.38,.2,.14]);
    }
    this.pool=[];
  }
  unit(index){
    if(this.pool[index])return this.pool[index];
    const g=new THREE.Group();
    const drone=new THREE.Group(),crate=new THREE.Group(),core=new THREE.Group();
    g.add(drone,crate,core);
    ellipsoid(drone,0x852244,[0,0,0],[.49,.4,.46]);
    ellipsoid(drone,0xff8373,[0,.32,.08],[.24,.19,.24]);
    for(const side of [-1,1])box(drone,0xec4276,[side*.41,0,0],[.15,.16,.75]).rotation.y=side*.42;
    box(crate,0x182139,[0,0,0],[2.8,1,1.7]);
    for(let i=-2;i<=2;i++)box(crate,0xff4e61,[i*.54,.54,0],[.27,.08,1.64]).rotation.y=-.24;
    for(const side of [-1,1])box(crate,0xff6437,[0,.15,side*.86],[2.8,.46,.1]);
    const gem=new THREE.Mesh(new THREE.IcosahedronGeometry(.95,1),material(0x75ffe8,.22,.22));core.add(gem);
    for(const angle of [0,1.57]){
      const orbit=new THREE.Mesh(new THREE.TorusGeometry(1.25,.08,8,36),new THREE.MeshBasicMaterial({color:0x82fff9}));
      orbit.rotation.x=angle;core.add(orbit);
    }
    this.pool.push(g);this.scene.add(g);return g;
  }
  highway(m,calm){
    const gap=m.units.find(u=>u.ramp);
    const z=gap?gap.y*12.5:-34;
    this.gap.visible=!!gap;
    this.gap.position.z=z;
    if(gap){
      this.ramp.position.x=gap.x*10;
      this.chunks.forEach((piece,i)=>{
        const age=Math.max(0,gap.y+1.2-i%5*.09);
        piece.position.y=-.43-age*age*3;
        piece.rotation.set(age*(i%3-1),i*.71,age*(i%5-2));
      });
    }
    // Two real spans leave a hole in the road. Anchor both UVs to travel.
    this.spans.forEach((span,i)=>{
      const from=i?-45:z-.8,to=i?z-6:45;
      span.scale.z=to-from;span.position.z=(from+to)/2;
      span.material.map.repeat.y=(to-from)/20;
      span.material.map.offset.y=(m.road*12.5-to)/20;
    });
    this.markings.position.z=(m.road*12.5)%4;
    for(const stripe of this.markings.children){
      const dz=stripe.position.z+this.markings.position.z-z;
      stripe.visible=Math.abs(stripe.position.x)>9||dz>0||dz< -7;
    }
    const lift=Math.sin(m.jump/.68*Math.PI);
    const pitch=Math.cos(m.jump/.68*Math.PI);
    this.car.position.set(m.x*10,.05+lift*3,m.y*12.5+1);
    this.car.rotation.set(lift*pitch*-.82,(m.x-m.tx)*.55,(m.x-m.tx)*.38);
    this.pursuer.position.set(m.x*8,.1,15.3-m.pursuit*4.6+lift*3);
    if(!calm)this.camera.zoom=1+lift*.045;
  }
  render(renderer,m,size,w,h,calm){
    const k=20/size;
    Object.assign(this.camera,{left:-w*k/2,right:w*k/2,top:h*.53*k,bottom:-h*.47*k});
    this.camera.zoom=1;
    if(m.kind===1)this.highway(m,calm);
    if(m.kind===2)this.drawColumns(m,Math.max(0,m.time));
    this.camera.updateProjectionMatrix();
    this.layers.forEach((l,i)=>l.visible=i===m.kind);
    const t=Math.max(m.time,0);
    this.player.position.set(m.x*10,0,m.y*12.5+.68);
    this.mina.userData.animate(t*9,true,Math.min(1,Math.hypot(m.x-m.tx,m.y-m.ty)*9));
    this.mina.rotation.y=Math.sin(t*2)*.48;
    const guards=Math.min(8,Math.ceil((m.squad-1)/12));
    if(m.kind===0)this.guards.update(Array.from({length:guards},(_,i)=>{
      const a=2*Math.PI*i/guards+t*.38;
      return {index:i,x:.23*Math.cos(a),z:2*Math.sin(a)};
    }),t,0,0,0,0,.5);
    this.mech.rotation.y=Math.atan2(m.x,m.y);
    this.mech.position.set(0,.1+Math.sin(t*4)*.08,2.22);
    this.pool.forEach(g=>g.visible=false);
    m.units.forEach((u,i)=>{
      if(u.ramp)return;
      const g=this.unit(i);
      g.visible=true;
      const type=u.good?2:m.kind;
      g.children.forEach((child,j)=>child.visible=j===type);
      g.position.set(u.x*10,.78,u.y*12.5+.58);
      g.rotation.y=type===1?0:t*2+i;
      g.rotation.x=type===2?t:0;
      g.scale.setScalar(u.good?.73:m.kind===2?.94:1);
    });
    renderer.render(this.scene,this.camera);
  }
}

export function initialize3D() {
  const surface=document.createElement('canvas');surface.id='world3d';surface.setAttribute('aria-hidden','true');
  let renderer;
  try { renderer=new THREE.WebGLRenderer({canvas:surface,antialias:true,alpha:false,powerPreference:'high-performance'}); }
  catch { return null; }
  const ceiling=Math.min(window.devicePixelRatio||1,innerWidth<760?1.35:1.75);
  let quality=ceiling,frames=0,stamp=performance.now();
  function adjustQuality(){
    if(++frames<90)return;
    const now=performance.now(),elapsed=now-stamp;
    frames=0;stamp=now;
    if(elapsed>15000)return;
    const next=elapsed>2600?Math.max(.8,quality-.2):elapsed<1750?Math.min(ceiling,quality+.1):quality;
    if(next!==quality)renderer.setPixelRatio(quality=next);
  }
  renderer.setPixelRatio(quality);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
  const world=new WorldModel();document.querySelector('main').prepend(surface);
  const resize=()=>{world.resize(innerWidth,innerHeight);renderer.setSize(innerWidth,innerHeight);};resize();window.addEventListener('resize',resize);
  surface.addEventListener('webglcontextlost',e=>{e.preventDefault();window.crowd3D=null;surface.hidden=true;});
  loadPilot().then(pilot=>{
    world.scene.remove(world.mina);world.mina=pilot;world.scene.add(pilot);
  }).catch(error=>console.warn('Mina fallback',error));
  let arena;
  const api={world,renderer,mission:(...args)=>{adjustQuality();(arena??=new MissionWorld()).render(renderer,...args);},screen:(...args)=>world.screen(...args),pointer:x=>world.pointer(x),render:s=>{
    adjustQuality();
    world.update(s);renderer.render(world.scene,world.camera);}};
  window.crowd3D=api;document.body.classList.add('has-3d');return api;
}
if(typeof window!=='undefined'&&typeof document!=='undefined')initialize3D();
