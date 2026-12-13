'use strict';
// Original four-bar loops, scheduled on the audio clock for stable rhythm.
window.RushScore=class {
  constructor(audio){
    this.audio=audio;
    this.bus=audio.createGain();
    this.bus.connect(audio.destination);
    this.next=0;
    this.id=-1;
    this.tick=0;
    const noise=this.noise=audio.createBuffer(1,Math.floor(audio.sampleRate*.24),audio.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  }
  play(t,note,length,level,wave='sine',fall=false){
    const c=this.audio,env=c.createGain();
    const src=wave==='noise'?c.createBufferSource():c.createOscillator();
    if(wave==='noise')src.buffer=this.noise;
    else{
      src.type=wave;
      src.frequency.setValueAtTime(440*2**((note-69)/12),t);
      if(fall)src.frequency.exponentialRampToValueAtTime(39,t+length);
    }
    env.gain.setValueAtTime(.0001,t);
    env.gain.linearRampToValueAtTime(level,t+.008);
    env.gain.exponentialRampToValueAtTime(.0001,t+length);
    src.connect(env);env.connect(this.bus);
    src.start(t);src.stop(t+length+.01);
  }
  update(id,volume){
    const now=this.audio.currentTime;
    if(volume!==this.volume){
      this.bus.gain.setTargetAtTime(volume,now,.025);
      this.volume=volume;
    }
    if(!volume)return;
    if(this.id!==id){this.id=id;this.tick=0;this.next=now;}
    if(this.next<now)this.next=now;
    const beat=30/[116,128,136,146,152,142,156][id];
    const roots=[[45,41,48,43],[38,41,45,43],[40,36,43,38],[38,37,38,41],
                 [42,45,38,40],[40,43,45,47],[36,39,34,31]][id];
    const tune=[[12,19,24,22,19,15,19,26],[24,19,15,19,12,15,22,19],
                [12,24,19,27,26,22,19,15],[12,12,19,13,12,24,19,13]][Math.min(id,3)];
    while(this.next<now+.12){
      const i=this.tick%8,t=this.next,root=roots[(this.tick>>3)%4];
      if(i%2===0||i===7)this.play(t,root+(i===7?12:0),beat*1.8,.092,'triangle');
      if(i%4===0||(id>=3&&i===5))this.play(t,49,.2,.11,'sine',true);
      if(i%4===2)this.play(t,0,.13,.022,'noise');
      if(i%2)this.play(t,0,.045,.013,'noise');
      if(i!==3||id>2)this.play(t,root+tune[i],beat*2,.046,'sine');
      if(i===0)for(const interval of [7,15,22])this.play(t,root+interval,beat*7,.018,'triangle');
      this.next+=beat;this.tick++;
    }
  }
};
