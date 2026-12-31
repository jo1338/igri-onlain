'use strict';

function initClubDesktop({programs,open,beep,stickers,download,award}){
  const $=id=>document.getElementById(id);
  const load=(key,initial)=>{
    try{return JSON.parse(portalStorage.get(key))??initial}catch{return initial}
  };
  const save=(key,value)=>portalStorage.set(key,JSON.stringify(value));
  const folders={
    home:'Все программы', fun:'Приколы', arcade:'Аркады', puzzles:'Логика', art:'Мастерская'
  };
  // Один и тот же ярлык может быть в двух папках.
  const apps={
    spam:['fun arcade','Закрой рекламу за 15 секунд','✖','Убей спам!'],
    slang:['fun','Переводчик на язык форумов','Aa','Олбанский'],
    userbar:['fun art','Подпись для форума','▤','Юзербар'],
    'wrap-pop':['fun arcade','Лопай пузырьки на скорость','⠿','Пупырка'],
    oracle:['fun','Гадания, ники и отмазки','☎','Модем-гадалка'],
    pet:['fun','Покорми и развесели кота','🐈','Мой кот'],
    catcher:['arcade','Лови файлы, избегай ошибок'],
    reflex:['arcade','Проверь свою реакцию'],
    typing:['arcade','Гонки на клавиатуре'],
    memory:['puzzles','Открой все восемь пар'],
    maze:['puzzles','Доставь письмо к ящику'],
    bulbs:['puzzles','Погаси все лампочки'],
    draw:['art','Свой значок 16 × 16'],
    banner:['art','Кнопка для сайта 88 × 31'],
    stickers:['art fun','12 наклеек в PNG']
  };
  const jokes=['userbar','slang','spam'];
  const title=id=>apps[id][3]||programs[id][1];
  const search=$('club-search');
  const tiles=new Map(),buttons=new Map();
  let folder='home',recent=load('clubRecent',[]);
  recent=Array.isArray(recent)?recent.filter(id=>typeof id==='string' && Object.hasOwn(apps,id)):[];
  const link=(parent,caption,action)=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=caption;
    button.onclick=action;
    parent.append(button);
    return button;
  };
  function remember(id){
    recent=[id,...recent.filter(item=>item!==id)].slice(0,3);
    save('clubRecent',recent);
  }
  function render(){
    const query=search.value.trim().toLowerCase();
    let count=0;
    for(const [id,tile] of tiles){
      const [group,hint]=apps[id];
      const text=(title(id)+' '+hint).toLowerCase();
      tile.hidden=!(folder==='home'||group.split(' ').includes(folder)) || !text.includes(query);
      if(!tile.hidden)count++;
    }
    $('no-apps').hidden=!!count;
    $('random-app').disabled=!count;
    $('status').textContent='Программ в папке — '+count;
    $('recent').replaceChildren();
    if(recent.length){
      $('recent').append('Недавние');
      for(const id of recent)link($('recent'),title(id),()=>open(id));
    }
    for(const [id,button] of buttons)button.setAttribute('aria-pressed',String(folder===id));
  }
  for(const [id,name] of Object.entries(folders)){
    const button=link($('folders'),name,()=>{search.value='';open(id)});
    button.id='folder-'+id;
    buttons.set(id,button);
  }
  for(const [id,[group,hint,icon]] of Object.entries(apps)){
    const tile=link($('icons'),'',()=>{beep();open(id)});
    tile.id='icon-'+id;
    tile.className=group.split(' ')[0];
    const symbol=document.createElement('span'),label=document.createElement('b'),desc=document.createElement('small');
    symbol.textContent=icon||programs[id][0];
    symbol.setAttribute('aria-hidden','true');
    label.textContent=title(id);
    desc.textContent=hint;
    tile.append(symbol,label,desc);
    tiles.set(id,tile);
  }
  search.oninput=render;
  search.onkeydown=e=>{
    if(e.key==='Enter'){
      e.preventDefault();
      $('icons').querySelector('button:not([hidden])')?.click();
    }
    if(e.key==='Escape'){search.value='';render()}
  };
  $('random-app').onclick=()=>{
    const visible=[...tiles.values()].filter(tile=>!tile.hidden);
    visible[Math.floor(Math.random()*visible.length)]?.click();
  };
  $('show-all').onclick=$('start').onclick=()=>$('folder-home').click();
  $('minimize').onclick=()=>open(folder);

  let games=[];
  const fun=initPrikoly({$,load,save,getGames:()=>games});
  fetch(publicDataURL('catalog.json')).then(r=>r.json()).then(list=>{
    games=list.filter(g=>!isRestrictedGame(g)).map(g=>({id:g.id,plainTitle:plainText(g.title),thumb:g.cover}));
    fun.refresh();
  }).catch(()=>{}); // Подпись сайта доступна даже без каталога.
  const dialog=$('prikoly');
  function address(id){
    history.replaceState(history.state,'','#'+id);
    window.dispatchEvent(new Event('clubpage'));
  }
  dialog.addEventListener('close',()=>{address(folder);render()});
  dialog.querySelector('.prikoly-tabs').addEventListener('click',event=>{
    const id=event.target.getAttribute('aria-controls');
    if(id && dialog.open){remember(id);address(id)}
  });
  function show(id){
    const list=Object.hasOwn(folders,id);
    const popup=jokes.includes(id);
    if(list)folder=id;
    else remember(id);
    const section=list || popup?'home':id;
    for(const panel of document.querySelectorAll('.window > section'))panel.hidden=panel.id!==section;
    $('caption').textContent=$('task').textContent=section==='home'?folders[folder]:title(id);
    $('minimize').hidden=section==='home';
    if(section==='home')render();
    else $('status').textContent=apps[id][1];
    address(id);
    if(popup)fun.open(id);
    else if(document.querySelector('.caption').getBoundingClientRect().top<0){
      $('folders').scrollIntoView({block:'start'});
    }
  }
  for(const [i,[icon,name]] of stickers.entries()){
    const sticker=link($('collection'),name,()=>{
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=256;
      const c=canvas.getContext('2d');
      c.fillStyle='#17217f';c.fillRect(0,0,256,256);
      c.fillStyle='#fff7c6';c.fillRect(6,6,244,244);
      c.textAlign='center';c.font='128px Arial';c.fillText(icon,128,164);
      c.fillStyle='#102374';c.font='bold 23px Tahoma,Arial';c.fillText(name,128,219);
      download(canvas,'sticker-'+i);
      award('stickers');
    });
    const symbol=document.createElement('span');
    symbol.textContent=icon;
    sticker.prepend(symbol);
  }
  const sheet=$('bubbles');
  let left,started;
  function pop(button){
    if(!button || button.parentElement!==sheet || button.disabled)return;
    if(!started)started=performance.now();
    button.disabled=true;
    beep(270+Math.random()*260);
    if(--left){
      $('pop-count').textContent='Осталось '+left;
      return;
    }
    const seconds=(performance.now()-started)/1000;
    const best=Math.min(seconds,load('clubWrapBest',Infinity));
    save('clubWrapBest',best);
    $('pop-count').textContent='Готово за '+seconds.toFixed(2)+' с. Рекорд — '+best.toFixed(2)+' с.';
  }
  $('new-wrap').onclick=()=>{
    sheet.replaceChildren();
    started=0;left=48;
    $('pop-count').textContent='Пузырьков — '+left;
    for(let i=1;i<=left;i++){
      const button=link(sheet,'',()=>pop(button));
      button.setAttribute('aria-label','Пузырёк '+i);
    }
  };
  sheet.onpointerdown=e=>{
    if(e.button!==0)return;
    sheet.setPointerCapture(e.pointerId);
    pop(e.target);
  };
  sheet.onpointermove=e=>{
    if(sheet.hasPointerCapture(e.pointerId))pop(document.elementFromPoint(e.clientX,e.clientY));
  };
  $('new-wrap').click();
  function start(){
    const id=location.hash.slice(1);
    if(jokes.includes(id))folder='fun';
    open(Object.hasOwn(apps,id)||Object.hasOwn(folders,id)?id:'home');
  }
  return {show,start};
}
