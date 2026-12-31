'use strict';

// IndexedDB сохраняет Map и File без перевода двоичных данных в строки.
// В хранилище попадают только поля редактируемых разделов, форма входа исключена.
function restoreQueueFile(input,file) {
  if (!file) return;
  const transfer = new DataTransfer();
  transfer.items.add(file);
  input.files = transfer.files;
  input.onchange?.();
}

const queueStore = (()=>{
  const key = 'publication-queue-v1';
  const status = field('queue-storage');
  const listIds = {news:'news',gallery:'gallery',music:'music',alerts:'alerts',menu:'links'};
  let revision = 0, dirty = false, lastWrite = Promise.resolve();
  function info(text,failed=false) {
    status.textContent = text;
    status.classList.toggle('error',failed);
  }
  function inputs(parent) {
    return [...parent.querySelectorAll('input,textarea,select:not([id$="-pick"])')];
  }
  function values(parent) {
    return inputs(parent).map(input=>{
      if (input.type==='checkbox') return input.checked;
      if (input.type==='file') return input.files[0];
      return input.value;
    });
  }
  function restoreValues(parent,data) {
    const controls = inputs(parent);
    if (controls.length!==data.length) throw Error('Изменился формат полей.');
    controls.forEach((input,i)=>{
      if (input.type==='checkbox') input.checked = data[i];
      else if (input.type==='file') restoreQueueFile(input,data[i]);
      else {
        input.value = data[i];
        input.refreshFormat?.();
      }
    });
  }
  const section = area=>document.querySelector('[data-section="'+area+'"]');
  function readSection(area) {
    const id = listIds[area];
    if (!id) return {values:values(section(area))};
    return {index:field(id+'-pick').selectedIndex,rows:[...field(id).children].map(row=>({
      fields:values(row),id:row.dataset.id,original:row.original,game:row.dataset.game,history:row.dataset.history,
      image:row.querySelector('.media-file')?.value
    }))};
  }
  function restoreSection(area,state) {
    const id = listIds[area];
    if (!id) return restoreValues(section(area),state.values);
    const rows = state.rows.map(item=>{
      let row;
      if (area==='news') row=article({id:item.id,date:'',text:'',image:item.image});
      if (area==='gallery') row=galleryRow({src:item.image});
      if (area==='music') row=musicRow(item.original);
      if (area==='menu') row=linkRow({text:'',href:''});
      if (area==='alerts') {
        const game=games.find(g=>g.id===item.game);
        row=alertRow(item.original,game,item.history);
      }
      // В старой очереди треков ещё не было поля правообладателя.
      const legacyTrack=area==='music' && item.fields.length===4;
      restoreValues(row,legacyTrack?[...item.fields,row.original?.copyright || '']:item.fields);
      if (area==='music') row.refreshAudio();
      return row;
    });
    releaseMedia(field(id));
    field(id).replaceChildren(...rows);
    refreshList(id,state.index);
  }
  function readAds() {
    const result = {};
    for (const slot of Object.keys(locations)) {
      const row = field('ad-'+slot);
      if (row.saved===adSnapshot(row)) continue;
      result[slot] = {fixed:row.fixed,active:row.active,enabled:row.querySelector('[type=checkbox]').checked,
        rotate:row.querySelector('.rotate').checked,
        variants:[...row.querySelectorAll('.creative')].map(box=>({
          type:box.querySelector('select').value,html:box.querySelector('textarea').value,
          url:box.querySelector('[type=url]').value,img:box.querySelector('.media-file').value,
          file:box.querySelector('[type=file]').files[0]
        }))};
    }
    return result;
  }
  function snapshot(jobs) {
    const sections = {}, paths = new Map(), versions = {};
    let ads;
    for (const job of jobs.values()) {
      if (job.kind==='section') sections[job.area] = readSection(job.area);
      if (job.kind==='ads') ads = readAds();
      if (job.kind==='game') {
        if (job.id) versions[job.id] = games.find(g=>g.id===job.id)?.versions.map(v=>v.file);
        for (const v of job.versions.values()) {
          for (const file of v.folder || []) paths.set(file,draftPaths.get(file) || file.webkitRelativePath);
        }
      }
    }
    return {jobs:new Map(jobs),sections,ads,paths,versions,head};
  }
  function save(jobs) {
    const id = ++revision;
    dirty = true;
    info('Сохраняем очередь…');
    const failed = ()=>{
      if (id===revision) info('Не удалось сохранить очередь. Проверьте свободное место и доступ к данным сайта. Пока не закрывайте вкладку.',true);
    };
    try {
      const data = jobs.size ? snapshot(jobs) : null;
      lastWrite = draftFiles(data?'put':'delete',data,key).then(()=>{
        if (id!==revision) return;
        dirty=false;
        info(data?'✓ Очередь сохранена в этом браузере.':'');
      },failed);
    } catch { failed(); }
    return lastWrite;
  }
  async function load(jobs) {
    try {
      const data = await draftFiles('get',null,key);
      if (!data) return;
      for (const [file,path] of data.paths) draftPaths.set(file,path);
      for (const [area,state] of Object.entries(data.sections)) restoreSection(area,state);
      for (const [slot,state] of Object.entries(data.ads || {})) field('ad-'+slot).restoreVariants(state);
      for (const [id,job] of data.jobs) {
        if (job.kind==='game' && job.id) {
          const files = games.find(g=>g.id===job.id)?.versions.map(v=>v.file);
          if (JSON.stringify(files)!==JSON.stringify(data.versions[job.id])) job.conflict=true;
        }
        jobs.set(id,job);
      }
      markSections();
      info('✓ Очередь восстановлена в этом браузере.');
      return data.head;
    } catch {
      dirty=true;
      info('Не удалось прочитать очередь. Проверьте доступ к хранилищу браузера.',true);
    }
  }
  return {save,load,unsaved:()=>dirty};
})();
