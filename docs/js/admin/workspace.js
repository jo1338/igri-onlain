'use strict';

(() => {
  const reveal=field('reveal');
  function showToken(visible) {
    field('token').type=visible?'text':'password';
    reveal.setAttribute('aria-pressed',String(visible));
    reveal.setAttribute('aria-label',visible?'Скрыть токен':'Показать токен');
  }
  reveal.onclick=()=>showToken(field('token').type==='password');
  field('login').addEventListener('submit',()=>showToken(false));

  const top=()=>window.scrollTo(0,0);
  field('controls').addEventListener('click',event=>{
    if (event.target.closest('button[id^=show]')) top();
  });
  const toggle=field('queue-title');
  toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
  field('jump-queue').onclick=()=>{
    if (!toggle.disabled) toggle.setAttribute('aria-expanded','true');
    field('publish-queue').scrollIntoView({block:'start'});
  };
  field('tasks').ontoggle=()=>field('jump-tasks').setAttribute('aria-expanded',String(field('tasks').open));
  field('jump-tasks').onclick=()=>{
    field('tasks').open=!field('tasks').open;
    if (!field('tasks').open) return;
    field('tasks').scrollIntoView({block:'start'});
    field('task-text').focus({preventScroll:true});
  };

  const dialog=field('finder'), query=field('query'), matches=field('matches');
  let actions, active;
  const normalize=s=>s.toLowerCase().replaceAll('ё','е');
  function index() {
    const items=[];
    function add(group,title,run,extra='') {
      items.push({group,title,run,search:normalize([group,title,extra].join(' '))});
    }
    for (const button of field('controls').children) {
      add('Раздел',button.textContent,()=>button.click());
    }
    for (const option of field('area').options) {
      if (option.hidden) continue;
      add('Настройки',option.dataset.title,()=>{
        field('showContent').click();
        field('area').value=option.value;
        field('area').dispatchEvent(new Event('change',{bubbles:true}));
      });
    }
    games.forEach((game,i)=>{
      add('Игра',plainText(game.title),()=>{
        field('showGames').click();
        if (!field('clear-search').hidden) field('clear-search').click();
        field('game').value=i;
        field('game').dispatchEvent(new Event('change',{bubbles:true}));
        gamePage('card');
        if (matchMedia('(max-width: 960px)').matches) field('game-browser').open=false;
        field('title').focus();
      },game.folder);
    });
    for (const id of lists) {
      const button=field(sections[id] || 'showContent');
      for (const option of field(id+'-pick').options) {
        if (!option.value) continue;
        add(id==='links'?'Меню':button.textContent,option.text,()=>{
          if (id==='links') openSection('menu');
          else button.click();
          refreshList(id,option.index);
          field(id+'-pick').focus();
          schedulePreview();
        });
      }
    }
    return items;
  }
  function select(i) {
    const rows=matches.children;
    if (!rows.length) return;
    active=(i+rows.length)%rows.length;
    for(const row of rows) row.classList.toggle('selected',row===rows[active]);
    rows[active].scrollIntoView({block:'nearest'});
  }
  function render() {
    const words=normalize(query.value.trim()).split(/\s+/);
    matches.replaceChildren();
    for(const item of actions) {
      if (!words.every(word=>item.search.includes(word))) continue;
      const button=document.createElement('button');
      button.type='button';
      const group=document.createElement('small');
      group.textContent=item.group;
      button.append(group,item.title);
      button.onclick=()=>{
        dialog.close();
        item.run();
      };
      matches.append(button);
    }
    if (!matches.children.length) matches.textContent='Ничего не найдено';
    select(0);
  }
  function search() {
    actions=index();
    query.value='';
    dialog.showModal();
    render();
    query.focus();
  }
  field('quick').onclick=search;
  field('close-search').onclick=()=>dialog.close();
  query.oninput=render;
  query.onkeydown=event=>{
    if(event.isComposing) return;
    if (event.key==='Enter') matches.children[active]?.click();
    else if (event.key==='ArrowDown') select(active+1);
    else if (event.key==='ArrowUp') select(active-1);
    else if (event.key==='Escape') dialog.close();
    else return;
    event.preventDefault();
  };
  document.addEventListener('keydown',event=>{
    if(field('workspace').hidden || document.querySelector('main').inert) return;
    if((event.ctrlKey || event.metaKey) && event.code==='KeyK') {
      event.preventDefault();
      if(!dialog.open) search();
    }
  });
})();
