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
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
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
 await key('f');
 await until('!!driving');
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
 assert.deepEqual(errors,[]);
 console.log('OK: карточка игры, машина, ручник, выход, прыжок, оружие, полиция, перезарядка, карта и пауза');
}
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
 try{await check(browser)}finally{await browser.close()}
})();
