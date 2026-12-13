import * as THREE from './vendor/three.module.js';

// The section around the runners is flat. All geometry farther ahead uses
// the same continuous offset, including signs, trails and hit feedback.
export function routePoint(z,travel,stage){
  const fade=THREE.MathUtils.smoothstep(z,7,38);
  const phase=travel*.071+z*.055+stage*2;
  return {x:fade*Math.sin(phase)*[3.2,2.4,4][stage],
          y:fade*(1.25+Math.sin(phase*1.65)*[1.1,2.35,1.55][stage])};
}

export class Route {
  constructor(scene,road,moving){
    this.road=road;
    this.moving=moving;
    this.base=new Map();
    for(const batch of moving.children)this.base.set(batch,batch.instanceMatrix.array.slice());
    this.temp=new THREE.Object3D();
    road.geometry=new THREE.PlaneGeometry(12,100,1,100).rotateX(-Math.PI/2);
    road.position.y=0;road.scale.setScalar(1);
    road.frustumCulled=false;
    const strips=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),
      new THREE.MeshBasicMaterial({color:0x62f3ff}),200);
    strips.frustumCulled=false;scene.add(strips);this.strips=strips;
    this.arch=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),
      new THREE.MeshStandardMaterial({color:0x344464,metalness:.4,roughness:.36}),120);
    this.light=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),
      new THREE.MeshBasicMaterial({color:0x6cecff}),120);
    for(const batch of [this.arch,this.light]){
      scene.add(batch);batch.frustumCulled=false;
    }
  }
  update(travel,stage,color){
    if(this.travel===travel&&this.stage===stage)return;
    this.travel=travel;this.stage=stage;
    const point=z=>routePoint(z,travel,stage);
    const pos=this.road.geometry.attributes.position;
    const obj=this.temp;
    let previous;
    this.strips.material.color.set(color);
    this.light.material.color.set(color);
    for(let j=0;j<=100;j++){
      const z=j-15,p=point(z);
      for(let i=0;i<2;i++){
        const side=i?1:-1;
        pos.setXYZ((100-j)*2+i,side*6+p.x,p.y,35-z);
        if(previous){
          obj.position.set(side*5.94+(p.x+previous.x)*.5,(p.y+previous.y)*.5+.065,.5-z);
          obj.scale.set(.12,.15,1.05);
          obj.rotation.set(Math.atan(p.y-previous.y),Math.atan(previous.x-p.x),0);
          obj.updateMatrix();this.strips.setMatrixAt((j-1)*2+i,obj.matrix);
        }
      }
      previous=p;
    }
    pos.needsUpdate=true;this.road.geometry.computeVertexNormals();
    this.strips.instanceMatrix.needsUpdate=true;
    for(const [batch,src] of this.base){
      const a=batch.instanceMatrix.array;
      for(let i=0;i<batch.count;i++){
        const n=i*16+12,p=point(-src[n+2]-this.moving.position.z);
        a[n]=src[n]+p.x;a[n+1]=src[n+1]+p.y;
      }
      batch.instanceMatrix.needsUpdate=true;
    }
    let index=0;
    const place=(x,y,z,angle,width,height)=>{
      obj.position.set(x,y,-z);obj.rotation.set(0,0,angle);
      obj.scale.set(width,height,.52);obj.updateMatrix();
      this.arch.setMatrixAt(index,obj.matrix);
      obj.position.z+=.274;obj.scale.set(width*.75,height*.27,.04);obj.updateMatrix();
      this.light.setMatrixAt(index++,obj.matrix);
    };
    // The pylons open overhead as they approach the camera.
    for(let j=0;j<10;j++){
      const z=26+j*(stage===1?4:6)-travel;
      if(z< -6||z>74)continue;
      const p=point(z);
      for(const side of [-1,1]){
        place(p.x+side*7,p.y+3.8,z,Math.PI/2,8,.55);
        if(z<9)continue;
        const span=THREE.MathUtils.smoothstep(z,9,20)*(stage===0?2.7:4.1);
        const a=stage===2?.78:.48;
        place(p.x+side*(7-span*Math.cos(a)/2),p.y+7.6+span*Math.sin(a)/2,z,-side*a,span,.54);
      }
      if(stage===1&&z>18)place(p.x,p.y+9.46,z,0,7*THREE.MathUtils.smoothstep(z,18,25),.46);
    }
    for(const batch of [this.arch,this.light]){batch.count=index;batch.instanceMatrix.needsUpdate=true;}
  }
}
