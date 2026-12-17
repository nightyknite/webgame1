'use strict';
// The arena spans -1..1 on each axis. Both renderers and touch input share it.
class Mission {
  constructor(kind, squad, powers) {
    this.kind=kind;
    this.title=['包囲網を突破せよ','崩落する高速道路','巨神起動 · 八方包囲'][kind];
    this.hint=['自動迎撃 · 全方向に動いて赤い円から脱出','左右移動で水色のジャンプ台へ · 赤は回避','赤いコアに照準を合わせ続けよう'][kind];
    this.limit=[15,22,22][kind];
    this.penalty=0;
    this.time=-2.4;
    this.x=this.tx=0;
    this.y=this.ty=kind===1?.67:0;
    this.units=[];
    this.fx=[];
    this.cooldown=this.wave=this.next=this.points=this.boost=0;
    this.level=1;
    this.squad=squad;
    this.power=1+Math.min(1,squad/140);
    this.choice=0;
    this.armor=0;
    this.charge=0;
    this.goal=8;
    this.road=this.jump=this.jumps=this.pursuit=0;
    this.storm=!!powers?.has('storm');
    this.vortex=!!powers?.has('vortex');
    this.legion=!!powers?.has('legion');
    this.lockRadius=this.legion?.255:.19;
    this.rampRadius=this.legion?.38:.29;
    this.troops=28;
    if(kind===2){
      // Alternating flanks. A squad advances as its individual timer runs down.
      for(const [i,sector] of [0,3,6,1,4,7,2,5].entries()){
        const a=sector*Math.PI/4,limit=4.5+i*2.1+(this.vortex?2:0);
        const dx=Math.sin(a),dy=-Math.cos(a);
        this.units.push({dx,dy,x:dx*.76,y:dy*.76,ttl:limit,limit,charge:0});
      }
    }
    const effects=[];
    if(kind){
      if(this.storm)effects.push(kind===1?'加速中は雷撃で障害物破壊':'雷撃で隣のコアも攻撃');
      if(this.vortex)effects.push(kind===1?'追手を減速':'包囲を2秒遅延');
      if(this.legion)effects.push(kind===1?'ジャンプ判定拡大':'照準拡大');
    }
    this.passive=effects.join(' ＋ ');
  }
  choose(i){
    if(!this.choice)return;
    if(i===0)this.power+=.65;
    if(i===1)this.armor+=24;
    if(i===2)this.pulse=(this.pulse||0)+1;
    this.choice=0;
    this.level++;
  }
  get reward(){
    return 10+Math.max(0,Math.min(30,this.points-this.penalty));
  }
  move(dx,dy){
    const edge=this.kind===1?.72:.87;
    this.tx=Math.max(-edge,Math.min(edge,this.tx+dx));
    if(this.kind!==1)this.ty=Math.max(-.87,Math.min(.87,this.ty+dy));
  }
  update(dt,dx,dy){
    const event={loss:0,rescue:0,score:0,kills:0};
    if(this.choice){
      if(this.choice<=dt)this.choose(0);
      else this.choice-=dt;
      return event;
    }
    this.time+=dt;
    if(this.time<0)return event;
    this.lossTime=Math.max(0,(this.lossTime||0)-dt);
    const norm=Math.max(1,Math.hypot(dx,dy));
    this.move(dx*dt*2.35/norm,dy*dt*2.35/norm);
    this.x+=(this.tx-this.x)*(1-Math.exp(-23*dt));
    this.y+=(this.ty-this.y)*(1-Math.exp(-23*dt));
    this.cooldown-=dt;
    this.boost=Math.max(0,this.boost-dt);
    this.fx=this.fx.filter(f=>(f.life-=dt)>0);
    if(this.kind===0)this.survive(dt,event);
    if(this.kind===1)this.chase(dt,event);
    if(this.kind===2)this.mech(dt,event);
    const absorbed=Math.min(event.loss,this.armor);
    this.armor-=absorbed;event.loss-=absorbed;
    // Optional rescue takes the loss out of its own reward, never the cleared squad.
    if(this.kind===0){this.penalty+=event.loss;event.loss=0;}
    if(event.loss){this.lossTime=.68;this.loss=event.loss;}
    event.done=this.time>=this.limit||(this.kind===2&&!this.units.length);
    return event;
  }
  flash(u,color,beam=false){
    this.fx.push({x:u.x,y:u.y,ox:this.x,oy:this.y,color,beam,life:.32});
  }
  survive(dt,event){
    // Mark the current location, then give the squad time to move out.
    if(!this.warning&&this.time>=2+(this.strikes||0)*4.8){
      this.warning={x:this.x,y:this.y,ttl:1.9};
    }
    if(this.warning&&(this.warning.ttl-=dt)<=0){
      const w=this.warning;
      this.flash(w,'#ff4266');
      if(Math.hypot(this.x-w.x,this.y-w.y)<.36)event.loss+=4;
      else event.score+=60;
      this.strikes=(this.strikes||0)+1;this.warning=null;
    }
    if(this.time>=this.next){
      const a=++this.wave*2.4;
      const radius=1/Math.max(Math.abs(Math.sin(a)),Math.abs(Math.cos(a)));
      this.units.push({x:Math.cos(a)*radius,y:Math.sin(a)*radius,hp:this.wave%5?1:2});
      if(this.wave%4===0)this.units.push({x:-Math.cos(a)*radius,y:-Math.sin(a)*radius,hp:1});
      this.next=this.time+.4-.007*this.time;
    }
    let near,range=Infinity;
    for(const u of this.units){
      const d=Math.hypot(u.x-this.x,u.y-this.y);
      if(d<.116){u.contact=true;u.hp=0;event.loss+=3;this.flash(u,'#ff486d');continue;}
      const step=dt*(.22+this.time*.003)/d;
      u.x+=(this.x-u.x)*step;u.y+=(this.y-u.y)*step;
      if(d<range){near=u;range=d;}
    }
    if(near&&this.cooldown<=0&&range<.87){
      this.cooldown=.49/this.power;
      near.hp--;this.flash(near,'#6fffe7',true);
      if(this.pulse)for(const u of this.units)if(Math.hypot(u.x-this.x,u.y-this.y)<.36+.10*this.pulse)u.hp=0;
    }
    this.units=this.units.filter(u=>{
      if(u.hp>0)return true;
      if(!u.contact){
        this.points++;event.score+=30;event.kills++;
      }
      return false;
    });
    if(this.level===1&&this.points>=12&&this.time<12)this.choice=3;
  }
  chase(dt,event){
    const speed=.86+this.time*.016+(this.boost>0?.26:0);
    this.jump=Math.max(0,this.jump-dt);
    this.road+=dt*speed;
    this.pursuit=Math.max(0,this.pursuit+dt*(this.boost>0?-.58:this.vortex?.065:.12));
    if(this.pursuit>=1){
      event.loss+=6;this.pursuit=.32;this.flash(this,'#ff6b59');
    }
    if(this.road>=this.next&&this.limit-this.time>1.65){
      const index=this.wave++;
      if(index%3===2){
        const lane=[-1,0,1,0,-1][Math.floor(index/3)%5];
        this.units.push({x:lane*.62,y:-1.1,ramp:true});
        this.next=this.road+1.95;
      }else{
        const lane=[0,-1,1,0,0,1][(index-Math.floor(index/3))%6];
        this.units.push({x:lane*.62,y:-1.1,good:false},
          {x:(lane===1?-1:lane+1)*.62,y:-1.1,good:true});
        this.next=this.road+1.4;
      }
    }
    for(const u of this.units){
      // Resolve a row on one line. Steering away from a rescued group
      // must not cause a second collision with the crate beside it.
      const crosses=u.y<=this.y&&u.y+dt*speed>=this.y;
      u.y+=dt*speed;
      const dx=Math.abs(u.x-this.x);
      if(u.ramp){
        if(!u.passed&&u.y>=this.y){
          u.passed=true;
          u.cleared=dx<=this.rampRadius;
          if(u.cleared){
            this.jump=.68;this.jumps++;this.boost=1.25;
            this.pursuit=0;event.score+=400;event.jump=true;
          }else{
            this.boost=0;event.loss+=12;this.pursuit=Math.min(1,this.pursuit+.24);
          }
          this.flash(this,u.cleared?'#73fff0':'#ff5364');
        }
        continue;
      }
      if(this.storm&&!u.good&&this.boost>0&&u.y>-.4){
        u.used=true;event.score+=80;this.flash(u,'#ffe680',true);
      }else if(!u.used&&crosses&&dx<.25){
        u.used=true;
        if(u.good){this.points++;event.rescue=4;event.score+=120;this.boost=1.5;}
        else {event.loss+=5;this.pursuit=Math.min(1,this.pursuit+.18);}
        this.flash(u,u.good?'#55ffde':'#ff5476');
      }
    }
    this.units=this.units.filter(u=>!u.used&&u.y<(u.ramp?1.95:1.1));
  }
  // Share the marching ranks with the Canvas fallback and the WebGL batch.
  ranks(draw){
    let index=0;
    for(const u of this.units){
      for(let i=0;i<this.troops;i++){
        const across=(i%7-3)*.051;
        const depth=.072+Math.floor(i/7)*.053;
        draw(index++,u.x+u.dx*depth-u.dy*across,u.y+u.dy*depth+u.dx*across,u);
      }
    }
  }
  mech(dt,event){
    let target,range=this.lockRadius;
    for(const u of this.units){
      const dist=Math.hypot(this.x-u.x,this.y-u.y);
      if(dist<range){target=u;range=dist;}
    }
    if(target)target.charge+=dt*(.86+.43*this.power);
    this.lock=target;
    this.charge=target?.charge||0;
    this.units=this.units.filter(u=>{
      u.ttl-=dt;
      const radius=.4+.36*Math.max(0,u.ttl/u.limit);
      u.x=u.dx*radius;u.y=u.dy*radius;
      if(u.charge>=1){
        this.points++;event.score+=250;event.kills+=this.troops;
        this.fx.push({x:u.x,y:u.y,ox:0,oy:0,color:'#ffe785',beam:true,life:.32,blast:true});
        if(this.storm)for(const v of this.units){
          if(v!==u&&v.dx*u.dx+v.dy*u.dy>.6){
            v.charge=Math.min(.9,v.charge+.32);
            this.fx.push({x:v.x,y:v.y,ox:u.x,oy:u.y,color:'#ffe768',beam:true,life:.32});
          }
        }
        this.lock=null;this.charge=0;return false;
      }
      if(u.ttl>0)return true;
      if(this.lock===u){this.lock=null;this.charge=0;}
      event.loss+=12;this.flash(u,'#ff5476');return false;
    });
  }
  status(){
    const left=Math.ceil(this.limit-Math.max(0,this.time));
    return left+'s　'+['報酬 盾 +'+this.reward+(this.armor?' · 防御 '+this.armor:''),
      '救援 +'+this.points*4+'人 · 跳躍 '+this.jumps,'撃破 '+this.points*this.troops+' / '+this.goal*this.troops][this.kind];
  }
}
window.RushMission=Mission;
