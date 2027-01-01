// Run the real portal in a clean browser, with remote services stubbed out.
const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../docs');
const base='http://localhost/igri-onlain/';
async function check(browser){
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(12000);
 const catalog=require('../docs/content.json');
 const songs=['Проверка A','Проверка Б'].map((title,i)=>({title,section:'Модем',src:'https://mock.invalid/radio/'+i}));
 catalog.music=[songs[0],{title:'Другой раздел',section:'Поп',src:'https://mock.invalid/skip'},songs[1]];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.pathname.endsWith('/content.json'))return route.fulfill({json:catalog});
  if(url.hostname==='mock.invalid')return route.fulfill({contentType:'audio/wav',body:require('./audio-fixture.cjs'),headers:{'Access-Control-Allow-Origin':'*'}});
  if(!url.href.startsWith(base))return route.fulfill({json:{scores:{}}});
  const f=path.resolve(root,decodeURIComponent(url.pathname.slice('/igri-onlain/'.length))||'index.html');
  if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return route.abort();
  return route.fulfill({path:f});
 });
 await page.goto(base+'#play=kvartal');
 const frame=page.frameLocator('#player-frame');
 await frame.locator('#start:enabled').click();
 const game=page.frames().find(f=>f.url().includes('/kvartal/'));
 const until=code=>game.waitForFunction(code);
 const key=k=>page.keyboard.press(k);
 await until('mode==="play"&&nearest');
 const before=await game.locator('#clock').innerText();
 await key('t');
 await game.waitForFunction("elapsed>.35");
 assert.equal((await game.locator('#clock').innerText()).split(':')[0],before.split(':')[0]);
 assert.equal(await game.evaluate(()=>{dayCycle(90,pos);const night=domeUniforms.dark.value>.9;dayCycle(elapsed,pos);return night}),true);
 await until('nearest?.driver&&nearest.glass.material.transparent');
 await key('f');
 await until('!!taking&&!driving');
 await until('!!driving&&!driving.driver&&people.some(p=>p.panic>0)');
 await until("$('song').textContent==='Проверка A'");
 await key('n');
 await until("$('song').textContent==='Проверка Б'");
 await key('v');
 await until("$('dial').textContent==='OFF'");
 await key('v');
 await until("$('dial').textContent.includes('FM')");
 assert.ok((await frame.locator('#money').innerText()).startsWith('$'));
 await page.keyboard.down('w');
 await until('driving.speed>5 && driving.root.position.z<7');
 await page.keyboard.up('w');
 await page.keyboard.down('Space');
 await until('driving.speed<2');
 await page.keyboard.up('Space');
 await key('f');
 await until('!driving&&hero.root.visible');
 await key('Space');
 await until('pos.y>.35');
 await key('4');
 await until('slot===3&&cool<=0');
 await page.mouse.down();
 await until('ammo[3]<29&&heat>0&&people.some(p=>p.cop)');
 await page.mouse.up();
 await key('r');
 await until('ammo[3]===30&&reserve[3]<210');
 await key('m');
 await until('mode==="map"');
 await frame.locator('#closemap').click();
 await until('mode==="play"');
 await key('p');
 await frame.locator('#menu').waitFor();
 // Fixed steps, no other traffic in the test lane.
 const result=await game.evaluate(()=>{
  driving=cars[0];
  const c=driving,v=c.root.position;
  for(const a of cars.slice(1)){a.moving=false;a.speed=0;a.root.position.set(182,0,188)}
  v.set(2.7,0,4);c.yaw=0;c.speed=0;c.side=0;keys.add('KeyW');
  let height=0;
  for(let i=0;i<190;i++){traffic(1/60);height=Math.max(height,v.y)}
  keys.add('KeyA');keys.add('Space');
  for(let i=0;i<22;i++)traffic(1/60);
  const drift=c.side;
  keys.clear();v.set(0,0,0);c.vy=0;c.turn=0;
  for(let i=0;i<60;i++)drive(c,1/60);
  return [height,drift,c.side,roads.length,district(-168,-24)];
 });
 assert.ok(result[0]>2 && result[1]>2 && Math.abs(result[2])<.1,JSON.stringify(result));
 assert.deepEqual(result.slice(3),[9,'Луна-парк']);
 const validation=await game.evaluate(()=>{
  const from=V(0,1.5,13);
  driving=null;pos.set(0,0,1);
  const target=pos.clone().add(V(0,1.15,0));
  const blockedByCar=!officerShot(from,target,2,0,0);
  cars[0].root.position.set(183,0,188);
  const hit=officerShot(from,target,2,0,0),miss=officerShot(from,target,2,0,1);
  const heights=[];
  const probe=new T.Raycaster();
  world.updateMatrixWorld();
  for(const r of ramps){
   for(const f of [.21,.55,.81]){
    const z=r.z+(f-.5)*r.sign*r.len;
    probe.set(V(r.x+.34,6,z),V(0,-1,0));
    const m=probe.intersectObjects(world.children.filter(o=>o.isMesh),false).find(h=>h.point.y<4);
    heights.push(Math.abs(m.point.y-rampY(r,z)));
   }
  }
  const bike=cars.find(a=>a.bike&&!a.driver);
  bike.root.position.set(-8,0,4);pos.set(-7,0,4);nearest=bike;
  enter();const riding=driving===bike&&seatedHero.root.parent===bike.model;
  leave();
  const r=ramps[0];
  bike.yaw=Math.PI;bike.root.position.set(r.x,0,r.z-r.len*.5-bike.spec.axle-.15);
  bike.speed=20;const oldZ=bike.root.position.z;
  bike.root.position.z+=.3;
  suspension(bike,1/60,r.x,oldZ);
  const rejected=bike.speed<0&&bike.root.position.z===oldZ;
  return {rejected,blockedByCar,hit,miss,riding,error:Math.max(...heights),types:new Set(cars.map(c=>c.kind)).size};
 });
 assert.ok(validation.rejected&&validation.blockedByCar&&validation.hit&&!validation.miss&&validation.riding&&validation.error<.15&&validation.types>=6,JSON.stringify(validation));
 console.log('Проверка транспорта, попаданий и рамп',validation);
 await page.reload();
 await frame.locator('#flyStart').click();
 const flying=page.frames().find(f=>f.url().includes('/kvartal/'));
 const check=code=>flying.waitForFunction(code);
 await check('driving?.air');
 await page.keyboard.down('Space');await check('origin().y>14');await page.keyboard.up('Space');
 await key('f');await check('!!jump');
 await page.keyboard.down('Space');await check('jump?.open&&chute.visible');await page.keyboard.up('Space');
 await check('!jump&&hero.root.visible');
 await key('m');await frame.locator('#places button').first().click();
 await check("destination&&route.length>1");
 await frame.locator('#closemap').click();await check('mode==="play"');
 await flying.evaluate(()=>{cash=1250;pos.set(-9.7,0,16);vy=0});
 await check("nearest?.bike");
 await key('f');await check('driving?.bike');
 await key('g');await frame.locator('#finishes button').nth(5).click();
 await frame.locator('#parts button').first().click();
 await check('progress.engine&&cash===900');
 await frame.locator('#backRoad').click();await check("mode==='play'");
 await page.keyboard.down('Shift');await page.keyboard.down('w');
 await check('boost&&nitro<.98');await page.keyboard.up('w');await page.keyboard.up('Shift');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('kvartal-v13')||'{}').engine===true);
 await page.reload();
 await frame.locator('#start:enabled').waitFor();
 const again=page.frames().find(f=>f.url().includes('/kvartal/'));
 await again.waitForFunction('progress.paint.bike===5&&progress.engine&&cash===900');
 assert.equal(await again.evaluate(()=>{heat=2;resetAlert();for(let i=0;i<700;i++)pursuit(1/60);return heat===0&&cash===1140}),true);
 console.log('OK: полёт, парашют, GPS, гараж, нитро, сохранение и уход от погони');
 assert.deepEqual(errors,[]);
 console.log('OK: радио, карта города, занос, трамплин, машина, ручник, выход, прыжок, оружие, полиция, перезарядка, карта и пауза');
}
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
 try{await check(browser)}finally{await browser.close()}
})();
