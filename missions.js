'use strict';
// The arena spans -1..1 on each axis. Both renderers and touch input share it.
class Mission {
  constructor(kind, squad) {
    this.kind=kind;
    this.title=['包囲網を突破せよ','高速道路を奪還せよ','巨神起動'][kind];
    this.hint=['自動迎撃 · 全方向に動いて赤い円から脱出','水色で救援＆加速 · 赤を避けて追手を振り切れ','光るコアに照準を合わせ続けて破壊'][kind];
    this.limit=[15,26,30][kind];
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
    this.road=0;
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
    event.done=this.time>=this.limit||(this.kind===2&&this.points>=this.goal);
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
    const speed=.85+this.time*.018+(this.boost>0?.32:0);
    this.road+=dt*speed;
    this.pursuit=Math.max(0,(this.pursuit||0)+dt*(this.boost>0?-.58:.09));
    if(this.pursuit>=1){
      event.loss+=6;this.pursuit=.32;this.flash(this,'#ff6b59');
    }
    if(this.road>=this.next){
      const lane=[0,1,0,-1,1,-1,0][this.wave++%7];
      this.units.push({x:lane*.62,y:-1.1,good:false},
        {x:(lane===1?-1:lane+1)*.62,y:-1.1,good:true});
      this.next=this.road+1.3;
    }
    for(const u of this.units){
      u.y+=dt*speed;
      if(!u.used&&Math.abs(u.y-this.y)<.16&&Math.abs(u.x-this.x)<.25){
        u.used=true;
        if(u.good){this.points++;event.rescue=4;event.score=120;this.boost=1.2;}
        else {event.loss+=5;this.pursuit+=.18;}
        this.flash(u,u.good?'#55ffde':'#ff5476');
      }
    }
    this.units=this.units.filter(u=>!u.used&&u.y<1.1);
  }
  mech(dt,event){
    if(!this.units.length){
      const a=++this.wave*2.4;
      this.units.push({x:.68*Math.cos(a),y:.53*Math.sin(a)-.18,ttl:3.6});
    }
    const u=this.units[0];
    u.ttl-=dt;
    u.x+=Math.sin(this.time*3)*dt*.19;
    const locked=Math.hypot(this.x-u.x,this.y-u.y)<.24;
    this.charge=Math.max(0,this.charge+dt*(locked?1.7*this.power:-2));
    if(this.charge>=1||u.ttl<=0){
      if(this.charge>=1){
        this.points++;event.score=250;event.kills++;
        this.flash(u,'#ffe785',true);
      }else{event.loss=7;this.flash(u,'#ff5476');}
      this.units=[];this.charge=0;
    }
  }
  status(){
    const left=Math.ceil(this.limit-Math.max(0,this.time));
    return left+'s　'+['報酬 盾 +'+this.reward+(this.armor?' · 防御 '+this.armor:''),
      '救援 +'+this.points*4+'人'+(this.boost?' BOOST':''),'コア '+this.points+' / '+this.goal][this.kind];
  }
}
window.RushMission=Mission;
