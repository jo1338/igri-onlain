'use strict';

function initPrikoly({$,load,save,getGames,standalone=false}) {
  const box=$('prikoly');
  box.innerHTML=`
  <div class="win"><button type="button" class="fold" id="prikoly-close" aria-label="Закрыть">X</button><b id="prikoly-title">☺ Приколы</b></div>
  <div class="retro-actions prikoly-tabs">
    <button type="button" aria-controls="userbar" aria-pressed="true">Юзербар</button>
    <button type="button" aria-controls="slang" aria-pressed="false">Олбанский</button>
    <button type="button" aria-controls="spam" aria-pressed="false">Убей спам!</button>
  </div>
  <section id="userbar">
    <h2>Подпись для форума</h2>
    <div class="signature"><canvas id="bar-preview" width="350" height="19" aria-label="Образец подписи"></canvas></div>
    <label>Ник <input id="bar-name" maxlength="18" placeholder="Вася_Пупкин" autocomplete="off"></label>
    <label>Фанат <select id="bar-game"></select></label>
    <label>Цвет <select id="bar-color"><option value="#035ac6">Синий экран</option><option value="#107725">Матрица</option><option value="#ac1445">Малиновый пиджак</option><option value="#733abd">Ультрафиолет</option><option value="#b93e00">Апельсин</option></select></label>
    <div class="retro-actions"><button id="bar-save" type="button">💾 Скачать PNG</button><small>350 × 19 пикселей</small></div>
  </section>
  <section id="slang" hidden>
    <h2>Самоучитель олбанского</h2>
    <label for="slang-in">Пиши как обычно</label>
    <textarea id="slang-in" maxlength="500" rows="3">Привет, медведь! Автор жжёт, ещё хочу!</textarea>
    <label for="slang-out">На языке форума</label>
    <textarea id="slang-out" readonly rows="3"></textarea>
    <div class="retro-actions"><button type="button" id="slang-sample">Ещё пример</button><button type="button" id="slang-copy">Скопировать</button></div>
    <output id="slang-state"></output>
  </section>
  <section id="spam" hidden>
    <h2>Спам атакует!!!</h2>
    <p>Закрой как можно больше окон за 15 секунд. Жми на крестики внутри рабочего стола.</p>
    <div id="spam-field">
      <button type="button" id="spam-start">► Начать</button>
      <div id="spam-window" hidden>
        <div class="win"><b>Реклама.exe</b><button type="button" id="spam-x" aria-label="Закрыть спам">X</button></div>
        <strong id="spam-text"></strong>
      </div>
    </div>
    <div class="spam-scores"><b id="spam-time">15 сек.</b><b id="spam-score">Закрыто 0</b><span id="spam-best"></span></div>
    <output id="spam-result"></output>
  </section>`;
  const tabs=[...box.querySelectorAll('.prikoly-tabs button')];
  if(standalone){
    box.prepend($('prikoly-close'));
    box.querySelector('.win').remove();
    box.querySelector('.prikoly-tabs').remove();
    for(const panel of box.querySelectorAll('section'))panel.querySelector('h2').id=panel.id+'-title';
  }
  function open(id){
    if(standalone){
      for(const panel of box.querySelectorAll('section'))panel.hidden=panel.id!==id;
      box.setAttribute('aria-labelledby',id+'-title');
    }
    box.showModal();
    refresh();
  }
  for(const link of document.querySelectorAll('#prikoly-open,#prikoly-start')){
    link.onclick=()=>open();
  }
  $('prikoly-close').onclick=()=>box.close();
  box.onclose=()=>finish(false);
  if(!standalone)for (const button of tabs) button.onclick=()=>{
    for(const tab of tabs){
      tab.setAttribute('aria-pressed',String(button===tab));
      $(tab.getAttribute('aria-controls')).hidden=button!==tab;
    }
    if($('spam').hidden)finish(false);
  };

  const canvas=$('bar-preview'),ctx=canvas.getContext('2d');
  const nick=$('bar-name'),color=$('bar-color'),picker=$('bar-game'),download=$('bar-save');
  let art;
  function refresh(){
    if(!box.open)return;
    const selected=picker.value;
    picker.replaceChildren(new Option('IgriOnlain',''),...getGames().map(g=>new Option(g.plainTitle,g.id)));
    picker.value=getGames().some(g=>g.id===selected)?selected:'';
    changeArt();
  }
  function changeArt(){
    const game=getGames().find(g=>g.id===picker.value);
    art=null;
    download.disabled=false;
    paint();
    if(!game?.thumb)return;
    const url=new URL(game.thumb,document.baseURI);
    if(url.origin!==location.origin)return;
    const image=art=new Image();
    download.disabled=true;
    image.onload=image.onerror=()=>{
      if(art!==image)return;
      download.disabled=false;
      paint();
    };
    image.src=url.href;
  }
  function paint(){
    const grad=ctx.createLinearGradient(0,0,350,0);
    grad.addColorStop(0,color.value);
    grad.addColorStop(.54,'#101226');
    grad.addColorStop(1,color.value);
    ctx.fillStyle=grad;ctx.fillRect(0,0,350,19);
    ctx.fillStyle='#0004';
    for(let x=0;x<369;x+=4)for(let y=0;y<19;y++)ctx.fillRect(x-y,y,1,1);
    if(art?.naturalWidth)ctx.drawImage(art,1,1,23,17);
    ctx.fillStyle='#fff4';ctx.fillRect(0,0,350,8);
    ctx.strokeStyle='#000';ctx.strokeRect(.5,.5,349,18);
    ctx.font='bold 11px Tahoma, sans-serif';ctx.lineWidth=2;
    const stamp=(str,x,limit,align,ink)=>{
      ctx.textAlign=align;ctx.fillStyle=ink;
      ctx.strokeText(str,x,14,limit);ctx.fillText(str,x,14,limit);
    };
    stamp((nick.value.trim()||nick.placeholder).toUpperCase(),art?.naturalWidth?29:6,120,'left','#ffeb44');
    stamp(picker.selectedOptions[0].text.toUpperCase()+' FAN',344,185,'right','white');
  }
  nick.oninput=color.onchange=paint;
  picker.onchange=changeArt;
  download.onclick=()=>{
    const a=document.createElement('a');
    a.download='userbar.png';
    a.href=canvas.toDataURL('image/png');
    a.click();
  };

  const words={привет:'превед',медведь:'медвед',автор:'аффтар',жжет:'жжот',еще:'исчо',хочу:'хачу',красавчик:'красавчег',зачет:'зачот',круто:'крута',вообще:'ваще',первый:'первыйнах',спасибо:'спс',пиши:'пеши',давай:'дафай',тут:'тут',смешно:'смишно',что:'чо',это:'эта',кто:'кто',почему:'пачиму',как:'каг',дела:'дила',здесь:'здеся',интернет:'интырнет',нравится:'нравицца',сайт:'сайтик',компьютер:'кампутер',кот:'котэ',сейчас:'щас',картинки:'картинке',игры:'игрухи',класс:'класс',молодец:'маладец',красиво:'кросиво',пожалуйста:'плиз',тебя:'тибя',хорошо:'харашо'};
  const source=$('slang-in'),out=$('slang-out'),status=$('slang-state');
  source.oninput=()=>{
    out.value=source.value.replace(/[а-яё]+/giu,word=>{
      const key=word.toLowerCase().replaceAll('ё','е');
      const result=words[key]||key.replace(/тся$|ться$/,'цца').replace(/чик$/,'чег').replace(/о/g,'а');
      return word===word.toUpperCase()?result.toUpperCase():word[0]===word[0].toUpperCase()?result[0].toUpperCase()+result.slice(1):result;
    });
    status.value='';
  };
  source.oninput();
  const examples=['Автор, пиши ещё! Картинки вообще зачёт!','Привет, как дела? Мне нравится этот сайт!','Кто здесь первый? Я хочу ещё игры! ',source.value];
  let sample=0;
  $('slang-sample').onclick=()=>{source.value=examples[sample++%examples.length];source.oninput()};
  $('slang-copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(out.value);status.value='Скопировано!'}
    catch{out.focus();out.select();status.value='Текст выделен. Скопируй его вручную.'}
  };

  const slogans=['Качай оперативку!!!','Хомяк на рабочий стол','Ваш IP выиграл утюг!','Обменяю баннер на пельмени','Поставь смайлик в аську!','Продам пинг. Дёшево!','Купи слона!!!'];
  const field=$('spam-field'),pop=$('spam-window'),start=$('spam-start'),hit=$('spam-x');
  let timer,deadline,score=0,best=load('io_spam_best',0);
  function counters(){
    $('spam-score').textContent='Закрыто '+score;
    $('spam-best').textContent='Рекорд '+best;
  }
  counters();
  function move(){
    pop.style.left=Math.floor(Math.random()*(field.clientWidth-pop.offsetWidth))+'px';
    pop.style.top=Math.floor(Math.random()*(field.clientHeight-pop.offsetHeight))+'px';
    $('spam-text').textContent=slogans[score%slogans.length];
    pop.style.background=['#ff0','#9ff','#ff9fce'][score%3];
  }
  function finish(completed){
    if(!timer)return;
    clearInterval(timer);timer=null;
    pop.hidden=true;start.hidden=false;start.textContent='► Ещё раз';
    if(completed){
      const record=score>best;
      if(record){best=score;save('io_spam_best',score)}
      $('spam-result').value=record?'Новый рекорд!':'Время вышло!';
      start.focus({preventScroll:true});
    }else{
      score=0;
      $('spam-result').value='';
      $('spam-time').textContent='15 сек.';
    }
    counters();
  }
  function tick(){
    const left=Math.max(0,Math.ceil((deadline-performance.now())/1000));
    $('spam-time').textContent=left+' сек.';
    if(!left)finish(true);
  }
  start.onclick=()=>{
    score=0;deadline=performance.now()+15000;
    $('spam-result').value='';start.hidden=true;pop.hidden=false;
    counters();move();tick();timer=setInterval(tick,100);
    hit.focus({preventScroll:true});
  };
  hit.onkeydown=e=>{if(e.repeat)e.preventDefault()};
  hit.onclick=()=>{tick();if(timer){score++;counters();move()}};
  window.addEventListener('resize',()=>{if(timer)move()});
  return {refresh,open};
}
