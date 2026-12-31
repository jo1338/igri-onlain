/* ===== Логика сайта IgriOnlain ===== */
const isPreview = window.parent !== window && location.search === '?preview';
function previewData() {
  return new Promise(resolve=>{
    function receive(event) {
      if (event.origin!==location.origin || event.source!==parent || event.data?.type!=='io-preview') return;
      window.removeEventListener('message',receive);
      resolve([event.data.catalog,event.data.content]);
    }
    window.addEventListener('message',receive);
    parent.postMessage('io-ready',location.origin);
  });
}
async function start() {
  if (!isPreview && location.hash==='#gallery') { location.replace('gallery.html'); return; }
  const formFactors = navigator.userAgentData?.getHighEntropyValues?.(['formFactors'])
    .then(data=>data.formFactors || []).catch(()=>[]);
  const [catalog, content] = isPreview ? await previewData() : await Promise.all(['catalog.json','content.json'].map(async path => {
    const response = await fetch(publicDataURL(path), {cache:'no-cache'});
    if (!response.ok) throw Error(path);
    return response.json();
  }));

  const makeCard = (game,index) => ({
    ...game, file:game.versions.find(v=>v.file===game.defaultFile)?.file || game.versions[0].file,
    genres:gameGenres(game),
    cat:[...(isRestrictedGame(game)?['18+']:[]),
      ...gameGenres(game).map(g=>g.name+(g.subgenres.length?' › '+g.subgenres.join(', '):''))].join(' · '),
    plainTitle:plainText(game.title), plainDesc:plainText(game.description),
    desc:game.description, thumb:game.cover, _i:index
  });
  const adult = Symbol('18+');
  let cards = catalog.map(makeCard);
  let restricted = cards.filter(isRestrictedGame);
  let GAMES = cards.filter(g=>!isRestrictedGame(g));
  let catalogJSON = JSON.stringify(catalog);
  const {jokes:JOKES,horoscopes:HOROSCOPES} = content;
  const design = content.design || {};
  for (const [key,defaults] of Object.entries({SITE,SHOW,BUTTONS,SETTINGS,COLORS})) {
    for (const [name,value] of Object.entries(design[key] || {})) {
      if (Object.prototype.hasOwnProperty.call(defaults,name) && typeof defaults[name] === typeof value) defaults[name] = value;
    }
  }
  const voting = sharedVoting(catalog,content,()=>{ if (state.sort === 'rate') renderList(); });
  const setAdultInbox = setupInbox(catalog,content,load,save,isPreview,refreshCatalog,(id,versionFile)=>{
    const game = getGame(id) || restricted.find(g=>g.id===id);
    if (!game) return false;
    if (isRestrictedGame(game) && !rememberAdult && state.cat!==adult) return false;
    if (game.versions.some(v=>v.file===versionFile)) game.file = versionFile;
    $('mail-toggle').click();
    play(game);
    return true;
  });
  for (const [id,title] of Object.entries(content.headings)) {
    const box = $(id).closest('.box') || document.querySelector('[data-block="'+id+'"]');
    const heading = box?.querySelector('.box-title');
    if (!heading) continue;
    const anchor = heading.querySelector('a');
    formatted(heading,title);
    if (anchor) heading.prepend(anchor);
    const collapse = el('button','fold');
    collapse.type = 'button';
    const storageKey = 'io_fold_' + id;
    function fold(closed) {
      box.classList.toggle('folded',closed);
      collapse.textContent = closed ? '+' : '−';
      collapse.title = (closed ? 'Развернуть ' : 'Свернуть ') + plainText(title);
      collapse.setAttribute('aria-expanded',String(!closed));
    }
    fold(!isPreview && load(storageKey,false));
    collapse.onclick = () => {
      const closed = !box.classList.contains('folded');
      fold(closed);
      save(storageKey,closed);
    };
    heading.prepend(collapse);
    if (!title) box.hidden = true;
  }
  formatted($('support'),content.support);
  formatted($('weather'),content.weather);
  formatted($('ticker-text'),content.ticker);
  $('ticker-text').closest('.ticker').hidden = !content.ticker;
  const news = $('news');
  let newsAvailable;
  function renderNews() {
    newsAvailable = SHOW.news && content.news.length > 0;
    news.hidden = !newsAvailable;
    $('news-link').hidden = !newsAvailable;
    if (!$('news-list').children.length) news.open = location.hash === '#news' || SETTINGS.newsOpen;
    $('news-list').replaceChildren();
    $('news-link').onclick = () => { news.open = true; };

    function articleDate(article) {
      const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(article.date);
      if (match) return Date.UTC(+match[3],+match[2]-1,+match[1]);
      return Date.parse(article.date) || 0;
    }
    const articles = [...content.news].sort((a,b)=>articleDate(b)-articleDate(a));
    for (const article of articles) {
      const id = article.id;
      const row = el('details','bulletin');
      row.open = article === articles[0];
      const summary = el('summary');
      summary.append(el('time','',article.date+' » '));
      const title = el('span');
      formatted(title,article.title || 'Новость');
      summary.append(title);
      const body = el('div','story');
      formatted(body,article.text);
      row.append(summary,body);
      if (article.image) {
        const image = new Image();
        image.loading = 'lazy';
        image.alt = article.alt || plainText(article.title) || 'Иллюстрация к новости';
        image.src = article.image;
        row.append(image);
      }
      row.append(voting.widget('news:'+id));
      $('news-list').append(row);
    }
  }
  renderNews();

  $('online').textContent = '1';
  const visits = load('io_visits',0)+1;
  save('io_visits',visits);
  $('counter').textContent = String(visits).padStart(6,'0');

function $(id) { return document.getElementById(id) || document.createElement("div"); }
function load(key, def) {
  try {
    const value = JSON.parse(portalStorage.get(key));
    if (value === null) return def;
    if (def === null) return Number.isInteger(value) ? value : def;
    if (typeof value !== typeof def || Array.isArray(value) !== Array.isArray(def)) return def;
    return value;
  } catch (e) { return def; }
}
function save(key, val) { portalStorage.set(key,JSON.stringify(val)); }
function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) formatted(e,text);
  return e;
}
function rnd(n) { return Math.floor(Math.random() * n); }
function pad2(n) { return n < 10 ? "0" + n : "" + n; }

/* ---------- применяем config.js ---------- */
var PER_PAGE = SETTINGS.perPage;
document.title = SITE.title;
var rootStyle = document.documentElement.style;
Object.keys(COLORS).forEach(function (k) { rootStyle.setProperty("--" + k, COLORS[k]); });
rootStyle.setProperty("--width", SETTINGS.width + "px");
document.querySelectorAll("[data-block]").forEach(function (n) {
  if (SHOW[n.getAttribute("data-block")] === false) n.remove();
});
document.querySelectorAll("[data-btn]").forEach(function (n) {
  if (BUTTONS[n.getAttribute("data-btn")] === false) n.remove();
});
for (const [id,key] of Object.entries({
  logo1:'logo1',logo2:'logo2',slogan:'slogan','welcome-title':'welcomeTitle',
  'welcome-text':'welcomeText','games-title':'gamesTitle','news-title':'newsTitle',
  'window-title':'windowTitle','footer-text':'footerText','popup-title':'popupTitle',
  'btn-random2':'random',notice:'announcement',
  'btn-new':'newGames','btn-reset':'reset','player-reload':'reload','player-full':'full',
  'player-new':'newWindow',turbo:'turbo','btn-joke':'jokeNext','btn-horo':'horoNext',
  'btn-bookmark':'bookmark','btn-share':'share','btn-start':'start','btn-top':'scrollTop',
  'btn-clear-favs':'clearFavs'
})) formatted($(id),SITE[key]);
formatted(document.querySelector('.gotd-title') || el('div'),SITE.gameOfDay);
$('notice').hidden = !SITE.announcement;
$('search').placeholder = SITE.search;
document.querySelector('meta[name="description"]').content = SITE.description;
document.querySelector('meta[property="og:title"]').content = SITE.title;
document.querySelector('meta[property="og:description"]').content = SITE.description;
const ticker = $('ticker-text');
if (ticker.isConnected && content.ticker && SETTINGS.tickerSpeed > 0) {
  const copy = ticker.cloneNode(true);
  copy.removeAttribute('id');
  copy.setAttribute('aria-hidden','true');
  ticker.after(copy);
  ticker.parentElement.style.setProperty('--period',Math.max(5,plainText(content.ticker).length*.7/SETTINGS.tickerSpeed)+'s');
}

/* ---------- состояние ---------- */
var prefs = isPreview ? {} : load("io_prefs", {});
const legacyLast = prefs.lastGame;
if (Object.prototype.hasOwnProperty.call(prefs,'lastGame')) {
  delete prefs.lastGame;
  if (legacyLast) save('io_last',legacyLast);
  save('io_prefs',prefs);
}
var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const updateBackdrop = initBackdrop();
function savePref(k, v) { prefs[k] = v; save("io_prefs", prefs); }
function applyQuiet() {
  const quiet = !!prefs.quiet;
  document.body.classList.toggle('quiet',quiet);
  document.dispatchEvent(new Event('quietchange'));
  $('quiet').setAttribute('aria-pressed',String(quiet));
  if (quiet) $('popup-bg').style.display = 'none';
}
$('quiet').onclick = () => { savePref('quiet',!prefs.quiet); applyQuiet(); };
applyQuiet();
const devicePicker = $('device');
for (const [key,name] of Object.entries(deviceNames)) devicePicker.add(new Option(name,key));
// Выбираем устройство только при входе, чтобы поворот экрана не сбрасывал ручной выбор.
const onPhone = navigator.userAgentData?.mobile ||
  /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent) ||
  (matchMedia('(pointer: coarse)').matches && Math.min(screen.width,screen.height) <= 600);
// Поддержка WebXR сама по себе не отличает шлем от ПК с подключённым шлемом.
const onHeadset = /OculusBrowser|Oculus Quest|Meta Quest|Quest [23]|PicoBrowser|PICO[ _-]?(?:Neo|[34])|VIVE (?:Focus|Flow|Browser)|Wolvic|Firefox Reality|SamsungBrowserVR|Android XR|VisionOS/i.test(navigator.userAgent) ||
  (await formFactors)?.includes('XR');
const detectedDevice = onHeadset ? 'vr' : onPhone ? 'phone' : 'pc';
const savedDevice = isPreview ? 'auto' : load('io_device','auto');
let automaticDevice = savedDevice !== '' && !Object.prototype.hasOwnProperty.call(deviceNames,savedDevice);
if (!automaticDevice) devicePicker.value = savedDevice;
let rememberAdult = !isPreview && load('io_adult',false);
function applyDeviceDefault(pool) {
  if (!automaticDevice) return;
  devicePicker.value = pool.some(game => gameDevices(game).includes(detectedDevice)) ? detectedDevice : '';
}
applyDeviceDefault(GAMES);
function matchesDevice(game) {
  return !devicePicker.value || gameDevices(game).includes(devicePicker.value);
}
devicePicker.onchange = () => {
  automaticDevice = false;
  subQuery = '';
  save('io_device',devicePicker.value);
  state.page = 1;
  renderAll();
};
var state = {
  cat: "Все", q: "", page: 1, onlyNew: false,
  sort: prefs.sort || SETTINGS.defaultSort,
  view: prefs.view || SETTINGS.defaultView
};
if ($('sort').options && ![...$('sort').options].some(o=>o.value===state.sort)) state.sort=SETTINGS.defaultSort;
$("sort").value = state.sort;
const plays = Object.create(null);
const playProject = document.querySelector('meta[name="vote-project"]').content;
const playEndpoint = 'https://'+playProject+'.supabase.co/functions/v1/portal-data';
const selectedGenres = new Set();
const selectedSubs = new Map();
const openSubgroups = new Set();
let subsCollapsed = prefs.subsCollapsed ?? true;
let requireAllSubs = false;
let subQuery = '';
function playCount(id) {
  return plays[id] ?? (isPreview || !playProject ? '—' : '…');
}
async function syncPlays(game) {
  if (isPreview || !playProject) return;
  try {
    const response = await fetch(playEndpoint,{
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'plays',game}),
      signal:AbortSignal.timeout(12000), keepalive:true
    });
    if (!response.ok) throw Error();
    const totals = await response.json();
    let changed = false;
    for (const item of GAMES.concat(restricted)) {
      const total = totals[item.id] ?? 0;
      if (plays[item.id] === undefined || total > plays[item.id]) {
        plays[item.id] = total;
        changed = true;
      }
    }
    $('play-status').textContent = '';
    if (!changed) return;
    renderTop();
    if (state.sort==='pop') renderList();
    for (const counter of document.querySelectorAll('[data-plays]')) counter.textContent = playCount(counter.dataset.plays);
  } catch {
    $('play-status').textContent = 'Нет связи со счётчиком запусков';
  }
}
function savedFavorites() {
  return [...new Set(load("io_favs", []))].filter(id=>getGame(id) || restricted.some(g=>g.id===id));
}
var favs = savedFavorites();
window.addEventListener('storage', event => {
  if (!event.key || ['io_last','io_recent','io_recent_files'].includes(event.key)) {
    refreshHistory();
    if (event.key==='io_recent' && state.sort==='recent') renderList();
  }
  if (!isPreview && (!event.key || event.key==='io_adult')) {
    if (!load('io_adult',false)) hideAdult();
    else { rememberAdult = true; setAdultInbox(true); renderAll(); }
  }
  if (event.key && event.key!=='io_favs') return;
  favs = savedFavorites();

  playerFavLabel();
  renderAll();
});

function refreshCatalog(next,data) {
  if (JSON.stringify(data.music)!==JSON.stringify(content.music)) {
    content.music=data.music;
    radio.update(data.music);
  }

  const json = JSON.stringify(next);
  const newsChanged = JSON.stringify(data.news)!==JSON.stringify(content.news);
  const pollChanged = JSON.stringify(data.poll)!==JSON.stringify(content.poll);
  const dailyChanged = content.daily!==data.daily;
  content.daily = data.daily;
  if (newsChanged) {
    content.news = data.news;
    renderNews();
    refreshMenu();
  }
  if (pollChanged) {
    content.poll = data.poll;
    $('poll').replaceChildren(voting.widget('poll'));
  }
  if (catalogJSON===json) {
    if (dailyChanged) renderGotd();
    if (newsChanged || pollChanged) voting.updateGames(next);
    return;
  }
  const previous = new Map(cards.map(g=>[g.id,g]));
  if (currentGame && !next.some(g=>g.id===currentGame.id && isRestrictedGame(g)===isRestrictedGame(currentGame) &&
      g.versions.some(v=>v.file===currentGame.file))) closePlayer();
  cards = next.map((game,index)=>{
    const card = makeCard(game,index);
    const old = previous.get(game.id);
    if (old && isRestrictedGame(old)===isRestrictedGame(game) && old.defaultFile===game.defaultFile && old.file!==(old.defaultFile || old.versions[0].file) &&
        game.versions.some(v=>v.file===old.file)) card.file = old.file;
    return card;
  });
  restricted = cards.filter(isRestrictedGame);
  GAMES = cards.filter(g=>!isRestrictedGame(g));
  catalogJSON = json;
  if (state.cat===adult && !restricted.length) {
    state.cat='Все';
    selectedSubs.clear();
    setAdultInbox?.(rememberAdult);
  }
  applyDeviceDefault(state.cat===adult ? restricted : GAMES);
  favs = savedFavorites();
  refreshHistory();
  voting.updateGames(next);
  prikoly.refresh();
  syncPlays();
  renderAll();
}

function avgRating(g) { return voting.average(g); }
function getGame(id) { for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i]; }

/* ---------- плеер ---------- */
var currentFile = "", currentGame = null;
let returnHash='', returnControl;
// WebXR запускается в отдельном документе. Для обычных игр сохраняем изоляцию iframe.
function vrURL(game) {
  if (!gameDevices(game).includes('vr') || game.file==='about:blank' || isPreview) return '';
  return headsetAddress(game.versions.find(v=>v.file===game.file));
}
// Изолированный плеер получает только данные конкретной встроенной игры.
const chessKeys = new Set([
  'jojochess', 'jojochess-aim', 'jojochess_ac', 'jojochess-d2-diff',
  'jojochess-d2-easy', 'jojochess-d2-normal', 'jojochess-d2-hard', 'jojochess-d2-elite'
]);
window.addEventListener('message', event => {
  if (event.source !== $('player-frame').contentWindow || !currentGame || isPreview) return;
  const port = event.ports[0];
  if (!port) return;
  if (currentGame.id==='orbit-vr' && currentFile==='games/orbit-vr/v1/index.html' && event.data==='orbit-score') {
    const record=()=>Math.max(0,load('orbit-best',0));
    port.postMessage(record());
    port.onmessage=({data})=>{
      if (currentGame?.id==='orbit-vr' && Number.isSafeInteger(data) && data>record()) save('orbit-best',data);
    };
    return;
  }
  if (currentGame.id !== 'chess' || event.data !== 'jojochess-storage') return;
  const values = {};
  for (const key of chessKeys) values[key] = portalStorage.get(key);
  port.onmessage = ({data}) => {
    if (!chessKeys.has(data?.key) || typeof data.value !== 'string' || data.value.length > 1024) return;
    portalStorage.set(data.key, data.value);
  };
  port.postMessage(values);
});
function recentVersion(g) {
  const file=load('io_recent_files',{})[g.id];
  return g.versions.find(v=>v.file===file) || g.versions.find(v=>v.file===g.defaultFile) || g.versions[0];
}
function replay(g) {
  g.file=recentVersion(g).file;
  play(g);
}
function lastPlayed(g) {
  $('last-link').hidden=!g;
  $('last-link').textContent=g?'↻ '+g.plainTitle:'';
  if (!g) {
    $('again').hidden = true;
    $('again').onclick = null;
    $('again').textContent = '';
    return;
  }
  $("again").hidden = false;
  formatted($('again'),'► '+SITE.again);
  $('again').append(': ',formatted(el('span'),g.title));
  if (g.versions.length>1) $('again').append(' · '+recentVersion(g).name);
  $("again").onclick = function () { replay(g); };
}
function refreshHistory() {
  lastPlayed(getGame(load('io_last','')));
  recentGames();
}
function recentGames() {
  const games = load('io_recent',[]).map(getGame).filter(Boolean);
  $('history').hidden = !games.length;
  $('recent').replaceChildren();
  for (const game of games) {
    const button = el('button','btn btn-s',game.title);
    if (game.versions.length>1) button.append(' · '+recentVersion(game).name);
    button.onclick = () => replay(game);
    $('recent').append(button);
  }
}
$('clear-recent').onclick = () => {
  save('io_recent',[]);
  save('io_recent_files',{});
  save('io_last','');
  refreshHistory();
  if(state.sort==='recent')renderList();
};
refreshHistory();
var tips = ["Разогнали мышку до 120 км/ч.", "Лишние пиксели удалены.", "Скачано 2 кг оперативной памяти.", "Дальше только с горки."];
tips.push('Протёрли экран изнутри.', 'Пинг ушёл за хлебом. Ждём.', 'Модем поймал сигнал с крыши.', 'Видеокарта попросила выходной.', 'Дисковод принял печенье за дискету.');
var step = 0;
$("turbo").onclick = function () {
  $("support").textContent = tips[step++ % tips.length];
};
function gameLinkFor(g) {
  const link = g.versions.find(v=>v.file===g.file)?.link;
  return link && /^https?:\/\//i.test(link.url) && safeLink(link.url) ? link : null;
}
function openGameWindow(url) {
  const tab = window.open('about:blank', '_blank');
  if (!tab) return false;
  tab.opener = null;
  tab.location.replace(url);
  return true;
}
function play(g, {inline=false, count=false, headset=false}={}) {
  if (!g || g.file === "about:blank") return;
  $("popup-bg").style.display = "none";
  if (isRestrictedGame(g) && !rememberAdult && state.cat!==adult) return;
  if (g.detailsOnly) { location.href = g.details; return; }
  const link = gameLinkFor(g);
  const embedded = /^https:\/\/itch\.io\/embed-upload\/\d+\/?(?:[?#]|$)/i.test(link?.url);
  if (count) syncPlays(g.id);
  if (!isRestrictedGame(g)) {
    save('io_last',g.id);
    const recent=[g.id,...load('io_recent',[]).filter(id=>id!==g.id)].slice(0,8);
    const files=load('io_recent_files',{});
    save('io_recent',recent);
    save('io_recent_files',Object.fromEntries(recent.map(id=>[id,id===g.id?g.file:files[id]])));
    refreshHistory();
  }

  const immersive=vrURL(g);
  if (immersive && (headset || gameDevices(g).length===1 || (onHeadset && !inline))) {
    if (location.hash.startsWith('#play=')) location.replace(immersive);
    else location.assign(immersive);
    return;
  }
  if (link && link.newWindow !== false && !inline && openGameWindow(link.url)) {
    renderAll();
    return;
  }
  if (!currentGame) {
    returnHash=location.hash.startsWith('#play=')?'':location.hash;
    const focused=document.activeElement || $('search');
    const collection=focused.closest('#games,#gotd');
    returnControl=collection ? ()=>[...collection.querySelectorAll('.game')].find(item=>item.dataset.game===g.id)?.querySelector('.play') :
      ()=>focused.isConnected ? focused : $('search');
  }
  currentFile = link?.url || g.file;
  currentGame = {...g};
  $('player-vr').hidden=!immersive;
  $('player-vr').href=immersive;
  $('player-vr').onclick=event=>{
    if (event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    closePlayer();
    if(immersive)location.assign(immersive);
  };
  playerFavLabel();
  formatted($("player-title"),g.title);
  $('copy-game').textContent = 'Ссылка';
  const frame = $('player-frame');
  frame.title=g.plainTitle;
  frame.sandbox = 'allow-scripts allow-pointer-lock allow-modals'+(embedded ? ' allow-same-origin' : '');
  frame.src = currentFile;
  $("player-bg").style.display = "block";
  $('wrap').inert=true;
  $('taskbar').inert=true;
  $('btn-top').inert=true;
  document.body.style.overflow = "hidden";
  try { history.replaceState(null,'',gameHash(g)); } catch (e) {}
  renderAll();
  $("player-close").focus();
}
function gameHash(game) {
  const version = game.versions.find(v=>v.file===game.file);
  return '#play='+encodeURIComponent(game.id)+(version?'&v='+encodeURIComponent(version.name):'');
}
$('copy-game').onclick = async function () {
  if (!currentGame) return;
  const url = location.href.split('#')[0]+gameHash(currentGame);
  try {
    await navigator.clipboard.writeText(url);
    this.textContent = 'Скопировано!';
  } catch { prompt('Ссылка на эту версию игры',url); }
};
function closePlayer() {
  if ($("player-bg").style.display !== "block") return;
  $("player-bg").style.display = "none";
  $('wrap').inert=false;
  $('taskbar').inert=false;
  $('player').classList.remove('wide-player');
  $('player-fit').setAttribute('aria-pressed','false');
  $('btn-top').inert=false;
  $("player-frame").src = "about:blank";
  currentFile = "";
  $("player-title").textContent = "";
  currentGame = null;
  document.body.style.overflow = "";
  try { history.replaceState(null, "", location.pathname + location.search + returnHash); } catch (e) {}
  returnControl?.()?.focus({preventScroll:true});
  returnControl=null;
}
$("player-close").onclick = function (e) { e.preventDefault(); closePlayer(); };
$("player-bg").onclick = function (e) { if (e.target === this) closePlayer(); };
document.addEventListener("keydown", function (e) {
  if (document.querySelector("dialog[open]")) return;
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && SHOW.search &&
      !e.target.matches('input,textarea,select') && $('player-bg').style.display !== 'block') {
    e.preventDefault();
    $('search').focus();
    $('search').select();
  }
  if (e.key !== "Escape") return;
  if ($("popup-bg").style.display === "block") $("popup-bg").style.display = "none";
  else closePlayer();
});
$("player-new").onclick = function (e) {
  e.preventDefault();
  if (!currentGame) return;
  const page = gameLinkFor(currentGame)?.page;
  const url = page && safeLink(page) ? page : currentFile;
  if (openGameWindow(url) && currentFile!==currentGame.file) closePlayer();
};
function playerFavLabel() {
  $("player-fav").textContent = currentGame && favs.indexOf(currentGame.id) >= 0 ? "★ В избранном" : "☆ В избранное";
}
$("player-fav").onclick = function () {
  if (!currentGame) return;
  var k = favs.indexOf(currentGame.id);
  if (k >= 0) favs.splice(k, 1); else favs.push(currentGame.id);
  save("io_favs", favs);
  playerFavLabel();
  renderAll();
};
$("player-reload").onclick = function () { $("player-frame").src = currentFile; };
$('player-fit').onclick=()=>{
  const wide=$('player').classList.toggle('wide-player');
  $('player-fit').setAttribute('aria-pressed',String(wide));
};
$("player-full").onclick = async function () {
  const frame = $("player-frame");
  try {
    if (frame.requestFullscreen) await frame.requestFullscreen();
    else if (frame.webkitRequestFullscreen) frame.webkitRequestFullscreen();
    else throw Error();
  } catch {
    alert('Полноэкранный режим недоступен. Нажмите «В новом окне».');
  }
};
// Перемешиваем весь набор заново, только когда показали каждый вариант.
function withoutRepeats() {
  let remaining=[], last;
  return values=>{
    if (!values.length) return '';
    remaining=remaining.filter(v=>values.includes(v));
    if (!remaining.length) {
      remaining=shuffled([...new Set(values)]);
      const i=remaining.length-1;
      if (i>0 && remaining[i]===last) [remaining[0],remaining[i]]=[remaining[i],remaining[0]];
    }
    return last=remaining.pop();
  };
}
const nextGame=withoutRepeats();
function playRandom(e) {
  if (e) e.preventDefault();
  const pool = filtered().filter(game=>!isRestrictedGame(game) || state.cat===adult);
  if (pool.length) {
    const id=nextGame(pool.map(game=>game.id));
    play(pool.find(game=>game.id===id));
  }
  else alert('По выбранным фильтрам игр нет.');
}
$("btn-random2").onclick = playRandom;

/* ---------- карточка игры ---------- */
function addIcon(container,g) {
  if (!g.thumb) return;
  const image = new Image();
  image.alt = '';
  image.className = 'game-icon';
  image.onerror = () => image.remove();
  image.src = g.thumb;
  container.prepend(image);
}
function card(g) {
  var div = el("div", "game");
  div.dataset.game=g.id;
  var thumb = el("div", "thumb");
  if (g.thumb) thumb.style.backgroundImage = 'url("' + new URL(g.thumb,document.baseURI).href + '")';
  else {
    var icons = {arena:"🥊", chess:"♞", guard:"🌙", odyssey:"🪐"};
    thumb.textContent = icons[g.id] || g.plainTitle.charAt(0).toUpperCase();
    thumb.classList.add("sprite", "color" + g._i % 4);
  }
  thumb.onclick = function () { play(g); };
  thumb.setAttribute("role", "button");
  thumb.tabIndex = 0;
  thumb.setAttribute("aria-label", "Играть: " + g.plainTitle);
  thumb.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); play(g); } };

  var info = el("div", "ginfo");
  var title = el("div", "title", g.title + " ");
  if (g.isNew) title.appendChild(el("span", "new-tag", "NEW!"));
  info.appendChild(title);
  const category = el('div','cat game-genres');
  if (isRestrictedGame(g)) category.append(el('b','','18+'));
  for (const genre of g.genres) {
    const group=el('div','game-genre');
    group.append(el('b','',genre.name));
    category.append(group);
    for (const sub of genre.subgenres) {
      if (SHOW.tabs===false) {
        group.append(el('span','',sub));
        continue;
      }
      const tag=el('button','sub-tag',sub);
      tag.type='button';
      tag.title='Выбрать поджанр «'+sub+'»';
      tag.onclick=()=>{
        if (!categoryPool().includes(g)) {
          state.cat='Все';
          setAdultInbox?.(rememberAdult);
        }
        selectedGenres.clear();
        selectedSubs.clear();
        selectedSubs.set(genre.name,new Set([sub]));
        openSubgroups.add(genre.name);
        subQuery=state.q=$('search').value='';
        state.onlyNew=false;
        state.page=1;
        renderAll();
        $('subgenres').scrollIntoView({block:'start'});
      };
      group.append(tag);
    }
  }
  const launches=el('span','launch-count','Запусков: ');
  const counter = el('span','',playCount(g.id));
  counter.dataset.plays = g.id;
  counter.title = 'Общие запуски по кнопке «Играть» · один раз в 30 секунд с одного IP для каждой игры';
  launches.append(counter);
  info.append(category);
  const dates = el('div','cat game-meta');
  dates.append(launches);
  for (const [label,value] of [['Создана',g.createdOn],['Обновлена',g.updatedOn]]) {
    if (!value) continue;
    const stamp = el('time','',value.split('-').reverse().join('.'));
    stamp.dateTime = value;
    const date=el('span','',label+' ');
    date.append(stamp);
    dates.append(date);
  }
  if (dates.childNodes.length) info.append(dates);
  const tags = el('div','device-tags');
  for (const key of gameDevices(g)) tags.appendChild(el('span','device-'+key,deviceNames[key]));
  const immersive=vrURL(g);
  if (immersive) {
    div.classList.add('has-vr');
    const launch=el('a','vr-launch','В VR');
    launch.href=immersive;
    launch.title='Открыть игру в браузере шлема';
    launch.setAttribute('aria-label','В VR — '+g.plainTitle);
    launch.onclick=e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();play(g,{count:true,headset:true});
    };
    tags.append(launch);
  }
  info.appendChild(tags);
  if (g.desc) info.appendChild(el("div", "desc", g.desc));

  info.appendChild(voting.widget('game:'+g.id));
  var btns = el("div", "gbtns");
  btns.setAttribute('role','group');
  btns.setAttribute('aria-label','Действия — '+g.plainTitle);
  var pb = el("a", "play");
  formatted(pb,SITE.play);
  pb.href = "#";
  pb.onclick = function (e) {
    e.preventDefault();
    play(g,{count:true});
  };
  var fb = el("a", "fav" + (favs.indexOf(g.id) >= 0 ? " on" : ""), favs.indexOf(g.id) >= 0 ? "★ в избранном" : "☆ в избранное");
  fb.setAttribute('aria-label',(favs.includes(g.id)?'Убрать из избранного — ':'В избранное — ')+g.plainTitle);
  fb.href = "#";
  fb.onclick = function (e) {
    e.preventDefault();
    var k = favs.indexOf(g.id);
    if (k >= 0) favs.splice(k, 1); else favs.push(g.id);
    save("io_favs", favs);
    renderAll();
  };

  const select = el('select');
  if (g.versions.length===1) select.className='single-version';
  select.setAttribute('aria-label','Версия игры');
  const primary = g.versions.find(v=>v.file===g.defaultFile) || g.versions[0];
  for (const version of g.versions) {
    const label = [version.name,plainText(version.caption)].filter(Boolean).join(' — ');
    const marker = g.versions.length>1 && version===primary ? ' (по умолчанию)' : '';
    select.add(new Option(label+marker,version.file));
  }
  select.value = g.file;
  select.title=select.selectedOptions[0]?.text || 'Версия игры';
  const caption = g.versions.find(version=>version.file===g.file)?.caption;
  if (caption && plainText(caption)!==caption) info.appendChild(el('div','desc',caption));
  select.onchange = () => { g.file = select.value; renderAll(); };
  btns.appendChild(select);
  btns.appendChild(pb);
  btns.appendChild(fb);
  if (g.file === "about:blank") pb.textContent = "После публикации";
  if (BUTTONS.cardNewWindow !== false && g.file !== "about:blank") {
    const link = gameLinkFor(g);
    const directVR = immersive && (onHeadset || gameDevices(g).length===1);
    const opensWindow = !directVR && link && link.newWindow !== false;
    var nb = el("a", "fav", opensWindow ? "На сайте" : "↗ в окне");
    nb.href = directVR ? immersive : link?.page && safeLink(link.page) ? link.page : link?.url || g.file;
    if (opensWindow) {
      nb.onclick = e => { e.preventDefault(); play(g,{inline:true}); };
    } else {
      nb.target = "_blank"; nb.rel = "noopener";
    }
    btns.appendChild(nb);
  }
  div.append(thumb,info,btns);
  return div;
}

/* ---------- список игр ---------- */
function catalogPool() {
  return rememberAdult ? cards : GAMES;
}
function hasGenre(game,name) {
  return game.genres.some(genre=>genre.name===name);
}
function categoryPool() {
  if (state.cat===adult) return restricted;
  const pool = catalogPool();
  if (selectedGenres.size) return pool.filter(g=>g.genres.some(item=>selectedGenres.has(item.name)));
  if (state.cat==='Избранное') return pool.filter(g=>favs.includes(g.id));
  return pool;
}
const deviceTerms={pc:'компьютер ПК PC',phone:'телефон смартфон мобильный',vr:'VR шлем ВР WebXR'};
function filtered() {
  const normalize = value=>value.toLowerCase().replaceAll('ё','е').replace(/(vr|вр)[-‑]шлем/g,'$1 шлем');
  const terms = normalize(state.q.trim()).split(/\s+/).filter(Boolean);
  var list = categoryPool().filter(function (g) {
    if (selectedSubs.size) {
      if (requireAllSubs) {
        for (const [parent,subs] of selectedSubs) {
          const genre = g.genres.find(item=>item.name===parent);
          if (!genre || ![...subs].every(name=>genre.subgenres.includes(name))) return false;
        }
      } else if (!g.genres.some(({name,subgenres})=>{
        const chosen = selectedSubs.get(name);
        return chosen && subgenres.some(sub=>chosen.has(sub));
      })) return false;
    }
    if (!matchesDevice(g)) return false;
    if (state.onlyNew && !g.isNew) return false;
    if (terms.length) {
      const text = normalize([g.plainTitle,g.plainDesc,g.cat,...gameDevices(g).map(key=>deviceTerms[key]),
        ...g.versions.map(v=>v.name)].join(' '));
      if (!terms.every(term=>text.includes(term))) return false;
    }
    return true;
  });
  const recent=state.sort==='recent'?new Map(load('io_recent',[]).map((id,i)=>[id,i])):null;
  list.sort(function (a, b) {
    switch (state.sort) {
      case "recent": return (recent.get(a.id)??recent.size)-(recent.get(b.id)??recent.size);
      case "favorites": return Number(favs.includes(b.id))-Number(favs.includes(a.id));
      case "devices": return gameDevices(b).length - gameDevices(a).length || a.plainTitle.localeCompare(b.plainTitle,'ru');
      case "updated": return (b.updatedOn||'').localeCompare(a.updatedOn||'') || b._i-a._i;
      case "old": return (a.createdOn||'').localeCompare(b.createdOn||'') || a._i-b._i;
      case "az":   return a.plainTitle.localeCompare(b.plainTitle, "ru");
      case "pop":  return (plays[b.id] || 0) - (plays[a.id] || 0);
      case "rate": return avgRating(b) - avgRating(a);
      default: return (b.createdOn||'').localeCompare(a.createdOn||'') || b._i-a._i;
    }
  });
  return list;
}

function renderList() {
  var list = filtered();
  var pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  if (state.page > pages) state.page = pages;
  var from = (state.page - 1) * PER_PAGE;
  var box = $("games");
  $('directory').dataset.count=list.length;
  box.innerHTML = "";
  box.className = state.view === "grid" ? "grid" : "";
  $("btn-view").textContent = "Вид: " + (state.view === "grid" ? "сетка" : "список");
  $("btn-new").className = "btn" + (state.onlyNew ? " on" : "");
  $("found").textContent = "Найдено игр: " + list.length + (devicePicker.value?' · '+deviceNames[devicePicker.value]:'');
  $('clear-filters').hidden=!(state.q || state.onlyNew || selectedGenres.size || selectedSubs.size ||
    state.cat!=='Все' || (!automaticDevice && devicePicker.value));
  $('btn-new').setAttribute('aria-pressed',String(state.onlyNew));
  if (!list.length) {
    const reset = el('button','btn','Показать все игры');
    reset.onclick = showAll;
    box.append(el('p','','Ничего не найдено. Измените запрос или сбросьте фильтры.'),reset);
  }
  list.slice(from, from + PER_PAGE).forEach(function (g) { box.appendChild(card(g)); });
  var pager = $("pager");
  pager.innerHTML = "";
  if (pages > 1) {
    function pbtn(label, p, active) {
      var a = el("a", active ? "pg on" : "pg", label);
      a.href = "#games";
      a.onclick = function (e) { e.preventDefault(); state.page = p; renderList(); location.hash = "games"; };
      pager.appendChild(a);
    }
    pager.appendChild(el("span", "", "Страницы: "));
    if (state.page > 1) pbtn("<<", state.page - 1);
    var start = Math.max(1, state.page - 4), end = Math.min(pages, state.page + 4);
    if (start > 1) { pbtn("1", 1); if (start > 2) pager.appendChild(el("span", "", " ... ")); }
    for (var p = start; p <= end; p++) pbtn(String(p), p, p === state.page);
    if (end < pages) { if (end < pages - 1) pager.appendChild(el("span", "", " ... ")); pbtn(String(pages), pages); }
    if (state.page < pages) pbtn(">>", state.page + 1);
  }
}

/* ---------- вкладки категорий ---------- */
function renderSubgenres() {
  const box = $('subgenres');
  box.replaceChildren();
  const groups = new Map();
  for (const game of categoryPool().filter(matchesDevice)) {
    for (const {name,subgenres} of game.genres) {
      if (!subgenres.length || (selectedGenres.size && !selectedGenres.has(name))) continue;
      if (!groups.has(name)) groups.set(name,new Map());
      const counts = groups.get(name);
      for (const sub of new Set(subgenres)) counts.set(sub,(counts.get(sub) || 0)+1);
    }
  }
  for (const [parent,selected] of selectedSubs) {
    for (const sub of selected) if (!groups.get(parent)?.has(sub)) selected.delete(sub);
    if (!selected.size) selectedSubs.delete(parent);
  }
  box.hidden = !groups.size;
  if (!groups.size) {
    requireAllSubs = false;
    subQuery = '';
    return;
  }
  const header = el('div','win sub-heading');
  const toggle = el('button','sub-toggle');
  const clear = el('button','sub-clear','Сбросить все');
  clear.setAttribute('aria-label','Сбросить поджанры');
  const grid = el('div','sub-grid');
  grid.id = 'sub-options';
  toggle.setAttribute('aria-controls',grid.id);
  header.append(toggle,clear);
  const chips=el('div','sub-chips');
  const mode=el('button','sub-clear');
  mode.type='button';
  mode.onclick=()=>{
    requireAllSubs=!requireAllSubs;
    state.page=1;
    updateHeader();
    renderList();
  };
  header.insertBefore(mode,clear);
  box.append(header,chips,grid);
  const groupButtons = new Map();
  const groupToggles = new Map();
  function updateHeader() {
    for (const [parent,button] of groupToggles) {
      const count=selectedSubs.get(parent)?.size || 0;
      button.textContent=parent+(count?' ('+count+')':'');
      button.classList.toggle('has-choice',count>0);
    }
    for (const [parent,button] of groupButtons) {
      button.hidden = !selectedSubs.has(parent);
    }
    const chosen = [...selectedSubs.values()].flatMap(set=>[...set]);
    chips.hidden = !chosen.length;
    clear.hidden = !chosen.length && !subQuery;
    chips.replaceChildren();
    mode.hidden=chosen.length<2;
    if (mode.hidden) requireAllSubs=false;
    mode.textContent=requireAllSubs?'Совпадение: все':'Совпадение: любое';
    mode.title='Переключить способ отбора игр';
    mode.setAttribute('aria-pressed',String(requireAllSubs));
    for (const [parent,names] of selectedSubs) for (const name of names) {
      const chip=el('button','sub-tag',parent+' › '+name+' ×');
      chip.type='button';
      chip.setAttribute('aria-label','Убрать '+parent+' — '+name);
      chip.onclick=()=>{
        names.delete(name);
        if (!names.size) selectedSubs.delete(parent);
        state.page=1;
        renderSubgenres();
        renderList();
        (box.querySelector('.sub-chips button')||box.querySelector('.sub-toggle')).focus({preventScroll:true});
      };
      chips.append(chip);
    }
    grid.hidden = subsCollapsed;
    toggle.setAttribute('aria-expanded',String(!subsCollapsed));
    toggle.textContent = 'Поджанры'+(chosen.length ? ' ('+chosen.length+')' : '');

  }
  toggle.onclick = () => {
    subsCollapsed = !subsCollapsed;
    savePref('subsCollapsed',subsCollapsed);
    updateHeader();
  };
  clear.onclick = () => {
    selectedSubs.clear();
    openSubgroups.clear();
    subQuery = '';
    state.page = 1;
    renderSubgenres();
    renderList();
    box.querySelector('.sub-toggle').focus({preventScroll:true});
  };
  for (const [parent,names] of [...groups].sort(([a],[b])=>a.localeCompare(b,'ru'))) {
    const row = el('div','sub-row');
    row.setAttribute('role','group');
    row.setAttribute('aria-label',parent);
    const selected = selectedSubs.get(parent) || new Set();
    const heading = el('div','sub-group-heading');
    const button=el('button','sub-group-toggle');
    button.type='button';
    const choices=el('div','sub-choices');
    choices.id='sub-choices-'+groupToggles.size;
    button.setAttribute('aria-controls',choices.id);
    function expand(open) {
      button.setAttribute('aria-expanded',String(open));
      choices.hidden=!open;
    }
    expand(openSubgroups.has(parent));
    button.onclick=()=>{
      const open=choices.hidden;
      if (open) openSubgroups.add(parent);
      else openSubgroups.delete(parent);
      expand(open);
    };
    groupToggles.set(parent,button);
    heading.append(button);
    if (groups.size>1) {
      const reset = el('button','sub-group-reset','Снять');
      reset.type='button';
      reset.setAttribute('aria-label','Снять все поджанры жанра «'+parent+'»');
      reset.hidden=!selected.size;
      reset.onclick=()=>{
        selected.clear();
        selectedSubs.delete(parent);
        for (const check of row.querySelectorAll('input')) check.checked=false;
        state.page=1;
        updateHeader();
        renderList();
        button.focus({preventScroll:true});
      };
      groupButtons.set(parent,reset);
      heading.append(reset);
    }
    row.append(heading,choices);
    for (const [name,count] of [...names].sort(([a],[b])=>a.localeCompare(b,'ru'))) {
      const label = el('label');
      const check = el('input');
      check.type = 'checkbox';
      check.checked = selected.has(name);
      check.onchange = () => {
        if (check.checked) selected.add(name);
        else selected.delete(name);
        if (selected.size) selectedSubs.set(parent,selected);
        else selectedSubs.delete(parent);
        state.page = 1;
        updateHeader();
        renderList();
      };
      label.append(check, el('span','',name), el('small','','('+count+')'));
      choices.append(label);
    }
    grid.append(row);
  }
  if (grid.querySelectorAll('label').length > 1) {
    const search = el('input','sub-search');
    search.type = 'search';
    search.value = subQuery;
    search.placeholder = 'Найти жанр или поджанр…';
    search.onkeydown = event=>{
      if (event.key==='Enter') {
        event.preventDefault();
        grid.querySelector('.sub-row:not([hidden]) .sub-choices:not([hidden]) label:not([hidden]) input')?.click();
      }
      if (event.key==='Escape') {
        event.preventDefault();
        event.stopPropagation();
        search.value='';
        search.oninput();
      }
    };
    search.setAttribute('aria-label','Найти поджанр');
    const empty = el('div','sub-empty','Поджанры не найдены');
    empty.hidden = true;
    grid.prepend(search,empty);
    search.oninput = () => {
      subQuery = search.value;
      clear.hidden = !selectedSubs.size && !subQuery;
      const normalize = s=>s.toLowerCase().replaceAll('ё','е');
      const terms = normalize(search.value.trim()).split(/\s+/);
      for (const row of grid.querySelectorAll('.sub-row')) {
        const parent = row.getAttribute('aria-label');
        for (const label of row.querySelectorAll('label')) {
          const text=normalize(parent+' '+label.querySelector('span').textContent);
          label.hidden=!terms.every(term=>text.includes(term));
        }
        row.hidden = !row.querySelector('label:not([hidden])');
        const open=Boolean(subQuery.trim()) || openSubgroups.has(parent);
        row.querySelector('.sub-choices').hidden=!open;
        groupToggles.get(parent).setAttribute('aria-expanded',String(open));
      }
      empty.hidden = !!grid.querySelector('.sub-row:not([hidden])');
    };
    if (subQuery) search.oninput();
  } else {
    subQuery = '';
  }
  updateHeader();
}
function renderCats() {
  var tabs = $("tabs"), side = $("catlist");
  tabs.innerHTML = ""; side.innerHTML = "";
  const total = GAMES.length + (rememberAdult ? restricted.length : 0);
  $('total-games').textContent = total;
  $('adult-toggle').hidden = !restricted.length;
  $('adult-toggle').textContent = rememberAdult ? '🔒 Скрыть 18+' : state.cat===adult ? '🔒 Выйти из 18+' : '🔒 18+';
  const visible = catalogPool().filter(matchesDevice);
  var names = ["Все",...new Set(visible.flatMap(g=>g.genres.map(item=>item.name))),"Избранное"];
  for (const name of selectedGenres) if (!names.includes(name)) selectedGenres.delete(name);
  if (rememberAdult && restricted.length) names.splice(-1,0,adult);
  names.forEach(function (name) {
    var count = name === adult ? restricted.filter(matchesDevice).length :
      name === "Все" ? visible.length :
      name === "Избранное" ? visible.filter(g=>favs.includes(g.id)).length :
      visible.filter(g=>hasGenre(g,name)).length;
    const label = (name===adult ? '18+' : name) + " (" + count + ")";
    const active = selectedGenres.size ? selectedGenres.has(name) : state.cat===name;
    const t = el('button','tab'+(active?' on':''),label);
    t.setAttribute('aria-pressed',String(active));
    t.type = 'button';
    t.onclick = () => {
      const index = [...tabs.children].indexOf(t);
      setCat(name);
      tabs.children[index]?.focus({preventScroll:true});
    };
    tabs.appendChild(t);
    var li = el("li");
    var a = el("a", "", name===adult?'18+':name);
    a.append(el('small','cat-number',String(count)));
    a.href = "#games";
    a.classList.toggle('selected-genre',active);
    a.onclick = function (e) { e.preventDefault(); setCat(name); location.hash = "games"; };
    li.appendChild(a);
    side.appendChild(li);
  });
  renderSubgenres();
}
const dialog = $('adult-dialog'), answer = $('adult-answer');
function challenge(id) {
  const a = rnd(11), b = rnd(11), plus = rnd(2);
  const x = plus ? rnd(11-b) : Math.max(a,b);
  const y = plus ? b : Math.min(a,b);
  $('adult-task').textContent = x + (plus ? ' + ' : ' − ') + y + ' =';
  answer.value = '';
  if (!dialog.open) {
    $('adult-confirm').checked = false;
    $('adult-remember').disabled = isPreview;
    $('adult-remember').checked = false;
    $('adult-error').textContent = '';
    dialog.showModal();
  }
  answer.focus();
  $('adult-form').onsubmit = event=>{
    event.preventDefault();
    if (answer.valueAsNumber !== (plus ? x+y : x-y)) {
      $('adult-error').textContent = 'Неверно. Попробуйте ещё раз.';
      return challenge(id);
    }
    if ($('adult-remember').checked) {
      save('io_adult',true);
      rememberAdult = !isPreview && load('io_adult',false);
      if (!rememberAdult) {
        $('adult-remember').checked = false;
        $('adult-error').textContent = 'Браузер не сохранил настройку. Вы можете войти без запоминания.';
        return;
      }
    }
    dialog.close();
    state.q = $('search').value = '';
    state.onlyNew = false;
    setCat(restricted.length ? adult : 'Все');
    const game = restricted.find(g=>g.id===id);
    if (game) play(game);
  };
}
$('adult-cancel').onclick = ()=>dialog.close();
function hideAdult() {
  rememberAdult = false;
  if (currentGame && isRestrictedGame(currentGame)) closePlayer();
  goHome();
}
$('adult-toggle').onclick = ()=>{
  if (rememberAdult || state.cat===adult) {
    save('io_adult',false);
    hideAdult();
  } else challenge();
};
function setCat(name) {
  subQuery = '';
  if (name===adult || name==='Все' || name==='Избранное') {
    state.cat = name;
    selectedGenres.clear();
    selectedSubs.clear();
  } else {
    if (state.cat!=='Все') selectedSubs.clear();
    // При переходе из общего списка сохраняем только поджанры выбранного жанра.
    if (!selectedGenres.size) {
      for (const parent of selectedSubs.keys()) if (parent!==name) selectedSubs.delete(parent);
    }
    state.cat = 'Все';
    if (selectedGenres.has(name)) {
      selectedGenres.delete(name);
      selectedSubs.delete(name);
    } else selectedGenres.add(name);
  }
  setAdultInbox?.(rememberAdult || name===adult);
  applyDeviceDefault(name===adult ? restricted : GAMES);
  state.page = 1;
  renderAll();
}

/* ---------- игра дня ---------- */
let lastDay, featuredId;
function dayNumber(d) {
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
}
// Перемешиваем каталог по циклам. На границе циклов исключаем повтор.
function pickDaily(day, pool) {
  const manual = pool.find(game=>game.id===content.daily);
  if (manual || pool.length<2) return manual || pool[0];
  const n = pool.length;
  if (n===2) return pool[day%2];
  const cycle = Math.floor(day/n);
  function shuffle(round) {
    const list = pool.slice();
    let seed = Math.imul(round,2654435761) >>> 0;
    for (let i=n-1;i>0;i--) {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
      const j = Math.floor(seed/4294967296*(i+1));
      [list[i],list[j]] = [list[j],list[i]];
    }
    return list;
  }
  const list = shuffle(cycle);
  if (list[0]===shuffle(cycle-1)[n-1]) [list[0],list[1]] = [list[1],list[0]];
  return list[day%n];
}
function renderGotd() {
  var box = $("gotd");
  const today=dayNumber(new Date());
  if(today!==lastDay)featuredId=null;
  lastDay=today;
  const pool=GAMES.filter(matchesDevice);
  const daily=pickDaily(lastDay,pool);
  if (!box.parentElement) return;
  box.parentElement.hidden=!daily;
  if(!daily)return;
  const slides=[daily,...pool.filter(g=>g!==daily)];
  const current=Math.max(0,slides.findIndex(g=>g.id===featuredId));
  const show=index=>{
    featuredId=slides[(index+slides.length)%slides.length].id;
    renderGotd();
  };
  formatted(document.querySelector('.gotd-title'),current===0?SITE.gameOfDay:'★ ЕЩЁ ИГРЫ ★');
  box.replaceChildren(card(slides[current]));
  $('hit-prev').hidden=$('hit-next').hidden=$('hit-pages').hidden=slides.length<2;
  $('hit-prev').onclick=()=>show(current-1);
  $('hit-next').onclick=()=>show(current+1);
  const pages=$('hit-pages');
  pages.replaceChildren();
  const first=Math.max(0,Math.min(current-4,slides.length-9));
  slides.slice(first,first+9).forEach((game,k)=>{
    const i=first+k;
    const page=el('button','',String(i+1));
    page.title=game.plainTitle;
    page.setAttribute('aria-label','Показать — '+game.plainTitle);
    page.setAttribute('aria-pressed',String(i===current));
    addIcon(page,game);
    page.onclick=()=>{show(i);pages.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})};
    pages.append(page);
  });
  if(current){
    const back=el('button','','К игре дня');
    back.onclick=()=>show(0);
    pages.append(back);
  }
}

/* ---------- топ-10 и избранное ---------- */
function renderTop() {
  var ol = $("top10");
  ol.innerHTML = "";
  GAMES.filter(matchesDevice).sort(function (a, b) { return (plays[b.id] || 0) - (plays[a.id] || 0) || a._i - b._i; })
    .slice(0, SETTINGS.top10Count).forEach(function (g) {
      var li = el("li");
      var a = el("a", "", g.title);
      addIcon(a,g);
      a.href = "#";
      a.onclick = function (e) { e.preventDefault(); play(g); };
      li.appendChild(a);
      li.appendChild(el("small", "", " (" + playCount(g.id) + ")"));
      ol.appendChild(li);
    });
}
function renderFavs() {
  var box = $("favlist");
  box.innerHTML = "";
  const visible = catalogPool();
  var items = favs.map(id=>visible.find(game=>game.id===id)).filter(Boolean);
  if (!items.length) { box.innerHTML = "<i>Пусто. Нажми звёздочку у игры.</i>"; return; }
  items.slice(0, SETTINGS.favMax).forEach(function (g) {
    var d = el("div");
    var a = el("a", "", "★ " + g.title);
    addIcon(a,g);
    a.href = "#";
    a.onclick = function (e) { e.preventDefault(); play(g); };
    d.appendChild(a);
    box.appendChild(d);
  });
}

function renderAll() { renderCats(); renderList(); renderGotd(); renderTop(); renderFavs(); }

/* ---------- поиск / сортировка ---------- */
$("search").oninput = function () { state.q = this.value; state.page = 1; renderList(); };
$('search').onkeydown=event=>{
  if (event.isComposing) return;
  if (event.key==='Escape') {
    event.preventDefault();
    event.stopPropagation();
    $('search').value='';
    $('search').oninput();
  } else if (event.key==='Enter' && state.q.trim()) {
    const matches=filtered();
    if (matches.length===1) {
      event.preventDefault();
      play(matches[0],{count:true});
    }
  }
};
$("sort").onchange = function () { state.sort = this.value; savePref("sort", state.sort); state.page = 1; renderList(); };
function goHome() {
  requireAllSubs = false;
  state.onlyNew = false;
  state.q = $("search").value = "";
  setCat("Все");
}
function showAll(){
  automaticDevice=false;
  devicePicker.value='';
  save('io_device','');
  goHome();
}
$('clear-filters').onclick=showAll;
document.querySelector('#programs a[href="#directory"]').onclick=goHome;
function renderMenu(items) {
$("menu").replaceChildren();
items.forEach(function (m, i) {
  if (i) $("menu").appendChild(document.createTextNode(" | "));
  var a = el("a", "", m.text);
  a.href = m.href === '#games' ? '#directory' : m.href || "#";
  if (m.action === "random") a.onclick = playRandom;
  else if (m.href === '#news') a.onclick = () => { news.open = true; };
  else if (m.href === '#top10') a.onclick = () => document.querySelector('.folded #top10')?.closest('.box').querySelector('.fold').click();
  else if (m.go) a.onclick = goHome;
  a.dataset.nav=m.action||m.href;
  $("menu").appendChild(a);
});
}
function refreshMenu() {
  renderMenu((design.menu || MENU).filter(item => {
    if (item.href === '#news') return newsAvailable;
    if (item.href === '#top10') return SHOW.top10 && content.headings.top10;
    return safeLink(item.href);
  }));
}
refreshMenu();
$("btn-new").onclick = function () { state.onlyNew = !state.onlyNew; state.page = 1; renderList(); };
$("btn-view").onclick = function () { state.view = state.view === "grid" ? "list" : "grid"; savePref("view", state.view); renderList(); };
function resetFilters() {
  automaticDevice = true;
  save('io_device','auto');
  state.sort = SETTINGS.defaultSort; state.onlyNew = false;
  state.view = SETTINGS.defaultView;
  savePref("view",state.view);
  savePref("sort", state.sort);
  $("sort").value = state.sort;
  goHome();
}
$("btn-reset").onclick = resetFilters;
$("btn-clear-favs").onclick = function () {
  if (confirm("Очистить избранное?")) { favs = []; save("io_favs", favs); renderAll(); }
};
syncPlays();
document.addEventListener('visibilitychange',()=>{ if (!document.hidden) syncPlays(); });
setInterval(()=>{ if (!document.hidden) syncPlays(); },60000);

/* ---------- реклама ---------- */
var FAKE_COLORS = [["#ff0000", "#ffcc00"], ["#0066ff", "#00ccff"], ["#009900", "#99ff00"], ["#cc00cc", "#ff66ff"], ["#ff6600", "#ffcc00"]];
function fakeAd(t) {
  const c = FAKE_COLORS[rnd(FAKE_COLORS.length)];
  var d = el("div", "fake-ad");
  d.style.background = "linear-gradient(" + c[0] + "," + c[1] + ")";
  d.appendChild(el("div", "t1", t[0]));
  d.appendChild(el("div", "t2", t[1]));
  d.tabIndex=0;
  d.setAttribute('role','button');
  d.title='Запустить случайную игру';
  d.onkeydown=event=>{
    if (event.key==='Enter' || event.key===' ') playRandom(event);
  };
  d.onclick = function (event) { event.preventDefault(); playRandom(); };
  return d;
}
function adKey(ad) {
  if (ad.html?.trim()) return 'html:'+ad.html.trim();
  if (!ad.img) return '';
  try {
    const url=new URL(ad.img,document.baseURI);
    url.hash='';
    if (url.origin===location.origin) url.search='';
    return url.href;
  } catch { return ''; }
}
function shuffled(items) {
  const list=items.slice();
  for (let i=list.length-1;i>0;i--) {
    const j=rnd(i+1);
    [list[i],list[j]]=[list[j],list[i]];
  }
  return list;
}
const adSlots=[], failedAds=new Set();
const fillers=SETTINGS.fakeAds===false ? [] : FAKE_ADS.map(text=>({key:'text:'+text[0],text}));
for (const box of document.querySelectorAll('.ad[data-slot]')) {
  const slot=box.dataset.slot, group=content.ads[slot];
  if (SHOW.ads===false || !group?.enabled) { box.remove(); continue; }
  const variants=group.variants || [group];
  const rotate=!isPreview && group.rotate && variants.length>1;
  const choices=rotate ? variants : [variants[group.fixed] || variants[0] || {}];
  const options=choices.map(ad=>({ad,key:adKey(ad)})).filter(item=>item.key);
  adSlots.push({box,slot,options,rotate,previous:portalStorage.get('io-ad-'+slot,true)});
}
function showAd(place,item) {
  const {box,slot}=place;
  if (item && place.current?.key===item.key) return;
  place.current=item;
  box.replaceChildren();
  box.hidden=!item;
  if (!item) {
    if (slot==='popup') $('popup-bg').style.display='none';
    return;
  }
  place.previous=item.key;
  portalStorage.set('io-ad-'+slot,item.key,true);
  if (item.text) { box.append(fakeAd(item.text)); return; }
  const {ad}=item;
  if (ad.html?.trim()) {
    const frame = el('iframe');
    frame.title = 'Рекламный виджет';
    frame.sandbox = 'allow-scripts allow-popups';
    frame.referrerPolicy = 'no-referrer';
    frame.srcdoc = '<!doctype html><meta charset="utf-8"><style>body{margin:0}</style>'+ad.html;
    box.replaceChildren(frame);
    return;
  }

  var a = el("a");
  if (/^https?:\/\//i.test(ad.url)) {
    a.href = ad.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }
  const video = ad.video || /\.mp4(?:[?#]|$)/i.test(ad.img);
  const img = video ? el('video') : new Image();
  if (video) {
    img.muted = img.loop = img.autoplay = img.playsInline = true;
    img.setAttribute('aria-label','Реклама');
  }
  img.alt = "Реклама";
  img.onerror = function () {
    if (place.current!==item) return;
    failedAds.add(item.key);
    distributeAds(false);
  };
  img.src = ad.img;
  a.appendChild(img);
  box.appendChild(a);
}
// Сначала распределяем настоящие баннеры, затем заполняем свободные
// места разными шутками. Одинаковые ссылки у разных картинок допустимы.
function distributeAds(timed,previewSlot) {
  const owners=new Map(), plan=new Map(), candidates=new Map();
  const slots=shuffled(adSlots);
  const priority=p=>p.slot===previewSlot ? 0 : !p.rotate ? 1 :
    !p.previous || p.previous.startsWith('text:') ? 2 : 3;
  slots.sort((a,b)=>priority(a)-priority(b));
  for (const place of slots) {
    const {box,current,options}=place;
    if (current && !failedAds.has(current.key) && !isPreview &&
        (!timed || box.contains(document.activeElement) || box.matches(':hover'))) {
      owners.set(current.key,place);
      plan.set(place,current);
    } else {
      candidates.set(place,shuffled(options.filter(item=>!failedAds.has(item.key))));
    }
  }
  // Если баннер занят, его можно отдать этому месту, только если для
  // предыдущего места есть другой допустимый вариант.
  function assign(place,seen,allowPrevious) {
    for (const item of candidates.get(place) || []) {
      if (seen.has(item.key) || (!allowPrevious && item.key===place.previous)) continue;
      seen.add(item.key);
      const owner=owners.get(item.key);
      if (!owner || assign(owner,seen,allowPrevious)) {
        owners.set(item.key,place);
        plan.set(place,item);
        return true;
      }
    }
    return false;
  }
  for (const place of slots) {
    if (!plan.has(place) && !place.rotate) assign(place,new Set(),true);
  }
  for (const allowPrevious of [false,true]) {
    for (const place of slots) {
      if (!plan.has(place) && place.rotate) assign(place,new Set(),allowPrevious);
    }
  }
  for (const place of slots) {
    if (plan.has(place)) continue;
    const free=shuffled(fillers.filter(item=>!owners.has(item.key)));
    const item=free.find(item=>item.key!==place.previous) || free[0];
    if (item) {
      plan.set(place,item);
      owners.set(item.key,place);
    }
  }
  for (const place of slots) showAd(place,plan.get(place));
}
distributeAds(false);
let adTimer;
function scheduleAds() {
  clearTimeout(adTimer);
  if (isPreview || document.hidden || !adSlots.length) return;
  adTimer=setTimeout(()=>{
    if (!document.hidden && $('player-bg').style.display!=='block') distributeAds(true);
    scheduleAds();
  },20000+rnd(25001));
}
if (!isPreview && adSlots.length) {
  document.addEventListener('visibilitychange',scheduleAds);
  scheduleAds();
}

/* ---------- счётчик, часы, онлайн ---------- */
var DAYS = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];
function tick() {
  var d = new Date();
  updateBackdrop(d);
  if (dayNumber(d)!==lastDay) renderGotd();
  $("clock").textContent = pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
  $('tray').textContent=pad2(d.getHours())+':'+pad2(d.getMinutes());
  $("date").textContent = pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + "." + d.getFullYear() + ", " + DAYS[d.getDay()];
}
tick(); setInterval(tick, 1000);
/* ---------- анекдот, гороскоп, погода ---------- */
const nextJoke=withoutRepeats(), nextHoro=withoutRepeats();
function joke() { formatted($("joke"),nextJoke(JOKES)); }
$("btn-joke").onclick = joke; joke();
function horo() { formatted($("horo"),nextHoro(HOROSCOPES)); }
$("zodiac").onchange = horo; $("btn-horo").onclick = horo; horo();
$('poll').append(voting.widget('poll'));
if (!isPreview) voting.sync();

// Пейджер работает в этой вкладке, без сетевых запросов.
function showClubScore(){
  const count = Object.keys(load('club2000',{})?.medals || {}).length;
  $('club-stars').textContent = count ? 'Твои звёзды ★ '+count+'/11' : 'Собери 11 звёзд!';
}
showClubScore();
window.addEventListener('pageshow',showClubScore);
window.addEventListener('storage',event=>{ if (event.key==='club2000') showClubScore(); });
const buddy = $('buddy'), chat = $('chatlog');
let secretNumber = 0, guesses = 0;
const moves=['камень','ножницы','бумага'];
let wins=0,losses=0;
const nextSuggestion=withoutRepeats();
function writeMessage(text, user=false, game=null) {
  const row = document.createElement('p');
  const sender = document.createElement('b');
  sender.textContent = (user?'Ты':'Пиксель')+' ['+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})+'] ';
  row.append(sender,text);
  if (user) row.className = 'mine';
  if (game) {
    const button = el('button','btn btn-s','► '+game.plainTitle);
    button.onclick = ()=>{
      const actual = getGame(game.id);
      if (!actual) return writeMessage('Похоже, этой игры больше нет в каталоге.');
      buddy.close();
      play(actual,{count:true});
    };
    row.append(' ',button);
  }
  chat.append(row);
  if (chat.children.length>50) chat.firstChild.remove();
  chat.scrollTop=chat.scrollHeight;
}
function reply(text) {
  const key = text.trim().toLowerCase();
  if (!key) return;
  writeMessage(text,true);
  if (key==='ник дня') {
    const adjectives=['Шустрый','Сонный','Пиксельный','Рыжий','Лунный','Ламповый','Космический'];
    const nouns=['Модем','Пельмень','Джойстик','Барсик','Кактус','Пингвин','Сапёр','Курсор'];
    const day=dayNumber(new Date());
    return writeMessage('Твой ник на сегодня — '+adjectives[day%7]+'_'+nouns[day%8]+'_'+(day%100)+'. Завтра выдам новый!');
  }
  if (key==='дуэль') {
    wins=losses=0;
    $('duel').hidden=false;
    return writeMessage('Камень, ножницы, бумага! Играем до трёх побед. Твой ход.');
  }
  if (key==='хватит' && !$('duel').hidden) {
    $('duel').hidden=true;
    return writeMessage('Перемирие! Счёт '+wins+' : '+losses+'.');
  }
  if (!$('duel').hidden && moves.includes(key)) {
    const bot=rnd(3), result=(bot-moves.indexOf(key)+3)%3;
    if (result===1) wins++;
    if (result===2) losses++;
    const done=wins===3 || losses===3;
    $('duel').hidden=done;
    const outcome=done ? (wins===3?'Ты выиграл дуэль!':'Победа Пикселя!') :
      ['Ничья.','Твоё очко!','Моё очко!'][result];
    return writeMessage('У меня '+moves[bot]+'. '+outcome+' Счёт '+wins+' : '+losses+'.');
  }
  if (key==='угадай число') {
    secretNumber = 1+rnd(100);
    guesses=0;
    return writeMessage('Загадал число от 1 до 100. Попробуй за семь попыток!');
  }
  if (secretNumber && /^\d+$/.test(key)) {
    const n = Number(key);
    if (n<1 || n>100) return writeMessage('Нужно число от 1 до 100.');
    guesses++;
    if (n===secretNumber) {
      secretNumber=0;
      return writeMessage('Точно! Попыток — '+guesses+'. За это тебе мегабайт удачи!');
    }
    if (guesses>=7) {
      writeMessage('Это было число '+secretNumber+'. Сыграем ещё?');
      secretNumber=0;
      return;
    }
    return writeMessage((n<secretNumber?'Больше!':'Меньше!')+' Осталось '+(7-guesses)+'.');
  }
  if (/привет|здравств|куку|^ку$/.test(key)) return writeMessage('Привет! Модем на месте, чайник закипел. Сыграем?');
  if (key==='кости') {
    const a=1+rnd(6),b=1+rnd(6);
    return writeMessage('У тебя '+a+', у меня '+b+'. '+(a===b?'Ничья!':a>b?'Ты победил!':'Моя взяла!'));
  }
  if (/анекдот|шутк/.test(key) && JOKES.length) return writeMessage(plainText(nextJoke(JOKES)));
  if (key==='монетка') return writeMessage(rnd(2)?'Орёл!':'Решка!');
  if (key==='помощь') return writeMessage('Напиши название или жанр игры, «кости», «монетка», «угадай число» или «анекдот». Клавиша / открывает поиск. Enter запускает единственную найденную игру.');
  if (key==='пинг' || key==='ping') return writeMessage('Понг! До соседней вкладки и обратно.');
  const random = /поиграть|случайная/.test(key);
  const pool = GAMES.filter(g=>matchesDevice(g) && (random || (g.plainTitle+' '+g.cat).toLowerCase().includes(key)));
  if (!pool.length) return writeMessage('Не нашёл. Попробуй другое название или смени устройство в каталоге.');
  const id=nextSuggestion(pool.map(g=>g.id));
  writeMessage('Как насчёт этой игры?',false,pool.find(g=>g.id===id));
}
$('buddy-open').onclick = ()=>{
  buddy.showModal();
  if (!chat.children.length) writeMessage('Привет! Я Пиксель, местный бот. Подскажу игру по названию или жанру.');
  $('chat-line').focus();
};
$('buddy-close').onclick = ()=>buddy.close();
$('chat-form').onsubmit = e=>{
  e.preventDefault();
  reply($('chat-line').value);
  $('chat-line').value='';
};
for(const button of buddy.querySelectorAll('.retro-actions button')) button.onclick=()=>reply(button.textContent);

/* ---------- кнопки закладок ---------- */
$("btn-share").onclick = function (e) {
  e.preventDefault();
  var u = location.href.split("#")[0];
  if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { alert("Ссылка скопирована: " + u); }, function () { prompt("Скопируй ссылку:", u); });
  else prompt("Скопируй ссылку:", u);
};
window.addEventListener("scroll", function () { $("btn-top").style.display = window.pageYOffset > 300 ? "block" : "none"; });
$("btn-top").onclick = function () { window.scrollTo(0, 0); };
$("btn-bookmark").onclick = function (e) { e.preventDefault(); alert("Нажмите Ctrl+D чтобы добавить IgriOnlain в закладки!"); };
$("btn-start").onclick = function (e) { e.preventDefault(); alert("Ваш браузер запретил это действие. Сделайте стартовой вручную :-)"); };

/* ---------- полоска загрузки ---------- */
(function () {
  var f = $("loadfill"), w = 0;
  var t = setInterval(function () {
    w += rnd(15) + 5;
    if (w >= 100) { w = 100; clearInterval(t); setTimeout(function () { $("loadbar").style.display = "none"; }, 300); }
    f.style.width = w + "%";
  }, 80);
})();

setupSeasons(SETTINGS,SHOW,reduceMotion);

/* ---------- звёздочки за мышкой ---------- */
(function () {
  var chk = $("chk-trail"), last = 0;
  if (!chk.isConnected || SHOW.trail === false) return;
  chk.checked = prefs.trail !== undefined ? prefs.trail : (SETTINGS.trailDefaultOn && !reduceMotion);
  chk.addEventListener("change", function () { savePref("trail", chk.checked); });
  const layer = el("div","trail-layer");
  layer.setAttribute("aria-hidden","true");
  document.body.append(layer);
  document.addEventListener("mousemove", function (e) {
    if (!chk.checked || prefs.quiet) return;
    var now = Date.now();
    if (now - last < SETTINGS.trailEveryMs) return;
    last = now;
    var s = el("span", "trail", SETTINGS.trailChars[rnd(SETTINGS.trailChars.length)]);
    s.style.left = e.clientX + "px";
    s.style.top = e.clientY + "px";
    s.style.color = SETTINGS.trailColors[rnd(SETTINGS.trailColors.length)];
    layer.appendChild(s);
    setTimeout(function () { s.remove(); }, 700);
  });
})();

/* ---------- попап ---------- */
const popupSeen = portalStorage.get("io_popup",true) === "1";
if (!isPreview && SETTINGS.popupDelaySec && !popupSeen && $("popup-bg").querySelector(".ad:not([hidden])")) {
  setTimeout(function () {
    if (document.querySelector("dialog[open]") || prefs.quiet || !$("celebration").hidden || !$("popup-bg").querySelector(".ad:not([hidden])") || $("player-bg").style.display === "block") return;
    $('popup-toggle').setAttribute('aria-expanded',String(!matchMedia('(max-width:760px)').matches));
    $("popup-bg").style.display = "block";
    portalStorage.set("io_popup","1",true);
  }, SETTINGS.popupDelaySec * 1000);
}
$("popup-toggle").onclick = function () {
  this.setAttribute('aria-expanded',String(this.getAttribute('aria-expanded')!=='true'));
};
$("popup-close").onclick = function (e) { e.preventDefault(); $("popup-bg").style.display = "none"; };
$("popup-bg").onclick = function (e) { if (e.target === this) this.style.display = "none"; };

const prikoly=initPrikoly({$,load,save,getGames:()=>GAMES});
const radio=initDialup({$,prefs,savePref,isPreview,music:content.music,favorites:()=>{
  state.q=$('search').value='';
  state.onlyNew=false;
  setCat('Избранное');
}});

renderAll();

if (isPreview) {
  window.addEventListener('message',event=>{
    if (event.origin!==location.origin || event.source!==parent || event.data?.type!=='io-show-ad') return;
    const slot = event.data.slot;
    distributeAds(false,slot);
    const box = [...document.querySelectorAll('.ad[data-slot]')].find(node=>node.dataset.slot===slot);
    $('popup-bg').style.display = box && slot==='popup' ? 'block' : 'none';
    box?.scrollIntoView({block:'center'});
  });
  parent.postMessage('io-rendered',location.origin);
}
/* ссылка на конкретную игру: index.html#play=game1.html */
(function () {
  var m = /^#play=([^&]+)(?:&v=(.*))?$/.exec(location.hash);
  if (!m) return;
  let id;
  try { id = decodeURIComponent(m[1]); } catch { return; }
  const target = cards.find(game=>game.id===id);
  if (target && m[2]) {
    const name = new URLSearchParams(location.hash.slice(1)).get('v');
    const version = target.versions.find(v=>v.name===name);
    if (version) target.file = version.file;
  }
  var g = getGame(id);
  if (g) play(g);
  else if (restricted.some(game=>game.id===id)) {
    history.replaceState(null,'',location.pathname + location.search);
    if (rememberAdult) {
      setCat(adult);
      play(restricted.find(game=>game.id===id));
    } else challenge(id);
  }
})();
}
start().catch(error => {
  console.error(error);
  const retry=document.createElement('button');
  retry.type='button';
  retry.className='btn';
  retry.textContent='Повторить загрузку';
  retry.onclick=()=>location.reload();
  document.getElementById('games').replaceChildren('Не удалось загрузить каталог. ',retry);
});
