'use strict';

function setupGallery(content) {
  const search = document.getElementById('album-search');
  const tabs = document.getElementById('album-tabs');
  const grid = document.getElementById('album-items');
  const viewer = document.getElementById('viewer');
  const media = document.getElementById('viewer-media');
  const categories = {all:'Все',photo:'Фото',video:'Видео',screen:'Скриншоты'};
  let filter = 'all', items = [], position = 0;
  function show(index) {
    position = (index+items.length)%items.length;
    const item = items[position];
    const video = item.kind==='video';
    const node = document.createElement(video?'video':'img');
    if (video) node.controls = node.playsInline = true;
    else node.alt = item.title;
    node.src = item.src;
    media.replaceChildren(node);
    document.getElementById('viewer-title').textContent = item.title;
    document.getElementById('viewer-pos').textContent = (position+1)+' / '+items.length;
    if (!viewer.open) viewer.showModal();
  }
  document.getElementById('viewer-prev').onclick = ()=>show(position-1);
  document.getElementById('viewer-next').onclick = ()=>show(position+1);
  document.getElementById('viewer-close').onclick = ()=>viewer.close();
  viewer.onclose = ()=>media.replaceChildren();
  viewer.onkeydown = event=>{
    if (event.target.tagName==='VIDEO') return;
    if (event.key==='ArrowLeft') show(position-1);
    if (event.key==='ArrowRight') show(position+1);
  };
  function render() {
    const all = (content.gallery || []).filter(item=>item.title.toLowerCase().includes(search.value.trim().toLowerCase()));
    grid.replaceChildren();
    tabs.replaceChildren();
    for (const [kind,title] of Object.entries(categories)) {
      const subset = kind==='all' ? all : all.filter(item=>item.kind===kind);
      const button = document.createElement('button');
      button.className = 'tab'+(kind===filter?' on':'');
      button.textContent = title+' ('+subset.length+')';
      button.setAttribute('aria-pressed',String(kind===filter));
      button.onclick = ()=>{ filter = kind; render(); };
      tabs.append(button);
      if (kind===filter) items = subset;
    }
    if (!items.length) {
      const empty = document.createElement('p');
      empty.textContent = search.value.trim() ? 'Ничего не найдено.' : all.length ? 'В этой папке пока пусто.' : 'Здесь появятся фотографии, видео и скриншоты игроков.';
      grid.append(empty);
    }
    items.forEach((item,index)=>{
      const tile = document.createElement('button');
      const video = item.kind==='video';
      const thumb = document.createElement(video?'video':'img');
      if (video) {
        thumb.preload = 'metadata';
        thumb.muted = thumb.playsInline = true;
      } else {
        thumb.loading = 'lazy';
        thumb.alt = '';
      }
      thumb.src = item.src;
      tile.append(thumb,(video?'▶ ':'')+item.title);
      tile.onclick = ()=>show(index);
      grid.append(tile);
    });
  }
  search.oninput = render;
  render();
}
if (parent!==window && location.search==='?preview') {
  function receive(event) {
    if (event.origin!==location.origin || event.source!==parent || event.data?.type!=='io-preview') return;
    window.removeEventListener('message',receive);
    setupGallery(event.data.content);
    parent.postMessage('io-rendered',location.origin);
  }
  window.addEventListener('message',receive);
  parent.postMessage('io-ready',location.origin);
} else {
  fetch('content.json',{cache:'no-cache'}).then(r=>{
    if (!r.ok) throw Error();
    return r.json();
  }).then(setupGallery).catch(()=>{
    document.getElementById('album-items').textContent='Не удалось загрузить альбом. Обновите страницу.';
  });
}
