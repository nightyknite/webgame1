'use strict';
// Ability drafts use their own random stream, independent of course generation.
window.RushPowers=(()=>{
  const pairs=[
    {id:'storm',ids:['arc','burst'],name:'雷神の嵐',effect:'雷撃が毎回発生。爆発範囲も拡大。',color:'#ffda71'},
    {id:'vortex',ids:['frost','gravity'],name:'氷結ブラックホール',effect:'敵を中央に集めて凍結。コア開放を1.4秒延長。',color:'#89e5ff'},
    {id:'legion',ids:['growth','echo'],name:'無限軍団',effect:'撃破ごとに4人増員。分身が2体に。',color:'#9bffb7'}
  ];
  const cards={
    arc:{name:'連鎖雷撃',type:'VOLT',color:'#ffdc65',detail:'3回に1回、雷撃で追撃。近くの敵にも連鎖する。',path:'M38 4 12 36h16l-4 24 29-35H35Z'},
    burst:{name:'爆裂',type:'FLARE',color:'#ff9278',detail:'撃破時の爆発を強化。ボスの装甲を壊すと追加ダメージ。',path:'M32 5l6 16 17-9-8 17 12 6-15 5 4 15-16-10-17 11 5-17-15-6 16-6-7-16 14 10Z M32 25l6 8-6 7-6-7Z'},
    frost:{name:'凍結',type:'FROST',color:'#77edff',detail:'敵の追跡と正面防御を封じる。ボスの予告を0.5秒延長。',path:'M32 5v54M9 19l46 26M9 45l46-26M25 10l7 7 7-7M25 54l7-7 7 7M10 27l10-2-3-10M47 49l-3-10 10-2M10 37l10 2-3 10M47 15l-3 10 10 2'},
    gravity:{name:'重力',type:'ORBIT',color:'#c5a1ff',detail:'敵を中央に引き寄せる。中央からの攻撃が1.4倍。',path:'M39 32a7 7 0 1 1-14 0 7 7 0 1 1 14 0M13 37C-8 64 31 53 52 30S44 8 35 12M17 44A20 20 0 0 1 47 19M49 23A20 20 0 0 1 21 49'},
    growth:{name:'増殖',type:'BLOOM',color:'#84fca7',detail:'道中の敵を1体倒すたびに仲間が2人増える。',path:'M32 56V23m-9-9 9-9 9 9m-9 35C16 48 8 39 8 24c15 0 24 10 24 25Zm0 0c16-1 24-10 24-25-15 0-24 10-24 25Z'},
    echo:{name:'分身',type:'ECHO',color:'#ff98d8',detail:'分身が並走。元の威力の25%で一緒に攻撃する。',path:'M32 9 46 32 32 55 18 32Z M18 15 7 32 18 49 M46 15l11 17-11 17 M32 26l4 6-4 6-4-6Z'}
  };
  const family=id=>pairs.find(p=>p.ids.includes(id));
  function icon(id){
    const c=cards[id];
    return `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="${c.path}"/></svg>`;
  }
  function create(seed){
    let stream=(seed^0x94d049bb)>>>0;
    const owned=new Set();
    const random=()=>{
      stream=(Math.imul(stream,22695477)+1)>>>0;
      return stream/4294967296;
    };
    function shuffle(list){
      for(let i=list.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [list[i],list[j]]=[list[j],list[i]];
      }
      return list;
    }
    const result={
      owned,offer:[],fx:[],pending:0,
      has:id=>owned.has(id),
      get evolved(){return pairs.filter(p=>owned.has(p.id));},
      draft(){
        if(result.offer.length)return result.offer;
        const open=pairs.flatMap(p=>p.ids.filter(id=>!owned.has(id)));
        const matches=open.filter(id=>result.partner(id));
        const rest=shuffle(open.filter(id=>!matches.includes(id)));
        const pool=[...matches];
        // Prefer distinct families until the remaining choices all share a partner.
        for(const id of rest){
          if(pool.length<3&&!pool.some(key=>family(key)===family(id)))pool.push(id);
        }
        for(const id of rest)if(pool.length<3&&!pool.includes(id))pool.push(id);
        result.offer=shuffle(pool);
        return result.offer;
      },
      partner(id){return family(id).ids.find(key=>key!==id&&owned.has(key));},
      take(index){
        const id=result.offer[index];
        if(!id)return null;
        const fusion=result.partner(id)?family(id):null;
        owned.add(id);
        if(fusion)owned.add(fusion.id);
        result.offer=[];
        return {id,fusion};
      },
      get active(){
        return pairs.flatMap(p=>owned.has(p.id)?[p]:p.ids.filter(id=>owned.has(id)).map(id=>cards[id]));
      }
    };
    return result;
  }
  return {create,icon,cards,family};
})();
