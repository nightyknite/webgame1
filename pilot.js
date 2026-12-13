import {GLTFLoader} from './vendor/gltf.js';

// Blender's export has a vertical rest axis for every joint.
export function createPilot(scene) {
  const bones={}, colors={};
  scene.traverse(node=>{
    if(node.isBone)bones[node.name]=node;
    if(node.isSkinnedMesh){
      node.castShadow=true;
      node.frustumCulled=false;
      colors[node.material.name]=node.material;
    }
  });
  const b=bones;
  const hips=[b.HipL,b.HipR], knees=[b.KneeL,b.KneeR];
  const arms=[b.ArmL,b.ArmR], feet=[b.FootL,b.FootR];
  const cuffs=[b.ElbowL,b.ElbowR], tails=[b.FlapL,b.FlapR];
  const rest=b.Waist.position.y;
  colors.lilac.color.set(0x9357d2);
  colors.shade.color.set(0x55329f);
  colors.glint.color.set(0xb587fc);
  colors.mint.emissive.set(0x18e8d5);
  scene.userData={legs:hips,arms,bones,animate(phase,firing,running=1,pose={}){
    const {victory=0,lean=0,skin=0,time=0,overdrive=0}=pose;
    const pace=Math.min(1,running);
    const swing=Math.sin(phase)*pace,hop=Math.cos(phase*2);
    colors.violet.color.set([0x7057c2,0xff743a,0x12cdda][skin]);
    colors.mint.emissiveIntensity=overdrive?1.8:.35;
    b.Waist.position.y=rest+pace*(.055+.049*hop)+victory*.1*Math.abs(Math.sin(time*5));
    b.Waist.rotation.set(-.045*pace,.12*swing,-.035*swing);
    b.Chest.rotation.set(-.17*pace+.025*Math.sin(time*3),-.29*swing,-.08*lean);
    b.Head.rotation.set(.15*pace,-lean*.22+.16*swing,.08*victory);
    b.Hair.rotation.set(-.49*pace+.15*hop*pace,0,.25*lean+.09*swing);
    b.Tip.rotation.set(-.15+.21*Math.cos(phase*2-.8)*pace,0,.22*lean);
    for(let i=0;i<2;i++){
      const side=i?1:-1,t=phase+i*Math.PI;
      const reach=Math.sin(t)*pace;
      hips[i].rotation.set(.11+.18*pace+.73*reach,0,side*.03);
      knees[i].rotation.x=-.18-1.26*pace*((1+Math.sin(t+1.12))*.5)**2;
      feet[i].rotation.x=.06+.21*pace*Math.cos(t);
      arms[i].rotation.set(-.28-.68*reach,0,side*(.12+(i?0:victory*(2.32+.22*Math.sin(time*9)))));
      cuffs[i].rotation.x=.55+.68*pace-.3*reach;
      tails[i].rotation.set(-.24-pace*(.58+.19*Math.sin(t)),0,lean*.24);
    }
  }};
  return scene;
}

export async function loadPilot(){
  const asset=await new GLTFLoader().loadAsync(new URL('./assets/mina.glb',import.meta.url).href);
  return createPilot(asset.scene);
}
