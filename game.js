'use strict';
const $ = id => document.getElementById(id);
const canvas = $('game');
let ctx = canvas.getContext('2d');
const characterCache = new Map();
const themes = [
  { name: 'NEON HARBOR', sky: '#0d1734', glow: '#38dfed', road: '#334b70' },
  { name: 'SUNSET INDUSTRY', sky: '#301b38', glow: '#ffb276', road: '#654457' },
  { name: 'MIDNIGHT CORE', sky: '#171238', glow: '#b59cff', road: '#443f72' }
];
let W, H, scale, state = 'menu', paused = false, time = 0, last = 0;
let x = 0, target = 0, count = 12, distance = 0, stage = 0, score = 0, kills = 0;
let objects = [], bullets = [], particles = [], floats = [], shot = 0, shake = 0, flash = 0;
let weapon = 1, fireRate = 1, shield = 0, attack = null, toastTime = 0;
let best = 0, muted = false, audio;
const keys = new Set(), END = 155, MAX_SQUAD = 250;
let recruitPulse = 0, recruitFrom = 12, gateEchoes = [];
let skillCharge = 50, overdrive = 0;
try { best = Number(localStorage.getItem('crowdrush-best')) || 0; } catch {}
$('menuBest').textContent = $('best').textContent = best.toLocaleString();
function resize() {
  W = innerWidth; H = innerHeight; scale = Math.min(W * .46, 420);
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();
function project(px, z, height = 0) {
  const s = 1 / (1 + Math.max(-1.5, z) * .075);
  const center = state === 'menu' && W > 760 ? W * .70 : W / 2;
  return { x: center + px * scale * s, y: H * .24 + H * .59 * s - height * s, s };
}
function tone(freq, length = .08, type = 'sine', volume = .035) {
  if (muted || !audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, audio.currentTime);
  o.frequency.exponentialRampToValueAtTime(Math.max(45, freq * .45), audio.currentTime + length);
  g.gain.setValueAtTime(volume, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + length);
  o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + length);
}
let music,hitStop=0,shockwaves=[];
const settings={sensitivity:100,music:55,voice:true,calm:!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches};
try{
  const saved=JSON.parse(localStorage.getItem('rush-controls'));
  for(const key of Object.keys(settings)){
    if(typeof saved?.[key]===typeof settings[key])settings[key]=saved[key];
  }
}catch{}
for(const key of Object.keys(settings)){
  const control=$(key),toggle=typeof settings[key]==='boolean';
  if(toggle)control.checked=settings[key];
  else {control.value=settings[key];$(key+'Value').textContent=settings[key]+'%';}
  control.oninput=()=>{
    settings[key]=toggle?control.checked:Number(control.value);
    if(!toggle)$(key+'Value').textContent=control.value+'%';
    try{localStorage.setItem('rush-controls',JSON.stringify(settings));}catch{}
  };
}
const speech=window.speechSynthesis;
function localVoice(){
  return speech?.getVoices().find(v=>v.localService&&v.lang.startsWith('ja'));
}
function voiceStatus(){
  $('voiceInfo').textContent=localVoice()?'日本語の端末音声':'日本語音声なし · 字幕のみ';
}
speech?.addEventListener?.('voiceschanged',voiceStatus);
voiceStatus();
function radio(line){
  const voice=localVoice();
  if(!voice||muted||!settings.voice||paused)return;
  const phrase=new window.SpeechSynthesisUtterance(line);
  phrase.voice=voice;phrase.lang='ja-JP';phrase.rate=1.09;phrase.volume=.72;
  speech.cancel();speech.speak(phrase);
}
function soundtrack(){
  if(!music)return;
  const boss=objects.find(o=>o.type==='boss');
  const track=mission?4+stage:boss?.mode?3:stage;
  const volume=muted||paused||state!=='play'?0:settings.music/100;
  music.update(track,volume);
}
function impact(px,z,color,duration){
  shockwaves.push({px,z,color,life:.45});
  if(!settings.calm)hitStop=Math.max(hitStop,duration);
}
function enableSound() {
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); if(window.RushScore)music??=new window.RushScore(audio); } catch {}
}
function label(txt, px, py, size, color = '#fff') {
  ctx.fillStyle = color; ctx.font = `900 ${size}px "Arial", sans-serif`; ctx.textAlign = 'center'; ctx.fillText(txt, px, py);
}
function poly(points, color) {
  ctx.fillStyle = color; ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill();
}
function line(a, b, color, width = 2) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}
function box(px, z, width, depth, height, color, top = '#a9d9e5') {
  const a = project(px - width / 2, z), b = project(px + width / 2, z);
  const c = project(px + width / 2, z + depth);
  const aa = project(px - width / 2, z, height), bb = project(px + width / 2, z, height);
  const cc = project(px + width / 2, z + depth, height), dd = project(px - width / 2, z + depth, height);
  poly([a, b, bb, aa], color); poly([b, c, cc, bb], '#172440'); poly([aa, bb, cc, dd], top);
}
function burst(px, z, color, amount = 18) {
  for (let i = 0; i < amount; i++) particles.push({ x: px, z, y: 20, vx: (Math.random() - .5) * 1.5, vz: (Math.random() - .5) * 9, vy: 30 + Math.random() * 100, life: .5 + Math.random() * .4, color });
  if (particles.length > 400) particles.splice(0, particles.length - 400);
}
function announce(text) { $('toast').textContent = text; toastTime = 1.6; }
function speak(text) { $('minaLine').textContent = text; }
function activateSkill() {
  if(mission || state !== 'play' || paused || skillCharge < 100 || overdrive > 0) return;
  skillCharge = 0; overdrive = 4; tone(1000,.3,'triangle');
  speak('今がチャンス！ 全員、一斉射撃！'); announce('MINA · OVERDRIVE'); updateHud();
}
$('skill').onclick = activateSkill;
function floating(text, px, z, color = '#b6ff76', group) { floats.push({ text, x: px, z, life: 1, color, group }); }
// One formation definition drives both rendering and gate contact.
function formation(n = count) {
  const columns = Math.min(16, Math.max(1, Math.ceil(Math.sqrt(n * 1.1))));
  const rows = Math.ceil(n / columns);
  return { columns, rows, front: Math.max(0, rows - 1) * .48, spacing: Math.min(.12, .95 / columns) };
}
// Keep each row on the road. Its trailing motion is shared by collision and both renderers.
const rowCenters = new Float64Array(16);
let crossing = null;
function followSquad(dt) {
  for(let i=0;i<rowCenters.length;i++){
    rowCenters[i]+=(x-rowCenters[i])*(1-Math.exp(-dt/(.018+i*.009)));
  }
}
function slot(i,n,center,f){
  if(i===0)return {index:0,x:center,z:f.front+.95};
  const row=Math.floor(i/f.columns);
  const first=Math.max(1,row*f.columns), size=Math.min(n,(row+1)*f.columns)-first;
  const running=state==='play'&&mode==='story';
  const follow=running?rowCenters[f.rows-1-row]:center;
  // At the edge, small squads tuck in row by row. A late turn leaves the tail exposed.
  const tuck=running?Math.max(0,Math.min(1,(Math.abs(follow)-.54)/.21,(80-n)/40)):0;
  const spacing=f.spacing*(1-.42*tuck);
  const half=(size-1)*spacing*.5,limit=.97-half;
  return {index:i,x:Math.max(-limit,Math.min(limit,follow))+(i-first)*spacing-half,z:row*.48};
}
function squadMembers(n = count, center = x) {
  const total=crossing?.size??n,f=formation(total),members=[];
  for(let i=0;i<total;i++){
    if(!crossing?.lost.has(i))members.push(slot(i,total,center,f));
  }
  return members;
}
const routes = [...themes.map(t=>t.name),'RAIN DISTRICT','SOLAR FOUNDRY','ECLIPSE SPIRE'];
const units = ['軽装部隊','重装隊','ドローン','装甲車','大型メカ','航空隊','全軍覚醒'];
const tier = () => [30,60,100,150,200,250].filter(n=>count>=n).length;
let laser=false,dailyDate=0;
let peakCount=0,bestCombo=0,evades=0;
let mode='story', entry=0, sector=0, seed=0, combo=0, chainTime=0, shots=0, boost=1, hits=0, slow=0;
const harborRun=()=>mode==='story'&&sector===0;
let runSeed=0, arrival=null, previousArrival=null;
const powerCatalog=window.RushPowers;
let powers=powerCatalog.create(0), fusionTime=0, draftRound=0;
function openDraft(){
  if(state!=='play'||mode!=='story'||mission||paused)return;
  const pool=powers.draft();
  if(!pool.length)return;
  state='draft';dragging=null;keys.clear();target=x;
  $('toast').textContent='';$('cut').hidden=true;
  const {cards,family,icon}=powerCatalog;
  $('draftStep').textContent='ABILITY SELECT　 0'+(++draftRound)+' / 04';
  $('draftHint').textContent=powers.active.length?'装備中　'+powers.active.map(c=>c.name).join('  ·  '):'組み合わせで特殊進化。選んだ能力は作戦終了まで有効。';
  pool.forEach((id,i)=>{
    const c=cards[id],pair=family(id),other=pair.ids.find(k=>k!==id);
    const match=powers.partner(id);
    const button=$('pick'+i);
    button.style.setProperty('--accent',c.color);
    button.className=match?'match':'';
    button.innerHTML=`<small>${match?'進化可能':c.type}<kbd>${i+1}</kbd></small>
      <span class="sigil">${icon(id)}</span><strong>${c.name}</strong>
      <span class="explain">${match?pair.effect:c.detail}</span>
      <span class="recipe">${match?'◆ 今すぐ進化':'＋ '+cards[other].name+' で進化'}<b>${pair.name}</b></span>`;
  });
  $('draft').hidden=false; $('pick0').focus?.({preventScroll:true});
  tone(710,.2,'triangle');
}
function takePower(i){
  if(state!=='draft')return;
  const selection=powers.take(i);
  if(!selection)return;
  const {id,fusion}=selection,card=powerCatalog.cards[id];
  $('draft').hidden=true;state='play';
  $('powers').hidden=false;
  $('powers').innerHTML=powers.active.map(c=>`<span style="color:${c.color}">${c.name}</span>`).join('');
  $('powerDetails').hidden=false;
  $('powerDetails').innerHTML=powers.active.map(c=>`<div><b style="color:${c.color}">${c.name}</b>　${c.effect||c.detail}</div>`).join('');
  speak(fusion?fusion.effect:card.detail);
  if(fusion){
    fusionTime=1.65;
    const banner=$('fusion');
    banner.hidden=false;banner.style.color=fusion.color;
    banner.innerHTML='<small>◆ EVOLUTION ◆</small><b>'+fusion.name+'</b>';
    if(!settings.calm)banner.animate?.([{opacity:0,scale:'.65'},{opacity:1,scale:'1.1',offset:.22},{scale:'1'}],{duration:450});
    const pitch={storm:440,vortex:330,legion:523}[fusion.id];
    for(const ratio of [1,1.25,1.5])tone(pitch*ratio,.6,'triangle',.045);
    powerEffect(fusion.id,x,formation().front,1.15);
    burst(x,formation().front,fusion.color,64);
  }else{
    announce('能力獲得　'+card.name);tone(970,.24,'triangle');
  }
  updateHud();
}
for(let i=0;i<3;i++)$('pick'+i).onclick=()=>takePower(i);
function powerEffect(kind,px,z,duration=.36,tx=px,tz=z){
  if(powers.fx.length>=32)powers.fx.shift();
  powers.fx.push({kind,px,z,tx,tz,duration,life:duration});
}
function arrivalText(){
  if(arrival===null)return '';
  const delta=arrival-previousArrival;
  return '港のボス到達時 '+arrival+'人'+(previousArrival===null?'':'　前回比 '+(delta>0?'+':'')+delta+'人');
}
let book={};
try {book=JSON.parse(localStorage.getItem('rush10'))||{};}catch{}
function save(){
  try {localStorage.setItem('rush10',JSON.stringify(book));}catch{}
}
function earn(key){if(!book[key]){book[key]=true;save();}}
function day(){
  const d=new Date();
  return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
}
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}
function launch(kind,at=0){mode=kind;entry=at;$('base').close();start();}
function dress(){
  const hue=book.skin===1?145:book.skin===2?270:0;
  document.body.style?.setProperty('--hue',hue+'deg');
  $('skin').textContent='ミナ / '+['ラベンダー','サンセット','アクア'][book.skin||0]+'　↻';
}
dress();
$('skin').onclick=()=>{
  book.skin=((book.skin||0)+1)%(book.crown?3:book.century?2:1);dress();save();
};
$('ops').onclick=()=>{
  $('routes').innerHTML=routes.map((name,i)=>`<button data-route="${i}">0${i+1} · ${book['rank'+i]||'—'}<small>${name}</small></button>`).join('');
  document.querySelectorAll('[data-route]').forEach(el=>el.onclick=()=>launch('single',+el.dataset.route));
  $('today').textContent=day()+' · '+(book.date===day()?'達成':'固定コース');
  $('records').textContent=[['century','百人隊長 / 100人 · サンセット解放'],['crown','覚醒者 / 250人 · アクア解放'],['chain','連撃王 / 5連撃'],['ace','討伐王 / ボスラッシュ制覇']].map(([k,v])=>(book[k]?'◆ ':'◇ ')+v).join('\n')+'\n装備　'+['RIFLE','BLASTER','PLASMA','LASER','NOVA'].map(k=>book[k]?k:'？').join(' · ')+'\n最高周回　'+(book.depth||0)+' 区間';
  $('base').showModal();
};
$('closeBase').onclick=()=>$('base').close();
document.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>launch(el.dataset.mode));
function gatePair(i){
  const choices=[
    [{n:20+stage*5},{n:2,m:true}],
    [{n:50},{n:0,label:'LASER',power:1}],
    [{n:0,label:'盾+50',guard:50},{n:0,label:'火力+30%',buff:.3}],
    [{n:-20,label:'−20 / 火力×2',buff:1},{n:2,m:true}],
    [{n:80},{n:2,m:true}],
    [{n:0,label:'全回復',heal:true},{n:0,label:'NOVA +2',power:2}]
  ];
  const pair=choices[i];
  if(random()<.5)pair.reverse();
  return {left:pair[0],right:pair[1]};
}
function recruit(n){
  const extra=Math.max(0,n-MAX_SQUAD);
  count=Math.max(0,Math.min(MAX_SQUAD,n));shield+=extra;
  peakCount=Math.max(peakCount,count);
  return extra;
}
function kill(enemy){
  if(enemy.done)return;
  impact(enemy.x,enemy.z,'#ffb471',combo>=3?.026:0);
  enemy.done=true;
  kills++;combo=chainTime>0?combo+1:1;chainTime=6;
  bestCombo=Math.max(combo,bestCombo);
  if(combo>=5)earn('chain');
  score+=150*Math.min(combo,5);skillCharge=Math.min(100,skillCharge+10);
  burst(enemy.x,enemy.z,'#ff9452',40);tone(100,.2,'sawtooth');shake=4;
  // Simultaneous kills share one readout. Keep the rare drop visible through a cascade.
  const showShield=enemy.kind==='prism'||floats.some(f=>f.group==='prize');
  floats=floats.filter(f=>f.group!=='combo'&&f.group!=='prize'&&f.group!=='critical');
  floating(combo+' HIT ×'+Math.min(combo,5)+(showShield?'　盾 +12':''),0,enemy.z,'#ffe485',showShield?'prize':'combo');
  if(enemy.kind==='prism'){
    shield+=12;score+=300;
    powerEffect('prism',enemy.x,enemy.z,.55);
  }
  if(powers.has('growth'))powers.pending+=powers.has('legion')?4:2;
  const blast=powers.has('burst');
  if(blast)powerEffect('burst',enemy.x,enemy.z,.48);
  const radius=powers.has('storm')?15:blast?10:6;
  for(const other of objects){
    if(other.type!=='enemy'||other.done||other.hp<=0||Math.abs(other.z-enemy.z)>radius)continue;
    other.hp-=enemy.max*(blast?1.25:.65);
    if(other.hp<=0)kill(other);
  }
}
function gateCount(g){
  if(g.rescue)return count+Math.min(g.n,Math.max(0,g.rescue-count));
  return g.heal?MAX_SQUAD:g.m?count*g.n:count+g.n;
}
function gatePreview(g){
  const next=gateCount(g);
  if(next<=0)return '全滅';
  if(g.guard)return (g.n?next+'人 ':'')+'盾 '+(shield+g.guard);
  if(g.power)return 'LV.'+(weapon+g.power);
  if(g.buff&&g.n===0)return '火力 ×'+(Math.min(5,boost*(1+g.buff))*(1+tier()*.06)).toFixed(2);
  return next>MAX_SQUAD?'250人 盾+'+(next-MAX_SQUAD):next+'人';
}
function applyGate(o) {
  if (o.done) return;
  o.done = true;
  const selected = x < 0 ? o.left : o.right, before = count;
  const oldTier=tier();
  const extra=recruit(gateCount(selected));
  shield+=selected.guard||0;
  if(selected.power){weapon+=selected.power;if(selected.power===1){earn('LASER');laser=true;}else earn('NOVA');}
  boost=Math.min(5,boost*(1+(selected.buff||0)));
  recruitFrom = before; recruitPulse = 1;
  const delta = count - before, sign = delta >= 0 ? '+' : '';
  gateEchoes.push({ x: x < 0 ? -.5 : .5, z: o.z, life: .65, text: count === MAX_SQUAD && delta === 0 ? 'MAX 250' : `${sign}${delta}` });
  floating(selected.label||(extra?`盾 +${extra}`:`${sign}${delta} JOINED`), x, formation().front, delta < 0 ? '#ff8394' : '#bdff80');
  announce(count === MAX_SQUAD ? `${before} → 250人 · MAX` : `${before} → ${count}人`);
  burst(x, o.z, delta < 0 ? '#ff8394' : '#bdff80', 40);
  tone(delta < 0 ? 150 : 750, .18, 'triangle'); score += 50;
  skillCharge = Math.min(100,skillCharge+25);
  speak(delta>0 ? `${count}人になったよ！ この調子で進もう。` : count===250 ? '最大戦力！ みんな、いくよ！' : '大丈夫、まだ立て直せるよ！');
  if(selected.label||extra){announce(selected.label||'MAX · 余剰戦力 → 盾 +'+extra);speak('強化完了！ 次の敵に備えて。');}
  if(selected.rescue)announce('救出 +'+delta+'人　合計 '+count+'人');
  if(tier()>oldTier){announce(count+'人 · '+units[tier()]+'参戦！');burst(x,0,'#75ffed',80);tone(1250,.3);}
  if(o.briefing==='start')speak('赤い壁を避けて！ 端に寄ると隊列がまとまるよ。');
  if(o.briefing==='fork')speak(count<=40?'狭い道も、端まで寄せれば全員で抜けられるよ！':'大部隊なら広い道が安全。狭い道は脱落に注意！');
  updateHud();
  if (!count) finish(false);
}
let mission=null, missionPlayed=false;
$('rescueOffer').onclick=()=>{
  if(!harborRun()||state!=='upgrade'||missionPlayed)return;
  $('upgrade').hidden=true;
  $('rescueOffer').hidden=true;
  state='play';enterMission();
};
function arenaSize(){return Math.min(W*.94,H*.72);}
function closeMission(){
  mission=null;dragging=null;keys.clear();target=x;
  $('mission').hidden=true;$('perks').hidden=true;
  document.body.classList.remove('in-mission');
}
function enterMission(){
  radio(['囲まれた！ みんな、私のそばに！','乗って！ ここからは車で行くよ！','接続完了。巨神、起動！'][stage]);
  missionPlayed=true;
  mission=new window.RushMission(stage,count,powers);
  dragging=null;keys.clear();lean=0;
  $('toast').textContent='';$('cut').hidden=true;
  document.body.classList.add('in-mission');
  $('mission').hidden=false;
  $('fusion').hidden=true;fusionTime=0;
  $('missionTitle').textContent=mission.title;
  $('missionHint').textContent=mission.hint;
  $('missionPower').textContent=mission.passive;
  tone(620,.4);
  missionHud();
}
function missionHud(){
  $('missionStats').textContent=mission.status()+'　'+count+'人';
  $('perks').hidden=!mission.choice||paused;
  if(mission.choice)$('perkTitle').textContent='強化を選択　'+Math.ceil(mission.choice)+'秒後に連射強化';
}
function selectPerk(i){
  if(!paused&&mission?.choice){mission.choose(i);missionHud();tone(890,.18);}
}
document.querySelectorAll('[data-perk]').forEach(el=>el.onclick=()=>selectPerk(+el.dataset.perk));
function updateMission(dt){
  const held=(arrow,key)=>Number(keys.has(arrow)||keys.has(key));
  const e=mission.update(dt,held('arrowright','d')-held('arrowleft','a'),held('arrowdown','s')-held('arrowup','w'));
  score+=e.score;kills+=e.kills;
  if(e.rescue)recruit(count+e.rescue);
  mission.squad=count;
  if(e.jump){
    if(!settings.calm)slow=.24;
    tone(1150,.23,'triangle');
  }else if(e.score)tone(stage===2?990:660,.08,'sine',.018);
  if(e.loss){
    damage(e.loss);
    if(state!=='play'){closeMission();return;}
  }
  missionHud();
  if(e.done){
    if(!settings.calm)$('returnWipe').animate?.([{opacity:1},{opacity:0}],{duration:340});
    if(mission.kind===0){
      const reward=mission.reward;
      shield+=reward;score+=500;skillCharge=100;
      closeMission();state='upgrade';updateHud();
      $('rescueReport').textContent='救援完了　盾 +'+reward+'　合計 '+shield;
      $('rescueReport').hidden=false;$('upgrade').hidden=false;
      return;
    }
    const success=stage===1?mission.jumps>0:mission.points>=mission.goal;
    const bonus=mission.points*(stage===1?2:3)+mission.jumps*5;
    shield+=bonus;
    if(success){score+=500;skillCharge=100;}
    const report=stage===1?'ジャンプ '+mission.jumps+'回':mission.points*mission.troops+'体撃破';
    closeMission();updateHud();
    announce(report+' · 盾 +'+bonus);
    speak(success?'合流成功！ このまま突破しよう。':'まだ走れるよ！ 態勢を立て直そう。');
  }
}
function drawMission(){
  const m=mission,size=arenaSize(),r=size/2,cy=H*.53;
  ctx.clearRect(0,0,W,H);
  ctx.save();
  if(window.crowd3D&&!settings.calm&&m.time< -1.86){
    const t=(m.time+2.4)/.54;
    ctx.restore();draw3D(t);
    ctx.fillStyle='#061028';ctx.fillRect(0,0,W,H*.5*t);ctx.fillRect(0,H*(1-.5*t),W,H*.5*t);
    return;
  }
  const webgl=window.crowd3D?.mission;
  if(webgl)webgl(m,size,W,H,settings.calm);
  else {ctx.fillStyle='#0a122c';ctx.fillRect(0,0,W,H);}
  ctx.translate(W/2,cy);
  ctx.scale(r,r);
  const circle=(x,y,radius,color,width=.009,end=Math.PI*2)=>{
    ctx.beginPath();ctx.arc(x,y,radius,-Math.PI/2,end-Math.PI/2);
    if(width){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();}
    else{ctx.fillStyle=color;ctx.fill();}
  };
  const accent=['#64ffe4','#69ddff','#ffdc7a'][m.kind];
  if(!webgl){
    ctx.fillStyle='#192b48';ctx.fillRect(-1,-1,2,2);
    for(let i=-4;i<=4;i++){
      line({x:i/5,y:-1},{x:i/5,y:1},'#486691',.005);
      line({x:-1,y:i/5},{x:1,y:i/5},'#486691',.005);
    }
    if(m.kind===1)for(const x of [-.31,.31])for(let i=-5;i<5;i++)ctx.fillRect(x,i*.2+m.road%.2,.016,.12);
    if(m.kind===2){
      m.ranks((i,x,y)=>circle(x,y,.02,'#ff6380',0));
      circle(0,0,.145,'#7879ab',0);circle(0,0,.088,'#aafff6',0);
    }
    else if(m.kind===0)circle(m.x,m.y,.078,accent,0);
  }
  ctx.strokeStyle=accent+'77';ctx.lineWidth=.008;ctx.strokeRect(-1,-1,2,2);
  for(const u of m.units){
    if(u.ramp){
      const y=u.y;
      if(!webgl){
        ctx.fillStyle='#08071b';ctx.fillRect(-1,y-.48,2,.42);
        ctx.fillStyle='#116e84';ctx.fillRect(u.x-.26,y-.08,.52,.28);
      }
      for(const dy of [-.48,-.065]){
        line({x:-1,y:y+dy},{x:1,y:y+dy},'#ff663f',.022);
      }
      for(const dx of [-m.rampRadius,m.rampRadius]){
        line({x:u.x+dx,y:y-.08},{x:u.x+dx,y:y+.19},'#6affe8',.018);
        for(let i=0;i<3;i++){
          const py=y+.05*i;
          line({x:u.x+dx*.43,y:py+.04},{x:u.x,y:py},'#c6fff8',.021);
        }
      }
      if(!u.passed){
        circle(u.x,y-.25,.18,'#092339',0);
        label('JUMP',u.x,y-.227,.078,'#8effee');
      }
      continue;
    }
    const color=u.good?'#51ffdc':'#ff5679';
    if(!webgl)circle(u.x,u.y,m.kind===1?.105:.055,color,0);
    if(m.kind===2){
      const urgent=u===m.units[0],tint=urgent?'#ff6c89':'#c0d1ff';
      if(urgent)line({x:0,y:0},u,'#ff5477a0',.022);
      circle(u.x,u.y,.117,'#120e29dd',0);
      circle(u.x,u.y,.117,tint,urgent?.016:.008,Math.PI*2*u.ttl/u.limit);
      if(u.charge)circle(u.x,u.y,.135,'#7affdc',.02,u.charge*Math.PI*2);
      label(Math.ceil(u.ttl)+'',u.x,u.y+.037,.112,tint);
    }else if(m.kind===1&&u.good){
      line({x:u.x-.045,y:u.y},{x:u.x+.045,y:u.y},'#fff',.022);
      line({x:u.x,y:u.y-.045},{x:u.x,y:u.y+.045},'#fff',.022);
    }else if(m.kind===0)circle(u.x,u.y,.063,color,.006);
  }
  if(m.warning){
    const w=m.warning;
    circle(w.x,w.y,.36,'#ff335644',0);
    circle(w.x,w.y,.36,'#ff5175',.014);
    circle(w.x,w.y,.36*w.ttl/1.9,'#fff6eb',.009);
  }
  if(m.kind===1){
    const lift=Math.sin(m.jump/.68*Math.PI);
    const carY=m.y-lift*.18;
    if(!webgl){
      for(const [x,y,tint] of [[m.x*.8,1.16-m.pursuit*.36,'#ff5970'],[m.x,carY,'#66faff']]){
        ctx.fillStyle=tint;ctx.fillRect(x-.1,y-.14,.2,.28);
        ctx.fillStyle='#17355b';ctx.fillRect(x-.08,y-.09,.16,.12);
        ctx.fillStyle='#d9fcff';ctx.fillRect(x-.065,y+.075,.13,.038);
      }
    }
    for(const side of [-1,1]){
      const px=side*.935;
      ctx.fillStyle='#081632';ctx.fillRect(px-.03,-.81,.06,1.62);
      ctx.fillStyle='#ff5679';ctx.fillRect(px-.017,.8-1.6*m.pursuit,.034,1.6*m.pursuit);
      if(!settings.calm&&m.boost)for(let i=0;i<9;i++){
        const y=((i*.227+m.road*2.6)%2)-1;
        line({x:px*.935,y},{x:px*.935,y:y+.13},'#6ffff5aa',.009);
      }
    }
    if(m.jump){
      circle(m.x,carY,.135+lift*.05,'#70fff9',.012);
      label('JUMP  +400',m.x,carY-.28,.085,'#9bffda');
    }
    if(m.boost){
      for(const d of [-1,1])line({x:m.x+d*.075,y:carY+.13},{x:m.x+d*.075,y:carY+.33},'#61fffc',.036);
    }
  }
  if(m.kind===2){
    const aim=m.lock||m;
    line({x:0,y:0},aim,m.lock?'#fff5a3':'#ffe89b77',m.lock?.02:.009);
    circle(m.x,m.y,m.lockRadius,accent,.009);
    if(!m.lock)circle(m.x,m.y,.02,'white',0);
  }else if(m.kind===0){
    circle(m.x,m.y,.112,accent);
    if(m.pulse)circle(m.x,m.y,.36+.10*m.pulse,'#7afaff44');
  }
  for(const f of m.fx){
    ctx.globalAlpha=f.life/.32;
    if(f.beam)line({x:f.ox,y:f.oy},f,f.color,.015);
    circle(f.x,f.y,.04+(.32-f.life)*.56,f.color,.022);
    if(f.blast&&!settings.calm)for(let i=0;i<m.troops;i++){
      const d=(.32-f.life)*(.5+i%5*.18),a=i*2.4;
      circle(f.x+d*Math.cos(a),f.y+d*Math.sin(a),.015,i%2?'#ff737c':'#ffef8a',0);
    }
  }
  ctx.restore();
  if(m.lossTime){
    const y=cy-r+22;
    ctx.fillStyle='#4d102aee';ctx.fillRect(W/2-62,y-18,124,26);
    label('被弾　−'+m.loss,W/2,y,14,'#ffced1');
  }
  if(H>W*1.5&&m.time>=0){
    const title=['S U R V I V E','C H A S E','T I T A N'][m.kind];
    label(title,W/2,cy-r-46,21,accent);
    const lineY=m.kind===1?Math.min(H-75,cy+r+110):cy+r+50;
    if(m.kind===1){ctx.fillStyle='#08162dee';ctx.fillRect(W/2-155,lineY-19,310,28);}
    label(['敵を倒すと報酬アップ · 被弾で報酬ダウン','水色の＋で救援・加速　/　赤ゲージ満タンで接触','数字は突入までの秒数　/　タップか移動キーで照準'][m.kind],W/2,lineY,12,'#e0f5ff');
  }
  if(m.time<0){
    const wipe=Math.max(0,(-m.time-1.32)/.54);
    if(!settings.calm&&window.crowd3D){
      ctx.fillStyle='#061028';ctx.fillRect(0,0,W,H*.5*wipe);ctx.fillRect(0,H*(1-.5*wipe),W,H*.5*wipe);
    }
    ctx.fillStyle='#071430a8';ctx.fillRect(0,0,W,H);
    label(['SURVIVE','CHASE','TITAN'][m.kind],W/2,H*.49,Math.min(W*.13,80),accent);
    label(m.hint,W/2,H*.57,Math.min(18,W/26),'white');
    label(['ミナ「囲まれた！ みんな、私のそばに！」','ミナ「乗って！ ここからは車で行くよ！」','ミナ「接続完了。巨神、起動！」'][m.kind],W/2,H*.65,Math.min(15,W/26),'#d8d2ff');
  }
}
function harborCourse(){
  const gate=(z,a,b,briefing)=>{
    const [left,right]=random()<.5?[a,b]:[b,a];
    objects.push({type:'gate',z,left,right,briefing});
  };
  const enemy=(z,x,hp)=>objects.push({type:'enemy',z,x,hp,max:hp});
  const side=()=>random()<.5?-1:1;
  gate(18,{n:28},{n:3,m:true,guard:8,label:'×3  盾+8'},'start');
  enemy(29,.5*side(),20);
  objects.push({type:'barrier',z:37,x:0,width:.24,draft:true});
  objects.push({type:'pickup',z:46,x:.56*side()});
  gate(57,{n:45},{n:0,power:1,label:'LASER'},'fork');
  enemy(66,-.52,30);enemy(68,.52,26);
  const narrow=side();
  objects.push({type:'barrier',z:80,x:narrow*.265,width:.53,narrow});
  objects.push({type:'barrier',z:99,x:-narrow*.5,width:1,draft:true});
  objects.push({type:'pickup',z:109,x:.56*side()});
  gate(121,{n:50,rescue:110,label:'最大 +50'},{n:0,buff:1,label:'火力 ×2'});
  for(let i=0;i<3;i++){
    enemy(127+i*2,.52*(i-1),75);
    enemy(132+i*2,.52*(1-i),50);
  }
}

function rescueValue(wall,position){
  if(!wall.narrow)return 0;
  const side=position*wall.narrow;
  if(side>wall.width)return 40;
  return side<0?15:0;
}

// The captain leads the column and survives as long as any of the squad makes it through.
// Do not re-pack the rows mid-crossing, or a survivor could hit the same wall twice.
function crossBarrier(wall){
  if(crossing&&crossing.wall!==wall)return;
  if(!crossing){
    if(wall.z>formation().front+.95)return;
    crossing={wall,size:count,lost:new Set(),next:count-1,blocked:0,
      leaderHit:Math.abs(x-wall.x)<wall.width/2,
      reward:rescueValue(wall,x)};
  }
  const pass=crossing, f=formation(pass.size);
  while(pass.next>0){
    const member=slot(pass.next,pass.size,x,f);
    if(member.z<wall.z)return;
    pass.next--;
    if(Math.abs(member.x-wall.x)>=wall.width/2)continue;
    if(!pass.lost.size&&!pass.blocked){
      hits++;chainTime=0;shake=5;flash=.1;tone(95,.12,'sawtooth');
    }
    if(shield){shield--;pass.blocked++;}
    else {pass.lost.add(member.index);count--;}
    burst(member.x,member.z,pass.lost.has(member.index)?'#ff7189':'#75e6ff',3);
  }
  if(wall.z>0)return;
  wall.done=true;crossing=null;
  if(count===1&&pass.leaderHit){
    if(!pass.lost.size&&!pass.blocked)hits++;
    if(shield){shield--;pass.blocked++;}
    else {count=0;finish(false);return;}
  }
  const lost=pass.lost.size;
  const summary=[lost?'−'+lost+'人':'全員通過',pass.blocked?'盾で'+pass.blocked+'人保護':''];
  if(pass.reward){
    recruitFrom=count;recruitPulse=1;recruit(count+pass.reward);
    burst(x,0,'#83ffce',38);
    summary.push('救出 +'+pass.reward+'人');
    score+=pass.reward*10;
  }
  if(!lost&&!pass.blocked){
    score+=150;skillCharge=Math.min(100,skillCharge+10);
    floating('PERFECT  +150',x,formation().front,'#80ffed');
  }
  announce(summary.filter(Boolean).join('　'));
  if(stage>0)speak(!missionPlayed?(stage===1?'道路が崩れる！ 車でジャンプ台を狙って。':'巨神で包囲を破ろう。赤い数字が小さい敵から！'):'後ろの列まで抜けたよ。次の進路を選ぼう！');
  else speak(wall.narrow?'次の赤い壁も見て！ 隊列ごと通れる側へ。':wall.x===0?'この先は分岐。広い道なら全員で通れるよ。':'最後のゲート！ 救出は合計110人までだよ。');
  if(!lost||pass.reward)tone(900,.16,'triangle');
}

// Keep a full formation between walls and gates so a new draft or mission
// never changes the size of a column that is still crossing.
function lateCourse(){
  const side=random()<.5?-1:1;
  const gate=(z,a,b,draft=false)=>{
    const [left,right]=random()<.5?[a,b]:[b,a];
    objects.push({type:'gate',z,left,right,draft});
  };
  const flank=(z,dir,width=1)=>objects.push({type:'barrier',z,x:dir*(1-width/2),width});
  const wave=(z,lanes,hp)=>lanes.forEach((lane,i)=>{
    objects.push({type:'enemy',z:z+1.5*i,x:lane*side*.57,hp,max:hp});
  });
  if(stage===1){
    gate(18,{n:38},{n:0,power:1,label:'LASER'});
    wave(24,[1,-1],46);
    flank(34,side);
    gate(52,{n:0,guard:35,label:'盾 +35'},{n:0,buff:.3,label:'火力 +30%'});
    wave(73,[-1,1,0],58);
    gate(79,{n:55},{n:0,power:2,label:'NOVA +2'},true);
    flank(96,-side,.9);
    flank(113,side,.9);
    gate(132,{n:35},{n:0,buff:.5,label:'火力 +50%'});
    wave(130,[0,-1,1],74);
  }else{
    gate(18,{n:65},{n:0,buff:.5,label:'火力 +50%'},true);
    wave(23,[1,0,-1],86);
    flank(35,-side);
    gate(53,{n:0,guard:45,label:'盾 +45'},{n:0,power:2,label:'NOVA +2'});
    wave(74,[-1,0,1,0],95);
    gate(83,{n:75},{n:0,buff:.5,label:'火力 +50%'});
    flank(101,side);
    objects.push({type:'pickup',z:111,x:side*.58});
    gate(129,{n:0,heal:true,label:'全回復'},{n:0,power:2,label:'NOVA +2'});
    wave(125,[1,-1,0,1,-1],110);
  }
}
function makeLevel() {
  closeMission();missionPlayed=false;hitStop=0;shockwaves=[];
  crossing=null;rowCenters.fill(x);
  powers.fx=[];powers.pending=0;
  lean=0;dragging=null;keys.clear();target=x;
  hits=combo=chainTime=0;
  objects = []; bullets = []; particles = []; floats = []; gateEchoes = []; distance = 0; attack = null;
  if(harborRun())harborCourse();
  else if(mode==='story')lateCourse();
  else standardCourse();
  if(mode==='story'){
    const enemies=objects.filter(o=>o.type==='enemy').sort((a,b)=>a.z-b.z);
    for(const [i,kind] of [[1,'guard'],[2,'seeker'],[3,'prism'],[6,'seeker'],[7,'guard']]){
      const o=enemies[i];
      o.kind=kind;
      o.max=o.hp=Math.ceil(o.hp*(stage?3:1.2));
    }
  }
  if(mode==='story'&&stage>0)speak(stage===1?'高速区間だよ！ 赤い壁の反対側へ早めに寄って。':'最終決戦！ 巨神を起動して包囲網を破ろう。');
  const hp = 4200 * (sector>=3?1.45:1) * (mode==="endless"?1.26**sector:1) * (1 + stage * .75);
  objects.push({ type: 'boss', z: END, x: 0, hp, max: hp, species:stage });
  if(mode==='rush'){objects=objects.slice(-1);objects[0].z=18;distance=137;}
  $('stage').textContent = `${sector+1} · ${routes[sector%6]}`;
  $('bossHud').hidden = true; document.body.classList.remove('boss-fight'); updateHud();
}
function standardCourse(){
  for (let i = 0; i < 5; i++) {
    const z = 20 + i * 25;
    const lane=sector<3?(i%2?.5:-.5):random()>.5?.5:-.5;
    objects.push({type:'gate',z,...gatePair(i)});
    if(i>0)objects.push({type:'enemy',z:z+14,x:lane,hp:20+i*4,max:20+i*4});
    const hp = (35 + i * 16) * (1 + stage * .65);
    objects.push({ type: 'enemy', z: z + 11, x: -lane, hp, max: hp });
    if (i > 0) objects.push({ type: 'barrier', z: z + (i===4?8:17), x: lane });
  }
  objects.push({type:'gate',z:134,...gatePair(5)});
  objects.push({ type: 'pickup', z: 53, x: -.5 });
  objects.push({ type: 'pickup', z: 103, x: .5 });
}
function start(fixedSeed) {
  if(endingTime!==null)showResult();
  enableSound(); stage = 0; count = 12; weapon = 1; fireRate = 1; shield = 0; score = 0; kills = 0;
  dailyDate=day();
  previousArrival=fixedSeed===runSeed?arrival:null;arrival=null;
  seed=runSeed=mode==='daily'?dailyDate:fixedSeed??Math.floor(Math.random()*4294967296);
  powers=powerCatalog.create(runSeed);fusionTime=draftRound=0;
  for(const id of ['draft','powers','powerDetails','fusion','resultPowers'])$(id).hidden=true;
  sector=mode==='daily'?seed%6:entry;stage=sector%3;
  peakCount=bestCombo=evades=0;
  boost=1;shots=slow=0;laser=false;
  if(mode==='rush'){count=150;weapon=4;shield=50;}
  x = target = 0; shot = 0; skillCharge=50;overdrive=0; recruitPulse = 0; recruitFrom = 12; state = 'play'; paused = false; shake = flash = 0;
  document.body.classList.add('playing'); $('result').hidden = true; $('upgrade').hidden = true;
  $('rescueOffer').hidden=true;
  if(mode!=='rush')radio('作戦開始。私についてきて！');
  $('pause').textContent = 'Ⅱ'; $('pausePanel').hidden = true; keys.clear(); makeLevel(); announce(routes[sector%6]); speak(mode==='rush'?'三連戦だよ！ 回避に集中して。':'私についてきて！ 光るゲートで仲間を増やそう。');
}
function setLabel(id,value){
  const el=$(id);
  if(el.textContent!==String(value))el.textContent=value;
}
function updateHud() {
  peakCount=Math.max(peakCount,count);
  earn(weapon>2?'PLASMA':weapon>1?'BLASTER':'RIFLE');
  if(count>=100)earn('century');
  if(count>=250)earn('crown');
  $('cut').hidden=overdrive<3.25;
  setLabel('guide',units[tier()]+' · 火力 ×'+(boost*(1+tier()*.06)).toFixed(2)+(chainTime>0?' · '+combo+' HIT':''));
  setLabel('count',count); setLabel('weapon',`LV.${weapon} ${laser?'LASER':weapon > 2 ? 'PLASMA' : weapon > 1 ? 'BLASTER' : 'RIFLE'}`);
  setLabel('shield',shield ? `SHIELD ${shield}` : 'AUTO FIRE');
  $('progress').style.width = Math.min(100, distance / (END - 17) * 100) + '%';
  setLabel('score',score.toLocaleString());
  $('count').style.color = recruitPulse > 0 ? '#d9ff9e' : '#a8f0ff';
  const unavailable=skillCharge < 100 || state !== 'play' || paused || overdrive > 0;
  if($('skill').disabled!==unavailable)$('skill').disabled=unavailable;
  setLabel('skillValue',overdrive > 0 ? `${overdrive.toFixed(1)}s` : skillCharge >=100 ? 'READY · E' : `${skillCharge}%`);
  $('skill').style.setProperty('--charge',`${skillCharge}%`);
}
let endingTime = null;
function showResult() {
  speech?.cancel();endingTime=null;
  document.body.classList.remove('ending');
  $('ending').hidden=true;
  $('result').hidden=false;
}
$('skip').onclick=showResult;
function updateEnding(dt) {
  const previous=endingTime;
  endingTime+=dt;
  if(endingTime>=9)return showResult();
  distance+=dt*5*Math.min(1,Math.max(0,6-endingTime));
  x*=Math.exp(-dt*3);
  const beat=Math.floor(endingTime/3);
  if(previous===0||Math.floor(previous/3)!==beat){
    if(beat===2)radio(count===1?'みんなのこと、忘れないよ':'ただいま。みんなで帰ってきたよ');
    $('epilogue').textContent=['03  /  MIDNIGHT CORE','01  /  NEON HARBOR','CROWD RUSH  /  FIN'][beat];
    $('lastLine').textContent=[
      '街に、朝が戻ってきた。',
      count===1?'ミナは、仲間と走った道を振り返った。':count+'人の足音が、港に響く。',
      count===1?'「みんなのこと、忘れないよ」':'「ただいま。みんなで帰ってきたよ」'
    ][beat];
  }
  const note=Math.floor(endingTime/.5);
  if(previous===0||Math.floor(previous/.5)!==note){
    const melody=[330,392,494,659,0,0,392,494,587,784,0,0,659,587,494,392,523,0];
    if(melody[note])tone(melody[note],.72,'sine',.045);
  }
}
function drawFireworks(){
  if(endingTime===null||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<7;i++){
    const age=endingTime-1.1-i*1.02;
    if(age<0||age>1.7)continue;
    const cx=W*[.19,.8,.34,.67][i%4],cy=H*(.34+.08*(i%2));
    ctx.globalAlpha=(1-age/1.7)**2;
    const radius=Math.min(W,H)*.18;
    for(let ray=0;ray<52;ray++){
      const a=ray*2.4,r=radius*(.64+.36*Math.sin(ray*57));
      const point=t=>({x:cx+Math.cos(a)*r*(1-Math.exp(-3*t)),y:cy+Math.sin(a)*r*(1-Math.exp(-3*t))+radius*.43*t*t});
      line(point(Math.max(0,age-.085)),point(age),['#ffcc72','#6dfff9','#ff96de'][i%3],2);
    }
  }
  ctx.restore();
}
function finish(win) {
  $('draft').hidden=$('powers').hidden=$('fusion').hidden=true;
  $('resultPowers').hidden=!powers.active.length;
  $('resultPowers').textContent=powers.active.map(c=>c.name).join('　·　');
  state = 'end'; overdrive=0; speak(win?'やったね！ みんなで突破できた！':'あと少し！ もう一度、一緒に挑戦しよう。'); updateHud(); $('bossHud').hidden = true; document.body.classList.remove('boss-fight');
  const total = score + count * 25;
  if (total > best) { best = total; try { localStorage.setItem('crowdrush-best', best); } catch {} }
  $('best').textContent = best.toLocaleString(); $('result').hidden = false;
  $('resultLabel').textContent = win ? $('resultLabel').textContent : 'SQUAD LOST';
  $('resultTitle').textContent = win ? (['daily','single'].includes(mode)?'作戦成功！':'完全制覇！') : 'もう一度、突破しよう。';
  $('peakCount').textContent=peakCount+'人';
  $('bestCombo').textContent=bestCombo+' HIT';
  $('evades').textContent=evades+'回';
  $('roadResult').hidden=mode!=='story';
  $('arrival').textContent=arrivalText();
  $('retryLabel').textContent=mode==='story'?'新しい道で挑戦':'もう一度挑戦';
  $('resultText').innerHTML = `<strong class="finalscore">${total.toLocaleString()}</strong><br>SECTOR ${sector+1} · 残り ${count}人 · 撃破 ${kills}体`;
  if(win&&(mode==='story'||mode==='rush')){
    $('result').hidden=true;$('ending').hidden=false;
    document.body.classList.add('ending');
    bullets=[];particles=[];floats=[];lean=0;slow=0;endingTime=0;updateEnding(0);
    $('skip').focus?.();
    return;
  }
  tone(win ? 900 : 140, .5, 'triangle');
}
function clearStage() {
  score += 1000 * (stage + 1); updateHud(); attack = null; $('bossHud').hidden = true; document.body.classList.remove('boss-fight');
  const grade=['S','A','B','C'][Math.min(3,hits)];
  const key=(mode==='single'?'rank':mode+'Rank')+sector%6;
  if(!book[key]||'SABC'.indexOf(grade)<'SABC'.indexOf(book[key]))book[key]=grade;
  if(mode==='daily')book.date=dailyDate;
  if(mode==='rush'&&stage===2)book.ace=true;
  if(mode==='endless')book.depth=Math.max(book.depth||0,sector+1);
  save();
  $('resultLabel').textContent='CLEAR · RANK '+grade;
  if(mode==='single'||mode==='daily'||(stage===2&&mode!=='endless'))return finish(true);
  $('harborSummary').hidden=!harborRun();
  $('rescueOffer').hidden=!harborRun()||missionPlayed;
  $('firstArrival').textContent=arrivalText();
  $('rescueReport').hidden=true;
  $('toast').textContent='';
  document.querySelectorAll('[data-upgrade="speed"]').forEach(el=>{el.disabled=fireRate>=4;});
  state = 'upgrade'; overdrive=0;speak('ナイスラン！ 次の作戦に備えて強化を選ぼう。'); $('upgrade').hidden = false; $('clearStage').textContent = `SECTOR ${sector+1} CLEAR · RANK ${grade}`; updateHud();
  tone(1000, .4, 'triangle');
}
function chooseUpgrade(kind) {
  if (state !== 'upgrade') return;
  if(kind==='speed'&&fireRate>=4)return;
  if (kind === 'power') weapon++;
  if (kind === 'speed') fireRate=Math.min(4,fireRate+.5);
  if (kind === 'squad') { recruit(count+35); shield += 25; }
  sector++;stage=sector%3; count = Math.max(15, count); state = 'play'; $('upgrade').hidden = true; makeLevel(); announce(routes[sector%6]);
}
function damage(amount) {
  hits++;chainTime=0;
  const absorbed = Math.min(shield, amount); shield -= absorbed; count = Math.max(0, count - (amount - absorbed));
  flash = .18; shake = 9; burst(x, 0, '#ff7189', 25); tone(85, .16, 'sawtooth');
  floating(absorbed===amount?'盾 −'+absorbed:`−${amount - absorbed}人`, x, 0, absorbed===amount?'#91f8ff':'#ff8e9d'); if (!count) finish(false);
}
function pause() {
  if (state !== 'play') return;
  dragging=null;keys.clear();target=x;
  if(!paused){speech?.cancel();music?.update(0,0);}
  paused = !paused; if(mission)missionHud(); $('pause').textContent = paused ? '▶' : 'Ⅱ'; $('pausePanel').hidden = !paused; updateHud();
}
$('start').onclick = ()=>{mode='story';entry=0;start();}; $('restart').onclick = ()=>start(); $('pause').onclick = pause; $('resume').onclick = pause;
$('sameRoad').onclick=$('retryHarbor').onclick=()=>start(runSeed);
$('sound').onclick = () => { enableSound(); muted = !muted;if(muted){speech?.cancel();music?.update(0,0);} $('sound').textContent = muted ? '音 OFF' : '音 ON'; $('sound').setAttribute('aria-pressed', String(!muted)); };
document.querySelectorAll('[data-upgrade]').forEach(el => el.onclick = () => chooseUpgrade(el.dataset.upgrade));
addEventListener('keydown', e => {
  if(e.target?.tagName==='INPUT')return;
  if(state==='draft'){
    if(['1','2','3'].includes(e.key)){
      e.preventDefault();if(!e.repeat)takePower(Number(e.key)-1);
    }else if(e.key==='Tab'){
      e.preventDefault();
      const current=powers.offer.findIndex((_,i)=>$('pick'+i)===document.activeElement);
      $('pick'+((current+(e.shiftKey?2:1))%3)).focus?.();
    }
    return;
  }
  if(endingTime!==null&&['Escape',' ','Enter'].includes(e.key)){
    e.preventDefault();if(!e.repeat)showResult();return;
  }
  if(['1','2','3'].includes(e.key)&&!e.repeat){
    const index=Number(e.key)-1;
    if(mission?.kind===1&&!paused)mission.tx=BOSS_LANES[index];
    else if(mission)selectPerk(index);
    else selectLane(index);
  }
  if(!paused&&mission&&['arrowup','arrowdown','w','s'].includes(e.key.toLowerCase())){e.preventDefault();keys.add(e.key.toLowerCase());}
  if(e.key.toLowerCase()==='e'&&!e.repeat) activateSkill();
  if(state!=='play'||(paused&&e.key!==' '))return;
  if (['ArrowLeft', 'ArrowRight', ' ', 'a', 'd', 'A', 'D'].includes(e.key)) { e.preventDefault(); keys.add(e.key.toLowerCase()); if (e.key === ' ' && !e.repeat) pause(); }
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => { keys.clear(); if (state === 'play' && !paused) pause(); });
let dragging = null, lean=0;
function aimAt(px) {
  return window.crowd3D ? window.crowd3D.pointer(px) : (px-W/2)/scale;
}
function clampLane(value){return Math.max(-.78,Math.min(.78,value));}
canvas.addEventListener('pointerdown', e => {
  if(state!=='play'||paused||dragging)return;
  canvas.setPointerCapture(e.pointerId);
  const touch=e.pointerType==='touch';
  dragging={id:e.pointerId,px:e.clientX,origin:x,touch,moved:false};
  if(mission){
    dragging.startX=e.clientX;dragging.py=e.clientY;
    if(stage===2){
      mission.tx=mission.ty=0;
      mission.move((e.clientX-W/2)*2/arenaSize(),(e.clientY-H*.53)*2/arenaSize());
    }
    return;
  }
  target=touch?x:clampLane(aimAt(e.clientX));
});
canvas.addEventListener('pointermove', e => {
  if(!dragging||(e.pointerId!=null&&e.pointerId!==dragging.id))return;
  const dx=e.clientX-dragging.px;
  if(mission){
    if(Math.abs(e.clientX-dragging.startX)>4)dragging.moved=true;
    const sensitivity=(stage===2?2:2.7*settings.sensitivity/100)/arenaSize();
    mission.move(dx*sensitivity,(e.clientY-dragging.py)*sensitivity);
    dragging.px=e.clientX;dragging.py=e.clientY;return;
  }
  if(dragging.touch&&!dragging.moved&&Math.abs(dx)<4)return;
  dragging.moved=true;
  target=clampLane(dragging.touch?dragging.origin+dx*settings.sensitivity/100/Math.min(W*.32,250):aimAt(e.clientX));
  if(dragging.touch&&Math.abs(target)===.78){
    dragging.origin=target;dragging.px=e.clientX;
  }
});
function release(e){
  if(!dragging||(e?.pointerId!=null&&dragging.id!==e.pointerId))return;
  if(mission?.kind===1&&e?.type==='pointerup'&&!dragging.moved)mission.tx=nearestLane((e.clientX-W/2)*2/arenaSize());
  if(!mission&&e?.type==='pointerup'&&dragging.touch&&!dragging.moved)target=clampLane(aimAt(e.clientX));
  dragging=null;
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release);
const BOSS_NAMES = ['甲殻巨獣 タイドブレイカー','灼熱竜 シンダーファング','虚空獣 アビス・アイ'];
const BOSS_LANES = [-.62,0,.62];
function nearestLane(value) { return BOSS_LANES.reduce((best,lane)=>Math.abs(lane-value)<Math.abs(best-value)?lane:best,0); }
function bossPattern(boss) {
  const sequences=[['slam','pincer','sweep'],['breath','sweep','slam'],['nova','pincer','breath']];
  const kind=sequences[boss.species??stage][boss.round%3];
  const aim=nearestLane(x);
  let lanes;
  if(kind==='slam') lanes=[aim];
  else if(kind==='pincer') lanes=[-.62,.62];
  else if(kind==='breath') lanes=aim<=0?[-.62,0]:[0,.62];
  else { const safe=BOSS_LANES[(boss.round+1)%3]; lanes=BOSS_LANES.filter(l=>l!==safe); }
  return {kind,lanes,width:.30,timer:boss.phase===3?.95:boss.phase===2?1.15:1.4,total:boss.phase===3?.95:boss.phase===2?1.15:1.4};
}
function ultimate(boss,step=0){
  const dragon=boss.species===1;
  const sequence=dragon?[0,2]:[2,1,0];
  const side=boss.mirror?-1:1;
  const lanes=BOSS_LANES.filter(l=>l!==BOSS_LANES[sequence[step]]*side);
  const total=(step?dragon?1.18:.96:1.6)+(powers.has('frost')?.5:0);
  return {kind:dragon?'inferno':'eclipse',lanes,width:.3,timer:total,total,
    step,steps:sequence.length,followup:step>0};
}
function awaken(boss){
  boss.awake=true;boss.mode='transform';boss.timer=1.35;
  boss.hp=boss.max*.5;boss.phase=2;boss.perfect=false;
  boss.mirror=x<0;attack=null;
  const color=boss.species===1?'#ffae57':'#dd9fff';
  impact(boss.x,boss.z,color,.07);burst(boss.x,boss.z,color,55);
  tone(135,.6,'sawtooth');tone(270,.5,'triangle');
  updateBossHud(boss);
}
const ATTACK_NAMES={inferno:'紅蓮双翼',eclipse:'皆既月食',slam:'クラッシュクロー',pincer:'ツインクラッシャー',breath:'灼熱ブレス',sweep:'テイルスイープ',nova:'ヴォイドノヴァ'};
function selectLane(i){
  if(state!=='play'||paused||$('bossHud').hidden||mission)return;
  dragging=null;
  target=BOSS_LANES[i];
}
BOSS_LANES.forEach((_,i)=>$('lane'+i).onclick=()=>selectLane(i));

// The current lane drives both feedback and collision, including at lane seams.
function updateBossHud(boss) {
  if($('bossHud').hidden){
    $('bossHud').hidden=false;
    document.body.classList.add('boss-fight');
  }
  const pct=Math.max(0,boss.hp/boss.max*100);
  const exposed=boss.mode==='exposed',wind=boss.mode==='windup',strike=boss.mode==='strike';
  const here=nearestLane(x);
  const danger=wind&&attack?.lanes.includes(here);
  setLabel('bossName',BOSS_NAMES[boss.species??stage]);
  setLabel('bossPhase',(boss.awake?'覚醒':'P'+boss.phase)+'　装甲 '+boss.armor+'/2');
  setLabel('bossSquad',`${count}人　盾 ${shield}`);
  setLabel('hpPct',Math.ceil(pct)+'%');
  $('bossHealth').style.width=pct+'%';
  const name=attack?.steps?ATTACK_NAMES[attack.kind]+'　'+(attack.step+1)+' / '+attack.steps:attack?.followup?'返しの薙ぎ払い':ATTACK_NAMES[attack?.kind]||'攻撃予告';
  const locked=exposed&&here===boss.weakLane;
  const hint={
    transform:boss.species===1?'第二形態　左右を焼く連続ブレス！':'第二形態　安全なレーンが順に移動する！',
    intro:'レーンを選んで回避　/　移動キー・1〜3でも操作',
    windup:danger?(boss.timer<=.3?'今だ！　直前回避':'危険！　安全なレーンへ移動'):'安全圏　そのまま回避',
    strike:boss.perfect?(boss.multiform?'直前回避！ 次のコア初撃でHPをさらに5%削る':'コア攻撃 ×1.5　/　援護 +25'):boss.dodgeText,
    exposed:boss.fracture>0?'部位破壊！ 必殺技の威力が低下':locked?'コアを捕捉！ 弱点に命中':'◆ コアのレーンに移動して反撃',
    cooldown:'残り0.3秒で回避すると反撃が1.5倍',dying:'撃破！'
  };
  setLabel('bossHint',hint[boss.mode]||'');
  setLabel('callout',boss.mode==='transform'?'覚醒　/　必殺技に注意':wind?name:strike?boss.dodgeText:exposed?(boss.perfect?'反撃強化 ×1.5':'コア開放'):boss.mode==='dying'?'制圧完了':'レーン選択');
  setLabel('clock',wind||exposed?boss.timer.toFixed(1)+' 秒':'');
  const percent=wind?boss.timer/(attack?.total||1.4):exposed?boss.timer/(boss.windowLength||3.4):0;
  $('windowBar').style.width=Math.min(100,100*percent)+'%';
  const bonus=wind&&boss.timer<=.3&&danger;
  if($('lanes').dataset.bonus!==String(bonus))$('lanes').dataset.bonus=String(bonus);
  if(wind)$('lanes').style.setProperty('--lastMoment',(30/(attack.total||1.4))+'%');
  const alert=wind?(danger?'danger':'safe'):boss.mode;
  if($('lanes').dataset.mode!==alert)$('lanes').dataset.mode=alert;
  if($('bossHud').dataset.mode!==alert)$('bossHud').dataset.mode=alert;
  for(let i=0;i<3;i++){
    const lane=BOSS_LANES[i],el=$('lane'+i);
    const mark=wind?(attack?.lanes.includes(lane)?'danger':'safe'):exposed&&lane===boss.weakLane?'core':'neutral';
    if(el.dataset.mark!==mark){
      el.dataset.mark=mark;
      el.setAttribute('aria-label',['左','中央','右'][i]+'レーン'+({danger:' 危険',safe:' 安全',core:' コア',neutral:''}[mark]));
    }
    const active=here===lane;
    if(el.dataset.active!==String(active)){
      el.dataset.active=String(active);el.setAttribute('aria-pressed',String(active));
    }
    setLabel('mark'+i,{danger:'× 危険',safe:'○ 安全',core:'◆ コア',neutral:active?'現在地':'移動'}[mark]);
  }
}
function updateBoss(boss,dt) {
  if(!boss.mode) {
    const dps=(count*.13+2)*(1+(weapon-1)*.45)*boost*(1+tier()*.06)*fireRate/.23;
    if(harborRun())arrival=count;
    const scaling=harborRun() ? .35 : 1;
    boss.hp=boss.max=boss.max+scaling*Math.max(0,dps*15-boss.max);
    radio(['巨獣接近！ ハサミに注意！','上から来るよ！ 炎を避けて！','最後の敵だよ。目を狙って！'][stage]);
    boss.mode='intro';boss.timer=1.7;boss.phase=1;boss.round=0;boss.armor=2;boss.armorDamage=0;boss.weakLane=0;
    boss.multiform=mode==='story'&&stage>0;
    boss.species??=stage;attack=null;announce('');speak(['ハサミが来る！ 両端が赤なら中央へ！','炎の返しに注意！ 二撃目まで見て！','目が開いた！ 赤くないレーンへ！'][stage]);tone(90,.5,'sawtooth');
  }
  boss.timer=Math.max(0,boss.timer-dt);
  boss.fracture=Math.max(0,(boss.fracture||0)-dt);
  boss.phase=boss.hp/boss.max<.32?3:boss.hp/boss.max<.65?2:1;
  boss.x=Math.sin(time*.5)*.08;
  if(boss.mode==='dying') {
    boss.deathProgress=1-boss.timer/1.6;
    if(boss.timer===0) {clearStage();return;}
  } else if(boss.mode==='transform'){
    if(!boss.timer){
      attack=ultimate(boss);boss.mode='windup';boss.timer=attack.total;
      boss.action=attack.kind;
    }
  } else if(boss.mode==='windup') {
    const danger=attack.lanes.includes(nearestLane(x));
    if(danger)attack.lastDanger=boss.timer;
    attack.timer=boss.timer;
    if(boss.timer===0) {
      boss.mode='strike';boss.timer=.55;attack.active=true;
      const hit=danger;
      const perfect=!hit&&attack.lastDanger!=null&&attack.lastDanger<=.30;
      boss.perfect=attack.followup?(boss.perfect||perfect)&&!hit:perfect;
      const loss=attack.steps?18+boss.armor*9:18+stage*6+(boss.phase-1)*3;
      boss.dodgeText=hit?(shield>=loss?'シールド防御':'被弾！'):perfect?'直前回避！  +300':'回避成功';
      for(const lane of attack.lanes)burst(lane,formation().front,'#ff7b51',20);
      shake=10;tone(75,.25,'sawtooth');
      if(hit)damage(loss);
      else {
        if(perfect){
          if(boss.multiform&&!settings.calm)slow=.25;
          evades++;score+=300;tone(1150,.25,'sine');burst(x,formation().front,'#7bfff0',36);
        }
        skillCharge=Math.min(100,skillCharge+(perfect?25:10));
      }
      if(state!=='play')return;
    }
  } else if(boss.mode==='strike'&&boss.timer===0) {
    if(attack.steps&&attack.step+1<attack.steps){
      attack=ultimate(boss,attack.step+1);boss.mode='windup';boss.timer=attack.total;
      updateBossHud(boss);return;
    }
    if(attack.kind==='sweep'&&!attack.followup) {
      const safe=BOSS_LANES.find(l=>!attack.lanes.includes(l));
      const delay=powers.has('frost')?1.45:.95;
      attack={kind:'sweep',lanes:[safe],width:.3,timer:delay,total:delay,followup:true};
      boss.mode='windup';boss.timer=delay;announce('返しの薙ぎ払い！ もう一度回避！');updateBossHud(boss);return;
    }
    boss.counter=boss.multiform&&boss.perfect;
    attack=null;boss.mode='exposed';boss.windowLength=boss.timer=powers.has('vortex')?4.8:3.4;boss.weakLane=BOSS_LANES[boss.round%3];
    if(powers.has('vortex'))powerEffect('vortex',boss.x,boss.z,.85);
    speak('コアが開いた！ 緑のレーンから一斉射撃！');announce('CORE EXPOSED · 弱点を狙え');
  } else if(boss.mode==='exposed'&&boss.timer===0) {
    boss.mode='cooldown';boss.timer=.75;boss.round++;
  } else if((boss.mode==='intro'||boss.mode==='cooldown')&&boss.timer===0) {
    attack=bossPattern(boss);boss.mode='windup';boss.timer=attack.total;
    if(powers.has('frost')){
      boss.timer+=.5;
      attack.timer=attack.total=boss.timer;
      powerEffect('frost',boss.x,boss.z,.65);
    }
    boss.action=attack.kind;boss.perfect=false;
  }
  updateBossHud(boss);
}
function hitBoss(boss,bullet) {
  if(!boss.mode||boss.mode==='intro'||boss.mode==='dying'||boss.mode==='transform')return;
  const weak=boss.mode==='exposed'&&nearestLane(bullet.originX)===boss.weakLane;
  const counter=weak&&boss.counter;
  if(counter){
    boss.counter=false;
    impact(boss.x,boss.z,'#ffed8a',.04);
    floating('COUNTER  −5%',boss.x,boss.z,'#ffed8a');
  }
  const amount=(counter?boss.max*.05:0)+bullet.damage*(weak?2.6*(boss.perfect?1.5:1):boss.mode==='exposed'?.3:.12);
  boss.hp=Math.max(0,boss.hp-amount);boss.hit=.08;
  burst(boss.x+ (weak?boss.weakLane*.4:0),boss.z,weak?'#aaff8b':'#8bc1d4',weak?4:1);
  if(weak&&boss.armor>0) {
    boss.armorDamage+=amount;
    if(boss.armorDamage>=boss.max*.18) {
      impact(boss.x,boss.z,'#6ffff1',.058);
      if(boss.multiform){
        boss.fracture=.75;
        burst(boss.armor===2?.35:-.35,boss.z,'#ffd18b',32);
      }
      boss.armor--;boss.armorDamage=0;boss.timer=Math.min(powers.has('vortex')?5.4:4,boss.timer+.4);boss.windowLength=Math.max(boss.windowLength||3.4,boss.timer);score+=200;skillCharge=Math.min(100,skillCharge+25);
      if(powers.has('burst')){
        boss.hp=Math.max(0,boss.hp-boss.max*.06);
        powerEffect('burst',boss.x,boss.z,.6);
      }
      burst(boss.x,boss.z,'#9ca9c2',35);shake=6;announce(`装甲破壊！ 残り ${boss.armor}`);tone(170,.3,'sawtooth');
    }
  }
  if(boss.multiform&&!boss.awake&&boss.hp<=boss.max*.5){
    awaken(boss);return;
  }
  if(boss.hp===0) {
    impact(boss.x,boss.z,'#ffdf85',.09);
    slow=.8;boss.mode='dying';boss.timer=1.6;boss.deathProgress=0;attack=null;score+=1000;kills++;
    burst(boss.x,boss.z,'#c8ff84',80);announce('MONSTER DOWN');tone(130,.5,'sawtooth');
  }
  if(boss.hp===0)updateBossHud(boss);
}
function advanceEnemy(o,dt){
  o.freeze=Math.max(0,(o.freeze||0)-dt);
  if(o.z>24||o.done)return;
  if(powers.has('gravity')){
    const strength=powers.has('vortex')?3.2:1.3;
    o.x*=Math.exp(-strength*dt);
    if(powers.has('vortex'))o.freeze=.3;
  }
  if(o.kind==='seeker'&&!o.freeze&&o.z>4){
    o.x+=Math.max(-.42*dt,Math.min(.42*dt,x-o.x));
    o.z-=dt*2.5;
  }
}
function strikeEnemy(enemy,amount,originX){
  if(enemy.done||enemy.hp<=0)return;
  if(powers.has('frost')&&!enemy.freeze){
    enemy.freeze=1.6;
    powerEffect('frost',enemy.x,enemy.z,.45);
  }
  if(enemy.kind==='guard'&&!enemy.freeze&&Math.abs(originX-enemy.x)<.45)amount*=.24;
  enemy.hp-=amount;enemy.hit=.08;
  burst(enemy.x,enemy.z,enemy.freeze?'#91ebff':'#ffdc8d',2);
  if(enemy.hp<=0)kill(enemy);
}
function echoPositions(){
  if(!powers.has('echo'))return [];
  const center=Math.max(-.62,Math.min(.62,x));
  return powers.has('legion')?[center-.32,center+.32]:[center-.32];
}
function volley(enemy,critical){
  const volleys=Math.min(7,Math.ceil(count/15));
  const focus=powers.has('gravity')&&Math.abs(x)<.28;
  const power=boost*(1+tier()*.06)*(critical?1.6:1)*(count*.13+2)*(1+(weapon-1)*.45)*(focus?1.4:1);
  const shock=powers.has('arc')&&(powers.has('storm')||shots%3===0);
  for(let i=0;i<volleys;i++){
    bullets.push({x:x+(i-(volleys-1)/2)*.055,originX:x,z:1,enemy,critical:critical&&i===0,
      damage:power/volleys,shock:shock&&i===0?power*.6:0});
  }
  for(const ghost of echoPositions()){
    bullets.push({x:ghost,originX:x,z:1,enemy,damage:power*.25});
    powerEffect('echo',ghost,formation().front+1,.21,enemy.x,enemy.z);
  }
  if(focus&&shots%3===0)powerEffect('gravity',0,enemy.z,.4);
}
function discharge(b){
  const target=b.enemy;
  powerEffect('arc',b.originX,formation().front+1,.24,target.x,target.z);
  b.damage+=b.shock;
  if(target.type==='boss')return;
  let previous=target,remaining=2;
  for(const other of objects){
    if(other===target||other.type!=='enemy'||other.done||other.hp<=0||Math.abs(other.z-target.z)>10)continue;
    powerEffect('arc',previous.x,previous.z,.28,other.x,other.z);
    strikeEnemy(other,b.shock,b.originX);
    previous=other;
    if(--remaining===0)break;
  }
}
function update(dt) {
  if (paused||state==='draft') return;
  if(endingTime!==null){time+=dt;updateEnding(dt);return;}
  if(hitStop>0){hitStop-=dt;return;}
  shockwaves=shockwaves.filter(w=>(w.life-=dt)>0);
  if(slow>0){slow-=dt;dt*=.35;}
  chainTime=Math.max(0,chainTime-dt);
  time += dt; recruitPulse = Math.max(0, recruitPulse - dt);
  gateEchoes.forEach(e => e.life -= dt); gateEchoes = gateEchoes.filter(e => e.life > 0);
  shake = Math.max(0, shake - dt * 35); flash = Math.max(0, flash - dt);
  particles.forEach(p => { p.life -= dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.vy -= dt * 230; });
  particles = particles.filter(p => p.life > 0); floats.forEach(p => p.life -= dt); floats = floats.filter(p => p.life > 0);
  if (toastTime > 0) { toastTime -= dt; if (toastTime <= 0) $('toast').textContent = ''; }
  if (state !== 'play') return;
  if(mission){updateMission(dt);return;}
  if(mode==='story'&&stage>0&&!missionPlayed&&distance>=57){enterMission();return;}
  if(fusionTime>0&&(fusionTime-=dt)<=0)$('fusion').hidden=true;
  if(powers.fx.length)powers.fx=powers.fx.filter(f=>(f.life-=dt)>0);
  overdrive=Math.max(0,overdrive-dt);
  const axis=Number(keys.has('arrowright')||keys.has('d'))-Number(keys.has('arrowleft')||keys.has('a'));
  const previous=x;
  if(axis) target=x=clampLane(x+axis*dt*2.65*settings.sensitivity/100);
  else x+=(target-x)*(1-Math.exp(-24*dt));
  if(mode==='story')followSquad(dt);
  const velocity=(x-previous)/Math.max(dt,.001);
  lean+=(Math.max(-1,Math.min(1,velocity/2.65))-lean)*(1-Math.exp(-15*dt));
  const boss = objects.find(o => o.type === 'boss');
  const speed = boss.z <= 18 ? 0 : mode==='story'&&stage===1 ? (distance>=57?8.5:7) : 5.5 + stage * .5 + (sector>=3?1:0);
  distance += speed * dt;
  for (const o of objects) {
    o.z -= speed * dt;
    if (o.done) continue;
    if(o.type==='enemy')advanceEnemy(o,dt);
    if(o.type==='barrier'&&o.width){
      crossBarrier(o);
      if(state!=='play')return;
      continue;
    }
    if (o.type === 'gate' && o.z <= formation().front + .3) {
      applyGate(o);
      if (state !== 'play') return;
    }
    if ((o.type === 'barrier' || o.type === 'pickup') && o.z < .6) {
      o.done = true;
      if (Math.abs(x - o.x) < .38) {
        if (o.type === 'pickup') { weapon++; floating('POWER UP!', x, 0, '#ffda71'); announce(`武器レベル ${weapon}`); burst(x, 0, '#ffda71'); tone(1200, .2); }
        else { damage(18 + stage * 7); if (state !== 'play') return; }
      }
    }
    if (o.type === 'enemy' && o.hp > 0 && o.z < .8) {
      o.done = true;
      if (Math.abs(x - o.x) < .4) { damage(Math.ceil(o.hp / 4)); if (state !== 'play') return; }
    }
  }
  if (boss.z <= 18) {
    updateBoss(boss, dt);
    if(state !== 'play') return;
  }
  shot -= dt;
  if (shot <= 0) {
    shot = Math.max(-dt,shot)+.23 / (fireRate*(overdrive>0?1.8:1));
    const enemy = objects.filter(o => !o.done && (o.type === 'enemy' || o.type === 'boss') && o.hp > 0 && o.z > 0 && o.z < (o.kind?22:32) && (o.type !== 'boss' || (o.mode && !['intro','transform','dying'].includes(o.mode)))).sort((a, b) => a.z - b.z)[0];
    if (enemy) {
      const critical=++shots%7===0;
      volley(enemy,critical);
      tone(180 + weapon * 60, .035, 'square', .012);
    }
  }
  for (const b of bullets) {
    b.z += dt * 55; b.x += ((b.enemy.type==='boss' && b.enemy.mode==='exposed' ? b.enemy.weakLane*.4 : b.enemy.x) - b.x) * Math.min(1, dt * 7);
    if (b.z >= b.enemy.z) {
      b.dead = true;
      if (b.enemy.hp > 0 && !b.enemy.done) {
        if(b.critical&&!floats.some(f=>f.group))floating('CRITICAL!',b.enemy.x,b.enemy.z,'#ffda71','critical');
        if(b.shock)discharge(b);
        if(b.enemy.type==='boss') { hitBoss(b.enemy,b); continue; }
        strikeEnemy(b.enemy,b.damage,b.originX);
      }
    }
  }
  // Joining mid-wall would invalidate the row indices used for collision.
  if(powers.pending&&!crossing){
    recruitFrom=count;recruitPulse=1;
    recruit(count+powers.pending);
    floating('+'+powers.pending+'人',x,formation().front,'#85ffab');
    powerEffect('growth',x,formation().front,.48);
    powers.pending=0;
  }
  const draft=objects.find(o=>o.draft&&o.done);
  if(draft){draft.draft=false;openDraft();}
  objects.forEach(o => o.hit = Math.max(0, (o.hit || 0) - dt)); bullets = bullets.filter(b => !b.dead && b.z < 80); updateHud();
}
// Layered, shaded human silhouettes: articulated legs, uniform, face and equipment.
function runner(px, z, size, color, phase, gun = false, hit = false, variant = 0, spawn = 0) {
  if (!document.createElement) return paintRunner(px,z,size,color,phase,gun,hit,variant,spawn);
  const frame = Math.floor(((phase % (Math.PI*2)) + Math.PI*2) % (Math.PI*2) / (Math.PI*2) * 8);
  const muzzle = gun && shot > .23 / fireRate - .035 && state === 'play' && bullets.length > 0;
  const key = `${color}:${frame}:${gun}:${hit}:${variant%12}:${weapon>2}:${muzzle}`;
  let sprite = characterCache.get(key);
  if (!sprite) {
    sprite = document.createElement('canvas'); sprite.width = 144; sprite.height = 168;
    const mainContext = ctx;
    try {
      ctx = sprite.getContext('2d'); ctx.scale(1.5,1.5);
      paintRunner(0,0,1,color,frame*Math.PI/4,gun,hit,variant,0,true);
    } finally { ctx = mainContext; }
    if(characterCache.size >= 256) characterCache.delete(characterCache.keys().next().value);
    characterCache.set(key,sprite);
  }
  const p=project(px,z), sizeOnScreen=p.s*size;
  ctx.drawImage(sprite,p.x-48*sizeOnScreen,p.y-96*sizeOnScreen,96*sizeOnScreen,112*sizeOnScreen);
  if(spawn>0) {
    ctx.strokeStyle=`rgba(185,255,135,${spawn})`;ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(p.x,p.y,22*sizeOnScreen,8*sizeOnScreen,0,0,Math.PI*2);ctx.stroke();
  }
}
function paintRunner(px, z, size, color, phase, gun = false, hit = false, variant = 0, spawn = 0, sprite = false) {
  const p = sprite ? {x:48,y:96,s:1} : project(px, z), s = p.s * size;
  const stride = Math.sin(phase), bob = Math.abs(Math.cos(phase)) * 2;
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = '#07142355'; ctx.beginPath(); ctx.ellipse(0, 2, 17 * s, 6 * s, -.12, 0, Math.PI * 2); ctx.fill();
  if (spawn > 0) {
    ctx.strokeStyle = `rgba(178,255,122,${spawn})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, (22 + (1 - spawn) * 16) * s, 9 * s, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.scale(s, s); ctx.translate(0, -bob);
  const skin = ['#dba27d', '#a86c4d', '#efbd93', '#bc8665'][variant % 4];
  const coat = hit ? '#f6ffff' : color;
  function rounded(ax, ay, w, h, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(ax, ay, w, h, r); ctx.fill(); }
  function segment(ax, ay, bx, by, width, fill) { ctx.lineCap = 'round'; line({x:ax,y:ay},{x:bx,y:by},fill,width); }
  // Two-piece trousers bend at the knee instead of a single stick leg.
  for (const side of [-1, 1]) {
    const swing = stride * side, hip = side * 6, knee = hip + swing * 3;
    const foot = hip - swing * 5, footY = -2 - Math.max(0, swing) * 6;
    segment(hip, -27, knee, -15 + swing * 2, 10, side < 0 ? '#182e46' : '#29435b');
    segment(knee, -15 + swing * 2, foot, footY - 3, 8, '#223b50');
    rounded(knee - 4, -18 + swing * 2, 8, 6, 2, '#50687b');
    rounded(foot - 5, footY - 5, 12, 8, 3, '#101d2e');
    rounded(foot - 5, footY + 1, 12, 2, 1, '#718395');
  }
  // Tailored jacket, shoulders, chest plate, belt and pouches.
  const jacket = ctx.createLinearGradient(-15, 0, 15, 0);
  jacket.addColorStop(0, '#153d60'); jacket.addColorStop(.4, coat); jacket.addColorStop(1, '#214c69');
  poly([{x:-11,y:-50},{x:10,y:-50},{x:14,y:-42},{x:10,y:-25},{x:-10,y:-25},{x:-14,y:-42}], jacket);
  segment(-12, -46, -17, -34 + stride * 2, 10, coat);
  segment(-17, -34 + stride * 2, -9, -29, 7, '#253c50');
  rounded(-12, -33, 7, 7, 3, skin);
  segment(12, -45, 18, -35, 10, coat);
  segment(18, -35, 13, -29, 7, '#253c50');
  rounded(10, -33, 7, 7, 3, skin);
  rounded(-9, -46, 18, 19, 3, gun ? '#1c3549' : '#503149');
  rounded(-7, -44, 14, 8, 2, gun ? '#41667a' : '#875273');
  rounded(-7, -34, 6, 7, 1, '#658191'); rounded(2, -34, 6, 7, 1, '#658191');
  rounded(-11, -27, 22, 4, 1, '#182535'); rounded(-2, -27, 5, 4, 1, '#c2b47e');
  line({x:-10,y:-47},{x:-8,y:-29},'#94c1ce',1.5);
  rounded(9, -48, 5, 5, 1, gun ? '#baff7c' : '#ff9a9f');
  // Skin, ears, hairline, brows, eyes and a nose remain visible at close range.
  rounded(-4, -56, 8, 9, 2, skin);
  rounded(-10, -65, 20, 17, 6, skin);
  rounded(-12, -61, 4, 7, 2, skin); rounded(9, -61, 4, 7, 2, skin);
  rounded(-10, -70, 21, 10, 5, ['#282b32','#332720','#544132'][variant % 3]);
  rounded(-10, -64, 3, 8, 1, '#332b29');
  rounded(-9, -68, 20, 5, 2, gun ? '#3e6b80' : '#733d61');
  segment(-6, -60, -2, -60, 1.5, '#5d3e36'); segment(3, -60, 7, -60, 1.5, '#5d3e36');
  rounded(-5, -58, 2, 2, .5, '#1b2633'); rounded(4, -58, 2, 2, .5, '#1b2633');
  segment(1,-57,2,-54,1.5,'#ac7356'); segment(-3,-51,4,-51,1,'#754d42');
  rounded(10, -62, 4, 9, 2, '#182d3d'); segment(12,-55,6,-52,1.5,'#182d3d');
  // Rifle, grip, magazine and muzzle.
  if (gun) {
    ctx.save(); ctx.translate(15,-35); ctx.rotate(-.18);
    rounded(-3,-17,7,26,2,'#172534'); rounded(-2,-28,4,13,1,'#718e9f');
    rounded(-5,-10,4,12,1,'#273c4b'); rounded(3,-8,6,9,1,'#314b5e');
    rounded(-2,-18,5,4,1,weapon > 2 ? '#d4a6ff' : '#a5e5ff');
    if (shot > .23 / fireRate - .035 && state === 'play' && bullets.length) {
      poly([{x:0,y:-40},{x:4,y:-30},{x:9,y:-32},{x:3,y:-24},{x:-5,y:-31}], '#ffe8a0');
      ctx.fillStyle='#fffce4'; ctx.beginPath(); ctx.arc(0,-29,3,0,7);ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}
function scenery() {
  const theme = themes[stage], bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, theme.sky); bg.addColorStop(.55, '#294b68'); bg.addColorStop(1, '#142b47'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const sun = ctx.createRadialGradient(W * .7, H * .25, 5, W * .7, H * .25, H * .35);
  sun.addColorStop(0, theme.glow + '40'); sun.addColorStop(1, theme.glow + '00'); ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = theme.glow + '60'; ctx.beginPath(); ctx.arc(W * .7, H * .25, 42, 0, 7); ctx.fill();
  // Distant stars and three layers of architecture establish scale and depth.
  for (let i = 0; i < 65; i++) {
    const sx = ((i * 173.71) % 1) * W, sy = ((i * 97.31) % 1) * H * .28;
    ctx.fillStyle = i % 3 ? '#d5edff55' : '#d5edff99'; ctx.fillRect(sx, sy, i % 3 ? 1 : 2, 1);
  }
  for (let layer = 0; layer < 3; layer++) {
    const base = H * (.33 + layer * .035);
    for (let i = 0; i < 22; i++) {
      const xx = i * W / 20 - 15 + layer * 14, bw = W / 28 + (i % 3) * 6;
      const height = (28 + (Math.sin(i * 71 + layer) + 1) * 48) * (.6 + layer * .22);
      ctx.fillStyle = ['#233b56', '#1b344e', '#152c44'][layer]; ctx.fillRect(xx, base - height, bw, height + 25);
      ctx.fillStyle = '#4b708944'; ctx.fillRect(xx + bw - 4, base - height, 4, height);
      ctx.fillStyle = '#87c8e233'; ctx.fillRect(xx, base - height, bw, 2);
      if (i % 3 === 0) { line({x:xx+bw/2,y:base-height},{x:xx+bw/2,y:base-height-20},'#48647b',1); ctx.fillStyle='#ff8b7e';ctx.fillRect(xx+bw/2-1,base-height-21,2,2); }
      for (let row = 0; row < height / 11 - 1; row++) for (let col = 0; col < 4; col++) {
        ctx.fillStyle = (row + col + i) % 3 ? theme.glow + '45' : '#ffe7a680';
        ctx.fillRect(xx + 5 + col * (bw - 9) / 4, base - height + 8 + row * 11, 3, 4);
      }
    }
  }
  for (const side of [-1,1]) {
    const cx = W * (side < 0 ? .13 : .87), cy = H * .39;
    line({x:cx,y:cy},{x:cx,y:cy-100},'#284258',6);
    line({x:cx-48,y:cy-90},{x:cx+66,y:cy-90},'#345069',5);
    line({x:cx,y:cy-115},{x:cx-48,y:cy-90},'#345069',2);
    line({x:cx,y:cy-115},{x:cx+66,y:cy-90},'#345069',2);
    line({x:cx+50,y:cy-90},{x:cx+50,y:cy-45},'#587187',1);
  }
  for (let i = 0; i < 65; i++) {
    const yy = H * .42 + (i / 65) ** 2 * H * .6, xx = (Math.sin(i * 27) + 1) * W * .5;
    line({x:xx,y:yy},{x:xx+15+(i%5)*12,y:yy},i%3 ? '#72cbd21a' : '#b3f5f72c',1);
  }
  for (let z = 85; z > -8; z -= 6) {
    const zz = z - (distance % 6), a = project(-1, zz), b = project(1, zz), c = project(1, zz + 6), d = project(-1, zz + 6);
    poly([a, b, c, d], Math.round(z / 6) % 2 ? theme.road : '#364d68');
    line(a, b, '#a4daff12', 1);
    for (const side of [-1, 1]) {
      box(side * 1.06, zz, .08, 5.9, 12, '#182c46', theme.glow);
      if (z % 12 === 1) {
        box(side * 1.45, zz, .34, 2, 26, '#183149', '#3e5f72');
        const foot=project(side*1.12,zz), lamp=project(side*1.12,zz,95), tip=project(side*.96,zz,95);
        line(foot,lamp,'#263e53',Math.max(1,4*foot.s)); line(lamp,tip,'#4a6b7d',3*foot.s);
        line(tip,project(side*.96,zz,91),'#c8fcf1',5*foot.s);
        poly([project(side*.98,zz-1),project(side*.65,zz-1),project(side*.8,zz+2)],'#a1e8e709');
      }
    }
    for (const side of [-1,1]) {
      const a = project(side*.91,zz), b=project(side*.91,zz+4);
      line(a,b,'#abc3c539',Math.max(1,2*a.s));
      if(z%12===1) for(let j=0;j<3;j++) {
        line(project(side*.98,zz+j*.5),project(side*.9,zz+j*.5+.3),'#ffdb783c',3*a.s);
      }
    }
    const p = project(0, zz + 1), q = project(0, zz + 3); line(p, q, '#cae8ff35', Math.max(1, 3 * p.s));
  }
  if (attack) {
    for(const lane of attack.lanes) {
      poly([project(lane-.30,-2),project(lane+.30,-2),project(lane+.30,18),project(lane-.30,18)],`rgba(255,45,90,${attack.active?.6:.22+Math.sin(time*20)*.08})`);
      const p=project(lane,2);label('!',p.x,p.y,40,'#ffb09e');
    }
  }
  const boss=objects.find(o=>o.type==='boss');
  if(boss?.mode==='exposed') {
    const lane=boss.weakLane;
    poly([project(lane-.28,-2),project(lane+.28,-2),project(lane+.28,18),project(lane-.28,18)],'#91ff7433');
    const p=project(lane,3);label('CORE',p.x,p.y,20,'#ceff93');
  }
}
function drawMonster2D(o) {
  const p=project(o.x,o.z),s=p.s*2.4,kind=o.species??stage;
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(s,s);
  ctx.globalAlpha=o.mode==='dying'?1-(o.deathProgress||0):1;
  const shell=['#395a78','#8c414e','#514578'][kind],glow=['#6af9dd','#ffa34f','#d59aff'][kind];
  ctx.fillStyle='#06132666';ctx.beginPath();ctx.ellipse(0,0,60,14,0,0,7);ctx.fill();
  for(const side of [-1,1]) {
    for(let i=0;i<3;i++){line({x:side*26,y:-28},{x:side*(50+i*5),y:-12+i*7},shell,12);line({x:side*(50+i*5),y:-12+i*7},{x:side*(58+i*5),y:3},'#24344f',7);}
    ctx.fillStyle=shell;ctx.beginPath();ctx.ellipse(side*50,-48-Math.sin(time*3)*4,23,18,side*.4,0,7);ctx.fill();
    poly([{x:side*47,y:-67},{x:side*55,y:-94},{x:side*63,y:-60}],glow);
  }
  if(o.awake){
    for(const side of [-1,1])for(let i=0;i<4;i++){
      poly([{x:side*20,y:-45},{x:side*(48+i*12),y:-115+i*19},{x:side*32,y:-40+i*5}],glow);
    }
  }
  ctx.fillStyle=shell;ctx.beginPath();ctx.ellipse(0,-47,40,32,0,0,7);ctx.fill();
  for(let i=-2;i<=2;i++)poly([{x:i*14-7,y:-67},{x:i*14,y:-88-Math.abs(i)*2},{x:i*14+7,y:-67}],'#91a0b7');
  ctx.fillStyle='#15253e';ctx.beginPath();ctx.ellipse(0,-39,25,15,0,0,7);ctx.fill();
  for(const side of [-1,1]){ctx.fillStyle=glow;ctx.beginPath();ctx.ellipse(side*13,-57,9,4,-side*.2,0,7);ctx.fill();}
  ctx.fillStyle=o.mode==='exposed'?'#c8ff7b':glow;ctx.beginPath();ctx.arc((o.weakLane||0)*20,-34,o.mode==='exposed'?12:6,0,7);ctx.fill();
  ctx.restore();
}
function drawObject(o) {
  if (o.z < -.5 || o.z > 80 || o.done) return;
  const p = project(o.x || 0, o.z);
  if (o.type === 'gate') {
    for (const side of [-1, 1]) {
      const gate = side < 0 ? o.left : o.right, px = side * .5, p = project(px, o.z), color = gate.n < 0 ? '#ff647e' : gate.m ? '#aaed6d' : '#51def6';
      const a = project(px - .46, o.z), b = project(px + .46, o.z), aa = project(px - .46, o.z, 115), bb = project(px + .46, o.z, 115);
      const g = ctx.createLinearGradient(0, aa.y, 0, a.y); g.addColorStop(0, color + 'a0'); g.addColorStop(1, color + '15'); poly([a, b, bb, aa], g);
      box(px-.46,o.z,.035,.5,115,'#1c3447',color);
      box(px+.46,o.z,.035,.5,115,'#1c3447',color);
      for(let scan=1;scan<6;scan++) line(project(px-.44,o.z,scan*17),project(px+.44,o.z,scan*17),color+'30',1);
      line(a,b,color,6*p.s);
      line(a, aa, color, 4 * p.s); line(b, bb, color, 4 * p.s); line(aa, bb, color, 5 * p.s);
      label(gate.label||(gate.m ? '×' : gate.n > 0 ? '+' : '') + gate.n, p.x, p.y - 45 * p.s, (gate.label?24:46) * p.s);
      label(gate.label?'BOOST':gate.m ? 'MULTIPLY' : gate.n > 0 ? 'RECRUIT' : 'DANGER', p.x, p.y - 88 * p.s, 10 * p.s, color);
    }
  } else if (o.type === 'barrier') {
    box(o.x, o.z, o.width||.65, .85, 38, '#e73b54', '#ffb77a'); label('×', p.x, p.y - 9 * p.s, 28 * p.s, '#fff');
  } else if (o.type === 'pickup') {
    box(o.x, o.z, .28, .7, 28 + Math.sin(time * 3) * 6, '#da9e32', '#ffe599'); label('↑', p.x, p.y - 35 * p.s, 30 * p.s, '#ffdd77');
  } else if (o.hp > 0 || o.mode==='dying') {
    const boss = o.type === 'boss', size = boss ? 3.8 : 1.3;
    if(boss) drawMonster2D(o); else runner(o.x,o.z,size,'#ff7797',time*8,false,o.hit>0);
    if (!boss) { ctx.fillStyle = '#142239'; ctx.fillRect(p.x - 24 * p.s, p.y - 104 * p.s, 48 * p.s, 5); ctx.fillStyle = '#ff7896'; ctx.fillRect(p.x - 24 * p.s, p.y - 104 * p.s, 48 * p.s * Math.max(0, o.hp / o.max), 5); }
    else { label(BOSS_NAMES[o.species??stage],p.x,p.y-215*p.s,16*p.s,'#e5b6ff'); }
  }
}
function draw3D(transition=0) {
  const menu=state==='menu',n=menu?28:count;
  const visible=menu ? [{type:'gate',z:13,left:{n:20},right:{n:3,m:true}},{type:'enemy',z:29,x:.4,hp:60,max:60},{type:'pickup',z:5,x:-.6}] : objects;
  // Keep menu object identity stable; textures must not be rebuilt every frame.
  if(menu && !draw3D.preview) draw3D.preview=visible;
  const engine=window.crowd3D;
  engine.render({echoes:echoPositions(),transition,calm:settings.calm,endingTime,lean,shake,sector,skin:book.skin||0,laser,flash,victory:state==="upgrade"||(state==="end"&&count>0&&(endingTime===null||endingTime>=6)),stage,time,distance:menu?time*2:distance,x:menu?0:x,count:n,members:squadMembers(n,menu?0:x),front:formation(crossing?.size??n).front,objects:menu?draw3D.preview:endingTime!==null?[]:objects,bullets,particles,attack,recruitPulse,recruitFrom,overdrive});
  ctx.clearRect(0,0,W,H);
  if(menu)return;
  for(const f of floats){const p=engine.screen(f.x,f.z,2+(1-f.life));ctx.globalAlpha=f.life;label(f.text,p.x,p.y,Math.min(22,W*.045),f.color);}ctx.globalAlpha=1;
  if(endingTime!==null)return;
  const p=engine.screen(x,0,0);
  ctx.fillStyle='#132d45dd';ctx.beginPath();ctx.roundRect(p.x-36,p.y+18,72,32,16);ctx.fill();label(String(n),p.x,p.y+41,22,'#ddffff');
  if(flash){ctx.fillStyle=`rgba(255,70,90,${flash})`;ctx.fillRect(0,0,W,H);}
}
function atmosphere(){
  if(state==='menu'||endingTime!==null)return;
  ctx.save();
  if(sector%6>=3){
    const rain=stage===0;
    ctx.strokeStyle=['#bdeaff66','#ffba68bb','#da96ff88'][stage];
    ctx.beginPath();
    for(let i=0;i<90;i++){
      const y=(time*(rain?650:65)+i*73.7)%H;
      const px=(i*177.9+Math.sin(time+i)*12)%W;
      ctx.moveTo(px,rain?y:H-y);ctx.lineTo(px+2,rain?y-14:H-y+3);
    }
    ctx.stroke();
  }
  const boss=objects.find(o=>o.type==='boss');
  if(boss?.mode==='dying'){
    const t=boss.deathProgress;
    for(const side of [-1,1]){
      const p=window.crowd3D?window.crowd3D.screen(side,17,0):project(side,17);
      for(let i=0;i<18;i++){
        ctx.fillStyle='rgba(58,62,84,'+(.22*(1-t))+')';
        ctx.beginPath();ctx.arc(p.x+Math.sin(i*67)*t*90,p.y-t*(65+i*7),t*(20+i),0,Math.PI*2);ctx.fill();
      }
    }
  }
  ctx.restore();
}
function draw() {
  if(mission){drawMission();return;}
  if(window.crowd3D){draw3D();atmosphere();return;}
  ctx.save(); if (shake&&!settings.calm) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  scenery();
  const visible = state === 'menu' ? [{ type: 'gate', z: 13, left: { n: 20 }, right: { n: 3, m: true } }, { type: 'enemy', z: 29, x: .4, hp: 60, max: 60 }, { type: 'pickup', z: 5, x: -.6 }] : objects;
  if(endingTime===null)[...visible].sort((a, b) => b.z - a.z).forEach(drawObject);
  for (const b of bullets) { const p = project(b.x, b.z, 25), q = project(b.x, b.z - 1.5, 25); line(p, q, weapon > 2 ? '#d0a0ff' : '#fff3a2', 3 * p.s); }
  const n = state === 'menu' ? 28 : count;
  const members = squadMembers(n, state === 'menu' ? .1 : x);
  const humanScale = Math.max(.5, Math.min(.94, scale / 400)) * (n > 100 ? .8 : 1);
  for (let i = members.length - 1; i >= 0; i--) {
    const m = members[i];
    runner(m.x, m.z, humanScale, ['#4dabc2','#5da3b5','#477ca0'][i % 3], time * 10 + i * 1.7, true, false, i, i >= recruitFrom ? recruitPulse : 0);
  }
  for (const e of gateEchoes) {
    const p = project(e.x, e.z, 60);
    ctx.globalAlpha = e.life / .65; label(e.text, p.x, p.y - (1 - e.life / .65) * 65, 48 * p.s, '#ceff92'); ctx.globalAlpha = 1;
  }
  for(const ghost of echoPositions()){
    ctx.globalAlpha=.6;
    runner(ghost,formation().front+.95,humanScale,'#ff89f1',time*10,true);
    ctx.globalAlpha=1;
  }
  if (shield && state === 'play') { const p = project(x, 0); ctx.strokeStyle = '#a6ffb0aa'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y - 25, scale * .28, 50, 0, 0, 7); ctx.stroke(); }
  const p = project(state === 'menu' ? .1 : x, -.8);
  if(state!=='menu'&&endingTime===null){ctx.fillStyle = '#102438dd'; ctx.beginPath(); ctx.roundRect(p.x - 30, p.y + 10, 60, 30, 15); ctx.fill(); label(state === 'menu' ? '28' : String(count), p.x, p.y + 32, 21, '#b5f5ff');}
  for (const part of particles) { const p = project(part.x, part.z, part.y); ctx.globalAlpha = Math.min(1, part.life * 2); ctx.fillStyle = part.color; ctx.fillRect(p.x, p.y, 4 * p.s, 4 * p.s); }
  ctx.globalAlpha = 1;
  for (const f of floats) { const p = project(f.x, f.z, 80 + (1 - f.life) * 70); ctx.globalAlpha = f.life; label(f.text, p.x, p.y, 30, f.color); } ctx.globalAlpha = 1;
  ctx.restore();
  const vignette = ctx.createLinearGradient(0, 0, 0, H); vignette.addColorStop(0, '#090e2570'); vignette.addColorStop(.4, '#00000000'); vignette.addColorStop(1, '#050c2830'); ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  if (flash) { ctx.fillStyle = `rgba(255,50,80,${flash})`; ctx.fillRect(0, 0, W, H); }
}
function showPassages(wall,point){
  const z=wall.z;
  const lo=wall.x-wall.width/2,hi=wall.x+wall.width/2;
  const ground=(a,b,fill)=>{
    const front=Math.max(0,z-6);
    poly([point(a,z,.04),point(b,z,.04),point(b,front,.04),point(a,front,.04)],fill);
  };
  ground(lo,hi,'#ff264c50');
  for(const side of [-1,1]){
    const a=side<0?-1:hi,b=side<0?lo:1;
    if(b-a<.1)continue;
    const narrow=side===wall.narrow,mid=(a+b)/2;
    const color=narrow?'#ffda78':'#70ffe6';
    ground(a,b,color+'32');
    const d=Math.min(.145,(b-a)*.24);
    for(let i=0;i<3;i++){
      const depth=z-1.4-i*1.65+(settings.calm?0:time*2%1);
      if(depth<.7)continue;
      for(const dx of [-d,d])line(point(mid+dx,depth-.7,.055),point(mid,depth,.055),color,3);
    }
    if(crossing||z<1)continue;
    const pos=point(mid,z,1.65);
    const selected=wall.narrow?rescueValue(wall,x)===(narrow?40:15):x>a&&x<b;
    const text=wall.narrow?(narrow?'狭い +40':'広い +15'):'通過';
    const width=wall.narrow?92:58;
    const center=point(0,z,1.65).x;
    const offset=side*Math.max(Math.abs(pos.x-center),width/2+3);
    const px=Math.min(W-width/2-4,Math.max(width/2+4,center+offset));
    ctx.fillStyle=selected?color:'#07172df5';ctx.beginPath();ctx.roundRect(px-width/2,pos.y-20,width,24,7);
    ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.stroke();
    label((selected?'✓ ':'')+text,px,pos.y-3,13,selected?'#07172d':color);
  }
}
function powerVisuals(point){
  const badges={guard:['正面防御','#ffc083'],seeker:['追跡','#ff86a1'],prism:['盾 +12','#ffe97b']};
  const occupied=[];
  for(const o of objects){
    if(o.type!=='enemy'||o.done||o.z>24||(!o.kind&&!o.freeze))continue;
    const [text,color]=o.freeze&&o.kind!=='prism'?['凍結','#87f4ff']:badges[o.kind];
    const p=point(o.x,o.z,o.kind==='prism'?3.6:2.8);
    if(o.freeze){
      const q=point(o.x,o.z,1.05),r=26*q.s;
      poly(Array.from({length:6},(_,i)=>({x:q.x+Math.sin(i*Math.PI/3)*r,y:q.y+Math.cos(i*Math.PI/3)*r*1.4})),'#8feaff80');
    }
    const overlaps=q=>Math.abs(p.x-q.x)<64&&Math.abs(p.y-q.y)<23;
    if(occupied.some(q=>q.text===text&&overlaps(q)))continue;
    while(occupied.some(overlaps))p.y-=23;
    occupied.push({x:p.x,y:p.y,text});
    ctx.fillStyle='#08152dec';ctx.beginPath();ctx.roundRect(p.x-30,p.y-16,60,20,6);ctx.fill();
    label(text,p.x,p.y-2,11,color);
  }
  if(settings.calm)return;
  const colors={storm:'#ffdc65',legion:'#8af8ae',vortex:'#95ddff',prism:'#ffe481'};
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  for(const f of powers.fx){
    const t=1-f.life/f.duration,kind=f.kind;
    const color=colors[kind]||powerCatalog.cards[kind].color;
    const a=point(f.px,f.z,1.2);
    ctx.globalAlpha=1-t*t;ctx.shadowBlur=8;ctx.shadowColor=color;
    if(kind==='echo'||kind==='arc'){
      const b=point(f.tx,f.tz,1.2);
      ctx.beginPath();ctx.moveTo(a.x,a.y);
      for(let i=1;i<9;i++){
        const dx=kind==='arc'?Math.sin(i*11+Math.floor(t*5))*9:0;
        ctx.lineTo(a.x+(b.x-a.x)*i/9+dx,a.y+(b.y-a.y)*i/9);
      }
      ctx.lineTo(b.x,b.y);
      ctx.lineWidth=kind==='arc'?4:2;ctx.strokeStyle=color;ctx.stroke();
      ctx.lineWidth=1;ctx.strokeStyle='#fff';ctx.stroke();
      continue;
    }
    const radius=Math.min(W,H)*a.s*(f.duration>=1?.30:.16);
    const inward=kind==='gravity'||kind==='vortex';
    const r=radius*(inward?1-t:.15+t);
    ctx.lineWidth=2;ctx.strokeStyle=color;
    ctx.beginPath();ctx.arc(a.x,a.y,r,0,Math.PI*2);ctx.stroke();
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4+(inward?5*t:t);
      const edge=angle+(inward?.72:0);
      line({x:a.x+Math.cos(angle)*r,y:a.y+Math.sin(angle)*r},
        {x:a.x+Math.cos(edge)*r*.62,y:a.y+Math.sin(edge)*r*.62},color,3);
    }
  }
  ctx.restore();
}
function tacticalOverlay(){
  if(state!=='play'||mission)return;
  const engine=window.crowd3D;
  const point=(px,z,h=0)=>engine?engine.screen(px,z,h):project(px,z,h*46);
  const boss=objects.find(o=>o.type==='boss');
  ctx.save();
  powerVisuals(point);
  if(!boss?.mode){
    const gate=objects.find(o=>o.type==='gate'&&!o.done);
    const wall=objects.find(o=>o.width&&o.type==='barrier'&&!o.done);
    if(wall&&wall.z<25&&(!gate||wall.z<gate.z))showPassages(wall,point);
    else if(gate&&gate.z-formation().front<15){
      for(const side of [-1,1]){
        const option=side<0?gate.left:gate.right;
        const selected=(x<0?-1:1)===side;
        const p=point(side*.5,gate.z,2.65);
        const text=gatePreview(option);
        const w=Math.max(64,text.length*9+26);
        const px=Math.max(w/2+4,Math.min(W-w/2-4,p.x));
        const color=gateCount(option)<=0?'#ff9caa':selected?'#c2ff89':'#d8efff';
        ctx.fillStyle=selected?color:'#071528f5';
        ctx.beginPath();ctx.roundRect(px-w/2,p.y-25,w,23,8);ctx.fill();
        label((selected&&gateCount(option)>0?'✓ ':'')+text,px,p.y-9,13,selected?'#092032':color);
      }
    }
  }else if(attack||boss.mode==='exposed'){
    const lanes=attack?attack.lanes:[boss.weakLane];
    const color=attack?'#ff627a':'#adff7c';
    const phase=settings.calm?0:time*3%1;
    for(const lane of lanes){
      const near=-1,far=13;
      for(const side of [-1,1]){
        const edge=lane+side*.295;
        line(point(edge,near),point(edge,far),color+'d0',2);
      }
      for(let i=0;i<4;i++){
        const z=1+i*3+(attack?1-phase:phase)*2.6;
        const left=point(lane-.17,z),right=point(lane+.17,z);
        const center=point(lane,z+(attack?-.7:.7));
        line(left,center,color+'a8',3);line(right,center,color+'a8',3);
      }
    }
  }
  ctx.restore();
}
function effects(){
  if(state!=='play'||mission||settings.calm)return;
  ctx.save();
  for(const w of shockwaves){
    const p=window.crowd3D?.screen(w.px,w.z,1)??project(w.px,w.z,40);
    const t=w.life/.45;
    ctx.globalAlpha=t;ctx.strokeStyle=w.color;ctx.lineWidth=5*t;
    ctx.beginPath();ctx.arc(p.x,p.y,(1-t*t)*Math.min(W,H)*.21*p.s,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
}
function frame(now) {
  const dt=last?Math.min(.1,(now-last)/1000):0;
  last=now;
  const steps=Math.max(1,Math.ceil(dt/.025));
  for(let i=0;i<steps;i++)update(dt/steps);
  soundtrack();
  draw();
  tacticalOverlay();
  effects();
  if(!window.crowd3D)atmosphere();
  drawFireworks();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
