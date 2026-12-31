'use strict';
const field = id => document.getElementById(id);
const notice = text => { field('notice').textContent = text; };
const endpoint = 'https://api.github.com/repos/jo1338/igri-onlain';
const siteRoot = 'docs/';
const accessHint = 'В настройках токена выберите jo1338/igri-onlain и разрешите Contents → Read and write.';
let token, head, games;

async function siteListing() {
  const listing = await api('/git/trees/'+head+'?recursive=1');
  return {...listing, tree:listing.tree.filter(item=>item.path.startsWith(siteRoot))
    .map(item=>({...item,path:item.path.slice(siteRoot.length)}))};
}
// Каталог и настройки загружаются из JSON, в том числе в старых браузерах.
function clonePortalData(data) {
  return typeof structuredClone === 'function' ? structuredClone(data) : JSON.parse(JSON.stringify(data));
}
function newPortalId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(bytes,(b,i)=>([4,6,8,10].includes(i)?'-':'')+b.toString(16).padStart(2,'0')).join('');
}

async function api(path, data, method = 'POST') {
  if (path==='/git/ref/heads/main' && !data) path+='?t='+Date.now();
  const response = await fetch(endpoint + path, {
    method: data ? method : 'GET',
    headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
    body: data ? JSON.stringify(data) : undefined,
    cache: 'no-store', redirect: 'error'
  });
  if (!response.ok) {
    if (response.status===403 && !response.headers.get('retry-after') && response.headers.get('x-ratelimit-remaining')!=='0') throw Error(accessHint);
    if ([409,422].includes(response.status)) throw Error('Конфликт изменений или ошибка данных. Правки остались в форме. Скопируйте их перед обновлением страницы.');
    throw Error('GitHub вернул ошибку ' + response.status + '. Проверьте токен и права на репозиторий.');
  }
  return response.json();
}
function options(id, list, label, extra) {
  const select = field(id);
  select.replaceChildren(...list.map((item,i) => new Option(label==='title' ? plainText(item[label]) : item[label],i)),new Option(extra,'new'));
}
function current() { return games[field('game').value]; }
let selectedGame, selectedVersion;
const versionEdits = new Map();
function rememberVersionText() {
  const original=games?.[selectedGame]?.versions[selectedVersion];
  if (!original) return;
  const name=field('name').value, caption=field('caption').value;
  if (name===original.name && caption===(original.caption || '')) versionEdits.delete(selectedVersion);
  else versionEdits.set(selectedVersion,{name,caption});
}
function renderVersions() {
  const list=field('version-list');
  const versions=current()?.versions || [];
  field('version-browser').hidden=!versions.length;
  list.replaceChildren();
  versions.forEach((v,i)=>{
    const id=String(i);
    const draft=versionEdits.get(id);
    const info=draft || v;
    const button=document.createElement('button');
    button.type='button';
    button.setAttribute('aria-pressed',String(id===selectedVersion));
    button.textContent=(field('primary').value===id?'★ ':'')+(info.name.trim() || 'Без названия')+(draft?' ✎':'');
    const caption=document.createElement('small');
    caption.textContent=plainText(info.caption || '') || (v.link?'По ссылке':'Файлы игры');
    button.append(caption);
    button.onclick=()=>{
      if (id!==selectedVersion) {
        field('version').value=id;
        field('version').dispatchEvent(new Event('change',{bubbles:true}));
      }
      if (id===selectedVersion) field('name').focus();
    };
    list.append(button);
    field('version').options[i].text=button.firstChild.textContent;
  });
  field('make-primary').disabled=field('primary').value===selectedVersion;
  field('make-primary').textContent=field('make-primary').disabled?'★ Основная версия':'Сделать основной';
  field('undo-version').hidden=!versionEdits.has(selectedVersion);
}
field('primary').addEventListener('change',renderVersions);
field('make-primary').onclick=()=>{
  field('primary').value=selectedVersion;
  field('primary').dispatchEvent(new Event('change',{bubbles:true}));
};
field('undo-version').onclick=()=>{
  const version=current().versions[selectedVersion];
  field('name').value=version.name;
  field('caption').value=version.caption || '';
  field('caption').refreshFormat?.();
  field('name').dispatchEvent(new Event('input',{bubbles:true}));
};
function defaultIndex(game) {
  return game ? String(Math.max(0,game.versions.findIndex(v=>v.file===game.defaultFile))) : 'new';
}
function refreshPrimary(choice=field('primary').value) {
  const game = current();
  const picker = field('primary');
  const list = (game?.versions || []).map((v,i)=>new Option((versionEdits.get(String(i)) || v).name.trim() || 'Без названия',i));
  if (selectedVersion==='new' || publishQueue.hasNewVersion()) list.push(new Option('Новая версия','new'));
  const edited = list.find(option=>option.value===selectedVersion);
  const swap = list.find(option=>option!==edited && option.text===field('name').value.trim());
  if (swap && game?.versions[selectedVersion] && !versionEdits.has(swap.value)) swap.text = game.versions[selectedVersion].name;
  if (edited) edited.text = field('name').value.trim() || 'Новая версия';
  picker.replaceChildren(...list);
  picker.value = list.some(o=>o.value===choice) ? choice : defaultIndex(game);
  picker.disabled = list.length===1;
  renderVersions();
  reviewGame();
}
for (const id of ['name','caption']) field(id).addEventListener('input',()=>{
  rememberVersionText();
  refreshPrimary();
});
function reviewGame() {
  if(!games || selectedGame===undefined) return;
  const box=field('game-review');
  const game=current();
  const existing=game?.versions[selectedVersion];
  const linked=field('by-link').checked;
  const files=field('html').files.length+field('folder').files.length;
  const version=field('name').value.trim()||'без названия';
  const primary=field('primary').selectedOptions[0]?.text||'не выбрана';
  const title=plainText(field('title').value.trim())||'Новая игра';
  const heading=document.createElement('strong');
  heading.textContent=title+' · '+version+(field('game-adult').checked?' · 18+':'');
  const description=document.createElement('div');
  const action=!game?'Новая игра':!existing?'Новая версия':files&&!linked?'Замена файлов текущей версии':'Изменение версии';
  description.textContent=action+' · Основная версия — '+primary;
  const hints=[];
  if (versionEdits.size) hints.push('Правки версий — '+[...versionEdits.keys()].map(id=>game.versions[id].name).join(', '));
  const card = {};
  applyGenres(card,false);
  const categories=document.createElement('div');
  categories.textContent=card.genres.map(g=>g.name+(g.subgenres.length?' › '+g.subgenres.join(', '):'')).join(' · ') ||
    (card.adult?'Без жанров':'Выберите жанр');
  const pending=genreRows().filter(row=>row.pending.trim());
  if (pending.length) hints.push('Не добавлены поджанры — '+pending.map(row=>row.pending).join(', '));
  if(linked) hints.push('Внешняя ссылка');
  else if(files) hints.push('Обфускация и привязка к сайту включены');
  else if(!existing || existing.link) hints.push('Выберите HTML, папку или ссылку.');
  else hints.push('Файлы игры не меняются');
  if(field('device-vr').checked) hints.push('VR-шлем · прямой запуск');
  if(field('notifyGame').checked) hints.push('Будет отправлено уведомление');
  if(field('removeAlert').checked) hints.push('Предыдущее сообщение будет удалено');
  const dates={};
  applyDates(dates);
  if(dates.updatedOn<dates.createdOn) hints.push('Проверьте порядок дат');
  box.classList.toggle('review-warning',!!(pending.length || (!card.adult && !card.genres.length) ||
    (!linked && files && existing)));
  box.replaceChildren(heading,description,categories,hints.join(' · '));
}
for(const type of ['input','change','click']) field('editor').addEventListener(type,()=>queueMicrotask(reviewGame));
function applyDefault(game,edited) {
  const choice = field('primary').value;
  const primary = choice==='new' ? edited : game.versions[choice];
  game.defaultFile = primary.file;
  return choice!==defaultIndex(current()) ? primary : edited;
}
function loadVersion() {
  const game = current();
  selectedVersion = field('version').value;
  const version = game?.versions[selectedVersion];
  field('rename-hint').hidden = !version;
  field('delete-game').hidden = !game;
  field('delete-version').hidden = !version || game.versions.length<2;
  field('only-version').hidden = !version || game.versions.length!==1;
  const text=versionEdits.get(selectedVersion) || version;
  for (const id of ['name','caption']) {
    field(id).defaultValue=version?.[id] || '';
    field(id).value=text?.[id] || '';
  }
  field('caption').refreshFormat?.();
  let displayPath=version?.file;
  if (displayPath) {
    try { displayPath=decodeURIComponent(displayPath); } catch {}
  }
  field('version-path').textContent = displayPath || 'Новая версия получит отдельную папку в games/.';
  field('vr-url').defaultValue = field('vr-url').value = version?.vrUrl || '';
  clearFiles();
  field('by-link').defaultChecked = field('by-link').checked = !!version?.link;
  field('link-window').defaultChecked = field('link-window').checked = version?.link?.newWindow !== false;
  for (const key of ['site','url']) {
    const input = field('link-'+key);
    input.defaultValue = input.value = version?.link?.[key] || '';
  }
  showGameSource();
  refreshPrimary();
}
const deviceInputs = Object.entries(deviceNames).map(([key,name]) => {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = 'device-'+key;
  input.value = key;
  label.append(input,' '+name);
  field('game-devices').append(label);
  return input;
});
const deviceIds = deviceInputs.map(input=>input.id);
function selectedDevices() {
  return deviceInputs.filter(input=>input.checked).map(input=>input.value);
}
function showVRSource() {
  const enabled=field('device-vr').checked;
  const linked=field('by-link').checked;
  field('vr-help').hidden=field('vr-source').hidden=!enabled;
  field('vr-url-label').hidden=!linked;
  field('vr-entry-label').hidden=linked || !field('folder').files.length || field('vr-entry').options.length<3;
  if (!enabled) return;
  const existing=current()?.versions[selectedVersion];
  const published=headsetAddress(existing);
  const pending=hasEdits(['by-link','html','folder','link-url','vr-url']);
  field('vr-published').hidden=!published || pending;
  field('vr-copy').textContent='Скопировать ссылку для шлема';
  if (published && !pending) field('vr-launch').href=new URL(published,'https://jo1338.github.io/igri-onlain/').href;
  else field('vr-launch').removeAttribute('href');
  let label;
  if (linked) {
    label=field('vr-url').value.trim() || 'Основная ссылка игры. Для шлема нужен прямой адрес по HTTPS.';
  } else if (field('folder').files.length) {
    label=field('vr-entry').value || field('entry').value || 'Выберите стартовую страницу.';
  } else if (field('html').files.length) label=field('html').files[0].name;
  else if (existing && !existing.link) {
    label=headsetAddress(existing);
    try { label=decodeURIComponent(label); } catch {}
  } else label='Выберите HTML или папку с готовой WebXR-игрой.';
  field('vr-destination').textContent='В шлеме → '+label;
}
field('vr-copy').onclick=async()=>{
  const url=field('vr-launch').href;
  if(!url)return;
  try {
    await navigator.clipboard.writeText(url);
    if (field('vr-launch').href===url) field('vr-copy').textContent='Ссылка скопирована';
  }catch { prompt('Скопируйте ссылку для шлема',url); }
};
for(const id of ['device-vr','vr-entry','entry','vr-url','link-url']){
  field(id).addEventListener('input',showVRSource);
  field(id).addEventListener('change',showVRSource);
}
function genreLibrary() {
  const library = new Map();
  for (const {name,subgenres} of games.flatMap(gameGenres)) {
    if (!library.has(name)) library.set(name,new Set());
    for (const sub of subgenres) library.get(name).add(sub);
  }
  return library;
}
function genreRows() {
  return [...field('genre-rows').children].map(row=>row.read());
}
function syncGenres(initial=false) {
  field('genre-error').textContent='';
  const data = field('genre-data');
  data.value = JSON.stringify(genreRows());
  if (initial) data.defaultValue = data.value;
  else data.dispatchEvent(new Event('input',{bubbles:true}));
}
function addGenreRow(item={name:'',subgenres:[]}) {
  const library = genreLibrary();
  const row = document.createElement('div');
  row.className = 'genre-row';
  row.innerHTML = '<div class="ad-line"><label>Жанр<select></select></label>'+
    '<button type="button">Переименовать</button><button type="button">Убрать</button></div>'+
    '<label hidden>Новый жанр<input maxlength="36" placeholder="Например, Приключения"></label>'+
    '<label>Поджанры через запятую или с новой строки<textarea rows="3" placeholder="Например, Выживание, Песочница"></textarea></label><div class="genre-suggestions"></div>';
  const picker = row.querySelector('select');
  const [rename,remove] = row.querySelectorAll('button');
  const custom = row.querySelector('input');
  const subs = row.querySelector('textarea');
  picker.add(new Option('Выберите жанр',''));
  for (const name of [...library.keys()].sort((a,b)=>a.localeCompare(b,'ru'))) picker.add(new Option(name,name));
  picker.add(new Option('＋ Новый жанр','__new__'));
  const fresh = item.custom || (item.name && !library.has(item.name));
  picker.value = fresh ? '__new__' : item.name;
  custom.value = fresh ? item.name : '';
  subs.value = item.raw ?? item.subgenres.join(', ');
  const key = genreKey;
  const unique = values=>{
    const names=new Map();
    for(const s of values) if(key(s) && !names.has(key(s))) names.set(key(s),s.trim().replace(/\s+/g,' '));
    return [...names.values()];
  };
  const split = value=>unique(value.split(/[,;\r\n]/));
  const parts = ()=>split(subs.value);
  const suggestions=row.lastElementChild;
  const tokens=document.createElement('div');
  tokens.className='genre-suggestions chosen-subs';
  const controls=document.createElement('div');
  controls.className='ad-line sub-controls';
  controls.innerHTML='<input type="search" aria-label="Новый поджанр" placeholder="Найти или добавить поджанр"><button type="button">+ Добавить</button>';
  const [quick,add]=controls.children;
  const bulk=document.createElement('details');
  const summary=document.createElement('summary');
  summary.textContent='Вставить список';
  bulk.append(summary,subs.parentElement);
  row.append(tokens,controls,suggestions,bulk);
  quick.value=item.pending||'';
  row.read=()=>({name:custom.parentElement.hidden?picker.value:custom.value,subgenres:parts(),
    raw:subs.value,pending:quick.value,custom:picker.value==='__new__'});
  function change(list,keepQuery=false) {
    subs.value=unique(list).join(', ');
    if (!keepQuery) quick.value='';
    update();
    syncGenres();
    quick.focus();
  }
  function insert() {
    const known=[...(library.get(picker.value)||[])];
    const values=split(quick.value).map(s=>known.find(v=>key(v)===key(s))||s);
    change([...parts(),...values]);
  }
  add.onclick=insert;
  quick.onpaste=event=>{
    const text=event.clipboardData?.getData('text/plain');
    if (!text || !/[\r\n]/.test(text)) return;
    event.preventDefault();
    quick.setRangeText(text.replace(/[\r\n]+/g,', '),quick.selectionStart,quick.selectionEnd,'end');
    update();
    syncGenres();
  };
  quick.oninput=()=>{update();syncGenres()};
  quick.onkeydown=event=>{
    if(event.isComposing) return;
    if(['Enter',',',';'].includes(event.key)){event.preventDefault();insert()}
    if(event.key==='Escape'){quick.value='';update();syncGenres()}
  };
  function update() {
    custom.parentElement.hidden = picker.value!=='__new__';
    rename.disabled = !library.has(picker.value);
    tokens.replaceChildren();
    suggestions.replaceChildren();
    add.disabled=!key(quick.value);
    const chosen=parts();
    function choice(parent,text,callback) {
      const button=document.createElement('button');
      button.type='button';
      button.textContent=text;
      button.onclick=callback;
      parent.append(button);
    }
    for(const sub of chosen) choice(tokens,sub+' ×',()=>change(chosen.filter(name=>name!==sub),true));
    if (chosen.length>1) choice(tokens,'Снять все',()=>change([],true));
    const available=[...(library.get(picker.value)||[])].filter(sub=>
      !chosen.some(name=>key(name)===key(sub)) && key(sub).includes(key(quick.value)));
    for(const sub of available.sort((a,b)=>a.localeCompare(b,'ru'))) {
      choice(suggestions,'+ '+sub,()=>change([...chosen,sub]));
    }
    if(available.length>1) choice(suggestions,'Добавить все найденные',()=>change([...chosen,...available]));
  }
  let previous = picker.value;
  picker.onchange = () => {
    if (previous && previous!==picker.value && (parts().length || quick.value.trim())) {
      if (!picker.value || !confirm('Перенести поджанры в другой жанр? Чтобы выбрать жанр без них, сначала снимите поджанры.')) {
        picker.value=previous;
        return;
      }
    }
    previous=picker.value;
    update();
    syncGenres();
    if (!custom.parentElement.hidden) custom.focus();
  };
  rename.onclick = event=>renameGenre(event,picker.value);
  remove.onclick = () => {
    row.remove();
    if (!field('genre-rows').children.length) addGenreRow();
    syncGenres();
  };
  custom.onkeydown=event=>{
    if(event.key!=='Enter' || event.isComposing) return;
    event.preventDefault();
    if (key(custom.value)) quick.focus();
  };
  custom.oninput = () => syncGenres();
  subs.oninput = () => { update(); syncGenres(); };
  field('genre-rows').append(row);
  update();
  return picker;
}
function renderGenreRows(rows,initial=false) {
  field('genre-rows').replaceChildren();
  if (!rows.length) addGenreRow();
  else rows.forEach(addGenreRow);
  syncGenres(initial);
}
field('add-genre').onclick = () => { addGenreRow().focus(); syncGenres(); };
function genreName(value) {
  const name = value.trim().replace(/\s+/g,' ');
  if (!name || name.length>36 || /^(все|избранное|__new__)$|nsfw|18\s*\+/.test(genreKey(name))) {
    gamePage('card');
    throw Error('Укажите жанр до 36 символов. Названия «Все» и «Избранное» заняты. Для ограничения по возрасту используйте галочку 18+.');
  }
  return name;
}
function storeGenres(game,genres,adult) {
  game.genres = genres;
  game.adult = adult;
  // Старые клиенты определяют возрастной раздел по полю genre.
  game.genre = adult ? '18+' : genres[0]?.name || '';
}
function applyGenres(game,validate) {
  const library = genreLibrary();
  const genres = [];
  for (const [index,row] of genreRows().entries()) {
    if(validate && row.pending.trim()) {
      gamePage('card');
      const error=Error('Жанр №'+(index+1)+' — нажмите «+ Добавить» для «'+row.pending.trim()+'» или очистите поиск.');
      error.control=field('genre-rows').children[index].querySelector('input[type=search]');
      throw error;
    }
    if (!row.name.trim() && (!validate || (!row.subgenres.length && !row.custom))) continue;
    let text=row.name.trim().replace(/\s+/g,' ');
    if (validate) {
      try { text=genreName(text); }
      catch(error) {
        error.control=field('genre-rows').children[index].querySelector(row.custom?'input[maxlength]':'select');
        throw error;
      }
    }
    const name = [...library.keys()].find(key=>genreKey(key)===genreKey(text)) || text;
    let item = genres.find(g=>genreKey(g.name)===genreKey(name));
    if (!item) genres.push(item={name,subgenres:[]});
    for (const sub of row.subgenres) {
      const key = genreKey(sub);
      const known = [...(library.get(name)||[])].find(s=>genreKey(s)===key);
      if (!item.subgenres.some(s=>genreKey(s)===key)) item.subgenres.push(known || sub);
    }
  }
  const adult = field('game-adult').checked;
  if (validate && !adult && !genres.length) {
    gamePage('card');
    const error=Error('Выберите или добавьте жанр.');
    error.control=field('genre-rows').querySelector('select');
    throw error;
  }
  storeGenres(game,genres,adult);
}
function renameGenre(event,old) {
  event.preventDefault();
  const value = prompt('Новое название жанра «'+old+'» для всех игр',old);
  if (!value || value.trim()===old) return;
  try {
    const name = genreName(value);
    if ([...genreLibrary().keys()].some(key=>key!==old && genreKey(key)===genreKey(name))) throw Error('Такой жанр уже существует.');
    const count = games.filter(game=>gameGenres(game).some(g=>g.name===old)).length;
    if (confirm('Добавить в очередь переименование «'+old+'» в «'+name+'» для игр: '+count+'?')) publishQueue.rename(old,name);
  } catch (error) { notice(error.message); }
}
async function publishGenre(old,name) {
  const next = clonePortalData(games);
  if ([...genreLibrary().keys()].some(key=>key!==old && genreKey(key)===genreKey(name))) throw Error('Такой жанр уже существует.');
  for (const game of next) {
    const genres = gameGenres(game);
    if (!genres.some(g=>g.name===old)) continue;
    for (const genre of genres) if (genre.name===old) genre.name=name;
    storeGenres(game,genres,isRestrictedGame(game));
  }
  await commitChanges([{path:'catalog.json',mode:'100644',type:'blob',content:JSON.stringify(next,null,2)+'\n'}],'Переименовать жанр '+old);
  games = next;
}
function renderGamePicker() {
  const list = field('game-list');
  const normalize = value=>value.toLowerCase().replaceAll('ё','е');
  const terms = normalize(field('game-search').value.trim()).split(/\s+/);
  list.replaceChildren();
  const order=field('game-order').value;
  const filter=field('game-filter').value;
  const entries=games.map((game,index)=>({game,index}));
  if(order==='title') entries.sort((a,b)=>plainText(a.game.title).localeCompare(plainText(b.game.title),'ru'));
  if(order==='updated') entries.sort((a,b)=>(b.game.updatedOn||'').localeCompare(a.game.updatedOn||''));
  if(order==='versions') entries.sort((a,b)=>b.game.versions.length-a.game.versions.length);
  entries.forEach(({game,index})=>{
    if(filter==='pending' && !publishQueue.hasGame(game) ||
       filter==='new' && !game.isNew || filter==='adult' && !isRestrictedGame(game) ||
       filter==='vr' && !gameDevices(game).includes('vr') ||
       filter==='simple' && gameGenres(game).some(g=>g.subgenres.length) ||
       filter==='cover' && game.cover) return;
    const title = plainText(game.title);
    const search = normalize([title,game.folder,...gameDevices(game).map(k=>deviceNames[k]),...game.versions.map(v=>v.name),...gameGenres(game).flatMap(g=>[g.name,...g.subgenres])].join(' '));
    if (!terms.every(term=>search.includes(term))) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.gameId=game.id;
    button.classList.toggle('queued',publishQueue.hasGame(game));
    const thumb=document.createElement('img');
    thumb.alt='';
    thumb.loading='lazy';
    thumb.hidden=!game.cover;
    if (game.cover) thumb.src=game.cover;
    thumb.onerror=()=>{ thumb.hidden=true; };
    const label=document.createElement('span');
    label.textContent=title + (isRestrictedGame(game)?' · 18+':'');
    button.append(thumb,label);
    const meta=document.createElement('small');
    meta.textContent=[game.versions[defaultIndex(game)]?.name,'версий '+game.versions.length,gameDevices(game).includes('vr')?'VR-шлем':'',displayDate(game.updatedOn||'')].filter(Boolean).join(' · ');
    label.append(meta);
    button.title = title;
    button.setAttribute('aria-pressed',String(selectedGame===String(index)));
    button.onclick = ()=>{
      if (selectedGame!==String(index)) {
        field('game').value = index;
        field('game').dispatchEvent(new Event('change',{bubbles:true}));
      }
      if (selectedGame===String(index)) {
        if (matchMedia('(max-width:960px)').matches) field('game-browser').open=false;
        field('game').closest('.game-work').scrollIntoView({block:'start'});
        field('game').focus({preventScroll:true});
      }
    };
    list.append(button);
  });
  field('clear-search').hidden=!field('game-search').value && filter==='all' && order==='catalog';
  field('game-count').textContent='Показано игр — '+list.children.length+' из '+games.length;
  if (!list.children.length) list.textContent = games.length ? 'Ничего не найдено. Измените запрос.' : 'Добавьте первую игру.';
}
field('game-order').onchange=field('game-filter').onchange=renderGamePicker;
field('game-search').oninput = renderGamePicker;
field('clear-search').onclick=()=>{
  field('game-search').value='';
  field('game-filter').value='all';
  field('game-order').value='catalog';
  renderGamePicker();
  field('game-search').focus();
};
field('game-search').onkeydown = event=>{
  if (event.key==='Enter') {
    event.preventDefault();
    field('game-list').querySelector('button')?.click();
  }
};
function localMinute(date=new Date()) {
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function today() { return localMinute().slice(0,10); }
function displayDate(value) { return value.slice(0,10).split('-').reverse().join('.'); }
field('today-game').onclick = ()=>{
  field('updatedOn').value = today();
  field('updatedOn').dispatchEvent(new Event('input',{bubbles:true}));
};
function applyDates(game) {
  game.createdOn = field('createdOn').value;
  const updated = field('updatedOn');
  game.updatedOn = !updated.dataset.manual && (field('html').files.length || field('folder').files.length)
    ? today() : updated.value;
}
field('updatedOn').addEventListener('input',()=>field('updatedOn').dataset.manual='1');
function loadGame() {
  for(const row of field('editor').querySelectorAll('.format-field')) row.classList.remove('editing');
  versionEdits.clear();
  selectedGame = field('game').value;
  renderGamePicker();
  field('restore-game').hidden = selectedGame==='new';
  gameNotice(current());
  field('undo-card').hidden=!current();
  field('add-build').hidden = !current();
  delete field('updatedOn').dataset.manual;
  for (const key of ['createdOn','updatedOn']) field(key).defaultValue = field(key).value = current()?.[key] || today();
  const devices = gameDevices(current());
  for (const input of deviceInputs) input.defaultChecked = input.checked = devices.includes(input.value);
  const game = current();
  for (const key of ['title','description']) {
    field(key).defaultValue = field(key).value = game?.[key] || '';
  }
  field('game-adult').defaultChecked = field('game-adult').checked = !!game && isRestrictedGame(game);
  renderGenreRows(gameGenres(game),true);
  for (const id of ['title','description','gameMessage']) field(id).refreshFormat?.();

  field('cover').value = '';
  showCover();
  field('isNew').defaultChecked = field('isNew').checked = game?.isNew ?? false;
  options('version',game?.versions || [],'name','＋ Добавить версию');
  field('version').value = defaultIndex(game);
  loadVersion();
  refreshPrimary(defaultIndex(game));
}
function hasEdits(ids) {
  return ids.some(id => {
    const input = field(id);
    if (id==='primary') return input.value!==defaultIndex(games[selectedGame]);
    if (input.type === 'file') return input.files.length > 0;
    if (input.type === 'checkbox') return input.checked !== input.defaultChecked;
    return input.value !== input.defaultValue;
  });
}
function changeSelection(event) {
  publishQueue.switchSelection(event.target.id);
}
field('undo-card').onclick=()=>{
  if (!current() || !confirm('Вернуть карточку, версии и файлы к последнему сохранению?')) return;
  publishQueue.forgetGame(current());
  loadGame();
  gamePage('card');
  schedulePreview();
};
field('game').onchange = changeSelection;
field('version').onchange = changeSelection;
field('logout').onclick = () => location.reload();

async function verifyAccess(value) {
  if (!value.startsWith('github_pat_')) throw Error('Укажите fine-grained токен GitHub.');
  const response = await fetch(endpoint, {
    headers:{Authorization:'Bearer '+value}, cache:'no-store', redirect:'error'
  });
  if (!response.ok) throw Error('GitHub отклонил запрос ('+response.status+'). Проверьте токен.');
  const repo = await response.json();
  if (!repo.permissions?.admin || !repo.permissions.push) throw Error(accessHint);
  // Запись объекта без коммита и обновления ветки проверяет права самого токена.
  await api('/git/blobs',{content:'\n',encoding:'utf-8'});
}
field('login').onsubmit = async event => {
  event.preventDefault();
  const button = field('login').querySelector('button[type=submit]');
  if (button.disabled) return;
  button.disabled = true;
  field('access').textContent = 'Проверяем права на GitHub…';
  token = field('token').value.trim();
  try {
    const user = field('user').value.trim().toLowerCase();
    if (user && user!=='jo1338') throw Error('Проверьте логин владельца репозитория или оставьте поле пустым.');
    await verifyAccess(token);
    head = (await api('/git/ref/heads/main')).object.sha;
    games = await readJSON('catalog.json');
    await setupContent();
    field('controls').hidden = field('preview-tools').hidden = false;
    options('game',games,'title','＋ Добавить игру');
    loadGame();
    field('token').value = '';
    field('login').hidden = true;
    field('workspace').hidden = false;
    field('showGames').click();
    notice('');
    document.querySelector('main').inert = true;
    try {
      await restoreGameDraft();
      await publishQueue.start();
    } finally { document.querySelector('main').inert = false; }
    field('tasks').hidden = false;
    loadTasks();
  } catch (error) {
    token = '';
    field('login').hidden = false;
    field('workspace').hidden = true;
    field('access').textContent = error.message;
  } finally { button.disabled = false; }
};
const uploadedBlobs = new WeakMap();
async function upload(file, path, resource=false) {
  if (!resource && (!file.size || file.size > 20*1024*1024)) throw Error('Выберите непустой файл до 20 МБ.');
  const entry = {path,mode:'100644',type:'blob'};
  if (uploadedBlobs.has(file)) return {...entry,sha:uploadedBlobs.get(file)};
  const content = await new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(Error('Ошибка чтения файла.'));
    reader.readAsDataURL(file);
  });
  const blob = await api('/git/blobs',{content,encoding:'base64'});
  uploadedBlobs.set(file,blob.sha);
  return {...entry,sha:blob.sha};
}

function showGameSource() {
  const linked = field('by-link').checked;
  field('link-source').hidden = !linked;
  field('file-source').hidden = linked;
  field('link-url').required = linked;
  showVRSource();
}
field('by-link').onchange = showGameSource;

async function gameLink() {
  let url = field('link-url').value.trim();
  if (/^<iframe\b/i.test(url)) {
    const template = document.createElement('template');
    template.innerHTML = url;
    url = template.content.firstElementChild?.getAttribute('src')?.trim() || '';
  }
  if (url.startsWith('//')) url = 'https:' + url;
  if (!/^https?:\/\//i.test(url) || !safeLink(url)) {
    gamePage('files');
    field('link-url').focus();
    throw Error('Введите ссылку http:// или https:// либо iframe с таким адресом.');
  }
  const parsed = new URL(url);
  const build = /^\/html\/(\d+)\//.exec(parsed.pathname);
  if (build && ['html-classic.itch.zone','html.itch.zone'].includes(parsed.hostname)) {
    parsed.href = 'https://itch.io/embed-upload/'+build[1];
  }
  const newWindow = field('link-window').checked;
  const link = {site:field('link-site').value.trim(),url:parsed.href,newWindow};
  if (!newWindow && /^[a-z0-9-]+\.itch\.io$/i.test(parsed.hostname)) {
    const page = 'https://'+parsed.hostname+parsed.pathname;
    notice('Ищем браузерную сборку на itch.io…');
    const response = await fetch('https://twyoyabozqfkqbwzfjzx.supabase.co/functions/v1/itch-player',{
      method:'POST',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{'Content-Type':'application/json','X-Admin-Token':token},
      body:JSON.stringify({page})
    });
    const {upload} = await response.json();
    if (!response.ok || !/^\d+$/.test(upload)) {
      gamePage('files');
      if (response.status===403) throw Error('Не удалось подтвердить права администратора.');
      throw Error('Не удалось найти плеер itch.io. Вставьте iframe игры или включите открытие в новом окне.');
    }
    return {...link,page,url:'https://itch.io/embed-upload/'+upload};
  }
  if (!newWindow && /(^|\.)itch\.io$/.test(parsed.hostname) && !/^https:\/\/itch\.io\/embed-upload\/\d+\/?(?:[?#]|$)/.test(parsed.href)) {
    gamePage('files');
    field('link-url').focus();
    throw Error('Для плеера нужен адрес itch.io/embed-upload/ или iframe браузерной сборки. Страницу автора можно открыть в новом окне.');
  }
  const old = current()?.versions[selectedVersion]?.link;
  if (old?.url===link.url && old.page) link.page = old.page;
  return link;
}
field('link-url').addEventListener('input',()=>{
  if (/https?:\/\/(?:[a-z0-9-]+\.itch\.io|itch\.io\/embed-upload|html(?:-classic)?\.itch\.zone\/html)\//i.test(field('link-url').value)) {
    field('link-window').checked = false;
  }
});

function buildGamePage(title,{site,url}) {
  const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const values = {
    __TITLE__:escape(title),
    __BUTTON__:site ? 'Играть на '+escape(site) : 'Играть',
    __URL__:JSON.stringify(url).replaceAll('<','\\u003c')
  };
  return gameTemplate.replace(/__TITLE__|__BUTTON__|__URL__/g,key=>values[key]);
}

function clearFiles() {
  field('html').value = '';
  field('folder').value = '';
  field('entry').replaceChildren();
  field('vr-entry').replaceChildren();
  showVRSource();
  field('entry-label').hidden = true;
  field('file-info').textContent = selectedVersion === 'new'
    ? 'Выберите HTML или папку.' : 'Оставьте оба поля пустыми, чтобы сохранить текущие файлы.';
}
function gameFiles() {
  const single = field('html').files[0];
  if (single) {
    if (single.size > 100*1024*1024) throw Error('Файл больше 100 МБ: '+single.name);
    if (!/\.html?$/i.test(single.name) || !single.size) throw Error('Нужен непустой HTML-файл.');
    return [{file:single,path:single.name}];
  }
  const files = [];
  for (const file of field('folder').files) {
    const parts = (draftPaths.get(file) || file.webkitRelativePath).split('/').slice(1);
    if (!parts.length || parts.some(part=>!part || part==='.' || part==='..' || part.includes('\\'))) {
      throw Error('Некорректный путь файла: '+file.name);
    }
    if (parts.some(part=>/^(\.git|\.github|\.env(?:\..*)?|\.DS_Store|Thumbs\.db)$/i.test(part))) continue;
    if (file.size > 100*1024*1024) throw Error('Файл больше 100 МБ: '+file.name);
    files.push({file,path:parts.join('/')});
  }
  if (field('folder').files.length && !files.some(isPage)) throw Error('В папке нет непустого HTML-файла.');
  return files;
}
function isPage(item) {
  return item.file.size > 0 && /\.html?$/i.test(item.path);
}
function chooseFiles(event) {
  const folder = event.target.id === 'folder';
  if (event.target.files.length) field(folder ? 'html' : 'folder').value = '';
  const entry = field('entry');
  const headset=field('vr-entry');
  headset.replaceChildren(new Option('Как на экране',''));
  entry.replaceChildren();
  field('entry-label').hidden = true;
  try {
    const files = gameFiles();
    if (!files.length) return clearFiles();
    if (!current()) {
      const source = folder ? files[0].file.webkitRelativePath.split('/')[0] : files[0].file.name.replace(/\.html?$/i,'');
      if (!field('title').value.trim()) field('title').value = source.replaceAll('_',' ').slice(0,80);
      field('title').refreshFormat();
      if (!field('name').value.trim()) field('name').value = 'v1';
      refreshPrimary();
    }
    const pages = files.filter(isPage);
    const preferred = pages.find(item=>/^index\.html?$/i.test(item.path)) ||
      pages.find(item=>/\/index\.html?$/i.test(item.path)) || pages[0];
    for (const item of pages) entry.add(new Option(item.path,item.path));
    const old=current()?.versions[selectedVersion]?.vrFile;
    for (const item of pages) {
      const encoded=item.path.split('/').map(encodeURIComponent).join('/');
      headset.add(new Option(item.path,item.path,false,old?.split('/').slice(3).join('/')===encoded));
    }
    entry.value = preferred.path;
    field('entry-label').hidden = !field('folder').files.length;
    const size = files.reduce((sum,item)=>sum+item.file.size,0);
    field('file-info').textContent = 'К публикации: '+files.length+' файл(ов), '+(size/1048576).toFixed(2)+' МБ.';
  } catch (error) { field('file-info').textContent = error.message; }
  finally { showVRSource(); }
}
field('reset-files').onclick = clearFiles;
field('html').onchange = chooseFiles;
field('folder').onchange = chooseFiles;

function folderName(text) {
  return text.normalize('NFC').replace(/[^\p{L}\p{N}._-]+/gu,'_').replace(/^[._-]+|[._-]+$/g,'').slice(0,80);
}
async function prepareGameFiles(files) {
  const selected = files.filter(({path})=>!/\.(map|[cm]?ts|tsx|jsx|py|bak|orig|pem|key|p12|pfx)$/i.test(path) && !/(^|\/)(?:node_modules|\.svn|\.hg|\.idea|\.vscode)\//i.test(path));
  if (!selected.length) throw Error('В папке нет файлов для публикации.');
  const archive = selected.find(({path})=>/\.(zip|rar|7z|tar|tgz)$/i.test(path));
  if (archive) throw Error('Уберите архив из публичной папки игры — '+archive.path);
  const worker = new Worker('js/admin/game-worker.js?v=166');
  try {
    for (const [index,item] of selected.entries()) {
      if (!/\.(html?|[cm]?js)$/i.test(item.path)) continue;
      notice('Обработка кода — '+item.path);
      item.file = await new Promise((resolve,reject)=>{
        const fail = reason=>reject(Error('Публикация остановлена — '+item.path+' — '+reason));
        worker.onerror = event=>fail(event.message || 'Ошибка запуска обработчика');
        worker.onmessage = ({data})=>data.output ? resolve(data.output) : fail(data.error);
        worker.postMessage({...item,index});
      });
    }
    return selected;
  } finally {
    worker.terminate();
  }
}
async function uploadGame(tree,version,game,all) {
  const vr=game.devices.includes('vr');
  if (field('by-link').checked) {
    const url=field('vr-url').value.trim();
    if (vr && url && !headsetAddress({link:{},vrUrl:url})) {
      gamePage('files');
      field('vr-url').focus();
      throw Error('Для VR укажите прямую ссылку https:// без логина и пароля.');
    }
    if (vr && url) version.vrUrl=url;
    else delete version.vrUrl;
    delete version.vrFile;
  }
  if (version.link && field('by-link').checked && game.title===current()?.title &&
      !hasEdits(['link-site','link-url','link-window'])) return;
  const link = field('by-link').checked ? await gameLink() : null;
  const selected = link ? [] : gameFiles();
  if (!link && !selected.length) {
    if (version.link) {
      gamePage('files');
      throw Error('Выберите файлы для замены ссылки или включите «Игра по ссылке».');
    }
    if (!version.file) { gamePage('files'); throw Error('Для новой версии выберите HTML или папку с игрой.'); }
    return;
  }
  const files = link ? [] : await prepareGameFiles(selected);
  if (!game.folder) {
    const slug = folderName(plainText(game.title)) || 'game';
    game.folder = slug;
    for (let n=2;all.some(other=>other!==game && other.folder?.toLowerCase()===game.folder.toLowerCase());n++) game.folder = slug+'_'+n;
  }
  const directory = version.file ? decodeURIComponent(version.file.split('/')[2]) : folderName(version.name);
  if (!directory) throw Error('Добавьте в имя версии буквы или цифры.');
  const base = 'games/'+game.folder+'/'+directory;
  const address = base.split('/').map(encodeURIComponent).join('/')+'/';
  if (game.versions.some(other=>other!==version && other.file?.toLowerCase().startsWith(address.toLowerCase()))) {
    throw Error('Такая папка уже занята. Измените название версии.');
  }
  if (link) {
    version.link = link;
    version.file = address+'index.html';
    tree.push({path:base+'/index.html',mode:'100644',type:'blob',content:buildGamePage(plainText(game.title),link)});
    return;
  }
  delete version.link;
  delete version.vrUrl;
  delete version.vrFile;
  if (field('html').files.length) {
    version.file = address+'index.html';
    tree.push(await upload(files[0].file,base+'/index.html',true));
    return;
  }
  const entry = field('entry').value;
  if (!files.some(item=>item.path===entry && isPage(item))) throw Error('Выберите стартовую страницу.');
  const vrEntry=field('vr-entry').value;
  if (vr && vrEntry && vrEntry!==entry) {
    if (!files.some(item=>item.path===vrEntry && isPage(item))) throw Error('Выберите стартовую страницу для шлема.');
    version.vrFile=address+vrEntry.split('/').map(encodeURIComponent).join('/');
  }
  const cover = files.find(item=>/^cover\.(png|jpe?g|webp)$/i.test(item.path));
  if (!game.cover && cover) game.cover = address+encodeURIComponent(cover.path);
  version.file = address+entry.split('/').map(encodeURIComponent).join('/');
  for (const [index,item] of files.entries()) {
    notice('Загрузка '+(index+1)+' из '+files.length+' — '+item.path);
    tree.push(await upload(item.file,base+'/'+item.path,true));
  }
}
function applyGameAlert(game,version,isNewGame) {
  if (field('notifyGame').checked) {
    if (game.alert && (isRestrictedGame(game) || game.alert.adult)) {
      (game.alertHistory ||= []).unshift({...game.alert,adult:true});
    }
    const message = isNewGame ? 'Новая игра! '+game.title :
      'Обновление игры! '+game.title+(version.name ? ' — '+version.name : '');
    game.alert = newAlert(field('gameMessage').value.trim() || message);
    if (field('game-notice-time').value) game.alert.at = new Date(field('game-notice-time').value).toISOString();
    game.alert.versionFile = version.file;
    if (isRestrictedGame(game)) game.alert.adult = true;
  } else if (field('removeAlert').checked) delete game.alert;
}
async function publish(job) {
  const next = clonePortalData(games);
  const game = next[field('game').value] || {id:newPortalId(),versions:[]};
  const isNewGame = !next.includes(game);
  if (isNewGame) saveGameDraft();
  if (game.alert && (field('notifyGame').checked || field('removeAlert').checked)) {
    const row = [...field('alerts').children].find(r=>r.dataset.game===game.id && !r.dataset.history);
    if (!row || row.querySelector('textarea').value.trim()!==game.alert.text || row.querySelector('[type=datetime-local]').value!==localMinute(new Date(game.alert.at))) {
      throw Error('Сначала опубликуйте изменения во «Входящих» или отключите отправку и удаление сообщения об игре.');
    }
  }
  if (!selectedDevices().length) {
    gamePage('card');
    throw Error('Выберите хотя бы одно устройство для игры.');
  }
  if (isNewGame) next.push(game);
  game.devices = selectedDevices();
  game.isNew = field('isNew').checked;
  for (const key of ['title','description']) {
    game[key] = field(key).value.trim();
    if (!game[key]) { gamePage('card'); throw Error('Заполните название и описание.'); }
  }
  applyDates(game);
  if (job && !field('updatedOn').dataset.manual && [...job.versions.values()].some(v=>v.html || v.folder)) game.updatedOn=today();
  if (!game.createdOn || !game.updatedOn || game.updatedOn<game.createdOn) {
    gamePage('card');
    throw Error('Проверьте даты игры. Изменение не может быть раньше создания.');
  }
  applyGenres(game,true);
  if (game.alert && (isRestrictedGame(game) || isRestrictedGame(current() || {}))) game.alert.adult = true;
  const version = game.versions[field('version').value] || {};
  if (!game.versions.includes(version)) game.versions.push(version);
  applyVersionText(game,version,true);
  const cover = field('cover').files[0];
  const tree = [];
  const moved = new Map();
  const uploadVersion = async target=>{
    const oldFile = target.file;
    await uploadGame(tree,target,game,next);
    if (oldFile && oldFile!==target.file) moved.set(oldFile,target.file);
  };
  if (job) await publishQueue.uploadOthers(job,game,uploadVersion);
  await uploadVersion(version);
  if (game.devices.includes('vr')) {
    const invalid=game.versions.find(v=>!headsetAddress(v));
    if (invalid) {
      gamePage('files');
      throw Error('Для VR в версии «'+invalid.name+'» нужна страница игры или ссылка https://.');
    }
  }
  for (const message of [game.alert,...(game.alertHistory || [])]) {
    if (message && moved.has(message.versionFile)) message.versionFile = moved.get(message.versionFile);
  }
  if (cover) {
    const ext = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[cover.type];
    if (!ext) throw Error('Нужна картинка PNG, JPEG или WebP.');
    game.cover = 'covers/' + newPortalId() + '.' + ext;
    tree.push(await upload(cover,game.cover));
  }
  const announced = applyDefault(game,version);
  applyGameAlert(game,announced,isNewGame);
  tree.push({path:'catalog.json',mode:'100644',type:'blob',content:JSON.stringify(next,null,2)+'\n'});
  await commitChanges(tree,'Обновить игру и версии',isNewGame);
  if (isNewGame) clearGameDraft();
  if (cover) uploadedImages.set(game.cover,cover);
  games = next;
  // Обновление карточки не должно стирать несохранённый текст во входящих.
  for (const row of field('alerts').children) {
    if (row.dataset.game!==game.id) continue;
    if (moved.has(row.original.versionFile)) row.original.versionFile = moved.get(row.original.versionFile);
    const audience = row.querySelector('input[type=checkbox]');
    audience.disabled = isRestrictedGame(game);
    if (audience.disabled) audience.checked = true;
    row.querySelector('legend').textContent = 'Игра • '+plainText(game.title)+(row.dataset.history?' · Архив':'');
  }
  refreshList('alerts',field('alerts-pick').selectedIndex);
  if (field('notifyGame').checked || field('removeAlert').checked) {
    const box = field('alerts');
    const row = [...box.children].find(r=>r.dataset.game===game.id && !r.dataset.history);
    if (row && game.alertHistory?.some(item=>item.id===row.original.id)) {
      row.replaceWith(alertRow({...row.original,adult:true},game,true));
    } else row?.remove();
    if (game.alert) box.prepend(alertRow(game.alert,game));
    refreshList('alerts',0);
    if (!field('area').querySelector('option[value=alerts]').text.startsWith('✎')) markSections('alerts');
  }
  dailyOptions(field('daily').value);
  options('game',games,'title','＋ Добавить игру');
  field('game').value = games.indexOf(game);
  loadGame();
  field('version').value = game.versions.indexOf(version);
  loadVersion();
}
// Enter в полях карточки не должен запускать публикацию всей игры.
field('editor').addEventListener('keydown',event=>{
  if (event.key==='Enter' && !event.isComposing && event.target.matches('input:not([type=file])')) {
    event.preventDefault();
  }
});
async function commitChanges(tree,message,adding=false) {
  // Не перезаписываем изменения, опубликованные из другой вкладки.
  const latest = (await api('/git/ref/heads/main')).object.sha;
  if (latest!==head) {
    const catalogOnly = tree.length===1 && tree[0].path==='catalog.json';
    const unchanged = (adding || catalogOnly) && JSON.stringify(JSON.parse(await readText('catalog.json',latest)))===JSON.stringify(games)
      && JSON.stringify(JSON.parse(await readText('content.json',latest)))===JSON.stringify(content);
    if (!unchanged) {
      throw Error(adding ? 'Каталог изменился. Проверьте статус черновика, обновите страницу и войдите снова. Проверьте восстановленную игру перед публикацией.' : 'Сайт обновился. Проверьте изменения перед повторной публикацией.');
    }
  }
  const base = await api('/git/commits/' + latest);
  const entries = tree.map(item=>({...item,path:siteRoot+item.path}));
  const snapshot = await api('/git/trees',{base_tree:base.tree.sha,tree:entries});
  const commit = await api('/git/commits',{message,tree:snapshot.sha,parents:[latest]});
  await api('/git/refs/heads/main',{sha:commit.sha,force:false},'PATCH');
  head = commit.sha;
}
async function readText(path,ref=head) {
  let file = await api('/contents/' + siteRoot + path + '?ref=' + ref);
  if (file.encoding==='none') file = await api('/git/blobs/'+file.sha);
  const bytes = Uint8Array.from(atob(file.content), ch => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
async function readJSON(path) {
  return JSON.parse(await readText(path));
}
async function updateMetadata(tree,site) {
  const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;');
  const title = escape(site.title), description = escape(site.description);
  const source = await readText('index.html');
  const html = source
    .replace(/<title>.*?<\/title>/, () => '<title>'+title+'</title>')
    .replace(/(<meta property="og:title" content=")[^"]*"/, (_,prefix) => prefix+title+'"')
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g,
      (_,prefix) => prefix+description+'"');
  if (html!==source) tree.push({path:'index.html',mode:'100644',type:'blob',content:html});
}
const labels = {
  categories:'Категории', support:'Техподдержка', joke:'Анекдот дня',
  counter:'Счётчик', top10:'Топ игр', favorites:'Избранное',
  horoscope:'Гороскоп', weather:'Погода', poll:'Опрос'
};
const locations = {
  banner3:'Перед каталогом',button4:'Перед анекдотом', 'banner-small3':'Перед гороскопом',
  leaderboard1:'Шапка', leaderboard2:'Подвал', skyscraper:'Слева · длинный',
  button1:'Слева · кнопка 1',button2:'Слева · кнопка 2',button3:'Слева · кнопка 3',
  banner1:'Над игрой дня', banner2:'Под играми', rectangle2:'Под новостями',
  rectangle1:'Справа · сверху', rectangle3:'Под топом игр', rectangle4:'Под опросом',
  'banner-small1':'Справа · малый 1','banner-small2':'Справа · малый 2',popup:'Всплывающее окно'
};
function control(parent, caption, value, tag='input') {
  const label = document.createElement('label');
  label.textContent = caption;
  const input = document.createElement(tag);
  input.value = value;
  label.append(input);
  parent.append(label);
  return input;
}
function article(item) {
  const row = document.createElement('fieldset');
  row.dataset.id = item.id || newPortalId();
  const title = control(row,'Заголовок',item.title || '');
  title.maxLength = 140;
  title.className = 'story-title';
  previewText(title);
  const date = control(row,'Дата публикации','');
  date.type = 'date';
  date.className = 'story-date';
  date.required = true;
  date.value = item.date.split('.').reverse().map(x=>x.padStart(2,'0')).join('-');
  const text = control(row,'Новость',item.text,'textarea');
  text.rows = 5;
  text.required = true;
  previewText(text);
  imagePicker(row,item.image || '','Без картинки');
  const alt = control(row,'Описание картинки',item.alt || '');
  alt.className = 'story-alt';
  rowActions(row);
  return row;
}
async function readArticles(tree,pendingImages) {
  const articles = [];
  const ids = new Set();
  for (const row of field('news').children) {
    if (!row.dataset.id || ids.has(row.dataset.id)) row.dataset.id = newPortalId();
    ids.add(row.dataset.id);
    const item = {
      id:row.dataset.id, title:row.querySelector('.story-title').value.trim(),
      date:displayDate(row.querySelector('.story-date').value), text:row.querySelector('textarea').value.trim(),
      alt:row.querySelector('.story-alt').value.trim()
    };
    if (!item.date || !item.text) throw Error('Заполните дату и текст новости.');
    item.image = await imagePath(row,'news',tree,pendingImages);
    articles.push(item);
  }
  return articles;
}
field('addNews').onclick = () => field('news').prepend(article({date:new Date().toLocaleDateString('ru-RU'),text:''}));
function galleryRow(item={}) {
  const row = document.createElement('fieldset');
  const title = control(row,'Название',item.title || '');
  title.required = true;
  title.maxLength = 120;
  const type = control(row,'Раздел','','select');
  type.add(new Option('Фото','photo'));
  type.add(new Option('Скриншоты','screen'));
  type.add(new Option('Видео','video'));
  type.value = item.kind || 'photo';
  imagePicker(row,item.src || '','Выберите файл',true);
  row.onchange = event=>{
    if (!event.target.matches('input[type=file],.media-file')) return;
    const file = row.querySelector('[type=file]').files[0];
    const path = row.querySelector('.media-file').value;
    if (file ? file.type==='video/mp4' : /\.mp4$/i.test(path)) type.value = 'video';
    else if (type.value==='video') type.value = 'photo';
  };
  rowActions(row);
  return row;
}
field('addGallery').onclick = ()=>field('gallery').prepend(galleryRow());
field('addMusic').onclick = ()=>field('music').prepend(musicRow());
async function readGallery(tree,pending) {
  const items = [];
  for (const row of field('gallery').children) {
    const title = row.querySelector('input').value.trim();
    const kind = row.querySelector('select').value;
    const src = await imagePath(row,'gallery',tree,pending);
    const video = pending.get(src)?.type==='video/mp4' || /\.mp4$/i.test(src);
    if (!title || !src || video!==(kind==='video')) {
      if (pending.preview) continue;
      refreshList('gallery',items.length);
      throw Error('Проверьте название, раздел и файл материала №'+(items.length+1)+'.');
    }
    items.push({title,kind,src});
  }
  return items;
}
const tabs = {showGames:'editor',showContent:'content',showAds:'ad-editor'};
for (const [button,form] of Object.entries(tabs)) {
  field(button).onclick = () => {
    field('page-title').textContent=field(button).textContent;
    for (const [id,target] of Object.entries(tabs)) {
      field(target).hidden = target!==form;
      field(id).setAttribute('aria-pressed',String(id===button));
    }
    for (const id of Object.values(sections)) field(id).setAttribute('aria-pressed','false');
    if (button==='showContent' && sections[field('area').value]) {
      field('area').value = previousArea;
      showArea();
    }
    schedulePreview();
  };
}
let previousArea = 'SITE';
let content;
let images;
const uploadedImages = new Map();
const sections = {alerts:'showInbox',news:'showNews',gallery:'showGallery',music:'showMusic'};
for (const [section,id] of Object.entries(sections)) field(id).onclick = () => openSection(section);
function openSection(section) {
  if (!sections[field('area').value]) previousArea = field('area').value;
  field('editor').hidden = field('ad-editor').hidden = true;
  field('content').hidden = false;
  field('area').value = section;
  showArea();
  schedulePreview();
};
const slotPicker = field('slot');
const adSizes = {leaderboard:'728 × 90',skyscraper:'120 × 600',button:'120 × 90',
  banner:'468 × 60','banner-small':'234 × 60',rectangle:'300 × 250',popup:'300 × 250'};
const adPlaces = new Map();
function adSize(slot) { return adSizes[slot.replace(/\d+$/,'')]; }
for (const [id,title] of Object.entries(locations)) {
  const option = new Option(title,id);
  slotPicker.add(option);
  const button = document.createElement('button');
  button.type = 'button';
  button.append(title,document.createElement('small'));
  button.onclick = () => { selectSlot(id); schedulePreview(); };
  field('ad-places').append(button);
  adPlaces.set(id,{button,option});
}
function adSnapshot(row) {
  return JSON.stringify([row.fixed,...[...row.querySelectorAll('input,textarea,select')].map(input=>{
    if (input.type==='checkbox') return input.checked;
    if (input.type==='file') return input.files.length;
    return input.value;
  })]);
}
function updateAdOverview() {
  let visible = 0;
  const changed = [];
  for (const [slot,{button,option}] of adPlaces) {
    const row = field('ad-'+slot);
    const enabled = row.querySelector('input').checked;
    const count = row.querySelectorAll('.creative').length;
    const dirty = row.saved!==adSnapshot(row);
    const selected = slot===slotPicker.value;
    if (dirty) changed.push(locations[slot]);
    if (enabled) visible++;
    const mode = !enabled ? 'Выключено' : count===1 ? 'Включено' :
      row.querySelector('.rotate').checked ? 'Чередование' : 'Закреплён № '+(row.fixed+1);
    button.setAttribute('aria-pressed',String(selected));
    button.classList.toggle('off',!enabled);
    button.lastChild.textContent = (dirty?'✎ ':'')+mode+' · '+count+' шт.';
    option.text = (dirty?'✎ ':'')+locations[slot]+(enabled?'':' · выкл.');
    if (selected) {
      field('slot-title').textContent = locations[slot];
      field('slot-size').textContent = adSize(slot)+' px';
      field('slot-info').textContent = mode+' · Вариант '+(row.active+1)+' из '+count;
      field('undo-slot').disabled = !dirty;
      field('show-slot').disabled = !enabled;
    }
  }
  field('ad-summary').textContent = 'Включено '+visible+' из '+adPlaces.size;
  field('ad-changes').textContent = changed.length ? 'Не опубликовано — '+changed.join(', ') : 'Нет изменений';

}
function selectSlot(slot) {
  slotPicker.value = slot;
  for (const row of field('ads').children) {
    row.hidden = row.id!=='ad-'+slot;
    if (row.hidden) row.querySelectorAll('video').forEach(video=>video.pause());
  }
  updateAdOverview();
}
slotPicker.onchange = () => selectSlot(slotPicker.value);
field('ads').addEventListener('input',updateAdOverview);
field('ads').addEventListener('change',updateAdOverview);
field('undo-slot').onclick = () => {
  if (!confirm('Вернуть опубликованные настройки блока «'+locations[slotPicker.value]+'»?')) return;
  renderAds(slotPicker.value);
};
field('show-slot').onclick = () => {
  if (screenBox.hidden) field('preview-toggle').click();
  previewSlot = slotPicker.value;
  schedulePreview();
};
function releaseMedia(node) {
  for (const media of node.querySelectorAll('img,video,audio')) {
    if(media.tagName==='AUDIO')media.pause();
    if (media.src.startsWith('blob:')) URL.revokeObjectURL(media.src);
  }
}
function renderAds(only) {
  if (!only) {
    releaseMedia(field('ads'));
    field('ads').replaceChildren();
  }
  for (const slot of only ? [only] : Object.keys(locations)) {
    const ad = content.ads[slot] || {enabled:true,variants:[{img:"",url:""}]};
    const row = document.createElement('section');
    row.id = 'ad-'+slot;
    if (only) {
      const previous = field(row.id);
      releaseMedia(previous);
      previous.replaceWith(row);
    } else field('ads').append(row);
    const enabled = control(row,'Показывать на сайте','');
    enabled.type = 'checkbox';
    enabled.checked = ad.enabled;
    const rotate = control(row,'Чередовать при загрузке и каждые 20–45 секунд','');
    rotate.type = 'checkbox';
    rotate.className = 'rotate';
    rotate.checked = !!ad.rotate;
    for (const toggle of [enabled,rotate]) toggle.parentNode.prepend(toggle);
    const bar = document.createElement('div');
    bar.className = 'ad-line';
    const list = document.createElement('div');
    row.append(bar,list);
    const boxes = list.children;
    let active = ad.fixed || 0;
    let fixed = active;
    function button(parent,text,action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.onclick = action;
      parent.append(b);
      return b;
    }
    function draw() {
      rotate.parentNode.hidden = boxes.length<2;
      bar.replaceChildren();
      [...boxes].forEach((box,i)=>{
        box.hidden = i!==active;
        if (box.hidden) box.querySelector('video')?.pause();
        const pinned = !rotate.checked && fixed===i;
        const tab = button(bar,(pinned?'★ ':'')+'№ '+(i+1),()=>{ active=i; draw(); });
        tab.setAttribute('aria-pressed',String(i===active));
        box.querySelector('.pin').hidden = pinned || boxes.length<2;
        box.querySelector('.remove').hidden = boxes.length<2;
      });
      button(bar,'+ Вариант',()=>{
        append({});
        active = boxes.length-1;
        rotate.checked = true;
        draw();
      });
      row.fixed = fixed;
      row.active = active;
      if (row.saved) updateAdOverview();
    }
    rotate.onchange = () => { if (!rotate.checked) fixed=active; draw(); };
    function append(item) {
      const box = document.createElement('div');
      box.className = 'creative';
      list.append(box);
      const type = control(box,'Тип рекламы','','select');
      type.add(new Option('Картинка или видео','media'));
      type.add(new Option('HTML-виджет','html'));
      type.value = item.html ? 'html' : 'media';
      const code = control(box,'Код виджета',item.html || '','textarea');
      code.rows = 5;
      const media = document.createElement('div');
      box.append(media);
      imagePicker(media,item.img || '','Шуточная заглушка',true);
      const info = document.createElement('small');
      info.className = 'media-info';
      media.append(info);
      function dimensions(event) {
        const node = event.target;
        const width = node.naturalWidth || node.videoWidth;
        const height = node.naturalHeight || node.videoHeight;
        if (!width || !height) return;
        const [w,h] = adSize(slot).split(' × ').map(Number);
        const mismatch = Math.abs(width*h/(height*w)-1) > 0.04;
        info.classList.toggle('warning',mismatch);
        info.textContent = 'Файл: '+width+' × '+height+' px'+(mismatch ? ' · Пропорции отличаются от блока. Проверьте на странице.' : '');
      }
      media.addEventListener('change',()=>{ info.textContent = ''; });
      media.addEventListener('load',dimensions,true);
      media.addEventListener('loadedmetadata',dimensions,true);
      media.addEventListener('error',()=>{ info.textContent='Не удалось показать файл.'; },true);
      const url = control(media,'Ссылка по клику',item.url || '');
      url.placeholder = 'https://… или оставьте пустым';
      url.type = 'url';
      url.pattern = 'https?://.+';
      url.title = 'Ссылка должна начинаться с https:// или http://';
      type.onchange = () => {
        code.parentNode.hidden = code.disabled = type.value!=='html';
        media.hidden = url.disabled = !code.disabled;
        code.required = !code.disabled;
        code.oninput = () => code.setCustomValidity(code.value.trim() ? '' : 'Введите HTML виджета.');
        code.oninput();
      };
      type.onchange();
      button(box,'★ Закрепить',()=>{
        fixed = active;
        rotate.checked = false;
        draw();
      }).className = 'pin';
      button(box,'Дублировать',()=>{
        const image = media.querySelector('select');
        const file = media.querySelector('input[type=file]');
        const copy = append({img:image.value,url:url.value,html:code.value});
        const copyType = copy.querySelector('select');
        copyType.value = type.value;
        copyType.onchange();
        if (file.files.length) {
          const upload = copy.querySelector('input[type=file]');
          upload.files = file.files;
          upload.onchange();
        }
        active = boxes.length-1;
        draw();
      });
      button(box,'Удалить вариант',()=>{
        if (!confirm('Удалить этот вариант из блока?')) return;
        releaseMedia(box);
        box.remove();
        if (fixed>active) fixed--;
        fixed = Math.min(fixed,boxes.length-1);
        active = Math.min(active,boxes.length-1);
        if (boxes.length===1) rotate.checked=false;
        draw();
      }).className = 'remove danger';
      box.reveal = () => {
        field('showAds').click();
        selectSlot(slot);
        active = [...boxes].indexOf(box);
        draw();
      };
      return box;
    }
    (ad.variants || [ad]).forEach(append);
    row.restoreVariants = state=>{
      releaseMedia(list);
      list.replaceChildren();
      state.variants.forEach(item=>{
        const box = append(item);
        const type = box.querySelector('select');
        type.value = item.type;
        type.onchange();
        restoreQueueFile(box.querySelector('input[type=file]'),item.file);
      });
      enabled.checked = state.enabled;
      rotate.checked = state.rotate;
      fixed = state.fixed;
      active = state.active;
      draw();
    };
    draw();
    row.saved = adSnapshot(row);
  }
  selectSlot(slotPicker.value);
}
field('ad-editor').addEventListener('invalid',event=>{
  const box = event.target.closest('.creative');
  if (event.target!==field('ad-editor').querySelector(':invalid')) return;
  box?.reveal();
},true);
function dailyOptions(value) {
  field('daily').replaceChildren(new Option('🎲 Случайная каждый день',''),...games.filter(g=>!isRestrictedGame(g)).map(g=>new Option(plainText(g.title),g.id)));
  field('daily').value = games.some(g=>g.id===value && !isRestrictedGame(g)) ? value : '';
}
async function setupContent() {
  content = await readJSON('content.json');
  dailyOptions(content.daily);
  const listing = await siteListing();
  images = listing.tree.filter(item => item.type==='blob' && !item.path.startsWith('versions/') && /\.(png|jpe?g|webp|gif|mp4)$/i.test(item.path))
    .map(item => item.path.split('/').map(encodeURIComponent).join('/'));
  for(const key of ['weather','ticker','support']) field(key).value = content[key];
  for(const key of ['jokes','horoscopes']) field(key).value = content[key].join('\n');
  field('question').value = content.poll.title;
  field('pollButton').value = content.poll.button;
  field('thanks').value = content.poll.thanks;
  field('answers').value = content.poll.options.join('\n');
  fillDesign(content.design || {});
  field('links').replaceChildren(...(content.design?.menu || MENU).map(linkRow));
  renderInbox();
  for (const id of ['ticker','weather','support','jokes','horoscopes','question','answers','thanks','title','description','caption','gameMessage']) previewText(field(id));
  field('news').replaceChildren(...content.news.map(article));
  field('gallery').replaceChildren(...(content.gallery || []).map(galleryRow));
  field('music').replaceChildren(...(content.music || []).map(musicRow));
  field('headings').replaceChildren();
  for(const [id,label] of Object.entries(labels)) {
    const input = control(field('headings'),label,content.headings[id]);
    input.id='heading-'+id;
    previewText(input);
  }
  renderAds();
  setupSections();
}
function lines(id) {
  return field(id).value.split('\n').map(line => line.trim()).filter(Boolean);
}
async function readAds(next,tree,pendingImages,preview) {
  for(const slot of Object.keys(locations)) {
    const row = field('ad-' + slot);
    const variants = [];
    const fixed = preview ? row.active : row.fixed;
    for (const box of row.querySelectorAll('.creative')) {
      const code = box.querySelector('textarea');
      if (!code.disabled) {
        if (!code.value.trim() && !preview) throw Error('Нет HTML для блока «'+locations[slot]+'».');
        variants.push({html:code.value});
      } else {
        const img = await imagePath(box,'ads',tree,pendingImages);
        variants.push({img,url:box.querySelector('[type=url]').value,video:/\.mp4$/i.test(img) || pendingImages.get(img)?.type==='video/mp4'});
      }
    }
    next.ads[slot] = {enabled:row.querySelector('[type=checkbox]').checked,rotate:row.querySelector('.rotate').checked,fixed,variants};
  }
}
async function saveAds() {
  const next = clonePortalData(content);
  const tree = [], pending = new Map();
  await readAds(next,tree,pending,false);
  tree.push({path:'content.json',mode:'100644',type:'blob',content:JSON.stringify(next,null,2)+'\n'});
  await commitChanges(tree,'Обновить рекламу');
  content = next;
  for (const [path,file] of pending) {
    images.push(path);
    uploadedImages.set(path,file);
  }
  renderAds();
}

async function saveContent(preview=false) {
  const next = clonePortalData(content);
  const area = field('area').value;
  let inboxGames;
  const tree = [], pendingImages = new Map();
  if (preview) pendingImages.preview = true;
  switch (area) {
    case 'sidebar':
      for (const key of ['weather','support']) next[key] = field(key).value.trim();
      for (const key of ['jokes','horoscopes']) {
        next[key] = lines(key);
        if (!next[key].length) throw Error('Заполните анекдоты и гороскопы.');
      }
      break;
    case 'ticker': next.ticker = field('ticker').value.trim(); break;
    case 'daily': next.daily = field('daily').value; break;
    case 'poll':
      next.poll = {...content.poll,title:field('question').value.trim(),button:field('pollButton').value,thanks:field('thanks').value,options:lines('answers')};
      if (!next.poll.title || next.poll.options.length<2) throw Error('Нужны вопрос и минимум два ответа.');
      if (next.poll.title!==content.poll.title || JSON.stringify(next.poll.options)!==JSON.stringify(content.poll.options)) next.poll.id = newPortalId();
      break;
    case 'alerts':
      inboxGames = clonePortalData(games);
      for (const game of inboxGames) {
        delete game.alert;
        delete game.alertHistory;
      }
      next.alerts = [];
      for (const row of field('alerts').children) {
        const text = row.querySelector('textarea').value.trim();
        const game = inboxGames.find(g=>g.id===row.dataset.game);
        const adult = row.querySelector('input[type=checkbox]').checked || !!(game && isRestrictedGame(game));
        const unchanged = row.original.id && row.original.text===text &&
          (!!row.original.adult===adult || (game && isRestrictedGame(game)));
        const message = unchanged ? {...row.original} : newAlert(text);
        const stamp = row.querySelector('[type=datetime-local]');
        if (!stamp.value) throw Error('Укажите дату и время сообщения.');
        message.at = row.original.at && stamp.value===stamp.defaultValue ? row.original.at : new Date(stamp.value).toISOString();
        if (!adult) delete message.adult;
        if (adult) message.adult = true;
        if (game) {
          message.versionFile = row.original.versionFile;
          if (row.dataset.history) (game.alertHistory ||= []).push(message);
          else game.alert = message;
        } else next.alerts.push(message);
      }
      if (preview) next.previewGames = inboxGames;
      else if (JSON.stringify(inboxGames)!==JSON.stringify(games)) {
        tree.push({path:'catalog.json',mode:'100644',type:'blob',content:JSON.stringify(inboxGames,null,2)+'\n'});
      }
      break;
    case 'headings':
      for (const id of Object.keys(labels)) next.headings[id] = field('heading-'+id).value.trim();
      break;
    case 'gallery': next.gallery = await readGallery(tree,pendingImages); break;
    case 'music': next.music = await readMusic(tree,preview); break;
    case 'news': next.news = await readArticles(tree,pendingImages); break;
    default:
      next.design ||= {};
      next.design[area] = collectSection(area);
      if (area==='SITE' && !preview) await updateMetadata(tree,next.design.SITE);
  }
  if (preview) return next;
  tree.push({path:'content.json',mode:'100644',type:'blob',content:JSON.stringify(next,null,2)+'\n'});
  await commitChanges(tree,'Обновить раздел «'+field('area').selectedOptions[0].dataset.title+'»');
  content = next;
  for (const [path,file] of pendingImages) {
    images.push(path);
    uploadedImages.set(path,file);
  }
  if (sections[area]) {
    const index = field(area+'-pick').selectedIndex;
    releaseMedia(field(area));
    if (area==='alerts') {
      games = inboxGames;
      renderInbox();
      const alert = current()?.alert;
      field('removeAlertLabel').hidden = !alert;
      field('lastAlert').textContent = alert ? 'Предыдущее сообщение: '+alert.text : '';
    } else field(area).replaceChildren(...content[area].map(sectionRows[area]));
    refreshList(area,index);
  }
  markSections(area);
}


function imagePicker(row,currentPath,emptyLabel,ad=false) {
  const select = control(row,ad?'Файл из GitHub':'Картинка из GitHub','','select');
  select.className = 'media-file';
  select.add(new Option(emptyLabel,''));
  for (const path of new Set([...images,currentPath])) if (path && (ad || !/\.mp4$/i.test(path))) select.add(new Option(path,path));
  select.value = currentPath;
  let preview = document.createElement('img');
  preview.alt = 'Предпросмотр';
  row.append(preview);
  const file = control(row,ad?'Загрузить с компьютера':'Или новый файл','');
  file.type = 'file';
  file.accept = 'image/png,image/jpeg,image/webp,image/gif';
  if (ad) file.accept += ',video/mp4';
  function refresh() {
    const video = ad && (file.files[0] ? file.files[0].type==='video/mp4' : /\.mp4$/i.test(select.value));
    if (preview.src.startsWith('blob:')) URL.revokeObjectURL(preview.src);
    const node = document.createElement(video?'video':'img');
    if (video) node.controls = node.muted = true;
    node.alt = 'Предпросмотр';
    preview.replaceWith(node);
    preview = node;
    preview.hidden = !select.value && !file.files.length;
    const local = file.files[0] || uploadedImages.get(select.value);
    if (!preview.hidden) preview.src = local ? URL.createObjectURL(local) : select.value;
  }
  select.onchange = () => { file.value = ''; select.querySelector('[data-local]')?.remove(); refresh(); };
  file.onchange = () => {
    select.querySelector('[data-local]')?.remove();
    if (file.files.length) {
      const option = new Option(file.files[0].name,'',false,true);
      option.dataset.local = 'true';
      select.add(option);
    }
    refresh();
  };
  refresh();
}
async function imagePath(row,directory,tree,pendingImages) {
  const file = row.querySelector('[type=file]').files[0];
  let img = row.querySelector('select.media-file').value;
  if (pendingImages.preview && (file || uploadedImages.has(img))) {
    const local = file || uploadedImages.get(img);
    const url = previewURL(local);
    pendingImages.set(url,local);
    return url;
  }
  if(file) {
    const ext = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif','video/mp4':directory==='ads'||directory==='gallery'?'mp4':null}[file.type];
    if (!ext) throw Error('Проверьте формат файла.');
    img = directory+'/'+newPortalId()+'.'+ext;
    tree.push(await upload(file,img));
    pendingImages.set(img,file);
  }
  return img;
}
const designFields = {
  SITE: ['texts',{
    title:'Заголовок вкладки', description:'Описание для поиска и ссылок',
    windowTitle:'Синяя строка окна', logo1:'Логотип слева',logo2:'Логотип справа',
    slogan:'Слоган',welcomeTitle:'Заголовок приветствия',welcomeText:'Описание на главной',
    announcement:'Объявление над меню',gameOfDay:'Игра дня',gamesTitle:'Заголовок каталога',
    newsTitle:'Заголовок новостей',search:'Подсказка поиска',play:'Кнопка запуска',
    random:'Случайная игра',popupTitle:'Заголовок всплывающей рекламы',footerText:'Подвал',
    newGames:'Только новые',reset:'Сбросить фильтры',again:'Повторный запуск',
    reload:'Перезапуск',full:'Полный экран',newWindow:'Игра в окне',
    turbo:'Ускоритель ПК',jokeNext:'Ещё анекдот',horoNext:'Другой прогноз',
    bookmark:'Закладки',share:'Поделиться',start:'Стартовая страница',
    scrollTop:'Наверх',clearFavs:'Очистить избранное'
  }],
  SHOW: ['blocks',{
    menu:'Меню',ticker:'Бегущая строка',totalGames:'Число игр',loadbar:'Загрузка',topbar:'Верхняя полоска',clock:'Часы',date:'Дата',online:'На странице',
    snow:'Сезонные эффекты',trail:'След курсора',gotd:'Игра дня',search:'Поиск',sort:'Сортировка',
    tabs:'Вкладки жанров',news:'Новости',...labels,popup:'Всплывающее окно',ads:'Реклама'
  }],
  BUTTONS: ['buttons',{
    start:'Сделать стартовой',bookmark:'Закладки',share:'Поделиться',randomSearch:'Мне повезёт',
    onlyNew:'Только новые',view:'Сетка и список',resetFilters:'Сброс фильтров',
    cardNewWindow:'Открыть в окне',playerFav:'Избранное в плеере',playerReload:'Перезапуск',
    playerFullscreen:'На весь экран',playerNewWindow:'Новое окно из плеера',
    jokeNext:'Ещё анекдот',horoNext:'Другой прогноз',clearFavs:'Очистить избранное',
    scrollTop:'Наверх'
  }],
  COLORS: ['colors',{
    sky:'Звёздный фон',marquee:'Бегущая строка',blink:'Мигание',welcome:'Приветствие',
    blue1:'Градиент сверху',blue2:'Градиент снизу',menu1:'Меню сверху',menu2:'Меню снизу',
    dark:'Подвал',red:'Подчёркивание',link:'Ссылки'
  }],
  SETTINGS: ['settings',{
    width:'Ширина сайта, пикс.',perPage:'Игр на странице',top10Count:'Размер топа',favMax:'Избранных сбоку',
    defaultSort:'Сортировка',defaultView:'Вид каталога',snowCount:'Число снежинок',
    snowDefaultOn:'Автовыбор сезона',trailDefaultOn:'След курсора по умолчанию',
    trailEveryMs:'Интервал звёздочек, мс',tickerSpeed:'Скорость строки',popupDelaySec:'Реклама через, сек. (0 — выкл.)',
    fakeAds:'Шуточные заглушки',newsOpen:'Разворачивать новости'
  }]
};
const limits = {
  width:[1000,1600],perPage:[1,100],top10Count:[1,50],favMax:[1,100],snowCount:[1,100],
  trailEveryMs:[20,500],tickerSpeed:[1,25],popupDelaySec:[0,600]
};
const choices = {
  defaultView:{list:'Список',grid:'Сетка'},
  defaultSort:{new:'Новые',updated:'По обновлению',old:'Старые',az:'По алфавиту',pop:'По запускам',
    devices:'Больше устройств',rate:'По оценке',recent:'Недавние сверху',favorites:'Избранное сверху'}
};
function previewText(input) {
  if (input.refreshFormat) return;
  const label = input.closest('label');
  const group = document.createElement('div');
  group.className = 'format-field';
  label.before(group);
  const tools = document.createElement('div');
  tools.className = 'format-tools';
  tools.setAttribute('role','group');
  tools.setAttribute('aria-label','Оформление текста');
  const preview = document.createElement('div');
  preview.className = 'preview';
  const status = document.createElement('small');
  status.setAttribute('role','status');
  group.append(label,tools,status,preview);
  const length=document.createElement('span');
  if(input.maxLength>0) {
    length.className='length';
    length.setAttribute('aria-hidden','true');
    label.prepend(length);
  }
  const update = input.refreshFormat = () => {
    if(input.maxLength>0) {
      length.textContent=input.value.length+' / '+input.maxLength;
      length.classList.toggle('full',input.value.length>=input.maxLength);
    }
    status.textContent = '';
    preview.hidden = !input.value;
    if (['jokes','horoscopes','answers'].includes(input.id)) {
      preview.replaceChildren(...input.value.split('\n').map(line=>formatted(document.createElement('div'),line)));
    } else formatted(preview,input.value);
  };
  function apply(format) {
    let from = input.selectionStart, to = input.selectionEnd;
    const value = input.value;
    const selected = value.slice(from,to);
    let replacement, offset = 0, length;
    if (!format) {
      if (from===to) { from = 0; to = value.length; }
      // После нажатия кнопки выделен сам текст, без окружающих маркеров.
      while (from>0 && to<value.length) {
        const outer = textFormats.find(({open,close})=>
          value.endsWith(open,from) && value.startsWith(close,to));
        if (!outer) break;
        from -= outer.open.length;
        to += outer.close.length;
      }
      replacement = plainText(value.slice(from,to));
    } else {
      const {open,close} = format;
      if (value.slice(0,from).endsWith(open) && value.slice(to).startsWith(close)) {
        from -= open.length;
        to += close.length;
        replacement = selected;
      } else if (selected.startsWith(open) && selected.endsWith(close) && selected.length>=open.length+close.length) {
        replacement = selected.slice(open.length,-close.length);
      } else {
        const wrap = part => open+part+close;
        replacement = ['jokes','horoscopes','answers'].includes(input.id) && selected.includes('\n')
          ? selected.split('\n').map(line=>line ? wrap(line) : '').join('\n') : wrap(selected);
        offset = open.length;
        length = replacement.length-open.length-close.length;
      }
    }
    input.focus({preventScroll:true});
    if (input.maxLength>=0 && value.length-(to-from)+replacement.length>input.maxLength) {
      status.textContent = 'Не хватает места для оформления. Лимит символов: '+input.maxLength;
      return;
    }
    input.setRangeText(replacement,from,to,'select');
    input.setSelectionRange(from+offset,from+offset+(length ?? replacement.length));
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function addTools() {
    if (tools.children.length) return;
    for (const format of [...textFormats,null]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.title = format?.title || 'Убрать оформление выделения или всего поля';
      button.setAttribute('aria-label',button.title);
      button.textContent = format?.label || 'Очистить стиль';
      button.className = 'tool-'+(format?.style || format?.tag || 'clear');
      button.onmousedown = e => e.preventDefault();
      button.onclick = () => apply(format);
      tools.append(button);
    }
  }
  input.addEventListener('focus',()=>{ group.classList.add('editing'); addTools(); update(); });
  input.addEventListener('keydown',event=>{
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const tag = {KeyB:'b',KeyI:'i',KeyU:'u'}[event.code];
    if (!tag) return;
    event.preventDefault();
    apply(textFormats.find(item=>item.tag===tag));
  });
  if (input.id==='description' || input.closest('#news,#alerts')) {
    addTools();
  }
  input.addEventListener('input',update);
  update();
}
function fillDesign(design) {
  const defaults = {SITE,SHOW,BUTTONS,SETTINGS,COLORS};
  for (const [section,[container,items]] of Object.entries(designFields)) {
    let parent = field(container);
    parent.replaceChildren();
    if (section === 'SITE') field('captions').replaceChildren();
    for (const [key,caption] of Object.entries(items)) {
      const value = design[section]?.[key] ?? defaults[section][key];
      const multiline = ['description','welcomeText','footerText','announcement'].includes(key);
      if (section === 'SITE' && key === 'newGames') parent = field('captions');
      const input = control(parent,caption,value,choices[key] ? 'select' : multiline ? 'textarea' : 'input');
      input.id = section+'-'+key;
      if (typeof value === 'boolean') {
        input.type = 'checkbox';
        input.checked = value;
      } else if (section === 'COLORS') {
        input.type = 'color';
        input.value = value;
      } else if (choices[key]) {
        for (const [id,name] of Object.entries(choices[key])) input.add(new Option(name,id));
        input.value = value;
      } else if (limits[key]) {
        input.type = 'number';
        [input.min,input.max] = limits[key];
        input.required = true;
      } else {
        input.maxLength = multiline ? 1200 : 150;
        input.required = !['announcement','slogan','welcomeText','welcomeTitle','description','footerText','logo1','logo2','search','windowTitle'].includes(key);
        if (!['title','description','search'].includes(key)) previewText(input);
      }
    }
  }
}
function rowActions(row) {
  function button(text,action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.onclick = action;
    row.append(button);
  }
  button('↑ Выше',()=>{ if (row.previousElementSibling) row.previousElementSibling.before(row); });
  button('↓ Ниже',()=>{ if (row.nextElementSibling) row.nextElementSibling.after(row); });
  button('Удалить',()=>{ if (confirm('Удалить эту запись?')) { releaseMedia(row); row.remove(); } });
}
function linkRow(item) {
  const row = document.createElement('fieldset');
  const name = control(row,'Название',item.text);
  name.required = true;
  previewText(name);
  control(row,'Ссылка',item.action === 'random' ? '@random' : item.href).required = true;
  rowActions(row);
  return row;
}
function renderInbox() {
  const messages = (content.alerts || []).map(item=>({item}));
  for (const game of games) {
    if (game.alert) messages.push({game,item:game.alert});
    for (const item of game.alertHistory || []) messages.push({game,item,history:true});
  }
  messages.sort((a,b)=>Date.parse(b.item.at)-Date.parse(a.item.at));
  field('alerts').replaceChildren(...messages.map(({item,game,history})=>alertRow(item,game,history)));
}
function alertRow(item,game,history=false) {
  const row = document.createElement('fieldset');
  if (history) row.dataset.history = '1';
  if (game) row.dataset.game = game.id;
  const legend = document.createElement('legend');
  legend.textContent = game ? 'Игра • '+plainText(game.title) : 'Общее объявление';
  row.append(legend);
  const input = control(row,'Сообщение',item.text,'textarea');
  input.rows = 4;
  input.required = true;
  input.maxLength = 300;
  previewText(input);
  const stamp = control(row,'Дата и время (местное время)','');
  stamp.type = 'datetime-local';
  stamp.required = true;
  stamp.defaultValue = stamp.value = localMinute(item.at ? new Date(item.at) : new Date());
  if (history) legend.textContent += ' · Архив';
  const label = document.createElement('label');
  const onlyAdult = document.createElement('input');
  onlyAdult.type = 'checkbox';
  onlyAdult.disabled = !!(game && isRestrictedGame(game));
  onlyAdult.checked = onlyAdult.disabled || !!item.adult;
  label.append(onlyAdult,' Только для пользователей с режимом 18+');
  row.append(label);
  row.original = item;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Удалить сообщение';
  button.onclick = () => { if (confirm('Удалить сообщение?')) row.remove(); };
  row.append(button);
  return row;
}
function newAlert(text) {
  if (!text.trim()) throw Error('Заполните текст уведомления.');
  return {id:newPortalId(),at:new Date().toISOString(),text:text.trim()};
}
function collectSection(section) {
  if (section!=='menu') {
    const values = {...content.design?.[section]};
    for (const key of Object.keys(designFields[section][1])) {
      const input = field(section+'-'+key);
      if (!input.validity.valid || (input.required && !input.value.trim())) {
        if (section==='SITE') { field('text-pick').value = input.id; showText(); }
        throw Error('Проверьте поле «'+designFields[section][1][key]+'».');
      }
      values[key] = input.type==='checkbox' ? input.checked : input.type==='number' ? input.valueAsNumber : input.value.trim();
    }
    return values;
  }
  return [...field('links').children].map(row => {
    const [name,url] = row.querySelectorAll('input');
    const text = name.value.trim(), href = url.value.trim();
    if (!text || !safeLink(href)) { refreshList('links',[...row.parentNode.children].indexOf(row)); throw Error('Проверьте адрес пункта меню «'+text+'».'); }
    if (href === '@random') return {text,href:'#',action:'random'};
    if (href === '#' || href === '#games') return {text,href,go:'all'};
    return {text,href};
  });

}
field('resetStyle').onclick = () => {
  const section = field('area').value;
  if (!confirm('Вернуть стандартные значения только этого раздела?')) return;
  const defaults = {SITE,SHOW,BUTTONS,SETTINGS,COLORS}[section];
  for (const key of Object.keys(designFields[section][1])) {
    const input = field(section+'-'+key);
    if (input.type==='checkbox') input.checked = defaults[key];
    else input.value = defaults[key];
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }
};
field('addLink').onclick = () => field('links').append(linkRow({text:'',href:''}));
field('addAlert').onclick = () => field('alerts').prepend(alertRow({text:''}));
field('removeAlert').onchange = () => { if (field('removeAlert').checked) field('notifyGame').checked = false; };
field('notifyGame').onchange = () => { if (field('notifyGame').checked) field('removeAlert').checked = false; };
function gameNotice(game) {
  field('notifyGame').checked = false;
  field('removeAlert').checked = false;
  field('removeAlertLabel').hidden = !game?.alert;
  field('lastAlert').textContent = game?.alert ? 'Предыдущее сообщение: '+game.alert.text : '';
  field('game-notice-time').value = '';
  field('gameMessage').defaultValue = field('gameMessage').value = '';
  field('notifyGame').defaultChecked = false;
  field('removeAlert').defaultChecked = false;
}

const screenBox = field('screen');
const previewFiles = new Map();
let previewSlot, draft, previewTimer, generation = 0, scrollPosition = 0;
function previewURL(file) {
  if (!previewFiles.has(file)) previewFiles.set(file,URL.createObjectURL(file));
  return previewFiles.get(file);
}
function applyVersionText(game,version,publishing=false) {
  const changes=new Map(versionEdits);
  changes.set(selectedVersion,{name:field('name').value,caption:field('caption').value});
  const renamed=[];
  for (const [id,edit] of changes) {
    const target=id==='new'?version:game.versions[id];
    const name=edit.name.trim();
    if (publishing && !name) {
      gamePage('files');
      throw Error('Заполните название версии «'+(target.name || 'Новая версия')+'».');
    }
    if (name!==target.name) renamed.push({target,name:name || '…'});
    if (id==='new' || edit.caption!==(target.caption || '')) target.caption=edit.caption.trim();
  }
  if (renamed.length===1) renameVersion(game,renamed[0].target,renamed[0].name,publishing);
  else for (const {target,name} of renamed) target.name=name;
  const names=new Set();
  for (const item of game.versions) {
    if (publishing && names.has(item.name)) {
      gamePage('files');
      throw Error('Повторяется название версии «'+item.name+'». Укажите разные названия.');
    }
    names.add(item.name);
  }
}
function renameVersion(game,version,name,publishing=false) {
  const other = game.versions.find(v=>v!==version && v.name===name);
  if (publishing && (!name || (other && !version.name))) {
    gamePage('files');
    throw Error('Укажите уникальное название версии.');
  }
  if (other && version.name) {
    if (publishing && !confirm('Название «'+name+'» занято. Обменять названия «'+version.name+'» и «'+name+'»? Файлы останутся на месте.')) {
      gamePage('files');
      throw Error('Обмен названиями отменён. Изменения не опубликованы.');
    }
    other.name = version.name;
  }
  version.name = name;
}
function previewCatalog() {
  const catalog = clonePortalData(games);
  const game = catalog[selectedGame] || {id:'draft',versions:[]};
  if (!catalog.includes(game)) catalog.push(game);
  for (const key of ['title','description']) game[key] = field(key).value.trim() || '…';
  applyDates(game);
  applyGenres(game,false);
  game.devices = selectedDevices();
  game.isNew = field('isNew').checked;
  const localCover = field('cover').files[0] || uploadedImages.get(game.cover);
  if (localCover) game.cover = previewURL(localCover);
  const version = game.versions[selectedVersion] || {file:'about:blank'};
  if (!game.versions.includes(version)) game.versions.push(version);
  applyVersionText(game,version);
  const announced = applyDefault(game,version);
  if (!current() || selectedVersion==='new' || hasEdits(['name','caption','html','folder','primary','title','description','genre-data','game-adult',...deviceIds,'cover','isNew','gameMessage','notifyGame','removeAlert'])) {
    applyGameAlert(game,announced,!current());
  }
  return catalog;
}
function schedulePreview() {
  clearTimeout(previewTimer);
  const id = ++generation;
  if (screenBox.hidden) return;
  field('preview-status').textContent = 'Обновление…';
  previewTimer = setTimeout(async () => {
    try {
      const snapshot = field('content').hidden ? clonePortalData(content) : await saveContent(true);
      if (!field('ad-editor').hidden) {
        const pending = new Map();
        pending.preview = true;
        await readAds(snapshot,[],pending,true);
      }
      if (id!==generation) return;
      draft = {type:'io-preview',content:snapshot,catalog:field('editor').hidden ? clonePortalData(games) : previewCatalog()};
      // Пока Pages собирает сайт, используем уже загруженные файлы из этой сессии.
      const local = path => uploadedImages.has(path) ? previewURL(uploadedImages.get(path)) : path;
      if (snapshot.previewGames) {
        draft.catalog = snapshot.previewGames;
        delete snapshot.previewGames;
      }
      for (const game of draft.catalog) game.cover = local(game.cover);
      for (const story of snapshot.news) story.image = local(story.image);
      for (const item of snapshot.gallery || []) item.src = local(item.src);
      for (const item of snapshot.music || []) if(uploadedMusic.has(item.src))item.src=previewURL(uploadedMusic.get(item.src));
      snapshot.previewGallery = !field('content').hidden && field('area').value==='gallery';
      for (const group of Object.values(snapshot.ads)) {
        for (const ad of group.variants || [group]) ad.img = local(ad.img);
      }
      snapshot.previewInbox = (!field('content').hidden && field('area').value==='alerts') ||
        (!field('editor').hidden && !field('message').hidden);
      const frame = document.createElement('iframe');
      frame.title = 'Предпросмотр сайта';
      frame.src = snapshot.previewGallery ? 'gallery.html?preview' : 'index.html?preview';
      try { scrollPosition = screenBox.firstChild?.contentWindow.scrollY || 0; } catch {}
      screenBox.replaceChildren(frame);
    } catch (error) { if (id===generation) field('preview-status').textContent = error.message; }
  },400);
}
window.addEventListener('message',event=>{
  if (event.origin!==location.origin || event.source!==screenBox.firstChild?.contentWindow) return;
  if (event.data==='io-ready') event.source.postMessage(draft,location.origin);
  if (event.data==='io-rendered') {
    if (!field('ad-editor').hidden && (previewSlot || slotPicker.value==='popup')) {
      previewSlot = slotPicker.value;
      event.source.postMessage({type:'io-show-ad',slot:previewSlot},location.origin);
      previewSlot = null;
    } else event.source.scrollTo(0,scrollPosition);
    field('preview-status').textContent = field('editor').hidden ? 'Черновик текущей вкладки' : 'Черновик · новые игры запускаются после публикации';
  }
});
field('preview-toggle').onclick = () => {
  screenBox.hidden = !screenBox.hidden;
  field('preview-toggle').setAttribute('aria-expanded',String(!screenBox.hidden));
  field('preview-toggle').textContent = screenBox.hidden ? 'Показать сайт' : 'Скрыть сайт';
  if (screenBox.hidden) {
    screenBox.replaceChildren();
    field('preview-status').textContent = '';
    for (const url of previewFiles.values()) URL.revokeObjectURL(url);
    previewFiles.clear();
    draft = null;
  }
  schedulePreview();
};
field('mobile-preview').onchange = () => screenBox.classList.toggle('mobile',field('mobile-preview').checked);
for (const id of ['content','editor','ad-editor']) {
  const form = field(id);
  form.addEventListener('input',schedulePreview);
  form.addEventListener('change',schedulePreview);
  form.addEventListener('click',e=>{ if (e.target.closest('button[type=button]')) schedulePreview(); });
}

function gamePage(id) {
  for (const button of field('game-nav').children) {
    const active = button.dataset.page===id;
    button.setAttribute('aria-pressed',String(active));
    field(button.dataset.page).hidden = !active;
  }
  field('next-files').hidden = id!=='card';
}
for (const button of field('game-nav').children) button.onclick = () => gamePage(button.dataset.page);
field('vr-files').onclick = field('go-files').onclick = field('next-files').onclick = ()=>{
  gamePage('files');
  field('version').focus();
};
field('add-build').onclick = ()=>{
  gamePage('files');
  field('new-version').click();
  if (selectedVersion==='new') {
    field('primary').value='new';
    field('primary').dispatchEvent(new Event('change',{bubbles:true}));
  }
};
gamePage('card');
for (const id of ['game','version']) {
  field('new-'+id).onclick = () => {
    const input = field(id);
    if (input.value!=='new') {
      input.value = 'new';
      input.dispatchEvent(new Event('change',{bubbles:true}));
    }
    if (input.value==='new') field(id==='game'?'title':'name').focus();
  };
}
field('new-vr').onclick=()=>{
  field('new-game').click();
  if (selectedGame!=='new') return;
  gamePage('card');
  if (!field('device-vr').checked) {
    const fresh=!field('title').value && !field('description').value && !field('name').value;
    if (fresh) field('device-pc').checked=false;
    field('device-vr').click();
  }
  field('title').focus();
};
let coverUrl;
function showCover() {
  if (coverUrl) URL.revokeObjectURL(coverUrl);
  const file = field('cover').files[0] || uploadedImages.get(current()?.cover);
  coverUrl = file && URL.createObjectURL(file);
  const src = coverUrl || current()?.cover;
  const image = field('game-cover');
  image.hidden = !src;
  if (src) image.src = src;
  else image.removeAttribute('src');
}
field('cover').onchange = showCover;

const sectionRows = {news:article,gallery:galleryRow,music:musicRow};
const lists = ['links','news','alerts','gallery','music'];
function refreshList(id,index) {
  const rows = [...field(id).children];
  const picker = field(id+'-pick');
  const selected = Math.max(0,Math.min(index,rows.length-1));
  picker.replaceChildren(...rows.map((row,i)=>{
    const prefix = id==='alerts' && row.querySelector('input[type=checkbox]').checked ? '🔞 ' : '';
    const title = prefix+(row.dataset.game ? '🎮 ' : '')+plainText(row.querySelector('input,textarea').value.trim()).slice(0,65);
    const date = displayDate(row.querySelector('.story-date,[type=datetime-local]')?.value || '');
    row.hidden = i!==selected;
    if(id==='music' && row.hidden)row.querySelector('audio').pause();
    return new Option((i+1)+'. '+([date,title].filter(Boolean).join(' · ') || 'Новая запись'),i);
  }));
  if (!rows.length) picker.add(new Option('Записей пока нет',''));
  if (id==='alerts') field('empty-alerts').hidden = !!rows.length;
  if (id==='music'){
    const names=new Set(['Модем','Шансон',...rows.map(row=>row.querySelector('.station').value.trim()).filter(Boolean)]);
    field('music-sections').replaceChildren(...[...names].map(n=>new Option(n,n)));
  }
  picker.disabled = !rows.length;
  picker.selectedIndex = selected;
}
function showText() {
  for (const id of ['texts','captions']) {
    for (const label of field(id).children) label.hidden = label.querySelector('input,textarea').id!==field('text-pick').value;
  }
}
function showArea() {
  const id = field('area').value;
  const separate = sections[id];
  field('area-label').hidden = !!separate;
  if (!field('content').hidden) {
    field('page-title').textContent=field(separate || 'showContent').textContent;
    for (const button of field('controls').querySelectorAll('button[id^=show]')) {
      button.setAttribute('aria-pressed',String(button.id===(separate || 'showContent')));
    }
  }
  for (const group of field('content').querySelectorAll('[data-section]')) {
    group.disabled = group.hidden = group.dataset.section!==id;
  }
  field('resetStyle').hidden = !Object.prototype.hasOwnProperty.call(designFields,id);
  field('format-help').hidden = !['news','ticker','SITE','sidebar','headings','alerts','menu','poll'].includes(id);

}
function setupSections() {
  const groups = field('content').querySelectorAll('[data-section]');
  field('area').replaceChildren(...[...groups].map(group=>new Option(group.dataset.title,group.dataset.section)));
  field('area').onchange = showArea;
  field('text-pick').replaceChildren(...Object.entries(designFields.SITE[1]).map(([key,name])=>new Option(name,'SITE-'+key)));
  field('text-pick').onchange = showText;
  for (const option of field('area').options) {
    option.dataset.title = option.text;
    option.hidden = !!sections[option.value];
  }
  showArea();
  showText();
  for (const id of lists) {
    const box = field(id);
    const picker = field(id+'-pick');
    refreshList(id,0);
    picker.onchange = () => refreshList(id,picker.selectedIndex);
    box.oninput = () => refreshList(id,picker.selectedIndex);
    const add = field({links:'addLink',news:'addNews',alerts:'addAlert',gallery:'addGallery',music:'addMusic'}[id]);
    const create = add.onclick;
    add.onclick = () => {
      create();
      refreshList(id,id==='links' ? box.children.length-1 : 0);
      box.querySelector('fieldset:not([hidden]) :is(input,textarea)').focus();
    };
    box.onclick = event => {
      if (!event.target.closest('button')) return;
      const active = [...box.children].findIndex(row=>!row.hidden);
      refreshList(id,active<0 ? picker.selectedIndex : active);
    };
  }
  markSections('*');
}
for (const id of ['content','editor']) {
  const form = field(id);
  form.addEventListener('invalid',event=>{
    if (event.target!==form.querySelector('input:invalid,textarea:invalid,select:invalid')) return;
    if (id==='editor') {
      const page = event.target.closest('section');
      if (page) gamePage(page.id);
    } else if (event.target.id.startsWith('SITE-')) {
      field('text-pick').value = event.target.id;
      showText();
    } else {
      const row = event.target.closest('fieldset:not([data-section])');
      if (row && lists.includes(row.parentNode.id)) refreshList(row.parentNode.id,[...row.parentNode.children].indexOf(row));
    }
  },true);
}

const savedSections = new Map();
function markSections(saved) {
  const dirty = [];
  for (const option of field('area').options) {
    const key = option.value;
    const group = field('content').querySelector('[data-section="'+key+'"]');
    const values = [...group.querySelectorAll('input,textarea,select:not([id$="-pick"])')].map(input=>{
      if (input.type==='checkbox') return input.checked;
      if (input.type==='file') return input.files[0]?.name;
      return input.value;
    });
    const snapshot = JSON.stringify(values);
    if (saved==='*' || saved===key) savedSections.set(key,snapshot);
    const changed = snapshot!==savedSections.get(key);
    option.toggleAttribute('data-changed',changed);
    if (changed) dirty.push(option.dataset.title);
    const label = (changed?'✎ ':'')+option.dataset.title;
    if (option.text!==label) option.text = label;
  }
  field('drafts').hidden = !dirty.length;
  field('drafts').textContent = '✎ Не опубликовано — '+dirty.join(', ');
}
