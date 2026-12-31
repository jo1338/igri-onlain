'use strict';

// Звуки набора и ответа модема идут через тот же плеер, что и музыка.
// Смена источника после ended не требует второго нажатия на телефоне.
function modemTone(){
  const rate=11025, count=Math.round(rate*4.15);
  const pcm=new Float32Array(count);
  function beep(hz,at,len,end=hz){
    const offset=Math.round(rate*at);
    let phase=0;
    for(let i=0;i<len*rate;i++){
      const t=i/rate;
      const envelope=Math.min(1,t/.006,(len-t)/.006);
      pcm[offset+i]+=Math.sin(phase)*envelope*.075;
      phase+=2*Math.PI*hz*(end/hz)**(t/len)/rate;
    }
  }
  beep(425,0,.37);
  [4,0,4,5,6,0,0].forEach((d,i)=>{
    beep([697,770,852,941][Math.floor(d/3)],.45+i*.14,.09);
    beep([1209,1336,1477][d%3],.45+i*.14,.09);
  });
  beep(2090,1.6,.62);
  beep(1000,2.22,.38,1750);
  for(let i=0;i<52;i++)beep(600+Math.random()*1600,2.6+i*.028,.028);
  const wav=new DataView(new ArrayBuffer(44+count*2));
  const tag=(pos,value)=>[...value].forEach((c,i)=>wav.setUint8(pos+i,c.charCodeAt(0)));
  tag(0,'RIFF');tag(8,'WAVEfmt ');tag(36,'data');
  wav.setUint32(4,36+count*2,true);
  wav.setUint32(16,16,true);
  wav.setUint16(20,1,true);
  wav.setUint16(22,1,true);
  wav.setUint32(24,rate,true);
  wav.setUint32(28,rate*2,true);
  wav.setUint16(32,2,true);
  wav.setUint16(34,16,true);
  wav.setUint32(40,count*2,true);
  pcm.forEach((v,i)=>wav.setInt16(44+i*2,Math.round(v*32767),true));
  return URL.createObjectURL(new Blob([wav],{type:'audio/wav'}));
}

function initRadio({$,prefs,savePref,isPreview,music}){
  const player=$('radio-audio'),volume=$('radio-volume'),station=$('radio-section'),pick=$('radio-track');
  const listen=$('music-play'),next=$('music-next'),prev=$('music-prev'),hang=$('hang');
  const shuffle=$('music-shuffle'),repeat=$('music-repeat'),state=$('dial-state'),display=$('radio-state');
  const seek=$('radio-seek');
  const ctx=$('scope').getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const muted=()=>document.body.classList.contains('quiet');
  const modes=['off','one','all'];
  let mode=modes.includes(prefs.repeat)?prefs.repeat:'off',random=!!prefs.shuffle;
  let connected=portalStorage.get('io_connected',true)==='1';
  let tone='',songs=[],playlist=[],order=[],position=0,timer,request=0,error='';
  const current=()=>playlist[pick.selectedIndex];
  const running=()=>!player.paused && !player.ended;
  const active=()=>player.hasAttribute('src');
  const session=!isPreview && window===top;
  let pending=null,blocked=false,leaving=false,lastSaved=-1;
  function remember(force=false){
    if(!session || leaving || pending || tone || !current() || !active() || player.ended)return;
    const time=player.currentTime;
    if(!Number.isFinite(time) || (!force && Math.abs(time-lastSaved)<1))return;
    lastSaved=time;
    portalStorage.set('io_radio',JSON.stringify({
      section:station.value,src:current().src,time,playing:running(),
      order:random?order.map(i=>playlist[i].src):null
    }),true);
  }
  function restore(saved){
    if(!saved || muted() || !Number.isFinite(saved.time) || saved.time<0)return;
    // Источник берём только из актуального каталога. Удалённый трек не запускаем.
    const song=songs.find(s=>s.src===saved.src && s.section===saved.section) ||
      songs.find(s=>s.src===saved.src);
    if(!song)return;
    station.value=song.section;
    populate();
    pick.value=song.src;
    plan();
    if(random && Array.isArray(saved.order) && saved.order.length===playlist.length){
      const indices=new Map(playlist.map((track,i)=>[track.src,i]));
      const restored=saved.order.map(src=>indices.get(src));
      if(!restored.includes(undefined) && new Set(restored).size===playlist.length){
        order=restored;
        position=order.indexOf(pick.selectedIndex);
      }
    }
    pending=saved;
    connected=true;
    player.src=song.src;
    player.load();
    controls();
  }
  volume.value=prefs.volume??35;
  player.volume=volume.value/100;
  volume.oninput=()=>{player.volume=volume.value/100};
  volume.onchange=()=>{if(!isPreview)savePref('volume',Number(volume.value))};

  function bars(animate){
    if(!ctx)return;
    ctx.fillStyle='#020809';ctx.fillRect(0,0,160,24);
    for(let x=0;x<32;x++){
      const peak=animate?Math.ceil(Math.random()*8):2+Math.round(3*Math.sin(x*.5)**2);
      for(let i=0;i<peak;i++){
        ctx.fillStyle=i>6?'red':i>4?'yellow':'#3aff52';
        ctx.fillRect(x*5,22-i*3,4,2);
      }
    }
  }
  function clock(t){
    return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  }
  function progress(){
    state.value=muted()?'ЗВУК ВЫКЛ.':tone?(player.currentTime>1.5?'РУКОПОЖАТИЕ...':'ATDT 4045600'):
      connected?'CONNECT 56000':'ATZ • ГОТОВ';
    const time=pending?.time ?? player.currentTime;
    const duration=!tone && active() && Number.isFinite(player.duration) ? player.duration : 0;
    seek.disabled=!duration || !!pending;
    seek.max=duration;
    seek.value=duration?time:0;
    const elapsed=clock(time)+' / '+(duration?clock(duration):'--:--');
    seek.setAttribute('aria-valuetext',elapsed);
    display.value=error || (tone?'Дозвон…':!current()?'Пока нет треков':elapsed);
  }
  function controls(){
    listen.disabled=!current() || muted() || !!tone || !!pending;
    listen.textContent=tone?'Дозвон…':pending?'Загрузка…':running()?'Ⅱ Пауза':blocked?'► Продолжить':'► Слушать';
    listen.classList.toggle('resume',blocked);
    listen.title=blocked?'Браузер приостановил автозапуск. Продолжить с сохранённого места':'';
    next.disabled=prev.disabled=playlist.length<2;
    hang.disabled=!active();
    $('radio-title').textContent=current()?.title || station.value;
    shuffle.setAttribute('aria-pressed',String(random));
    shuffle.title=random?'Играть по порядку':'Перемешать треки без повторов';
    repeat.setAttribute('aria-pressed',String(mode!=='off'));
    repeat.textContent={off:'↻ Повтор',one:'↻ Один',all:'↻ Все'}[mode];
    repeat.title={off:'Повтор выключен. Повторять один трек',one:'Повтор одного трека. Повторять весь раздел',all:'Повтор раздела. Выключить повтор'}[mode];
    player.loop=!tone && mode==='one';
    progress();
  }
  function visualizer(){
    clearInterval(timer);
    if(running() && !reduce.matches && !document.hidden)timer=setInterval(()=>bars(true),120);
    else bars(false);
  }
  function cancelTone(){
    if(tone)URL.revokeObjectURL(tone);
    tone='';
  }
  function stop(){
    request++;
    pending=null;
    blocked=false;
    lastSaved=-1;
    if(session)portalStorage.set('io_radio','',true);
    player.pause();
    cancelTone();
    player.removeAttribute('src');
    player.load();
    error='';
    controls();
    visualizer();
  }
  function fail(){
    stop();
    error='Не удалось открыть трек';
    progress();
  }
  async function play(){
    if(!current() || muted() || tone)return;
    const id=++request;
    blocked=false;
    error='';
    if(!connected)tone=modemTone();
    const src=tone || current().src;
    if(player.getAttribute('src')!==src)player.src=src;
    controls();
    try{
      const started=player.play();
      controls();
      await started;
    }catch(e){
      if(id!==request)return;
      if(e.name==='NotAllowedError' && !tone){
        blocked=true;
        controls();
        remember(true);
        return;
      }
      if(tone && player.error){connect();return}
      fail();
    }
  }
  function connect(){
    cancelTone();
    connected=true;
    portalStorage.set('io_connected','1',true);
    play();
  }
  function plan(){
    const index=pick.selectedIndex;
    order=playlist.map((_,i)=>i);
    position=Math.max(0,index);
    if(!random || !playlist.length)return;
    // Начинаем с текущего трека. Назад проходит тот же порядок в обратную сторону.
    order.splice(index,1);
    for(let i=order.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    order.unshift(index);
    position=0;
  }
  function choose(start){
    if(!tone || !current())stop();
    if(start && current() && !tone)play();
    controls();
  }
  function skip(step,start=running()){
    if(!order.length)return;
    position=(position+step+order.length)%order.length;
    pick.selectedIndex=order[position];
    choose(start);
  }
  function populate(){
    const last=pick.value;
    playlist=songs.filter(t=>t.section===station.value);
    pick.replaceChildren(...playlist.map(t=>new Option(t.title,t.src)));
    if(playlist.some(t=>t.src===last))pick.value=last;
    pick.disabled=!playlist.length;
    if(!playlist.length)pick.add(new Option('Пусто',''));
    plan();
    if(last!==pick.value && active())choose(false);
    else controls();
  }
  function update(list){
    songs=(list||[]).filter(t=>t.title && t.section && t.src);
    const sections=new Set(['Модем','Шансон',...songs.map(t=>t.section)]);
    const last=station.value;
    station.replaceChildren(...[...sections].map(s=>new Option(s,s)));
    if(sections.has(last))station.value=last;
    populate();
  }
  listen.onclick=()=>{
    if(running()){request++;player.pause();controls()}
    else play();
  };
  station.onchange=populate;
  pick.onchange=()=>{plan();choose(running())};
  prev.onclick=()=>skip(-1);
  next.onclick=()=>skip(1);
  hang.onclick=stop;
  shuffle.onclick=()=>{
    random=!random;
    if(!isPreview)savePref('shuffle',random);
    plan();controls();remember(true);
  };
  repeat.onclick=()=>{
    mode=modes[(modes.indexOf(mode)+1)%modes.length];
    if(!isPreview)savePref('repeat',mode);
    controls();
  };
  seek.oninput=()=>{
    if(seek.disabled)return;
    player.currentTime=seek.valueAsNumber;
    progress();
    remember(true);
  };
  player.onloadedmetadata=()=>{
    if(pending){
      const saved=pending;
      pending=null;
      player.currentTime=Math.min(saved.time,Number.isFinite(player.duration)?player.duration:saved.time);
      if(saved.playing)play();
    }
    controls();
  };
  player.ondurationchange=progress;
  player.ontimeupdate=()=>{progress();remember()};
  player.onseeked=()=>{progress();remember(true)};
  player.onplay=player.onpause=()=>{controls();visualizer();remember(true)};
  player.onended=()=>{
    if(!player.ended)return;
    if(tone){connect();return}
    if(position+1<order.length){skip(1,true);return}
    if(mode!=='all'){stop();return}
    if(random && playlist.length>1){
      const last=pick.selectedIndex;
      pick.selectedIndex=(last+1+Math.floor(Math.random()*(playlist.length-1)))%playlist.length;
      plan();
      choose(true);
    }else skip(1,true);
  };
  player.onerror=()=>{
    if(!player.hasAttribute('src'))return;
    if(tone)connect();
    else fail();
  };
  document.addEventListener('quietchange',stop);
  document.addEventListener('visibilitychange',()=>{visualizer();remember(true)});
  window.addEventListener('pagehide',()=>{remember(true);leaving=true});
  window.addEventListener('pageshow',()=>{leaving=false});
  reduce.addEventListener('change',visualizer);
  let saved;
  // При открытии новой вкладки браузер может скопировать sessionStorage.
  // Автоматически продолжаем только при возврате или перезагрузке.
  const navigation=performance.getEntriesByType('navigation')[0];
  if(session && (navigation?.type!=='navigate' || location.hash.startsWith(radioReturn))){
    try{saved=JSON.parse(portalStorage.get('io_radio',true))}catch{}
  }
  update(music);
  restore(saved);
  if(session && !pending)portalStorage.set('io_radio','',true);
  visualizer();
  if(!isPreview && window===top)setupRadioPages($,active);
  return {update};
}
