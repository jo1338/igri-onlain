'use strict';
(() => {
  // Настройки шаблона. Позиции объектов заданы относительно начального положения головы.
  const seconds=45, radius=.29, dwellSeconds=.85;
  const $=id=>document.getElementById(id);
  const canvas=document.querySelector('canvas'), menu=document.querySelector('main');
  const start=$('start'),vr=$('vr'),note=$('note'),pause=$('pause');
  const originalTitle=$('title').cloneNode(true);
  const embedded=window.self!==window.top;
  if(embedded)$('home').hidden=true;
  let renderer;
  try { renderer=orbitRenderer(canvas); }
  catch {
    note.textContent='Нет WebGL. Включи аппаратное ускорение и перезагрузи страницу.';
    start.hidden=vr.hidden=true;
    return;
  }
  const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  const scene={time:0,targets:[],sparks:[],rays:[],progress:0};
  let mode='ready',score=0,left=seconds,best=0,previous,waiting,session,space,stage,layer;
  let flatFrame,aimed,locked=false;
  const motion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  try { best=Number(localStorage.getItem('orbit-best'))||0; }catch{}
  let record;
  if(embedded && location.origin!=='null'){
    const channel=new MessageChannel();
    record=channel.port1;
    record.onmessage=({data})=>{
      if(Number.isSafeInteger(data)&&data>best){best=data;stats()}
    };
    parent.postMessage('orbit-score',location.origin,[channel.port2]);
  }
  function stats(){
    scene.label=mode==='playing'?'Счёт  '+score+'    /    '+Math.ceil(left)+' с':
      mode==='over'?'Счёт  '+score+'    ·    Ещё раунд?':'Пульс орбиты    /    '+seconds+' с';
    $('score').textContent=mode==='ready'?'ОРБИТА / 01':scene.label;
    $('best').textContent=best?'Рекорд '+best:'';
  }
  function target(x,y,z,r=radius){
    return {p:[x,y,z],r,phase:Math.random()*6};
  }
  function resetAim(){
    aimed=null;scene.progress=0;scene.rays=[];
  }
  function lobby(next){
    mode=next;
    scene.targets=session?[target(0,0,-2.6,.38)]:[];
    scene.sparks=[];
    resetAim();
    menu.hidden=!!session;
    pause.hidden=true;
    if(mode==='over'){
      $('title').textContent='Собрано '+score;
      $('rules').textContent='Раунд окончен. Сможешь поймать больше?';
      start.textContent='Ещё раунд';
    }
    stats();
  }
  function scale(){
    const aspect=canvas.width/canvas.height;
    const y=Math.max(.61,.38/aspect);
    return [y*aspect,y];
  }
  function move(o){
    const [sx,sy]=scale();
    for(let n=0;n<40;n++){
      const z=2.35+Math.random()*1.15;
      const x=(Math.random()*2-1)*(session ? .69 : sx*.88-radius/z);
      const y=(Math.random()*2-1)*(session ? .235 : sy*.74-radius/z);
      if(scene.targets.every(other=>{
        const [a,b,c]=other.p;
        return other===o||Math.hypot(x+a/c,y+b/c)>radius/z-other.r/c+.05;
      })){
        o.p=[x*z,y*z,-z];
        return;
      }
    }
  }
  function layout(){
    const portrait=!session&&canvas.width<canvas.height;
    scene.targets=[-1,0,1].map(i=>portrait?target(0,i*.94,-2.9):target(i*1.13,0,-2.9));
    resetAim();
  }
  function begin(){
    if(waiting||locked)return;
    if(mode!=='paused'){
      left=seconds;score=0;scene.sparks=[];
      layout();
    }
    previous=null;
    mode='playing';
    menu.hidden=true;
    pause.hidden=!!session;
    stats();
  }
  function suspend(){
    if(session||mode!=='playing')return;
    mode='paused';pause.hidden=true;menu.hidden=false;
    $('title').textContent='Пауза';
    $('rules').textContent='Осталось '+Math.ceil(left)+' с';
    start.textContent='Продолжить';
    vr.hidden=true;
    note.textContent='Время остановлено. Нажми «Продолжить», чтобы вернуться в раунд.';
    resetAim();
  }
  function collect(o){
    if(!o||!scene.targets.includes(o))return;
    if(mode==='ready'||mode==='over'){begin();return}
    if(mode!=='playing')return;
    score++;
    if(score>best){
      best=score;
      if(record)record.postMessage(best);
      else try {localStorage.setItem('orbit-best',String(best))}catch{}
    }
    if(!motion)for(let i=0;i<14;i++){
      const a=i*2.4;
      scene.sparks.push({p:o.p.slice(),v:[Math.cos(a),Math.sin(a),.5],life:1,color:i%2?0xffcb4d:0x81fff2});
    }
    move(o);
    resetAim();
    stats();
  }
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  // Пересечение луча с ближайшей сферой. Координаты одинаковы для мыши и контроллеров.
  function ray(start,direction,hand=false){
    const len=Math.hypot(...direction),dir=direction.map(v=>v/len);
    let nearest=6,hit;
    for(const o of scene.targets){
      const delta=o.p.map((v,i)=>v-start[i]);
      const k=dot(delta,dir),d=(o.r*1.18)**2-dot(delta,delta)+k*k;
      if(d<0||k<0)continue;
      const distance=k-Math.sqrt(d);
      if(distance<nearest){nearest=distance;hit=o}
    }
    return {start,hand,hit,end:start.map((x,i)=>x+dir[i]*Math.max(.18,nearest-.04))};
  }
  function tick(t){
    const dt=previous==null?0:Math.max(0,(t-previous)/1000);
    previous=t;
    if(mode==='playing'){
      const old=Math.ceil(left);
      left=Math.max(0,left-dt);
      if(!left){lobby('over');if(!session)support()}
      else if(old!==Math.ceil(left))stats();
    }
    if(!motion&&mode!=='paused')scene.time+=Math.min(.1,dt);
    for(const s of scene.sparks){
      s.life-=dt*2;
      for(let j=0;j<3;j++)s.p[j]+=dt*s.v[j];
    }
    scene.sparks=scene.sparks.filter(s=>s.life>0);
    return Math.min(dt,.1);
  }
  function resize(){
    const dpi=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.max(1,Math.round(innerWidth*dpi));
    canvas.height=Math.max(1,Math.round(innerHeight*dpi));
    if(!session&&(mode==='playing'||mode==='paused'))layout();
  }
  function flat(t){
    if(session||locked)return;
    tick(t);
    const [x,y]=scale();
    const projection=new Float32Array([1/x,0,0,0,0,1/y,0,0,0,0,-1.001,-1,0,0,-.10005,0]);
    renderer.frame(scene,null,identity);
    renderer.draw(projection,identity,{x:0,y:0,width:canvas.width,height:canvas.height});
    flatFrame=requestAnimationFrame(flat);
  }
  canvas.onpointerdown=e=>{
    if(session||mode!=='playing'||e.button!==0)return;
    const [x,y]=scale();
    collect(ray([0,0,0],[(e.clientX/innerWidth*2-1)*x,(1-e.clientY/innerHeight*2)*y,-1]).hit);
  };
  start.onclick=begin;pause.onclick=suspend;
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
  window.addEventListener('keydown',e=>{
    if(!session&&e.key==='Escape'&&mode==='playing')suspend();
  });
  window.addEventListener('resize',resize);
  function anchor(m){
    const norm=Math.hypot(m[8],m[10]);
    if(norm<.01)return;
    const c=m[10]/norm,s=m[8]/norm;
    stage=new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,m[12],m[13],m[14],1]);
  }
  function spatialRay(m,hand){
    const local=(x,y,z)=>[stage[0]*x+stage[2]*z,y,stage[8]*x+stage[10]*z];
    return ray(local(m[12]-stage[12],m[13]-stage[13],m[14]-stage[14]),local(-m[8],-m[9],-m[10]),hand);
  }
  function select(e){
    if(!stage||e.frame.session!==session||session.visibilityState!=='visible')return;
    const pose=e.frame.getPose(e.inputSource.targetRaySpace,space);
    if(pose)collect(spatialRay(pose.transform.matrix,true).hit);
  }
  function immersive(t,frame){
    if(frame.session!==session)return;
    session.requestAnimationFrame(immersive);
    const pose=frame.getViewerPose(space);
    if(!pose||session.visibilityState!=='visible'){
      previous=null;resetAim();return;
    }
    if(!stage)anchor(pose.transform.matrix);
    if(!stage)return;
    const dt=tick(t);
    const rays=[];
    for(const source of session.inputSources){
      if(source.targetRayMode!=='tracked-pointer')continue;
      const hand=frame.getPose(source.targetRaySpace,space);
      if(hand)rays.push(spatialRay(hand.transform.matrix,true));
    }
    const playing=mode==='playing';
    if(rays.length){
      scene.detail=playing?'Наведи луч на кристалл и нажми курок':'Нажми курок на кристалле для старта';
      scene.progress=0;aimed=null;
    }else{
      scene.detail=playing?'Задержи центр взгляда на кристалле':'Для старта смотри на кристалл';
      const gaze=spatialRay(pose.transform.matrix,false);
      rays.push(gaze);
      if(aimed!==gaze.hit){aimed=gaze.hit;scene.progress=0}
      if(aimed){
        scene.progress+=dt/dwellSeconds;
        if(scene.progress>=1)collect(aimed);
      }
    }
    scene.rays=rays;
    renderer.frame(scene,layer,stage);
    for(const eye of pose.views){
      renderer.draw(eye.projectionMatrix,eye.transform.inverse.matrix,layer.getViewport(eye));
    }
  }
  function leave(ended){
    if(ended!==session)return;
    session=space=stage=layer=null;previous=null;
    vr.disabled=false;
    resize();lobby('ready');
    $('title').replaceWith(originalTitle.cloneNode(true));
    $('rules').textContent='Собери как можно больше кристаллов за '+seconds+' секунд.';
    start.textContent='Играть на экране';
    cancelAnimationFrame(flatFrame);
    flatFrame=requestAnimationFrame(flat);
  }
  async function enter(){
    if(waiting||session)return;
    waiting=true;vr.disabled=true;
    let current;
    try{
      current=await navigator.xr.requestSession('immersive-vr');
      session=current;
      cancelAnimationFrame(flatFrame);
      current.addEventListener('end',()=>leave(current),{once:true});
      current.addEventListener('visibilitychange',()=>{previous=null;resetAim()});
      current.addEventListener('select',select);
      await renderer.gl.makeXRCompatible();
      const local=await current.requestReferenceSpace('local');
      if(session!==current)return;
      space=local;
      space.addEventListener('reset',()=>{stage=null;resetAim()});
      layer=new XRWebGLLayer(current,renderer.gl,{alpha:false,depth:true});
      current.updateRenderState({baseLayer:layer,depthNear:.05,depthFar:100});
      previous=null;
      lobby('ready');
      current.requestAnimationFrame(immersive);
    }catch(error){
      if(current){
        try{await current.end()}catch{}
        leave(current);
      }
      note.textContent=error.name==='NotAllowedError'?'Доступ к VR отклонён. Проверь разрешения браузера.':'Не удалось войти в VR. Проверь подключение шлема и повтори попытку.';
    }finally{waiting=false;vr.disabled=false}
  }
  async function support(){
    if(mode==='paused')return;
    if(embedded){
      vr.hidden=true;
      note.textContent='Для шлема нажми «В VR» над игрой. Откроется отдельная страница.';
      return;
    }
    let available=false;
    try {available=await navigator.xr?.isSessionSupported('immersive-vr')}catch{}
    if(mode==='paused'||session)return;
    vr.hidden=!available;
    note.textContent=available?'В шлеме наведи луч и нажми курок. Без контроллеров задержи взгляд на кристалле.':
      isSecureContext?'Для VR открой эту страницу в браузере шлема с WebXR.':'Для VR открой игру по HTTPS в браузере шлема.';
  }
  vr.onclick=enter;
  vr.hidden=true;
  navigator.xr?.addEventListener('devicechange',support);
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();locked=true;
    cancelAnimationFrame(flatFrame);
    if(!waiting&&session)session.end().catch(()=>{});
    suspend();
    note.textContent='Восстанавливаем изображение…';
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    renderer=orbitRenderer(canvas);locked=false;
    if(!session){cancelAnimationFrame(flatFrame);flatFrame=requestAnimationFrame(flat)}
    support();
  });
  window.addEventListener('pagehide',()=>session?.end().catch(()=>{}));
  resize();lobby('ready');support();
  flatFrame=requestAnimationFrame(flat);
})();
