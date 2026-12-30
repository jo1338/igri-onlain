'use strict';

function initDialup({$,prefs,savePref,isPreview,favorites}) {
  const body=document.body;
  const scheme=$('scheme');
  scheme.value=[...scheme.options].some(o=>o.value===prefs.scheme)?prefs.scheme:'default';
  body.dataset.scheme=scheme.value;
  scheme.onchange=()=>{
    body.dataset.scheme=scheme.value;
    if(!isPreview)savePref('scheme',scheme.value);
  };
  $('rollup').onclick=()=>{
    const rolled=body.classList.toggle('rolled');
    $('rollup').setAttribute('aria-expanded',String(!rolled));
    $('rollup').title=rolled?'Показать шапку':'Свернуть шапку';
    $('rollup').textContent=rolled?'▤':'_';
  };
  $('expand').onclick=()=>{
    const wide=body.classList.toggle('maximized');
    $('expand').setAttribute('aria-pressed',String(wide));
    $('expand').title=wide?'Вернуть размер':'Развернуть окно';
  };
  $('repairs').hidden=!document.getElementById('news') || $('news').hidden;
  $('repairs').onclick=()=>$('news').open=true;
  const start=$('start-menu'),menu=$('programs');
  function show(open){
    menu.hidden=!open;
    start.setAttribute('aria-expanded',String(open));
  }
  start.onclick=()=>show(menu.hidden);
  document.addEventListener('focusin',event=>{
    if(!menu.hidden && !menu.contains(event.target) && event.target!==start)show(false);
  });
  document.addEventListener('click',event=>{
    if(!start.contains(event.target))show(false);
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!menu.hidden){
      show(false);start.focus();
    }
  });
  $('show-browser').onclick=()=>window.scrollTo(0,0);
  $('my-favs').onclick=()=>{favorites();$('directory').scrollIntoView()};
  $('last-link').onclick=()=>$('again').click();
  $('go-search').hidden=!document.getElementById('search');
  $('go-search').onclick=()=>{
    $('search').scrollIntoView({block:'center'});
    $('search').focus({preventScroll:true});
    $('search').select();
  };
  $('f1').onclick=$('howto').onclick=()=>$('guide').showModal();
  $('guide-x').onclick=()=>$('guide').close();
  // У старого счётчика есть рабочий звуковой эффект дозвона. Запуск только по кнопке.
  const scope=$('scope'),ctx=scope.getContext('2d');
  const state=$('dial-state'),dial=$('dial'),hang=$('hang');
  let sound,timer;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function bars(t){
    if(!ctx)return;
    ctx.fillStyle='#020809';ctx.fillRect(0,0,160,24);
    for(let x=0;x<32;x++){
      const peak=t===null?2+Math.round(3*Math.sin(x*.5)**2):Math.ceil(Math.random()*8);
      for(let i=0;i<peak;i++){
        ctx.fillStyle=i>6?'red':i>4?'yellow':'#3aff52';
        ctx.fillRect(x*5,22-i*3,4,2);
      }
    }
  }
  function stop(message){
    clearInterval(timer);
    if(sound){sound.close().catch(()=>{});sound=null}
    dial.setAttribute('aria-pressed','false');
    dial.disabled=body.classList.contains('quiet');
    hang.disabled=true;
    state.value=message;
    bars(null);
  }
  function quiet(){
    stop(body.classList.contains('quiet')?'ЗВУК ВЫКЛ.':'ATZ • ГОТОВ');
  }
  quiet();
  document.addEventListener('quietchange',quiet);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)quiet()});
  window.addEventListener('pagehide',quiet);
  hang.onclick=()=>stop('NO CARRIER');
  dial.onclick=async()=>{
    if(dial.disabled||sound)return;
    dial.disabled=true;
    hang.disabled=false;
    dial.setAttribute('aria-pressed','true');
    try{
      const audio=sound=new AudioContext();
      await audio.resume();
      if(audio!==sound)return;
      const start=audio.currentTime;
      const gain=audio.createGain();
      gain.gain.value=.045;
      gain.connect(audio.destination);
      function beep(hz,at,len,end=hz){
        const tone=audio.createOscillator(),amp=audio.createGain();
        const t=start+at;
        tone.frequency.setValueAtTime(hz,t);
        tone.frequency.exponentialRampToValueAtTime(end,t+len);
        amp.gain.setValueAtTime(0,t);
        amp.gain.linearRampToValueAtTime(.62,t+.006);
        amp.gain.setValueAtTime(.62,t+len-.006);
        amp.gain.linearRampToValueAtTime(0,t+len);
        tone.connect(amp).connect(gain);
        tone.start(t);tone.stop(t+len);
      }
      beep(425,0,.37);
      [4,0,4,5,6,0,0].forEach((d,i)=>{
        beep([697,770,852,941][Math.floor(d/3)],.45+i*.14,.09);
        beep([1209,1336,1477][d%3],.45+i*.14,.09);
      });
      beep(2090,1.6,.62);
      beep(1000,2.22,.38,1750);
      for(let i=0;i<52;i++)beep(600+Math.random()*1600,2.6+i*.028,.028);
      state.value='ATDT 4045600';
      timer=setInterval(()=>{
        const t=audio.currentTime-start;
        if(t>4.15){stop('CONNECT 56000');return}
        if(t>1.5)state.value='РУКОПОЖАТИЕ...';
        if(!reduce.matches)bars(t);
      },95);
    }catch{stop('ЗВУК НЕДОСТУПЕН')}
  };
}
