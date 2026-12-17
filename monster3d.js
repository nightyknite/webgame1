import * as THREE from './vendor/three.module.js';

/** Three original silhouettes, all facing the player (+Z), with articulated attacks. */
export function createMonster(species=0) {
  const root=new THREE.Group();root.name=['Tidebreaker','Cinderfang','AbyssEye'][species];
  const geometries={ball:new THREE.SphereGeometry(1,48,32),small:new THREE.SphereGeometry(1,20,14),box:new THREE.BoxGeometry(1,1,1),spike:new THREE.ConeGeometry(1,1,28)};
  const colors=[{shell:0x102946,plate:0x276c92,glow:0x18ffd2},{shell:0x411932,plate:0xaf3439,glow:0xff6b10},{shell:0x23123e,plate:0x674198,glow:0xbd50ff}][species];
  const shell=new THREE.MeshStandardMaterial({color:colors.shell,roughness:.48,metalness:.25});
  const plate=new THREE.MeshStandardMaterial({color:colors.plate,roughness:.38,metalness:.45});
  const dark=new THREE.MeshStandardMaterial({color:0x0e1123,roughness:.8});
  const ivory=new THREE.MeshStandardMaterial({color:0xe4d4ba,roughness:.4});
  const glow=new THREE.MeshStandardMaterial({color:colors.glow,emissive:colors.glow,emissiveIntensity:1.4,roughness:.25});
  const coreMat=new THREE.MeshStandardMaterial({color:0x8cffe0,emissive:0x8cffe0,emissiveIntensity:2,roughness:.15});
  function part(parent,shape,mat,p,size,name=''){const m=new THREE.Mesh(geometries[shape],mat);m.position.set(...p);m.scale.set(...size);m.castShadow=true;m.receiveShadow=true;m.name=name;parent.add(m);return m;}
  function orb(parent,mat,p,size,name){return part(parent,Math.max(...size)>.62?'ball':'small',mat,p,size,name);}
  function block(parent,mat,p,size,name){return part(parent,'box',mat,p,size,name);}
  function spike(parent,p,size,rz=0){const m=part(parent,'spike',ivory,p,size);m.rotation.z=rz;return m;}
  // Tapered curves for horns, chitin ridges and soft tendrils.
  function curve(parent,mat,points,radius,tip=.02){
    const spline=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    const geo=new THREE.TubeGeometry(spline,20,radius,12,false);
    const positions=geo.attributes.position,v=new THREE.Vector3();
    for(let row=0;row<=20;row++){
      const t=row/20,center=spline.getPointAt(t);
      for(let col=0;col<=12;col++){
        const j=row*13+col;
        v.fromBufferAttribute(positions,j).sub(center).multiplyScalar(1-(1-tip)*t).add(center);
        positions.setXYZ(j,v.x,v.y,v.z);
      }
    }
    geo.computeVertexNormals();
    const m=new THREE.Mesh(geo,mat);m.castShadow=true;parent.add(m);return m;
  }
  // Raised keel and bevels keep the large scales readable in silhouette.
  function scute(parent,mat,base,tip,width,depth){
    const from=new THREE.Vector3(...base),along=new THREE.Vector3(...tip).sub(from);
    const across=new THREE.Vector3(-along.y,along.x,0).normalize();
    const outward=new THREE.Vector3().crossVectors(along,across).normalize();
    const points=[],index=[];
    for(const [t,r] of [[0,.025],[.14,.83],[.31,1],[.62,.57],[1,.005]]){
      const start=points.length/3;
      for(let i=0;i<8;i++){
        const a=Math.PI*i/4;
        const v=from.clone().addScaledVector(along,t)
          .addScaledVector(across,Math.cos(a)*width*r)
          .addScaledVector(outward,(Math.sin(a)+(i===2?.45:0))*depth*r);
        points.push(v.x,v.y,v.z);
        if(start){
          const j=start+i,k=start+(i+1)%8;
          index.push(j-8,k-8,j,k-8,k,j);
        }
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geometry.setIndex(index);geometry.computeVertexNormals();
    const m=new THREE.Mesh(geometry,mat);
    m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  // A narrow glancing highlight separates the overlapping shell layers.
  const rim={value:new THREE.Color(colors.glow)};
  for(const mat of [shell,plate]){
    mat.onBeforeCompile=shader=>{
      shader.uniforms.shellRim=rim;
      shader.fragmentShader='uniform vec3 shellRim;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight+=shellRim*.32*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);\n#include <opaque_fragment>');
    };
  }
  const trim=new THREE.MeshStandardMaterial({color:[0x79c6d4,0xe58945,0xb997ee][species],metalness:.52,roughness:.28});
  const lids=[],jaws=[],rings=[],tendrils=[];
  const flare=new THREE.PointLight(colors.glow,5,6);
  const body=new THREE.Group();root.add(body);body.add(flare);flare.position.set(0,2.9,3.45);
  const legs=[],arms=[],plates=[],wings=[],tail=[];
  const core=orb(body,coreMat,[0,2,1.7],[.42,.42,.24],'weak-core');
  let lowerJaw,pupil;
  if(species===0) {
    // Crab-like siege beast: six articulated legs and two enormous pincer arms.
    orb(body,shell,[0,2.05,0],[2.05,1.25,1.45]);
    scute(body,trim,[0,3.66,.43],[0,2.14,1.77],.43,.22);
    scute(body,glow,[0,3.45,1.04],[0,2.61,1.83],.115,.047);
    for(let i=-2;i<=2;i++){const p=orb(body,plate,[i*.64,2.75,-.15],[.48,.55,1.15]);p.rotation.z=-i*.12;if(Math.abs(i)===2)plates.push(p);spike(body,[i*.75,3.35,-.35],[.24,.85,.35],-i*.2);}
    for(const side of [-1,1]) {
      for(let j=0;j<3;j++){
        scute(body,shell,[side*.86,2.65-j*.27,1.32],
          [side*(2.27+j*.08),3.15-j*.52,.74],.24,.26);
        curve(body,glow,[[side*1.03,2.59-j*.25,1.51],[side*1.43,2.74-j*.29,1.36],
          [side*1.91,2.92-j*.41,1.08]],.04);
      }
      for(let i=0;i<4;i++){
        const rib=orb(body,i%2?shell:plate,[side*(.54+i*.28),2.15,.98-i*.135],[.48,.73,.46]);
        rib.rotation.z=-side*(.42+i*.08);
        curve(body,trim,[[side*(.3+i*.28),2.02,1.46-i*.14],[side*(.61+i*.28),2.45,1.35-i*.14],[side*(.78+i*.28),2.78,1.02-i*.14]],.048);
      }
      curve(body,plate,[[side*.22,2.7,1.32],[side*.96,2.98,1.17],[side*1.93,3.49,.62],[side*2.47,3.85,-.28]],.32);
      for(let i=0;i<3;i++) {
        const leg=new THREE.Group();leg.position.set(side*1.45,1.8,.7-i*.8);body.add(leg);legs.push(leg);
        const upper=orb(leg,plate,[side*.65,-.35,0],[.85,.3,.28]);upper.rotation.z=-side*.4;
        const lower=orb(leg,shell,[side*1.2,-1,0],[.22,.9,.22]);lower.rotation.z=side*.22;
        spike(leg,[side*1.42,-1.65,.15],[.2,.65,.25],side*2.6);
      }
      const arm=new THREE.Group();arm.position.set(side*1.5,2.1,1);body.add(arm);arms.push(arm);
      orb(arm,shell,[side*.5,-.05,.45],[.8,.45,.6]);
      orb(arm,plate,[side*1.15,.05,1.05],[.75,.65,.8]);
      const jawA=new THREE.Group(),jawB=new THREE.Group();
      jawA.position.set(side*1.04,.14,1.24);jawB.position.set(side*1.33,-.18,1.24);
      arm.add(jawA,jawB);jaws.push([jawA,jawB,side]);
      curve(jawA,plate,[[0,0,0],[-side*.16,.53,.76],[0,.6,1.36],[side*.4,.24,1.76]],.46);
      curve(jawA,glow,[[-side*.24,.27,.51],[-side*.26,.62,1.15],[side*.12,.56,1.61]],.055);
      curve(jawB,trim,[[0,0,0],[side*.48,-.08,.78],[side*.38,-.05,1.32],[0,.03,1.67]],.38);
      for(let j=0;j<3;j++)spike(jawB,[side*.31,.17,.72+j*.23],[.106,.36,.135],side*.44);
      scute(arm,trim,[side*.75,.35,.91],[side*1.82,1.26,.48],.39,.29);
      scute(arm,plate,[side*1.24,.17,1.2],[side*2.15,.76,.55],.32,.23);
      curve(arm,glow,[[side*.74,.35,1.48],[side*1.18,.51,1.54],[side*1.83,.36,1.22]],.068,.64);
      orb(body,dark,[side*.73,2.64,1.33],[.43,.23,.18]).rotation.z=side*.25;
      orb(body,glow,[side*.73,2.64,1.48],[.31,.105,.105]).rotation.z=side*.25;
      curve(body,ivory,[[side*.62,1.77,1.42],[side*.65,1.39,1.68],[side*.3,1.2,1.84]],.14);
    }
    block(body,dark,[0,1.5,1.28],[1.25,.32,.3]);
    for(let i=-2;i<=2;i++)spike(body,[i*.2,1.55,1.48],[.09,.25,.12],Math.PI);
  } else if(species===1) {
    // Horned dragon with a layered jaw, membrane wings and a segmented tail.
    orb(body,shell,[0,2.16,-.2],[1.43,1.2,2.15]);
    orb(body,plate,[0,3.02,1.2],[1.02,.87,.9]);
    orb(body,shell,[0,2.76,2.1],[.74,.4,.89]);
    scute(body,trim,[0,3.2,1.92],[0,4.57,.34],.34,.23);
    scute(body,plate,[0,3.97,1.25],[0,2.85,3.16],.48,.21);
    scute(body,glow,[0,3.97,1.38],[0,3.36,2.48],.084,.06);
    lowerJaw=new THREE.Group();lowerJaw.position.set(0,2.31,1.62);body.add(lowerJaw);
    orb(lowerJaw,plate,[0,-.08,.58],[.67,.24,.94]);
    orb(lowerJaw,dark,[0,.076,.58],[.63,.125,.86]);
    orb(lowerJaw,glow,[0,.118,.49],[.48,.125,.61]);
    orb(body,dark,[0,2.42,1.71],[.72,.55,.47]);
    for(const side of [-1,1]) {
      const armor=orb(body,plate,[side*.99,2.3,.4],[.64,.91,1.3]);plates.push(armor);
      for(let i=0;i<4;i++){
        spike(body,[side*(.53-.035*i),2.43,2.04+i*.244],[.104,.38,.123],Math.PI);
        spike(lowerJaw,[side*(.54-.035*i),.147,.46+i*.244],[.082,.28,.097]);
      }
      curve(body,ivory,[[side*.52,2.66,2.56],[side*.64,2.36,2.72],[side*.6,2.04,2.88]],.136);
      curve(body,ivory,[[side*.58,3.4,1.25],[side*1.12,3.98,.85],[side*1.3,4.4,.15],[side*1.99,4.93,-.45]],.32);
      curve(body,trim,[[side*.55,3.37,1.28],[side*1.08,3.95,.86],[side*1.26,4.28,.31]],.36,.38);
      for(let i=0;i<3;i++){
        scute(body,i===1?trim:plate,[side*.7,3.24-i*.29,1.71],
          [side*(1.72+i*.2),4.06-i*.56,.42+i*.28],.28,.25);
      }
      for(const [mat,z,w,h] of [[dark,1.99,.45,.224],[glow,2.117,.322,.112]]){
        orb(body,mat,[side*.58,3.14,z],[w,h,.135]).rotation.z=side*.53;
      }
      orb(body,dark,[side*.58,3.14,2.246],[.039,.134,.018]);
      curve(body,trim,[[side*.095,3.11,2.3],[side*.66,3.43,2.2],[side*1.44,3.88,1.19]],.169);
      scute(body,plate,[side*.42,2.87,2.12],[side*1.71,2.53,1.17],.23,.18);
      orb(body,dark,[side*.31,2.91,2.86],[.108,.082,.13]).rotation.z=side*.47;
      orb(body,glow,[side*.31,2.94,2.945],[.058,.042,.08]);
      for(const zz of [-1,1]) {
        const leg=new THREE.Group();leg.position.set(side*1.1,1.6,zz);body.add(leg);legs.push(leg);
        scute(leg,trim,[side*.33,-.86,.52],[side*.59,.29,.27],.25,.18);
        orb(leg,plate,[side*.2,-.35,.1],[.45,.75,.5]);orb(leg,shell,[side*.3,-1,.3],[.27,.65,.3]);
        orb(leg,plate,[side*.3,-1.45,.5],[.5,.2,.65]);
        for(let i=-1;i<=1;i++) {const claw=spike(leg,[side*.3+i*.22,-1.43,1.02],[.12,.5,.12]);claw.rotation.x=Math.PI/2;}
      }
      const wing=new THREE.Group();wing.position.set(side*.8,2.9,-.5);body.add(wing);wings.push(wing);
      const shape=new THREE.Shape();shape.moveTo(0,0);shape.quadraticCurveTo(side*.85,1.55,side*3.25,1.95);
      shape.quadraticCurveTo(side*2.51,1.08,side*2.85,-.35);
      shape.quadraticCurveTo(side*2.05,.26,side*1.65,-.78);
      shape.quadraticCurveTo(side*1.08,-.12,side*.7,-.6);
      curve(wing,trim,[[0,0,.08],[side*1.33,1.39,.1],[side*3.26,1.95,.08]],.16);
      for(const [x,y] of [[2.85,-.35],[1.65,-.78],[.7,-.6]])curve(wing,plate,[[side*1.37,1.33,.07],[side*(x*.6+.6),.56,.09],[side*x,y,.06]],.095);
      const skin=new THREE.ShapeGeometry(shape,24);
      const tones=[],v=skin.attributes.position;
      for(let j=0;j<v.count;j++){
        const factor=THREE.MathUtils.smoothstep(v.getY(j),-.8,1.7);
        const tint=new THREE.Color(0xff661c).lerp(new THREE.Color(0x571138),factor);
        tones.push(tint.r,tint.g,tint.b);
      }
      skin.setAttribute('color',new THREE.Float32BufferAttribute(tones,3));
      wing.add(new THREE.Mesh(skin,new THREE.MeshStandardMaterial({vertexColors:true,
        emissive:0x7b1003,emissiveIntensity:.42,side:THREE.DoubleSide,roughness:.72})));
      for(const [x,y] of [[3.25,1.95],[2.85,-.35],[1.65,-.78]]){
        scute(wing,trim,[side*(x-.28),y+(y>0?-.15:.27),.045],[side*(x+.26),y+(y>0?.24:-.33),0],.11,.089);
        curve(wing,glow,[[side*1.37,1.33,.16],[side*(x*.64+.51),y*.45+.66,.13],[side*x,y,.1]],.037);
      }
    }
    for(let i=0;i<7;i++){const seg=orb(body,shell,[Math.sin(i*.4)*.5,1.7-i*.15,-2-i*.48],[.7-i*.075,.5-i*.045,.6]);tail.push(seg);spike(body,[0,3-i*.1,-i*.5],[.17,.65,.22]);}
    core.position.set(0,1.8,3.1);
  } else {
    // Floating abyssal eye: rotating crown, plated shell, eight independently moving tentacles.
    orb(body,shell,[0,2.85,0],[1.9,1.65,1.15]);
    for(let i=0;i<2;i++){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(1.94+i*.3,.032,12,96),i?trim:glow);
      ring.position.set(0,2.85,.12);body.add(ring);rings.push(ring);
      for(let j=0;j<12;j++){
        const angle=j*Math.PI/6,r=1.94+i*.3;
        const jewel=orb(ring,i?glow:trim,[Math.cos(angle)*r,Math.sin(angle)*r,0],[.055,.13,.055]);
        jewel.rotation.z=angle;
      }
    }
    orb(body,dark,[0,2.85,1],[1.38,1.1,.35]);
    orb(body,ivory,[0,2.85,1.2],[1.12,.85,.25]);
    pupil=new THREE.Group();pupil.position.set(0,2.85,1.43);body.add(pupil);
    orb(pupil,dark,[0,0,0],[.68,.78,.09]);
    orb(pupil,glow,[0,0,.047],[.57,.69,.081]);
    orb(pupil,plate,[0,0,.094],[.42,.63,.066]);
    orb(pupil,dark,[0,0,.132],[.18,.57,.058]);
    orb(pupil,ivory,[-.19,.3,.2],[.115,.115,.045]);
    orb(pupil,ivory,[.155,-.23,.2],[.054,.054,.028]);
    for(let i=-2;i<=2;i++){
      const h=5.89-.31*Math.abs(i);
      scute(body,trim,[i*.39,4.07,.31],[i*.87,h,-.18],.28,.22);
      scute(body,glow,[i*.44,4.5,.56],[i*.77,h-.11,.08],.116,.087);
    }
    for(const side of [-1,1]){
      const lid=curve(body,plate,[[-1.32,0,1.15],[-.7,side*.76,1.32],[0,side*.93,1.33],[.7,side*.76,1.32],[1.32,0,1.15]],.16,.9);
      lid.position.y=2.85;lids.push(lid);
    }
    scute(body,trim,[0,3.72,1.35],[0,4.56,.72],.21,.123);
    for(const side of [-1,1]){
      const armor=orb(body,plate,[side*1.6,2.8,.25],[.55,1.31,.9]);plates.push(armor);
      for(let j=0;j<3;j++){
        scute(body,j===1?trim:plate,[side*1.27,2.63-j*.42,1.12],
          [side*(2.99+j*.21),4.61-j*.93,.1],.35,.28);
        curve(body,glow,[[side*1.51,2.89-j*.47,1.29],[side*2.13,3.64-j*.68,.99],
          [side*(2.89+j*.21),4.5-j*.91,.19]],.056);
      }
      curve(body,trim,[[side*.1,3.98,1.16],[side*.74,3.94,1.21],[side*1.37,3.39,1.09],
        [side*2.26,3.59,.74]],.14);
    }
    for(let i=0;i<8;i++){
      const a=i/8*Math.PI*2,tentacle=new THREE.Group();tentacle.position.set(Math.cos(a)*1.4,2+Math.sin(a)*.5,-.25);body.add(tentacle);legs.push(tentacle);
      const side=i<4?1:-1,k=i%4;
      tentacle.position.set(side*(.58+.28*k),1.54+k*.22,.03-k*.2);
      const tendril=curve(tentacle,k%2?plate:shell,[[0,0,0],[side*.32,-.78,.45],[side*(.58+k*.26),-1.18,.92],[side*(.8+k*.42),-.93+k*.18,1.27],[side*(.97+k*.55),-.45+k*.27,1.45]],.26);
      tendrils.push(tendril);
      for(let j=1;j<6;j++){
        const point=tendril.geometry.parameters.path.getPointAt(j/7);
        orb(tendril,glow,[point.x,point.y,point.z+.2*(1-j/7)],[.064,.06,.047]);
      }
    }
    core.position.set(0,1.75,1.85);
  }
  // The shoulder plates carry the outer fins. Breaking a plate detaches
  // the whole section from the silhouette, including its luminous edge.
  const sockets=plates.map(p=>p.position.clone());
  const crown=new THREE.Group();body.add(crown);
  crown.position.set(0,2.76,-1.14);
  if(species){
    plates.forEach((p,i)=>{
      const d=i?1:-1;
      scute(p,trim,[d*.35,0,.56],[d*1.77,1.26,.72],.47,.29);
      scute(p,glow,[d*.62,.19,.88],[d*1.69,1.23,.78],.104,.082);
    });
    if(species===1){
      for(const d of [-1,1])for(let i=0;i<5;i++){
        const tip=[d*(2.2+i*.84),4.3-i*i*.24,-.68];
        scute(crown,trim,[d*.78,.05,.03],tip,.29,.17);
        curve(crown,glow,[[d*1.24,.36,.38],[tip[0]*.69,tip[1]*.61,.08],tip],.13);
      }
    }else{
      const orbit=new THREE.Mesh(new THREE.TorusGeometry(3.46,.056,8,96),glow);
      crown.add(orbit);
      for(let i=0;i<12;i++){
        const ray=new THREE.Group();ray.rotation.z=i*Math.PI/6;crown.add(ray);
        scute(ray,trim,[0,3.2,0],[0,i%2?4.18:4.92,0],.37,.24);
        orb(ray,glow,[0,3.63,.24],[.13,.25,.11]);
      }
    }
  }
  // Moving core indicator remains readable when the shell opens.
  const halo=new THREE.Mesh(new THREE.TorusGeometry(.52,.045,8,40),glow);halo.position.copy(core.position);halo.position.z+=.08;body.add(halo);
  for(let i=0;i<4;i++){
    const marker=new THREE.Mesh(new THREE.OctahedronGeometry(.12),coreMat);
    const a=i*Math.PI/2;
    marker.position.set(Math.cos(a)*.63,Math.sin(a)*.63,0);halo.add(marker);
  }
  root.userData={species,core,plates,legs,arms,wings,tail,body,halo,lowerJaw,pupil,crown};
  root.userData.animate=(time,boss)=>{
    const winding=boss.mode==='windup',strike=boss.mode==='strike',exposed=boss.mode==='exposed';
    const form=boss.awake?boss.mode==='transform'?1-boss.timer/1.35:1:0;
    crown.visible=form>0;
    crown.scale.setScalar(Math.max(.01,form*(1+Math.sin(time*4)*.035)));
    crown.rotation.z=species===2?time*.38:0;
    glow.emissiveIntensity=1.4+form*.8;
    const pulse=1+Math.sin(time*7)*.05;
    body.position.y=species===2?Math.sin(time*1.5)*.25:Math.sin(time*2)*.06;
    const smooth=t=>t*t*(3-2*t);
    const wind=winding?smooth(Math.min(1,Math.max(0,1-(boss.timer||0)/1.6))):0;
    const t=strike?Math.max(0,1-(boss.timer||0)/.55):0;
    const load=strike?1-smooth(Math.min(1,t*5)):wind;
    const impact=strike?Math.sin(Math.PI*Math.pow(t,.55)):0;
    flare.intensity=4+load*13+impact*8+(boss.hit>0?8:0);
    if(pupil){
      pupil.position.x=.19*Math.sin(time*1.9)*(1-load);
      pupil.scale.x=1-.37*load+.17*impact;
    }
    if(lowerJaw)lowerJaw.rotation.x=.11+load*.38+impact*.49+.05*Math.sin(time*3);
    jaws.forEach(([a,b,side])=>{
      a.rotation.y=side*(-.19-load*.34+impact*.3);
      b.rotation.y=side*(.18+load*.33-impact*.2);
    });
    rings.forEach((ring,i)=>{ring.rotation.z=time*(i?-.28:.4);ring.rotation.x=.25*Math.sin(time+i);});
    lids.forEach(lid=>lid.scale.y=1-load*.42+impact*.18);
    tendrils.forEach((m,i)=>{m.rotation.y=Math.sin(time*2+i)*.28;m.rotation.x=-load*.95+impact*.56;});
    body.position.z=impact*1.65-load*.48;
    body.position.y+=form*.45-load*.32-impact*.18;
    body.rotation.x=impact*.28-load*.16+(exposed?.08:0);
    body.rotation.z=Math.sin(time*2)*.025+(boss.hit||0)*.5;
    arms.forEach((arm,i)=>{arm.rotation.x=-.72*load+.68*impact+Math.sin(time*2+i)*.08;});
    legs.forEach((leg,i)=>{leg.rotation.z=Math.sin(time*(species===2?2:1.5)+i)*.07;});
    wings.forEach((wing,i)=>wing.rotation.y=(i?1:-1)*(.3+Math.sin(time*2)*.2+load*.45-impact*.25));
    tail.forEach((seg,i)=>seg.position.x=Math.sin(time*2+i*.4)*(.15+i*.06));
    plates.forEach((p,i)=>{
      const flying=boss.fracture>0&&boss.armor===i;
      const d=i?1:-1,age=flying?1-boss.fracture/.75:0;
      p.visible=(boss.armor??2)>i||flying;
      p.position.copy(sockets[i]);
      p.position.x+=d*age*4;p.position.y+=age*(3-7*age);p.position.z+=age*3;
      p.rotation.z=d*((exposed?.25:0)+age*6);
    });
    core.visible=exposed||boss.mode==='dying';halo.visible=core.visible;
    core.position.x=(boss.weakLane||0)*2.5;core.scale.setScalar(1);core.scale.set(.42*pulse,.42*pulse,.24);
    halo.position.x=core.position.x;halo.scale.setScalar(pulse);halo.rotation.z=time;
    coreMat.emissiveIntensity=boss.hit>0?4:exposed?2.4:1;
    if(boss.mode==='dying') {const d=boss.deathProgress||0;root.rotation.z=d*.7;root.position.y=-d*2;root.scale.setScalar(Math.max(.02,1-d*.7));}
  };
  return root;
}
