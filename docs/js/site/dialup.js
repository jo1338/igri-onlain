'use strict';

function initDialup({$,prefs,savePref,isPreview,music,favorites}) {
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
  return initRadio({$,prefs,savePref,isPreview,music});
}
