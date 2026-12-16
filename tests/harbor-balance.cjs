// Run with node tests/harbor-balance.cjs [--details] from the project root.
// All 7 randomized choices are binary. Exercise one seed per distinct layout.
const {boot}=require('./game-harness.cjs');
const game=boot();

function simulate(seed,policy,pickups=true,build='vortex'){
  return game.run(`(()=>{
    start(${seed});
    const policy='${policy}', collect=${pickups};
    const boss=objects.at(-1), markers=[];
    let tick=0, bossStart=null, windows=0, lastMode=null;
    while(['draft','play'].includes(state)&&tick<60*180){
      // Select the specified pair for every policy, including no movement.
      if(state==='draft'){
        const index=powers.offer.findIndex(id=>powerCatalog.family(id).id===${JSON.stringify(build)});
        if(index<0)throw Error('missing evolution');
        takePower(index);continue;
      }
      const next=objects.find(o=>!o.done&&['gate','barrier','pickup'].includes(o.type));
      if(policy!=='idle'&&attack)target=BOSS_LANES.find(l=>!attack.lanes.includes(l));
      else if(policy!=='idle'&&boss.mode==='exposed')target=boss.weakLane;
      else if(next&&policy!=='idle'&&policy!=='center'){
        if(next.type==='barrier'){
          target=next.narrow ? next.narrow*(policy==='narrow' ? .78 : -.78) : next.x>0?-.78:.78;
        }else if(next.type==='pickup')target=collect?next.x:0;
        else{
          let left=next.left.buff;
          if(next.briefing==='start')left=next.left.n===28;
          if(next.briefing==='fork')left=policy==='narrow'?next.left.power:next.left.n>0;
          target=left?-.5:.5;
        }
      }
      update(1/60);tick++;
      if(next?.done)markers.push([next.type,Math.round(tick/6)/10,count,shield,hits]);
      if(boss.mode&&bossStart===null)bossStart=tick;
      if(boss.mode==='exposed'&&lastMode!=='exposed')windows++;
      lastMode=boss.mode;
    }
    return {arrival,markers,windows,cleared:state==='upgrade',hits,
      bossTime:bossStart===null?null:(tick-bossStart)/60};
  })()`);
}
function median(a){
  if(!a.length)return null;
  a.sort((x,y)=>x-y);
  return Number(((a[(a.length-1)>>1]+a[a.length>>1])/2).toFixed(2));
}
function measure(build){
  const layouts=new Map();
  for(let n=0;layouts.size<128&&n<10000;n++){
    const layout=game.run('start('+n+');JSON.stringify(objects)');
    if(!layouts.has(layout))layouts.set(layout,n);
  }
  if(layouts.size!==128)throw Error('Missing harbor layouts');
  return ['idle','center','wide','narrow'].map(policy=>{
    const runs=[],savings=[];
    for(const seed of layouts.values()){
      const result=simulate(seed,policy,true,build);
      runs.push(result);
      if(process.argv.includes('--details'))console.log(JSON.stringify({seed,policy,...result}));
      if(['wide','narrow'].includes(policy)){
        const base=simulate(seed,policy,false,build);
        if(base.cleared&&result.cleared&&base.arrival===result.arrival)savings.push(base.bossTime-result.bossTime);
      }
    }
    const boss=runs.filter(r=>r.arrival!==null),wins=runs.filter(r=>r.cleared);
    return {build,policy,layouts:runs.length,reached:boss.length,cleared:wins.length,
      arrival:median(boss.map(r=>r.arrival)),hits:median(runs.map(r=>r.hits)),
      bossSeconds:median(wins.map(r=>r.bossTime)),windows:median(wins.map(r=>r.windows)),
      pairs:savings.length,savedSeconds:median(savings)};
  });
}
if(require.main===module)console.table(['storm','vortex','legion'].flatMap(measure));
module.exports={simulate};
