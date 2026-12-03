import * as THREE from './vendor/three.module.js';

/** Three original silhouettes, all facing the player (+Z), with articulated attacks. */
export function createMonster(species=0) {
  const root=new THREE.Group();root.name=['Tidebreaker','Cinderfang','AbyssEye'][species];
  const geometries={ball:new THREE.SphereGeometry(1,16,12),box:new THREE.BoxGeometry(1,1,1),spike:new THREE.ConeGeometry(1,1,8),tube:new THREE.CylinderGeometry(1,1,1,10)};
  const colors=[{shell:0x304e6a,plate:0x55778c,glow:0x52f7d7},{shell:0x633847,plate:0xa4554e,glow:0xff8e36},{shell:0x332c54,plate:0x6d578d,glow:0xbc7fff}][species];
  const shell=new THREE.MeshStandardMaterial({color:colors.shell,roughness:.48,metalness:.25});
  const plate=new THREE.MeshStandardMaterial({color:colors.plate,roughness:.38,metalness:.45});
  const dark=new THREE.MeshStandardMaterial({color:0x182333,roughness:.8});
  const ivory=new THREE.MeshStandardMaterial({color:0xe4d4ba,roughness:.4});
  const glow=new THREE.MeshStandardMaterial({color:colors.glow,emissive:colors.glow,emissiveIntensity:1.4,roughness:.25});
  const coreMat=new THREE.MeshStandardMaterial({color:0x8cffe0,emissive:0x8cffe0,emissiveIntensity:2,roughness:.15});
  function part(parent,shape,mat,p,size,name=''){const m=new THREE.Mesh(geometries[shape],mat);m.position.set(...p);m.scale.set(...size);m.castShadow=true;m.receiveShadow=true;m.name=name;parent.add(m);return m;}
  function orb(parent,mat,p,size,name){return part(parent,'ball',mat,p,size,name);}
  function block(parent,mat,p,size,name){return part(parent,'box',mat,p,size,name);}
  function spike(parent,p,size,rz=0){const m=part(parent,'spike',ivory,p,size);m.rotation.z=rz;return m;}
  const body=new THREE.Group();root.add(body);
  const legs=[],arms=[],plates=[],wings=[],tail=[];
  const core=orb(body,coreMat,[0,2,1.7],[.42,.42,.24],'weak-core');
  const iris=orb(body,dark,[0,2,1.92],[.12,.26,.04]);
  if(species===0) {
    // Crab-like siege beast: six articulated legs and two enormous pincer arms.
    orb(body,shell,[0,2.05,0],[2.05,1.25,1.45]);
    for(let i=-2;i<=2;i++){const p=orb(body,plate,[i*.64,2.75,-.15],[.48,.55,1.15]);p.rotation.z=-i*.12;if(Math.abs(i)===2)plates.push(p);spike(body,[i*.75,3.35,-.35],[.24,.85,.35],-i*.2);}
    for(const side of [-1,1]) {
      for(let i=0;i<3;i++) {
        const leg=new THREE.Group();leg.position.set(side*1.45,1.8,.7-i*.8);body.add(leg);legs.push(leg);
        const upper=orb(leg,plate,[side*.65,-.35,0],[.85,.3,.28]);upper.rotation.z=-side*.4;
        const lower=orb(leg,shell,[side*1.2,-1,0],[.22,.9,.22]);lower.rotation.z=side*.22;
        spike(leg,[side*1.42,-1.65,.15],[.2,.65,.25],side*2.6);
      }
      const arm=new THREE.Group();arm.position.set(side*1.5,2.1,1);body.add(arm);arms.push(arm);
      orb(arm,shell,[side*.5,-.05,.45],[.8,.45,.6]);
      orb(arm,plate,[side*1.15,.05,1.05],[.75,.65,.8]);
      const jawA=orb(arm,plate,[side*1.02,.22,1.88],[.28,.33,.8]);jawA.rotation.y=-side*.4;
      const jawB=orb(arm,plate,[side*1.6,-.05,1.8],[.3,.35,.7]);jawB.rotation.y=side*.4;
      for(let j=0;j<3;j++)spike(arm,[side*(1.1+j*.16),.1,1.55+j*.28],[.12,.32,.12],side*1.1);
      orb(body,glow,[side*.7,2.65,1.15],[.27,.15,.17]);
    }
    block(body,dark,[0,1.5,1.28],[1.25,.32,.3]);
    for(let i=-2;i<=2;i++)spike(body,[i*.2,1.55,1.48],[.09,.25,.12],Math.PI);
  } else if(species===1) {
    // Horned dragon with a layered jaw, membrane wings and a segmented tail.
    orb(body,shell,[0,2.05,-.2],[1.5,1.2,2.15]);
    orb(body,plate,[0,2.95,1.2],[.98,.85,.9]);
    orb(body,shell,[0,2.65,2],[.8,.48,1]);
    block(body,dark,[0,2.4,2.25],[1.2,.2,1.1]);
    orb(body,plate,[0,2.2,2.1],[.7,.23,.86]);
    for(const side of [-1,1]) {
      const armor=orb(body,plate,[side*.95,2.3,.4],[.6,.85,1.3]);plates.push(armor);
      for(let i=0;i<4;i++)spike(body,[side*.52,2.45,1.75+i*.24],[.1,.3,.12],Math.PI);
      spike(body,[side*.7,3.75,1],[.26,1.5,.3],-side*.4);
      orb(body,glow,[side*.69,3.08,1.77],[.18,.13,.13]);
      for(const zz of [-1,1]) {
        const leg=new THREE.Group();leg.position.set(side*1.1,1.6,zz);body.add(leg);legs.push(leg);
        orb(leg,plate,[side*.2,-.35,.1],[.45,.75,.5]);orb(leg,shell,[side*.3,-1,.3],[.27,.65,.3]);
        orb(leg,plate,[side*.3,-1.45,.5],[.5,.2,.65]);
        for(let i=-1;i<=1;i++) {const claw=spike(leg,[side*.3+i*.22,-1.43,1.02],[.12,.5,.12]);claw.rotation.x=Math.PI/2;}
      }
      const wing=new THREE.Group();wing.position.set(side*.8,2.9,-.5);body.add(wing);wings.push(wing);
      const shape=new THREE.Shape();shape.moveTo(0,0);shape.lineTo(side*2.8,1.5);shape.lineTo(side*2.45,-.15);shape.lineTo(side*1.5,-.6);shape.lineTo(side*.7,-.3);
      const membrane=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshStandardMaterial({color:0xb65463,side:THREE.DoubleSide,roughness:.8}));wing.add(membrane);
      for(const [xx,yy]of[[side*2.8,1.5],[side*2.45,-.15],[side*1.5,-.6]]) {
        const length=Math.hypot(xx,yy),bone=part(wing,'tube',plate,[xx*.5,yy*.5,0],[.07,length,.07]);bone.rotation.z=-Math.atan2(xx,yy);
      }
    }
    for(let i=0;i<7;i++){const seg=orb(body,shell,[Math.sin(i*.4)*.5,1.7-i*.15,-2-i*.48],[.7-i*.075,.5-i*.045,.6]);tail.push(seg);spike(body,[0,3-i*.1,-i*.5],[.17,.65,.22]);}
    core.position.set(0,1.8,1.9);iris.visible=false;
  } else {
    // Floating abyssal eye: rotating crown, plated shell, eight independently moving tentacles.
    orb(body,shell,[0,2.85,0],[1.9,1.65,1.15]);
    const eyeSocket=orb(body,dark,[0,2.85,1],[1.38,1.1,.35]);
    orb(body,ivory,[0,2.85,1.2],[1.12,.85,.25]);
    orb(body,glow,[0,2.85,1.43],[.58,.7,.08]);orb(body,dark,[0,2.85,1.5],[.16,.58,.05]);
    for(const side of [-1,1]) {const armor=orb(body,plate,[side*1.6,2.8,.25],[.58,1.4,.9]);plates.push(armor);}
    for(let i=0;i<9;i++){const a=i/9*Math.PI*2;const crown=spike(body,[Math.cos(a)*1.9,2.85+Math.sin(a)*1.85,-.25],[.22,1.1,.35],a-Math.PI/2);}
    for(let i=0;i<8;i++){
      const a=i/8*Math.PI*2,tentacle=new THREE.Group();tentacle.position.set(Math.cos(a)*1.4,2+Math.sin(a)*.5,-.25);body.add(tentacle);legs.push(tentacle);
      for(let j=0;j<5;j++){const xx=Math.cos(a)*(j*.3),zz=.25+Math.sin(j*.6+i)*.25;orb(tentacle,j%2?plate:shell,[xx,-j*.35,zz],[.25-j*.03,.3,.25-j*.03]);if(j%2===0)orb(tentacle,glow,[xx,-j*.35,zz+.21],[.09,.09,.035]);}
    }
    core.position.set(0,1.75,1.05);iris.visible=false;
  }
  // Moving core indicator remains readable when the shell opens.
  const halo=new THREE.Mesh(new THREE.TorusGeometry(.52,.045,8,40),glow);halo.position.copy(core.position);halo.position.z+=.08;body.add(halo);
  root.userData={species,core,plates,legs,arms,wings,tail,body,halo};
  root.userData.animate=(time,boss)=>{
    const winding=boss.mode==='windup',strike=boss.mode==='strike',exposed=boss.mode==='exposed';
    const pulse=1+Math.sin(time*7)*.05;
    body.position.y=species===2?Math.sin(time*1.5)*.25:Math.sin(time*2)*.06;
    body.rotation.x=strike?.18:exposed?.08:0;
    arms.forEach((arm,i)=>{arm.rotation.x=winding?-.7+Math.sin(time*10)*.03:strike?.55:Math.sin(time*2+i)*.08;});
    legs.forEach((leg,i)=>{leg.rotation.z=Math.sin(time*(species===2?2:1.5)+i)*.07;});
    wings.forEach((wing,i)=>wing.rotation.y=(i?1:-1)*(.3+Math.sin(time*2)*.2+(winding?.45:0)));
    tail.forEach((seg,i)=>seg.position.x=Math.sin(time*2+i*.4)*(.15+i*.06));
    plates.forEach((p,i)=>{p.visible=(boss.armor??2)>i;p.rotation.z=(i?1:-1)*(exposed?.25:0);});
    core.visible=exposed||boss.mode==='dying';halo.visible=core.visible;
    core.position.x=(boss.weakLane||0)*2.5;core.scale.setScalar(1);core.scale.set(.42*pulse,.42*pulse,.24);
    halo.position.x=core.position.x;halo.scale.setScalar(pulse);halo.rotation.z=time;
    coreMat.emissiveIntensity=boss.hit>0?4:exposed?2.4:1;
    if(boss.mode==='dying') {const d=boss.deathProgress||0;root.rotation.z=d*.7;root.position.y=-d*2;root.scale.setScalar(Math.max(.02,1-d*.7));}
  };
  return root;
}
