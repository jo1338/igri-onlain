// Playwright + Chromium. Все запросы перехвачены, настоящие ключи не нужны.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'../docs');
const catalog = require('../docs/catalog.json');
const base = 'http://localhost/igri-onlain/';
const repo = 'https://api.github.com/repos/jo13337/igri-onlain';
const commits = [], errors = [];
let head = 'start', tree, pending, failAt = 2;

async function github(route,pathname) {
  const req = route.request();
  const data = req.postDataJSON();
  const ok = json=>route.fulfill({json});
  if (!pathname) return ok({permissions:{admin:true,push:true}});
  if (pathname==='/git/blobs') return ok({sha:'blob'});
  if (pathname==='/git/ref/heads/main') return ok({object:{sha:head}});
  if (pathname.startsWith('/contents/docs/')) {
    const file = pathname.slice('/contents/docs/'.length);
    const saved = commits.slice().reverse().flatMap(c=>c.tree).find(item=>item.path==='docs/'+file);
    return ok({content:(saved?Buffer.from(saved.content):fs.readFileSync(path.join(root,file))).toString('base64')});
  }
  if (pathname==='/git/trees/'+head) return ok({tree:[]});
  if (pathname==='/git/commits/'+head) return ok({tree:{sha:'base'}});
  if (pathname==='/git/trees') {
    tree = data.tree;
    return ok({sha:'snapshot'});
  }
  if (pathname==='/git/commits') {
    assert.deepEqual(data.parents,[head]);
    pending = {message:data.message,tree};
    return ok({sha:'commit'+(commits.length+1)});
  }
  if (pathname==='/git/refs/heads/main') {
    assert.equal(data.force,false);
    if (commits.length+1===failAt) {
      failAt=0;
      return route.fulfill({status:503,json:{}});
    }
    head=data.sha;
    commits.push(pending);
    return ok({});
  }
  errors.push(pathname);
  return route.abort();
}
const snapshot = (i,file='catalog')=>JSON.parse(commits[i].tree.find(item=>item.path==='docs/'+file+'.json').content);
async function test(browser) {
  const ctx = await browser.newContext();
  ctx.setDefaultTimeout(7000);
  ctx.on('page',page=>{
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    page.on('dialog',d=>d.accept(d.type()==='prompt'?'Спорт':undefined));
  });
  let p = await ctx.newPage();
  await ctx.route('**/*',route=>{
    const url = new URL(route.request().url());
    if (url.href.startsWith(repo)) return github(route,url.pathname.slice(new URL(repo).pathname.length));
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill({json:{items:[],revision:1}});
    if (!url.href.startsWith(base)) return route.abort();
    const file=path.resolve(root,decodeURIComponent(url.pathname.slice('/igri-onlain/'.length)));
    if (!file.startsWith(root+path.sep) || !fs.existsSync(file)) return route.abort();
    return route.fulfill({path:file});
  });
  const count = async n=>{
    const actual=await p.textContent('#queue-count');
    assert.equal(actual,String(n),await p.textContent('#queue-list'));
  };
  const send = async ()=>{
    await p.click('#publish-all');
    await p.waitForSelector('main:not([inert])');
    console.log(await p.textContent('#queue-status'));
  };
  async function login() {
    await p.goto(base+'admin.html');
    await p.fill('#token','github_pat_mock');
    await p.click('#login button[type=submit]');
    await p.waitForSelector('#publish-queue');
  }
  async function reopen(close=true) {
    await p.waitForFunction(()=>!document.querySelector('#queue-storage').textContent.includes('Сохраняем'));
    assert.equal(await p.locator('#queue-storage.error').count(),0);
    if (close) { await p.close(); p=await ctx.newPage(); }
    else await p.reload();
    await login();
  }
  await login();
  await count(0);
  await p.fill('#title','Название');
  await count(1);
  await p.fill('#title',catalog[0].title);
  await count(0);
  await p.click('#go-files');
  await p.fill('#name','v9');
  await p.click('[data-page="card"]');
  await p.selectOption('#genre-rows select','Стратегия');
  await count(1);
  await p.selectOption('#game','1');
  await p.fill('#description','Новые шахматы');
  await count(2);
  await p.selectOption('#game','0');
  assert.equal(await p.inputValue('#name'),'v9');
  assert.equal(await p.inputValue('#genre-rows select'),'Стратегия');
  await p.click('#showContent');
  await p.selectOption('#area','ticker');
  await p.fill('#ticker','Тест');
  await p.selectOption('#area','daily');
  await p.selectOption('#daily','chess');
  await count(4);
  await reopen(false);
  await count(4);
  assert.equal(await p.inputValue('#ticker'),'Тест');
  assert.equal(await p.inputValue('#name'),'v9');
  assert.equal(commits.length,0);
  await send();
  await count(3);
  assert.equal(commits.length,1);
  await reopen();
  await count(3);
  assert.equal(snapshot(0)[0].versions[0].name,'v9');
  assert.equal(snapshot(0)[0].genres[0].name,'Стратегия');
  await send();
  await count(0);
  assert.equal(commits.length,4);
  assert.equal(snapshot(1)[1].description,'Новые шахматы');
  assert.equal(snapshot(1)[0].versions[0].name,'v9');
  assert.equal(snapshot(2,'content').ticker,'Тест');
  assert.equal(snapshot(3,'content').ticker,'Тест');
  assert.equal(snapshot(3,'content').daily,'chess');
  await p.click('#showGames');
  await p.selectOption('#game','0');
  await p.click('#add-build');
  await p.fill('#name','online');
  await p.check('#by-link');
  await p.fill('#link-url','https://example.com/game');
  await p.selectOption('#version','0');
  await p.fill('#caption','Выпуск');
  await p.selectOption('#game','1');
  await p.selectOption('#game','0');
  await count(1);
  await send();
  await count(0);
  const first = snapshot(4)[0];
  assert.equal(first.versions[0].caption,'Выпуск');
  assert.equal(first.versions[1].link.url,'https://example.com/game');
  assert.equal(first.defaultFile,first.versions[1].file);
  await p.click('[data-page="card"]');
  await p.locator('#genre-rows button').first().click();
  await count(1);
  await p.click('#delete-game');
  await count(2);
  assert.equal(commits.length,5);
  await p.locator('#queue-list li').last().getByText('Отменить').click();
  await send();
  await count(0);
  assert.equal(snapshot(5)[1].genres[0].name,'Спорт');
  await p.click('#showAds');
  await p.locator('#ads section:visible input[type=checkbox]').first().click();
  await count(1);
  await reopen();
  await count(1);
  await send();
  await count(0);
  assert.equal(commits.length,7);
  await p.click('#showGames');
  await p.selectOption('#game','0');
  await p.click('#go-files');
  await p.selectOption('#version','0');
  await p.setInputFiles('#html',{name:'test.html',mimeType:'text/html',buffer:Buffer.from('<title>Test</title>')});
  await p.selectOption('#version','1');
  await p.fill('#caption','Онлайн');
  await p.selectOption('#game','1');
  await p.selectOption('#game','0');
  await p.selectOption('#version','0');
  assert.equal(await p.locator('#html').evaluate(input=>input.files[0].name),'test.html');
  await p.selectOption('#version','1');
  await p.click('#showContent');
  await p.selectOption('#area','ticker');
  await p.fill('#ticker','В начало');
  await p.locator('#queue-list button').filter({hasText:'Выше'}).click();
  await reopen();
  await count(2);
  await send();
  await count(0);
  assert.equal(snapshot(7,'content').ticker,'В начало');
  assert.equal(snapshot(8)[0].versions[1].caption,'Онлайн');
  assert.ok(commits[8].tree.some(item=>item.path.endsWith('/v1/index.html') && item.sha==='blob'));
  await p.click('#go-files');
  await p.selectOption('#version','1');
  await p.click('#delete-version');
  await count(1);
  await send();
  assert.equal(snapshot(9)[0].versions.length,1);
  await p.click('[data-page="card"]');
  await p.fill('#title','Правка для отмены');
  await p.click('#undo-card');
  await count(0);
  await p.setViewportSize({width:375,height:812});
  await p.fill('#description','Описание');
  await count(1);
  assert.ok(await p.locator('#publish-queue').evaluate(node=>node.scrollWidth<=node.clientWidth));
  await p.locator('#queue-list button').filter({hasText:'Отменить'}).click();
  await count(0);
  await p.click('#new-game');
  await p.fill('#title','Тестовая игра');
  await p.fill('#description','Карточка из очереди');
  await p.selectOption('#genre-rows select','Спорт');
  await p.click('#go-files');
  await p.fill('#name','v1');
  await p.check('#by-link');
  await p.fill('#link-url','https://example.com/one');
  await p.selectOption('#game','0');
  await p.click('#showNews');
  await p.click('#addNews');
  await count(2);
  await send();
  await count(1);
  assert.equal(commits.length,11);
  assert.equal(snapshot(10).at(-1).title,'Тестовая игра');
  assert.equal(snapshot(10).at(-1).versions[0].link.url,'https://example.com/one');
  await reopen();
  await count(1);
  await p.locator('#queue-list button').filter({hasText:'Отменить'}).click();
  await count(0);
  await reopen();
  await count(0);
  await p.click('#showGallery');
  await p.click('#addGallery');
  await p.fill('#gallery input:not([type=file])','Проверка фото');
  await p.setInputFiles('#gallery input[type=file]',{name:'one.png',mimeType:'image/png',
    buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')});
  await p.click('#showAds');
  await p.locator('#ads section:visible').getByText('+ Вариант').click();
  const creative = '#ads .creative:visible';
  await p.locator(creative+' select').first().selectOption('html');
  await p.fill(creative+' textarea','<b>Тест</b>');
  await reopen();
  await count(2);
  assert.equal(await p.inputValue('#gallery input:not([type=file])'),'Проверка фото');
  assert.equal(await p.locator('#gallery input[type=file]').evaluate(el=>el.files[0].name),'one.png');
  await p.click('#showAds');
  assert.equal(await p.inputValue(creative+' textarea'),'<b>Тест</b>');
  await send();
  await count(0);
  assert.equal(snapshot(11,'content').gallery[0].title,'Проверка фото');
  assert.deepEqual(errors,[]);
  console.log('OK: очередь, версии, жанры, отмена, разделы, реклама, повтор после ошибки');
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || undefined});
  try { await test(browser); } finally { await browser.close(); }
})();
