'use strict';

// Один пункт на игру, раздел или набор рекламных мест. Map сохраняет порядок
// первой правки. Файлы остаются в памяти вкладки, ключ GitHub в очередь не попадает.
const publishQueue = (() => {
  const jobs = new Map();
  const list = field('queue-list'), status = field('queue-status'), send = field('publish-all');
  let ready = false, busy = false, restoring = false;
  const gameKey = game=>'game:'+(game?.id ?? '+');
  const cardFields = ['title','description','createdOn','updatedOn','isNew','game-adult',
    ...deviceIds,'cover','notifyGame','removeAlert','gameMessage','game-notice-time'];
  const sourceFields = ['by-link','link-site','link-url','link-window','vr-url','html','folder'];
  const names = {title:'название',description:'описание',createdOn:'дата создания',updatedOn:'дата обновления',
    isNew:'NEW!', 'game-adult':'18+',cover:'обложка',notifyGame:'уведомление',removeAlert:'удаление уведомления',
    gameMessage:'текст уведомления','game-notice-time':'дата уведомления'};
  function changes(ids) {
    const result = {};
    for (const id of ids) {
      const input = field(id);
      if (input.type==='file') {
        if (input.files.length) result[id] = [...input.files];
      } else if (hasEdits([id])) result[id] = input.type==='checkbox' ? input.checked : input.value;
    }
    return result;
  }
  function fill(values) {
    for (const [id,value] of Object.entries(values)) {
      const input = field(id);
      if (input.type==='file') {
        const transfer = new DataTransfer();
        for (const file of value) transfer.items.add(file);
        input.files = transfer.files;
      } else if (input.type==='checkbox') input.checked = value;
      else input.value = value;
      input.refreshFormat?.();
    }
  }
  function captureGame() {
    const game = games[selectedGame], key = gameKey(game);
    const old = jobs.get(key);
    if (old?.conflict) return;
    const versions = new Map(old?.versions);
    const edit = changes(['name','caption',...sourceFields]);
    if (edit.folder) {
      edit.entry = field('entry').value;
      edit['vr-entry'] = field('vr-entry').value;
    }
    if (Object.keys(edit).length) versions.set(selectedVersion,edit);
    else versions.delete(selectedVersion);
    const values = changes(cardFields);
    const genres = hasEdits(['genre-data']) ? genreRows() : null;
    const primary = field('primary').value;
    const details = new Set(Object.keys(values).map(id=>names[id] || 'устройства'));
    if ('device-vr' in values) details.add(values['device-vr']?'VR включён':'VR выключен');
    if (game && 'title' in values) {
      details.delete('название');
      details.add('название → '+plainText(values.title));
    }
    if (genres) details.add('жанры — '+(genres.map(g=>[g.name,...g.subgenres].filter(Boolean).join(' / ')).filter(Boolean).join(', ') || 'изменены'));
    if (primary!==defaultIndex(game)) details.add('основная версия — '+field('primary').selectedOptions[0].text);
    for (const [id,v] of versions) {
      const label = game?.versions[id]?.name || 'новая';
      const parts = [v.name!==undefined?'→ '+v.name:'',v.caption!==undefined?'подпись':'',
        v.html || v.folder?'файлы':'',Object.keys(v).some(k=>k.includes('link'))?'ссылка':'',
        v['vr-entry']?'VR → '+v['vr-entry']:'vr-url' in v?'ссылка VR':''];
      details.add('версия '+label+' '+parts.filter(Boolean).join(', '));
    }
    if (!details.size) { jobs.delete(key); return; }
    const title = plainText(game?.title || field('title').value) || 'Новая игра';
    const version = versions.has('new') || primary==='new' ? 'new' :
      versions.size && !versions.has(selectedVersion) ? [...versions.keys()].at(-1) :
      selectedVersion==='new' ? defaultIndex(game) : selectedVersion;
    jobs.set(key,{kind:'game',id:game?.id,values,genres,versions,primary,version,
      manual:!!field('updatedOn').dataset.manual,label:title+' — '+[...details].join(' · ')});
  }

  function hasNewVersion() {
    return !!jobs.get(gameKey(games?.[selectedGame]))?.versions.has('new') &&
      (!busy || selectedVersion==='new');
  }
  function showVersion(job,id) {
    field('version').value = id;
    loadVersion();
    const values = job?.versions.get(id);
    if (values) {
      const {entry,'vr-entry':vrEntry,...rest} = values;
      fill(rest);
      if (values.folder || values.html) {
        chooseFiles({target:field(values.folder?'folder':'html')});
        if (entry) field('entry').value = entry;
        if (vrEntry!==undefined) field('vr-entry').value = vrEntry;
      }
      showGameSource();
    }
    refreshPrimary(job?.primary);
  }
  function showGame(id) {
    const index = id===undefined ? 'new' : String(games.findIndex(g=>g.id===id));
    if (index==='-1') throw Error('Игра больше не найдена в каталоге.');
    restoring = true;
    try {
      field('game').value = index;
      loadGame();
      const job = jobs.get(gameKey(current()));
      if (!job || job.conflict) return;
      fill(job.values);
      if (job.manual) field('updatedOn').dataset.manual='1';
      if (job.genres) {
        const baseline = field('genre-data').defaultValue;
        renderGenreRows(job.genres,true);
        field('genre-data').defaultValue = baseline;
      }
      showCover();
      for (const [key,v] of job.versions) {
        const original = current()?.versions[key];
        if (original && (v.name!==undefined || v.caption!==undefined)) {
          versionEdits.set(key,{name:v.name ?? original.name,caption:v.caption ?? original.caption ?? ''});
        }
      }
      showVersion(job,job.version);
    } finally { restoring=false; }
  }
  function switchSelection(id) {
    if (!ready) return;
    captureGame();
    if (id==='game') {
      showGame(current()?.id);
      if (!current()) gamePage('card');
    } else {
      const next = field('version').value;
      showVersion(jobs.get(gameKey(current())),next);
    }
    draw();
  }
  async function uploadOthers(job,game,upload) {
    const other = [...job.versions].filter(([id,v])=>id!==job.version && sourceFields.some(k=>k in v));
    if (!other.length) return;
    try {
      for (const [id] of other) {
        showVersion(job,id);
        validate('editor');
        await upload(game.versions[id]);
      }
    } finally { showVersion(job,job.version); }
  }

  function captureSections() {
    markSections();
    for (const option of field('area').options) {
      const area = option.value, key = 'section:'+area;
      if (option.hasAttribute('data-changed')) jobs.set(key,{kind:'section',area,label:option.dataset.title});
      else jobs.delete(key);
    }
  }
  function captureAds() {
    const changed = Object.keys(locations).filter(slot=>{
      const row = field('ad-'+slot);
      return row.saved!==adSnapshot(row);
    });
    if (changed.length) jobs.set('ads',{kind:'ads',slot:changed[0],label:'Реклама — '+changed.map(slot=>locations[slot]).join(', ')});
    else jobs.delete('ads');
  }
  function capture(form) {
    if (!ready || busy || restoring || restoringDraft) return;
    if (form==='editor') captureGame();
    if (form==='content') captureSections();
    if (form==='ad-editor') captureAds();
    draw();
  }
  function rename(old,name) {
    jobs.set('rename:'+old,{kind:'rename',old,name,label:'Переименовать жанр во всех играх — '+old+' → '+name});
    draw();
  }
  function removeGame(whole) {
    const game = current(), version = game?.versions[selectedVersion];
    if (!game || (!whole && (!version || game.versions.length<2))) return;
    const deletions = [...jobs.values()].filter(job=>job.kind==='delete' && job.id===game.id);
    if (deletions.some(job=>job.whole || job.file===version?.file && !whole)) return;
    if (!whole && deletions.length>=game.versions.length-1) {
      notice('Нужно оставить хотя бы одну версию. Для удаления всей игры используйте кнопку в карточке.');
      return;
    }
    const label = 'Удалить '+(whole?'игру «'+game.title+'»':'версию «'+version.name+'» игры «'+game.title+'»');
    if (!confirm(label+' при публикации очереди? Файлы будут удалены из репозитория.')) return;
    if (whole) {
      for (const [key,item] of jobs) if (deletions.includes(item)) jobs.delete(key);
    }
    const key = 'delete:'+game.id+':'+(whole?'*':version.file);
    jobs.set(key,{kind:'delete',id:game.id,whole,file:version?.file,label});
    draw();
  }
  function open(job) {
    if (job.kind==='section') {
      field('area').value = job.area;
      if (sections[job.area]) openSection(job.area);
      else { field('showContent').click(); showArea(); }
      return 'content';
    }
    if (job.kind==='ads') { field('showAds').click(); selectSlot(job.slot); return 'ad-editor'; }
    field('showGames').click();
    showGame(job.id);
    gamePage(job.versions?.size ? 'files' : 'card');
    if (job.kind==='delete' && !job.whole) {
      const index = current().versions.findIndex(v=>v.file===job.file);
      if (index<0) throw Error('Версия изменилась. Отмените удаление и выберите её заново.');
      showVersion(null,String(index));
    }
    return 'editor';
  }
  function cancelSection(area) {
    if (['news','gallery','music','alerts','menu'].includes(area)) {
      const id = area==='menu'?'links':area;
      releaseMedia(field(id));
      if (area==='alerts') renderInbox();
      else if (area==='menu') field(id).replaceChildren(...(content.design?.menu || MENU).map(linkRow));
      else field(id).replaceChildren(...(content[area] || []).map(sectionRows[area]));
      refreshList(id,0);
    } else {
      const group = document.querySelector('[data-section="'+area+'"]');
      const controls = group.querySelectorAll('input,textarea,select:not([id$="-pick"])');
      const values = JSON.parse(savedSections.get(area));
      controls.forEach((input,i)=>{
        if (input.type==='checkbox') input.checked=values[i];
        else input.value=values[i];
        input.refreshFormat?.();
      });
    }
    markSections(area);
  }
  function cancel(key,job) {
    if (!confirm('Убрать из очереди и отменить правку «'+job.label+'»?')) return;
    jobs.delete(key);
    if (job.kind==='section') cancelSection(job.area);
    if (job.kind==='ads') renderAds();
    if (job.kind==='game') {
      if (!job.id) clearGameDraft();
      if (current()?.id===job.id) loadGame();
    }
    schedulePreview();
    draw();
  }
  function moveUp(key) {
    const ordered = [...jobs];
    const i = ordered.findIndex(([k])=>k===key);
    if (i<=0) return;
    [ordered[i-1],ordered[i]] = [ordered[i],ordered[i-1]];
    jobs.clear();
    for (const [k,item] of ordered) jobs.set(k,item);
    draw();
  }
  function hasGame(game) {
    return jobs.has(gameKey(game)) || [...jobs.values()].some(job=>job.kind==='delete' && job.id===game.id);
  }
  let rendered;
  function draw(message,error=false) {
    if (ready && !busy && !message && (jobs.size || rendered && field('queue-count').textContent!=='0')) queueStore.save(jobs);
    // Потеря фокуса вызывает change до click. Не пересоздаём кнопку под курсором.
    const snapshot = JSON.stringify([busy,...Array.from(jobs,([key,item])=>[key,item.label])]);
    if (snapshot===rendered && !message) return;
    rendered=snapshot;
    field('pending').textContent = field('queue-count').textContent = jobs.size;
    field('jump-queue').classList.toggle('queued',jobs.size>0);
    const toggle=field('queue-title');
    toggle.disabled=!jobs.size || busy;
    if (!jobs.size) toggle.removeAttribute('aria-expanded');
    else if (!toggle.hasAttribute('aria-expanded') || busy || error) toggle.setAttribute('aria-expanded','true');
    if (field('game-filter').value==='pending') renderGamePicker();
    for(const button of field('game-list').querySelectorAll('button')) {
      button.classList.toggle('queued',hasGame({id:button.dataset.gameId}));
    }
    send.disabled = busy || !jobs.size;
    status.classList.toggle('error',error);
    status.textContent = message || (jobs.size?'Проверьте список перед публикацией.':'Нет изменений для публикации.');
    list.replaceChildren();
    for (const [key,job] of jobs) {
      const li=document.createElement('li'), row=document.createElement('div'), text=document.createElement('span');
      row.className='queue-row';
      text.textContent=job.label+(job.conflict?' — версии изменились на сервере. Отмените устаревшую правку и выберите версию заново.':'');
      if (job.kind==='delete') text.className='removal';
      row.append(text);
      function button(label,fn) {
        const b=document.createElement('button');
        b.type='button';
        b.textContent=label;
        b.disabled=busy;
        b.onclick=fn;
        row.append(b);
      }
      if (list.children.length) button('↑ Выше',()=>moveUp(key));
      if (!['rename','delete'].includes(job.kind)) button('Открыть',()=>{
        const form=open(jobs.get(key));
        field(form).scrollIntoView({block:'start'});
        schedulePreview();
      });
      button('Отменить',()=>cancel(key,jobs.get(key)));
      li.append(row);
      list.append(li);
    }
  }
  function validate(id) {
    if (field(id).checkValidity()) return;
    const error=Error('Проверьте обязательные поля и формат значений.');
    error.control=field(id).querySelector('input:invalid,textarea:invalid,select:invalid');
    throw error;
  }
  async function execute(job) {
    if (job.conflict) throw Error('На сервере изменился список версий игры. Проверьте правку.');
    if (job.kind==='rename') {
      await publishGenre(job.old,job.name);
      for (const item of jobs.values()) {
        for (const genre of item.genres || []) if (genre.name===job.old) genre.name=job.name;
      }
      showGame(current()?.id);
      return;
    }
    if (job.kind==='delete' && jobs.has(gameKey(job))) {
      throw Error('Переместите правки игры выше удаления или отмените один из пунктов.');
    }
    const form = open(job);
    if (job.kind==='delete') {
      if (!await deleteSelection(job.whole)) throw Error('Проверьте выбранную версию.');
      showGame(current()?.id);
      return;
    }
    validate(form);
    if (job.kind==='game') {
      if (!field('notifyGame').checked && (field('gameMessage').value.trim() || field('game-notice-time').value)) {
        gamePage('message');
        throw Error('Включите «Сообщить игрокам об обновлении» или очистите текст и дату уведомления.');
      }
      await publish(job);
    }
    if (job.kind==='section') await saveContent();
    if (job.kind==='ads') await saveAds();
  }
  async function publishAll() {
    if (busy || !jobs.size) return;
    if ([...jobs.values()].some(job=>job.review)) {
      if (!confirm('После сохранения очереди репозиторий обновился. Проверьте список. Опубликовать правки поверх текущих данных?')) return;
      for (const item of jobs.values()) delete item.review;
    }
    busy=true;
    const main=document.querySelector('main');
    notice('');
    main.inert=true;
    const total=jobs.size;
    let done=0, job, invalid;
    try {
      for (const [key,item] of jobs) {
        job=item;
        draw('Публикуем '+(done+1)+' из '+total+' — '+item.label);
        const before = head;
        let completed = false;
        try {
          await execute(item);
          completed=true;
        } finally {
          // После успешного PATCH повторная отправка недопустима даже при ошибке обновления формы.
          if (completed || head!==before) {
            jobs.delete(key);
            done++;
            await queueStore.save(jobs);
          }
        }
      }
      const message='Опубликовано в GitHub — '+done+' из '+total+'. Сайт обновится после сборки GitHub Pages.';
      draw(message);
      notice(message);
    } catch (error) {
      invalid=error.control;
      const message='Опубликовано '+done+' из '+total+'. Остановка на «'+job.label+'». '+error.message;
      notice(message);
      draw(message,true);
    } finally {
      busy=false;
      main.inert=false;
      if (invalid?.isConnected) {
        invalid.focus();
        invalid.reportValidity();
      }
      draw(status.textContent,status.classList.contains('error'));
      schedulePreview();
    }
  }
  async function start() {
    const savedHead = await queueStore.load(jobs);
    if (savedHead && savedHead!==head) for (const item of jobs.values()) item.review=true;
    const currentJob = jobs.get(gameKey(current()));
    if (currentJob && !currentJob.conflict) showGame(currentJob.id);
    else if (!current() && !currentJob) captureGame();
    field('publish-queue').hidden=false;
    draw(savedHead && jobs.size ? 'Восстановлено изменений — '+jobs.size+'. Проверьте список перед публикацией.' : '');
    ready=true;
    if (!savedHead && jobs.size) queueStore.save(jobs);
  }
  for (const id of ['editor','content','ad-editor']) {
    const form = field(id);
    form.onsubmit = event=>event.preventDefault();
    for (const type of ['input','change','click']) form.addEventListener(type,event=>{
      if (type==='click' && !event.target.closest('button')) return;
      if (event.target.closest('#game-picker,#version-list,.queue-jump')) return;
      if (event.target.id==='version') return;
      capture(id);
    });
  }
  for (const button of document.querySelectorAll('.queue-jump')) button.onclick=()=>{
    if (jobs.size) field('queue-title').setAttribute('aria-expanded','true');
    field('publish-queue').scrollIntoView({block:'start'});
    send.focus({preventScroll:true});
  };
  send.onclick=publishAll;
  window.addEventListener('beforeunload',event=>{
    if (busy || queueStore.unsaved()) { event.preventDefault(); event.returnValue=''; }
  });
  document.addEventListener('io-leave',event=>{
    if (busy || (queueStore.unsaved() && !confirm('Очередь ещё не сохранена. Выйти из админки?'))) event.preventDefault();
  });
  function forgetGame(game) {
    jobs.delete(gameKey(game));
    draw();
  }
  return {start,hasGame,switchSelection,hasNewVersion,uploadOthers,rename,removeGame,forgetGame};
})();
