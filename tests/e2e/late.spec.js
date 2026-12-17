import {test,expect} from '@playwright/test';

test.afterEach(async ({page})=>{
  expect((await page.pageErrors()).map(e=>e.message)).toEqual([]);
});

async function play(page,sectorIndex){
  await page.goto('/');
  await page.locator('#start').click();
  await page.evaluate(k=>{
    stage=sector=k;count=110;makeLevel();
    powers.owned.add('storm');
    powers.owned.add('legion');
  },sectorIndex);
}

test.describe('後半の途中任務',()=>{
  test.use({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  for(const fallback of [false,true]){
    test('ジャンプ台をタップして崩落を越える '+(fallback?'Canvas':'WebGL'),async({page},info)=>{
      if(fallback)await page.route('**/renderer3d.js*',route=>route.abort());
      await play(page,1);
      expect(await page.evaluate(()=>!!window.crowd3D)).toBe(!fallback);
      await page.evaluate(()=>{
        enterMission();mission.time=3;mission.wave=2;update(.02);
        mission.units[0].y=-.48;mission.next=5;
      });
      await expect(page.locator('#missionPower')).toContainText('ジャンプ');
      await page.screenshot({path:info.outputPath('ramp.png')});
      await page.touchscreen.tap(80,550);
      await expect.poll(()=>page.evaluate(()=>mission.jumps)).toBe(1);
      await page.screenshot({path:info.outputPath('flight.png')});
      expect(await page.evaluate(()=>[mission.pursuit,count])).toEqual([0,110]);
    });
  }
  test('包囲部隊をタップして撃破',async({page},info)=>{
    await play(page,2);
    await page.evaluate(()=>{enterMission();mission.time=.1;update(.02);});
    await page.screenshot({path:info.outputPath('army.png')});
    await page.touchscreen.tap(195,330);
    await expect.poll(()=>page.evaluate(()=>mission.points)).toBe(1);
    await expect(page.locator('#missionStats')).toContainText('28 / 224');
    await page.setViewportSize({width:844,height:390});
    await page.screenshot({path:info.outputPath('army-wide.png')});
  });
});

for(const k of [1,2]){
  test('第二形態の連続攻撃 '+k,async({page},info)=>{
    await page.setViewportSize(k===1?{width:1100,height:750}:{width:390,height:844});
    await play(page,k);
    await page.evaluate(()=>{
      const b=objects.at(-1);objects=[b];b.z=18;missionPlayed=true;
      updateBoss(b,.01);b.mode='exposed';b.timer=3;
      hitBoss(b,{originX:0,damage:b.max*.21});updateBoss(b,1.36);
    });
    await expect(page.locator('#callout')).toContainText(k===1?'紅蓮双翼':'皆既月食');
    await page.screenshot({path:info.outputPath('awaken.png')});
    await page.locator('[data-mark=safe]').click();
    await expect(page.locator('#callout')).toContainText('2 / '+(k+1));
    expect(await page.evaluate(()=>hits)).toBe(0);
  });
}
