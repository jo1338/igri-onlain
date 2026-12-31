// Запуск из корня проекта с установленными Playwright и Chromium.
// Для системного Edge задайте BROWSER_CHANNEL=msedge.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const base = 'http://localhost/igri-onlain/';
const root = path.resolve(__dirname,'../docs');
const catalog = require('../docs/catalog.json');
const content = require('../docs/content.json');
const chess = catalog.find(g=>g.id==='chess');
const original = chess.versions[0];
const alternate = {name:'Тест + 1',file:'games/test/index.html'};
chess.versions.push(alternate);
chess.alert = {id:'test',text:'Тестовая версия',at:'2026-01-01T00:00:00Z',versionFile:alternate.file};
content.daily = chess.id;
content.design.SHOW.popup = false;
content.music = [
  {section:'Модем',title:'Первый',copyright:'IgriOnlain',src:'https://test.supabase.co/functions/v1/radio-stream/first.wav'},
  {section:'Модем',title:'Второй',src:'https://test.supabase.co/functions/v1/radio-stream/second.wav'},
  ...[1,2,3,4].map(i=>({section:'Тест',title:'Трек '+i,src:'https://test.supabase.co/functions/v1/radio-stream/first.wav?track='+i}))
];
content.gallery = [{kind:'photo',title:'Доска',src:chess.cover},
  {kind:'screen',title:'Арена',src:catalog.find(g=>g.id==='arena').cover}];

async function run(browser) {
  const ctx = await browser.newContext({timezoneId:'UTC',reducedMotion:'reduce'});
  const errors = [], plays = [];
  const scores = {'game:chess':{counts:[0,0,0,0,0],mine:0}};
  ctx.on('page',page=>page.on('pageerror',error=>errors.push(error.stack)));
  await ctx.route('**/*',async route=>{
    const req = route.request(), url = new URL(req.url());
    if(url.pathname.endsWith('/frame-sync')) return route.fulfill({json:{owned:false}});
    if (url.pathname.startsWith('/functions/v1/radio-stream/')) {
      const bytes=require('./audio-fixture.cjs');
      const headers={'Access-Control-Allow-Origin':new URL(base).origin,'Accept-Ranges':'bytes'};
      const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers().range || '');
      if(!range)return route.fulfill({contentType:'audio/wav',body:bytes,headers});
      const from=Number(range[1]),to=Math.min(Number(range[2] || bytes.length-1),bytes.length-1);
      headers['Content-Range']='bytes '+from+'-'+to+'/'+bytes.length;
      return route.fulfill({status:206,contentType:'audio/wav',body:bytes.subarray(from,to+1),headers});
    }
    if (url.hostname.endsWith('.supabase.co')) {
      const body = req.postDataJSON() || {};
      if (body.action==='plays' && body.game) plays.push(body.game);
      if (body.key==='game:chess') {
        const score = scores[body.key];
        score.mine = body.value;
        score.counts = score.counts.map((_,i)=>Number(i+1===body.value));
      }
      return route.fulfill({json:body.action==='plays' ? {} : {scores}});
    }
    if (!url.href.startsWith(base)) return route.abort();
    const name = decodeURIComponent(url.pathname.slice('/igri-onlain/'.length)) || 'index.html';
    if (name==='catalog.json') return route.fulfill({json:catalog});
    if (name==='content.json') return route.fulfill({json:content});
    if (name===alternate.file) return route.fulfill({contentType:'text/html',body:'Test'});
    const file = path.resolve(root,name);
    if (!file.startsWith(root+path.sep) || !fs.existsSync(file)) {
      errors.push(name);
      return route.fulfill({status:404,body:''});
    }
    return route.fulfill({path:file});
  });
  const page = await ctx.newPage();
  ctx.setDefaultTimeout(6000);
  for (const file of ['admin.html','gallery.html','club.html','contacts.html']) {
    await page.goto(base+file);
    assert.ok(await page.title());
    if (file==='admin.html') {
      await checkDeletion(page);
      await checkVersionNames(page);
    }
    if (file==='club.html') await checkClub(page);
    if (file==='gallery.html') {
      await page.locator('#album-items button').first().click();
      await page.click('#viewer-prev');
      assert.equal(await page.textContent('#viewer-title'),'Арена');
      await page.click('#viewer-close');
      await page.fill('#album-search','доска');
      assert.equal(await page.locator('#album-items button').count(),1);
    }
  }
  await page.goto(base);
  await page.waitForSelector('#games .play');
  assert.deepEqual(errors,[]);
  await checkDesktop(page);
  const total = catalog.filter(g=>!g.adult).length;
  await page.selectOption('#device','phone');
  await page.fill('#search','нет такой игры');
  await page.click('#games button');
  assert.equal(await page.inputValue('#device'),'');
  assert.equal(await page.locator('#games .game').count(),total);

  await page.locator('#tabs button').filter({hasText:'Избранное'}).click();
  await page.locator('#gotd .sub-tag').first().click();
  assert.equal(await page.locator('#games [data-plays="chess"]').count(),1);
  await page.locator('#games .vote-stars button').last().click();
  await page.waitForSelector('#gotd .vote-stars [aria-pressed="true"]');
  assert.equal(scores['game:chess'].mine,5);
  await page.locator('#games [aria-label="Снять голос с этого IP"]').click();
  await page.waitForSelector('#gotd .vote-stars [aria-pressed="true"]',{state:'detached'});
  assert.equal(scores['game:chess'].mine,0);
  await page.locator('#games .fav').first().click();
  assert.equal(await page.locator('#favlist a').count(),1);
  await page.click('#start-menu');
  await page.click('#my-favs');
  assert.equal(await page.locator('#games .game').count(),1);
  await page.click('#games .play');
  assert.equal(await page.getAttribute('#player-frame','src'),original.file);
  await page.frameLocator('#player-frame').locator('body').waitFor();
  await page.click('#player-fit');
  assert.ok(await page.isVisible('#player.wide-player'));
  assert.ok(await page.locator('#taskbar').evaluate(el=>el.inert));
  await page.click('#player-close');
  assert.equal(await page.getAttribute('#player-fit','aria-pressed'),'false');
  assert.ok(!await page.locator('#taskbar').evaluate(el=>el.inert));
  assert.deepEqual(plays,['chess']);

  const second = await ctx.newPage();
  await second.goto(base);
  await second.waitForSelector('#again');
  await page.click('#mail-toggle');
  const message = page.locator('#mail-items a').filter({hasText:chess.alert.text});
  const href = await message.getAttribute('href');
  assert.equal(new URLSearchParams(new URL(href,base).hash.slice(1)).get('v'),alternate.name);
  await message.click();
  assert.equal(await page.getAttribute('#player-frame','src'),alternate.file);
  await page.click('#player-close');
  await second.locator('#again').filter({hasText:alternate.name}).waitFor();
  await second.click('#again');
  assert.equal(await second.getAttribute('#player-frame','src'),alternate.file);
  await second.click('#player-close');
  await page.click('#btn-reset');
  await page.selectOption('#sort','favorites');
  assert.equal(await page.locator('#games .game').first().getAttribute('data-game'),'chess');
  await page.selectOption('#sort','recent');
  assert.equal(await page.locator('#games .game').first().getAttribute('data-game'),'chess');
  await second.click('#history summary');
  await second.click('#clear-recent');
  await page.locator('#again').waitFor({state:'hidden'});
  assert.equal(await page.locator('#recent button').count(),0);
  assert.equal(await page.locator('#games .game').first().getAttribute('data-game'),catalog.find(g=>!g.adult).id);
  await second.close();

  await page.setViewportSize({width:375,height:812});
  await page.click('#btn-reset');
  await page.selectOption('#device','phone');
  assert.equal(await page.locator('#games .game').count(),catalog.filter(g=>!g.adult && g.devices.includes('phone')).length);
  await page.fill('#search','ВР-шлем');
  assert.equal(await page.locator('#games .game').first().getAttribute('data-game'),'orbit-vr');
  await page.selectOption('#sort','az');
  await page.click('#clear-filters');
  assert.equal(await page.inputValue('#sort'),'az');
  assert.equal(await page.inputValue('#search'),'');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

  await page.clock.install({time:new Date('2026-12-31T23:59:55Z')});
  await page.goto(base);
  await page.waitForSelector('#games .play');
  await page.clock.fastForward(6000);
  assert.ok(await page.isVisible('#celebration'));
  await page.clock.fastForward(60000);
  assert.ok(await page.isHidden('#celebration'));
  assert.deepEqual(errors,[]);
  console.log('OK: админка, страницы, фильтры, избранное, шахматы, уведомления, история в двух вкладках, мобильный вид, Новый год');
}

async function checkClub(page) {
  assert.equal(await page.locator('#icons button:visible').count(),15);
  assert.match(await page.textContent('#awards'),/0\s*\/\s*11/);
  await page.click('#folder-art');
  await page.click('#icon-stickers');
  assert.equal(await page.locator('#collection button:enabled').count(),12);
  const file=page.waitForEvent('download');
  await page.click('#collection button:first-child');
  assert.match((await file).suggestedFilename(),/\.png$/);
  await page.click('#minimize');
  assert.equal(await page.getAttribute('#folder-art','aria-pressed'),'true');
  assert.equal(await page.locator('#folder-fun').count(),0);
  assert.ok(await page.isVisible('#icon-oracle'));
  await page.fill('#club-search','язык');
  assert.equal(await page.locator('#icons button:visible').count(),1);
  await page.press('#club-search','Enter');
  assert.match(await page.inputValue('#slang-out'),/Превед/);
  assert.equal(await page.locator('#prikoly-title,.prikoly-tabs').count(),0);
  await page.click('#prikoly-close');
  await page.fill('#club-search','');
  await page.click('#icon-userbar');
  await page.waitForSelector('#bar-game option[value="chess"]',{state:'attached'});
  await page.selectOption('#bar-game','chess');
  await page.fill('#bar-name','Игрок');
  const saved=page.waitForEvent('download');
  await page.click('#bar-save');
  assert.equal((await saved).suggestedFilename(),'userbar.png');
  await page.click('#prikoly-close');
  await page.click('#folder-arcade');
  assert.ok(await page.isVisible('#icon-pet'));
  await page.click('#icon-spam');
  await page.click('#spam-start');
  await page.click('#spam-x');
  assert.match(await page.textContent('#spam-score'),/1/);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#spam-window[hidden]',{state:'attached'});
  assert.equal(await page.getAttribute('#folder-arcade','aria-pressed'),'true');
  await page.click('#icon-wrap-pop');
  await page.click('#bubbles button:first-child');
  assert.match(await page.textContent('#pop-count'),/47/);
  await page.click('#new-wrap');
  assert.equal(await page.locator('#bubbles button:enabled').count(),48);
  await page.reload();
  assert.ok(await page.isVisible('#wrap-pop'));
  await page.click('#start');
  assert.ok(await page.locator('#recent button').first().isVisible());
  await page.setViewportSize({width:320,height:690});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.setViewportSize({width:1280,height:720});
}

async function checkDesktop(page) {
  for(const g of catalog) assert.match(g.cover,/\.svg$/);
  assert.equal(await page.locator('#hit-pages,#hit-prev,#hit-next').count(),0);
  await page.selectOption('#radio-section','Шансон');
  assert.ok(await page.isDisabled('#music-play'));
  await page.selectOption('#radio-section','Модем');
  await page.click('#music-play');
  await page.waitForFunction(()=>document.getElementById('radio-audio').currentSrc.startsWith('blob:'));
  assert.ok(await page.isDisabled('#radio-seek'));
  await page.click('#hang');
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('io_connected')),null);
  await page.click('#music-play');
  await page.click('#menu a[href="gallery.html"]');
  const frame=page.frameLocator('#radio-viewport iframe');
  await frame.locator('#album-search').waitFor();
  await page.waitForFunction(()=>document.getElementById('radio-audio').currentTime>0 &&
    document.getElementById('radio-audio').currentSrc.endsWith('first.wav'),null,{timeout:10000});
  const playing=()=>page.evaluate(()=>{
    const p=document.getElementById('radio-audio');
    return p.paused?-1:p.currentTime;
  });
  await page.emulateMedia({reducedMotion:'no-preference'});
  const startTime=await playing();
  assert.equal(await page.textContent('#radio-credit'),'© IgriOnlain');
  await page.waitForFunction(()=>{
    const data=document.getElementById('scope').getContext('2d').getImageData(0,0,160,21).data;
    return data.some((value,i)=>i%4===1 && value>100);
  });
  await page.click('#radio-return');
  await page.click('#radio-screen');
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.getAttribute('#radio-screen','title'),'Включить спектр');
  await page.click('#menu a[href="gallery.html"]');
  await frame.locator('#album-search').waitFor();
  await frame.locator('a[href="club.html#draw"]').click();
  await frame.locator('#draw').waitFor();
  await frame.locator('a[href="contacts.html"]').click();
  await frame.locator('.address-book').waitFor();
  await page.goBack();
  await frame.locator('#draw').waitFor();
  await page.goForward();
  await frame.locator('.address-book').waitFor();
  assert.ok(await playing()>startTime);
  await frame.locator('a[href="./"]').first().click();
  await page.waitForSelector('#radio-page',{state:'hidden'});
  assert.ok(await playing()>startTime);
  await page.click('#music-play');
  assert.equal(await playing(),-1);
  await page.click('#music-play');
  assert.ok(await playing()>=startTime);
  await page.click('#music-next');
  assert.equal(await page.inputValue('#radio-track'),content.music[1].src);
  await checkResume(page,frame);
  await page.click('#music-repeat');
  assert.equal(await page.locator('#radio-audio').evaluate(a=>a.loop),true);
  await page.click('#music-repeat');
  assert.equal(await page.locator('#radio-audio').evaluate(a=>a.loop),false);
  await page.waitForFunction(()=>document.getElementById('radio-audio').readyState>=3);
  await page.locator('#radio-audio').evaluate(a=>{a.currentTime=a.duration-.25});
  await page.waitForFunction(()=>document.getElementById('radio-track').value.endsWith('first.wav'));
  await page.click('#music-shuffle');
  await page.click('#music-next');
  assert.equal(await page.inputValue('#radio-track'),content.music[1].src);
  await page.click('#music-prev');
  assert.equal(await page.inputValue('#radio-track'),content.music[0].src);
  await page.click('#hang');
  assert.ok(await page.isDisabled('#radio-seek'));
  assert.ok(!await page.evaluate(()=>sessionStorage.getItem('io_radio')));
  await page.selectOption('#radio-section','Тест');
  const order=[await page.inputValue('#radio-track')];
  for(let i=1;i<4;i++){
    await page.click('#music-next');
    order.push(await page.inputValue('#radio-track'));
  }
  assert.equal(new Set(order).size,4);
  await page.click('#music-prev');
  assert.equal(await page.inputValue('#radio-track'),order[2]);
  await page.click('#music-play');
  await page.waitForSelector('#radio-seek:enabled');
  await page.reload();
  await waitForDial(page);
  assert.equal(await page.inputValue('#radio-section'),'Тест');
  assert.equal(await page.inputValue('#radio-track'),order[2]);
  await page.click('#music-next');
  assert.equal(await page.inputValue('#radio-track'),order[3]);
  await page.click('#hang');
  await page.selectOption('#radio-section','Модем');
  assert.equal(await page.locator('#prikoly-open,#prikoly-start,#prikoly,a[href="club.html#fun"]').count(),0);
  for (const width of [320,375,768,1024,1280]) {
    await page.setViewportSize({width,height:760});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Ширина '+width);
  }
  assert.equal(await page.locator('#gotd .game').count(),1);
  assert.equal(await page.getAttribute('#gotd .game','data-game'),chess.id);
  await page.click('#start-menu');
  await page.keyboard.press('Escape');
  assert.ok(await page.isHidden('#programs'));
  await page.click('#start-menu');
  await page.click('#programs a[href="#display-settings"]');
  await page.selectOption('#scheme','acid');
  await page.reload();
  await page.waitForSelector('body[data-scheme="acid"]');
  await page.selectOption('#scheme','default');
  assert.equal(await page.getAttribute('#music-shuffle','aria-pressed'),'true');
  assert.equal(await page.textContent('#music-repeat'),'↻ Все');
  await page.click('#music-play');
  await waitForDial(page);
  assert.equal(await page.locator('#radio-audio').getAttribute('src'),content.music[0].src);
  await page.click('#quiet');
  assert.ok(await page.isDisabled('#hang'));
  assert.ok(await page.isDisabled('#music-play'));
  await page.click('#quiet');
  await page.click('#go-search');
  assert.ok(await page.isVisible('#search:focus'));
}

async function waitForDial(page) {
  await page.waitForFunction(()=>document.querySelector('#music-play.resume') ||
    (document.querySelector('#radio-audio')?.currentSrc.startsWith('blob:') && !document.querySelector('#radio-audio').paused));
  if(await page.locator('#music-play.resume').count())await page.click('#music-play');
  await page.waitForFunction(()=>document.querySelector('#radio-audio').currentSrc.startsWith('blob:'));
  await page.waitForSelector('#radio-seek:enabled',{timeout:12000});
}

async function checkResume(page,frame) {
  const slider=page.locator('#radio-seek');
  const audio=page.locator('#radio-audio');
  await page.waitForSelector('#radio-seek:enabled');
  await slider.fill('12.5');
  await page.waitForFunction(()=>document.querySelector('#radio-audio').currentTime>=12);
  await page.reload();
  await waitForDial(page);
  assert.equal(await page.inputValue('#radio-track'),content.music[1].src);
  await page.waitForFunction(()=>!document.querySelector('#radio-audio').paused);
  assert.ok(await audio.evaluate(a=>a.currentTime>=12 && a.currentTime<16));
  await page.click('#menu a[href="gallery.html"]');
  await frame.locator('#album-search').waitFor();
  assert.ok(await audio.evaluate(a=>a.currentSrc.endsWith('second.wav') && !a.paused));
  await page.reload({waitUntil:'commit'});
  await frame.locator('#album-search').waitFor();
  await waitForDial(page);
  assert.ok(await audio.evaluate(a=>a.currentTime>=12 && !a.paused));
  await page.click('#music-play');
  await slider.fill('6.3');
  await page.reload({waitUntil:'commit'});
  await frame.locator('#album-search').waitFor();
  await page.waitForSelector('#radio-strip #radio-seek:enabled');
  assert.equal(await page.inputValue('#radio-track'),content.music[1].src);
  assert.ok(await audio.evaluate(a=>a.paused && Math.abs(a.currentTime-6.3)<.2));
  await slider.press('ArrowRight');
  assert.equal(await slider.inputValue(),'6.4');
  await page.click('#radio-return');
  await page.click('#music-play');
  await waitForDial(page);
  await page.waitForFunction(()=>document.querySelector('#radio-audio').currentTime>6.4);
}

async function checkVersionNames(page) {
  const error = await page.evaluate(async game=>{
    games = [game];
    options('game',games,'title','＋ Добавить игру');
    field('game').value = '0';
    loadGame();
    field('version').value = 'new';
    loadVersion();
    versionEdits.set('0',{name:'v2',caption:''});
    field('name').value = 'v2';
    try { await publish(); } catch (e) { return e.message; }
  },catalog.find(g=>g.id==='arena'));
  assert.match(error,/Повторяется название версии/);
}

async function checkDeletion(page) {
  // Только расчёт изменений на вымышленном каталоге, без записи в GitHub.
  const result = await page.evaluate(()=>{
    const old = 'games/demo/v1/index.html', current = 'games/demo/v2/index.html';
    const shared = 'games/demo/v1/photo.jpg';
    games = [{id:'demo',folder:'demo',versions:[{file:old},{file:current}],defaultFile:old,
      alert:{versionFile:current},alertHistory:[{versionFile:old}]}];
    content = {daily:'demo',news:[],gallery:[{src:shared}],ads:{}};
    const listing = {tree:[old,current,shared].map(path=>({type:'blob',path}))};
    const partial = gameDeletion(0,0,false,listing);
    const whole = gameDeletion(0,0,true,listing);
    const game = partial.next[0];
    return [game.alertHistory.length,game.alert.versionFile===current,game.defaultFile===current,
      partial.removed.map(item=>item.path),whole.removed.length,whole.data.daily,games[0].versions.length];
  });
  assert.deepEqual(result,[0,true,true,['games/demo/v1/index.html'],2,'',2]);
}

(async()=>{
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || undefined});
  try { await run(browser); } finally { await browser.close(); }
})();
