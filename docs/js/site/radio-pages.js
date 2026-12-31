'use strict';

// Вложенные страницы работают с плеером родительской вкладки.
// Сбрасываем соединение до возможного перенаправления из раздела.
if(window===top && performance.getEntriesByType('navigation')[0]?.type==='reload'){
  try{sessionStorage.removeItem('io_connected')}catch{}
}

const radioSections=['club.html','gallery.html','contacts.html','admin.html'];
const radioReturn='#radio-page=';

// При обновлении браузер запрашивает адрес раздела напрямую. Сначала
// возвращаем главную с плеером, затем восстанавливаем раздел и его якорь.
if(window===top && history.state?.radioPage){
  const file=location.pathname.split('/').pop();
  if(radioSections.includes(file)){
    try{
      if(sessionStorage.getItem('io_radio'))location.replace('./'+radioReturn+file+location.hash);
    }catch{} // Без доступа к хранилищу раздел открывается обычным способом.
  }
}

// Пока звучит радио, разделы открываются внутри той же вкладки.
// В историю записываются настоящие адреса, их можно открывать и напрямую.
function setupRadioPages($,active){
  const dialog=$('radio-page'),viewport=$('radio-viewport'),strip=$('radio-strip');
  const controls=$('radio-controls');
  const panel=controls.parentNode;
  const root=new URL('./',location.href);
  const pages=new Set(radioSections.map(name=>new URL(name,root).pathname));
  const homeTitle=document.title;
  let frame;
  function canLeave(){
    return !frame?.contentDocument || frame.contentDocument.dispatchEvent(new Event('io-leave',{cancelable:true}));
  }
  function home(url){
    if(dialog.open){
      dialog.close();
      panel.insertBefore(controls,panel.querySelector('.radio-modes'));
      viewport.replaceChildren();
      frame=null;
      document.title=homeTitle;
    }
    if(url.hash)document.getElementById(url.hash.slice(1))?.scrollIntoView({block:'center'});
    else window.scrollTo(0,0);
  }
  function open(url){
    if(!dialog.open){
      strip.append(controls);
      dialog.showModal();
    }
    const page=document.createElement('iframe');
    page.title='Раздел сайта';
    page.src=url.href;
    page.onload=()=>{
      if(page!==frame || !page.contentDocument)return;
      const doc=page.contentDocument;
      // Внешние сайты могут запрещать показ во фрейме.
      for(const link of doc.querySelectorAll('a[href]:not([target])')){
        if(link.origin!==root.origin){
          link.target='_blank';
          link.rel='noopener noreferrer';
        }
      }
      doc.addEventListener('click',follow);
      document.title=page.title=doc.title || homeTitle;
      const sync=()=>{
        if(page===frame)history.replaceState(history.state,'',doc.URL);
      };
      page.contentWindow.addEventListener('hashchange',sync);
      page.contentWindow.addEventListener('clubpage',sync);
      page.focus({preventScroll:true});
    };
    frame=page;
    viewport.replaceChildren(page);
  }
  function follow(event){
    if(event.defaultPrevented || event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
    if(!dialog.open && !active())return;
    const link=event.target.closest('a[href]');
    if(!link || link.hasAttribute('download') || (link.target && link.target!=='_self'))return;
    const url=new URL(link.href);
    if(url.origin!==root.origin || url.search)return;
    const internal=pages.has(url.pathname);
    if(!internal && !(dialog.open && (url.pathname===root.pathname || url.pathname===root.pathname+'index.html')))return;
    event.preventDefault();
    if(!canLeave())return;
    history.pushState({radioPage:internal},'',url);
    if(internal)open(url);
    else home(url);
  }
  document.addEventListener('click',follow);
  dialog.oncancel=event=>event.preventDefault();
  window.addEventListener('popstate',()=>{
    if(!canLeave()){
      history.pushState({radioPage:true},'',frame.src);
      return;
    }
    if(pages.has(location.pathname))open(new URL(location.href));
    else if(dialog.open)home(new URL(location.href));
  });
  if(location.hash.startsWith(radioReturn)){
    const path=location.hash.slice(radioReturn.length);
    if(radioSections.includes(path.split('#')[0])){
      const url=new URL(path,root);
      history.replaceState({radioPage:true},'',url);
      open(url);
    }
  }
}
