// Node + Playwright. Настоящий WebGL, имитация только функций шлема.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base='http://localhost/igri-onlain/',game=base+'games/orbit-vr/v1/index.html';
const root=path.resolve(__dirname,'../docs');
function headset(){
  const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  // Смещённая точка отсчёта с поворотом на 90 градусов.
  const head=new Float32Array([0,0,-1,0,0,1,0,0,1,0,0,0,2,1,3,1]);
  const pose={transform:{matrix:head}};
  const input={targetRaySpace:{},targetRayMode:'tracked-pointer'};
  const views=['left','right'].map(eye=>({eye,projectionMatrix:identity,transform:{inverse:{matrix:identity}}}));
  const xr=new EventTarget();
  let next;
  const log=window.xrLog=[];
  const s=window.xrSession=Object.assign(new EventTarget(),{
    visibilityState:'visible',inputSources:[input],
    requestReferenceSpace:async type=>{log.push(type);return new EventTarget()},
    updateRenderState:({baseLayer})=>{if(!baseLayer)throw Error('layer')},
    requestAnimationFrame:cb=>{next=cb},
    end:async()=>s.dispatchEvent(new Event('end'))
  });
  const frame={session:s,getViewerPose:()=>({...pose,views}),getPose:()=>pose};
  window.xrTick=t=>next(t,frame);
  window.trigger=()=>s.dispatchEvent(Object.assign(new Event('select'),{frame,inputSource:input}));
  xr.isSessionSupported=async mode=>mode==='immersive-vr';
  xr.requestSession=async mode=>{
    log.push(mode);
    if(window.deny)throw new DOMException('Denied','NotAllowedError');
    return s;
  };
  Object.defineProperty(navigator,'xr',{value:xr});
  WebGLRenderingContext.prototype.makeXRCompatible=async()=>log.push('compatible');
  window.XRWebGLLayer=class {
    constructor(session,gl){this.framebuffer=null;window.testGL=gl}
    getViewport(view){
      log.push(view.eye);
      return {x:view.eye==='left'?0:240,y:0,width:240,height:320};
    }
  };
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
  try{
    const errors=[];
    const ctx=await browser.newContext({viewport:{width:960,height:600}});
    ctx.setDefaultTimeout(5500);
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    await ctx.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.pathname.endsWith('/frame-sync'))return route.fulfill({json:{owned:false}});
      if(url.hostname.endsWith('.supabase.co'))return route.fulfill({json:{scores:{}}});
      if(!url.href.startsWith(base))return route.abort();
      const file=path.resolve(root,decodeURIComponent(url.pathname.slice('/igri-onlain/'.length))||'index.html');
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.abort();
      if(file.endsWith('content.json')){
        const data=JSON.parse(fs.readFileSync(file));data.design.SHOW.popup=false;
        return route.fulfill({json:data});
      }
      return route.fulfill({path:file});
    });
    const p=await ctx.newPage();
    await p.goto(base+'#games');
    await p.fill('#search','шлем');
    await p.selectOption('#device','vr');
    assert.equal(await p.locator('#games .game').count(),1);
    await p.click('#games .play');
    assert.equal(await p.locator('#player-vr').evaluate(a=>a.href),game);
    const inner=p.frameLocator('#player-frame');
    await inner.locator('#start').click();
    await inner.locator('canvas').click();
    await p.waitForFunction(()=>localStorage.getItem('orbit-best')==='1');
    await p.click('#player-reload');
    await inner.locator('#start').waitFor();
    await inner.getByText('Рекорд 1').waitFor();
    await inner.locator('#start').click();
    await inner.locator('#pause').click();
    await p.click('#player-close');
    assert.equal(p.url(),base+'#games');
    assert.equal(await p.evaluate(()=>document.activeElement.className),'play');
    await p.click('#clear-filters');
    assert.equal(await p.inputValue('#device'),'');
    await p.locator('#games .vr-launch').click();
    await p.waitForURL(game);
    assert.equal(await p.textContent('#title'),'Пульс орбиты');
    assert.equal(await p.title(),'Пульс орбиты · IgriOnlain');
    assert.equal(await p.locator('#vr').isVisible(),false);
    await p.click('#start');await p.mouse.click(480,300);
    assert.match(await p.textContent('#score'),/Счёт\s+1/);
    await p.keyboard.press('Escape');
    assert.equal(await p.textContent('#title'),'Пауза');
    await p.click('#start');
    await p.setViewportSize({width:360,height:740});
    await p.waitForFunction(()=>document.querySelector('canvas').width===360);
    await p.mouse.click(180,370);
    assert.match(await p.textContent('#score'),/Счёт\s+2/);
    await p.reload();assert.match(await p.innerText('#best'),/2/);
    await p.addInitScript(headset);
    await p.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{value:'OculusBrowser/32.0 Quest 3'}));
    await p.goto(base);
    await p.waitForSelector('#games .play');
    // Сбрасываем ручной выбор устройства.
    await p.click('#btn-reset');
    assert.equal(await p.inputValue('#device'),'vr');
    await p.click('#games .play');
    await p.waitForURL(game);
    await p.evaluate(()=>window.deny=true);
    await p.click('#vr');
    await p.waitForFunction(()=>document.querySelector('#note').innerText.includes('отклонён'));
    await p.evaluate(()=>window.deny=false);
    await p.click('#vr');
    await p.waitForFunction(()=>document.querySelector('main').hidden);
    const result=await p.evaluate(async()=>{
      const title=()=>document.querySelector('#score').textContent;
      xrTick(0);trigger();xrTick(20);trigger();xrTick(40);
      const point=title();
      xrSession.visibilityState='hidden';
      xrSession.dispatchEvent(new Event('visibilitychange'));
      xrTick(60000);
      xrSession.visibilityState='visible';xrTick(70000);
      const resumed=title();
      xrTick(116000);
      const finished=title();
      xrSession.inputSources=[];
      for(let i=1;i<=23;i++)xrTick(116000+i*100);
      const gaze=title();
      const error=testGL.getError();
      await xrSession.end();
      return {point,resumed,finished,gaze,log:xrLog.slice(0,6),error};
    });
    assert.deepEqual(result.log,['immersive-vr','immersive-vr','compatible','local','left','right']);
    assert.match(result.point,/Счёт\s+1/);
    assert.equal(result.point,result.resumed);
    assert.match(result.finished,/Ещё раунд/);
    assert.match(result.gaze,/Счёт\s+1\s+\//);
    assert.equal(result.error,0);
    assert.equal(await p.textContent('#title'),'Пульс орбиты');
    await p.click('#start');
    assert.deepEqual(errors,[]);
    console.log('OK: portal, desktop, mobile, headset entry, denial, stereo, ray, pause, gaze, exit');
  }finally{await browser.close()}
})();
