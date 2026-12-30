'use strict';

const deviceNames = {pc:'Компьютер', phone:'Телефон', vr:'VR-шлем'};
function gameDevices(game) {
  return Object.keys(deviceNames).filter(key => (game?.devices || ['pc']).includes(key));
}

// Отдельный вход в шлеме относится к выбранной версии, а не ко всей игре.
function headsetAddress(version) {
  if (!version) return '';
  if (version.link) {
    const url=version.vrUrl || version.link.page || version.link.url;
    return /^https:\/\//i.test(url) && safeLink(url) ? url : '';
  }
  const file=version.vrFile || version.file;
  if (!/^games\//.test(file)) return '';
  try {
    const root=new URL('games/',document.baseURI);
    return new URL(file,document.baseURI).href.startsWith(root.href) ? file : '';
  } catch { return ''; }
}

// Только эти маркеры создают элементы. HTML пользователя остаётся текстом.
const textFormats = [
  ['Ж','Жирный','**','b'], ['К','Курсив','[i]','i'],
  ['Ч','Подчёркивание','__','u'], ['З','Зачёркивание','~~','s'],
  ['Маркер','Выделить цветом','==','mark'], ['Код','Моноширинный','`','code'],
  ['А+','Крупный текст','[big]','span','large'], ['А−','Мелкий текст','[small]','small'],
  ['Красный','Красный','[red]','span','red'], ['Синий','Синий','[blue]','span','blue'],
  ['Зелёный','Зелёный','[green]','span','green'],
  ['Центр','По центру','[center]','span','center'], ['Вправо','По правому краю','[right]','span','right'],
  ['Мигать','Мигающий текст','#','span','blink']
].map(([label,title,open,tag,style])=>({
  label,title,open,tag,style,close:open.startsWith('[') ? '[/'+open.slice(1) : open
}));
const formatTokens = new Map();
for (const format of textFormats) {
  formatTokens.set(format.open,format);
  formatTokens.set(format.close,format);
}
const tokenPattern = new RegExp([...formatTokens.keys()].map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g');
function formatted(node, value) {
  const text = String(value ?? '');
  const stack = [{node}];
  node.replaceChildren();
  let start = 0;
  for (const match of text.matchAll(tokenPattern)) {
    const token = match[0], format = formatTokens.get(token);
    const top = stack[stack.length-1];
    if (top.format?.tag==='code' && token!=='`') continue;
    if (match.index>start) top.node.append(text.slice(start,match.index));
    start = match.index+token.length;
    if (top.format===format && token===format.close) {
      stack.pop();
      stack[stack.length-1].node.append(top.node);
    } else if (token===format.open && stack.length<20) {
      const child = document.createElement(format.tag);
      if (format.style) child.className = format.style==='blink' ? 'blink' : 'fmt-'+format.style;
      stack.push({node:child,format});
    } else top.node.append(token);
  }
  stack[stack.length-1].node.append(text.slice(start));
  while (stack.length>1) {
    const pending = stack.pop();
    stack[stack.length-1].node.append(pending.format.open,...pending.node.childNodes);
  }
  return node;
}
function plainText(value) {
  return formatted(document.createDocumentFragment(),value).textContent;
}
function safeLink(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  if (url === '@random' || url.startsWith('#')) return true;
  try {
    const parsed = new URL(url,location.href);
    return ['http:','https:'].includes(parsed.protocol) && !parsed.username && !parsed.password;
  } catch { return false; }
}

const genreKey = s=>s.trim().replace(/\s+/g,' ').toLowerCase().replaceAll('ё','е');
function gameGenres(game) {
  if (Array.isArray(game?.genres)) {
    const groups = new Map();
    for (const item of game.genres) {
      const name = typeof item==='string' ? item : item?.name;
      if (typeof name!=='string' || !name.trim()) continue;
      const key = genreKey(name);
      if (!groups.has(key)) groups.set(key,{name:name.trim(),subgenres:[]});
      const {subgenres} = groups.get(key);
      const values = Array.isArray(item.subgenres) ? item.subgenres :
        typeof item.subgenres==='string' ? item.subgenres.split(/[,;\n]/) : [];
      for (const sub of values) {
        if (typeof sub!=='string' || !sub.trim()) continue;
        if (!subgenres.some(s=>genreKey(s)===genreKey(sub))) subgenres.push(sub.trim());
      }
    }
    return [...groups.values()];
  }
  const legacy = typeof game?.genre==='string' ? game.genre.trim() : '';
  if (!legacy || /^(?:18\s*\+(?:\s*NSFW)?|NSFW)$/i.test(legacy)) return [];
  return [{name:legacy,subgenres:[]}];
}

function isRestrictedGame(game) {
  return game.adult === true || /nsfw|18\s*\+/i.test(game.genre);
}

// Один URL для браузера и сервера голосования в пределах короткого интервала.
function publicDataURL(file) {
  return file+'?rev='+Math.floor(Date.now()/15000);
}

function setupInbox(catalog, content, load, save, preview=false, refreshCatalog, openGame) {
  const byId = id => document.getElementById(id);
  const toggle = byId('mail-toggle');
  const panel = byId('mail');
  const list = byId('mail-items');
  const system = byId('push-toggle');
  const status = byId('mail-status');
  const supported = !preview && 'Notification' in window && window.isSecureContext;
  let messages = [];
  let adultMode = preview ? !!content.previewInbox : load('io_adult',false);
  let latestGames = catalog, latestData = content;
  let checking = false;
  let lastCheck = 0;

  function enabled() {
    return supported && Notification.permission === 'granted' && load('io_notify',false);
  }
  function label() {
    system.hidden = !supported;
    system.textContent = enabled() ? 'Отключить уведомления браузера' : 'Включить уведомления браузера';
  }
  function markRead(ids) {
    const read = new Set([...load('io_read',[]), ...ids]);
    save('io_read',Array.from(read).slice(-500));
    render();
  }
  function render() {
    const read = new Set(load('io_read',[]));
    const unread = messages.filter(item => !read.has(item.id));
    toggle.textContent = '✉ Входящие (' + unread.length + ')';
    toggle.classList.toggle('unread',!!unread.length);
    byId('read-mail').disabled = !unread.length;
    list.replaceChildren();
    if (!messages.length) list.textContent = 'Новых сообщений пока нет.';
    for (const item of messages) {
      const row = document.createElement('div');
      const link = document.createElement('a');
      link.href = './?update=' + encodeURIComponent(item.id);
      if (item.game) {
        link.hash = 'play='+encodeURIComponent(item.game)+(item.versionName ? '&v='+encodeURIComponent(item.versionName) : '');
      }
      formatted(link,(item.adult ? '🔞 ' : '') + item.text);
      link.onclick = event => {
        event.preventDefault();
        if (preview) return;
        markRead([item.id]);
        if (item.game && !openGame(item.game,item.versionFile)) location.assign(link.href);
      };
      row.className = read.has(item.id) ? '' : 'unread';
      row.append(new Date(item.at).toLocaleDateString('ru-RU') + ' » ',link);
      list.append(row);
    }
    label();
  }
  async function notify(item) {
    if (!enabled() || item.adult) return;
    const sent = load('io_notified',[]);
    if (sent.includes(item.id)) return;
    try {
      const note = new Notification(plainText(SITE.title),{body:plainText(item.text),tag:'igri-'+item.id});
      note.onclick = () => { window.focus(); openInbox(true); note.close(); };
      save('io_notified',[...sent,item.id].slice(-500));
    } catch {
      save('io_notify',false);
      status.textContent = 'Браузер не поддерживает системные уведомления. Откройте входящие.';
      label();
    }
  }
  function update(games, data, initial) {
    latestGames = games;
    latestData = data;
    const restricted = new Set(games.filter(isRestrictedGame).map(game=>game.id));
    const next = [];
    function add(item,game=item.game) {
      const adult = item.adult === true || restricted.has(game);
      if (adult && !adultMode) return;
      const versionName = item.versionFile && games.find(g=>g.id===game)?.versions.find(v=>v.file===item.versionFile)?.name;
      next.push({...item,game,adult,versionName});
    }
    for (const item of data.alerts || []) add(item);
    for (const game of games) {
      if (game.alert) add(game.alert,game.id);
      for (const item of game.alertHistory || []) add(item,game.id);
    }
    next.sort((a,b) => Date.parse(b.at)-Date.parse(a.at));
    if (!initial && JSON.stringify(messages) === JSON.stringify(next)) return;
    const incoming = next.filter(item => !messages.some(old => old.id === item.id));
    messages = next;
    render();
    if (!initial && incoming.length) {
      status.textContent = 'Получено сообщение! Откройте входящие.';
      const general = incoming.find(item=>!item.adult);
      if (general) notify(general);
    }
  }
  async function check() {
    if (preview || checking || Date.now()-lastCheck < 15000 || !navigator.onLine) return;
    checking = true;
    lastCheck = Date.now();
    try {
      const [games,data] = await Promise.all(['catalog.json','content.json'].map(async file => {
        const response = await fetch(publicDataURL(file),{cache:'no-cache',signal:AbortSignal.timeout?.(12000)});
        if (!response.ok) throw Error(file);
        return response.json();
      }));
      refreshCatalog(games,data);
      update(games,data,false);
    } catch { /* При обрыве связи сохраняем список до следующей проверки. */ }
    finally { checking = false; }
  }
  function openInbox(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded',String(open));
    if (open) { status.textContent = ''; check(); }
  }
  toggle.onclick = () => openInbox(panel.hidden);
  byId('read-mail').onclick = () => markRead(messages.map(item=>item.id));
  system.onclick = async () => {
    if (enabled()) save('io_notify',false);
    else {
      try {
        const permission = await Notification.requestPermission();
        save('io_notify',permission === 'granted');
        status.textContent = permission === 'granted' ? 'Уведомления включены.' : 'Разрешите уведомления в настройках браузера.';
      } catch { status.textContent = 'Уведомления недоступны в этом браузере.'; }
    }
    label();
  };
  if (preview) {
    update(catalog,content,true);
    byId('read-mail').hidden = true;
    if (content.previewInbox) openInbox(true);
    return;
  }
  window.addEventListener('storage',event => {
    if (!event.key || event.key === 'io_read' || event.key === 'io_notify') render();
  });
  update(catalog,content,true);
  setInterval(check,60000);
  window.addEventListener('online',check);
  window.addEventListener('focus',check);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) check(); });
  return active => {
    if (active===adultMode) return;
    adultMode = active;
    update(latestGames,latestData,true);
    status.textContent = '';
  };
}
