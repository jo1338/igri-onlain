'use strict';
// Owned by the portal in sandboxed games. The frame sends controls, never media URLs.
function createCarRadio(report, mainPlayer=null){
 const player=new Audio();
 player.crossOrigin='anonymous';
 player.preload='none';
 player.volume=.38;
 let songs=[],index=0,inside=false,enabled=true,restore=false,closed=false,request=0;
 const quiet=()=>document.body.classList.contains('quiet');
 const song=()=>songs[index];
 const status=text=>{if(!closed)report({text,enabled,volume:Math.round(player.volume*100)})};
 const active=()=>inside&&enabled&&!quiet()&&!!song();
 function stop(){
  ++request;
  player.pause();
  if(restore&&mainPlayer&&!quiet())mainPlayer.play().catch(()=>{});
  restore=false;
 }
 function sync(){
  if(!active()){
   stop();
   status(quiet()?'Тихий режим':!enabled?'Выключено':'Нет треков');
   return;
  }
  if(mainPlayer&&!mainPlayer.paused){restore=true;mainPlayer.pause()}
  const id=++request;
  if(player.getAttribute('src')!==song().src)player.src=song().src;
  status(song().title);
  player.play().catch(e=>{
   if(id!==request||closed)return;
   status(e.name==='NotAllowedError'?'Нажми V для запуска':'Ошибка • N — другой трек');
   enabled=false;
  });
 }
 function update(list){
  const src=song()?.src;
  songs=(list||[]).filter(s=>s.section==='Модем'&&s.title&&s.src);
  index=Math.max(0,songs.findIndex(s=>s.src===src));
  if(inside)sync();
 }
 function receive(command){
  if(closed)return;
  switch(command){
   case 'enter':inside=true;break;
   case 'leave':inside=false;break;
   case 'toggle':enabled=!enabled;break;
   case 'next':case 'prev':
    if(!songs.length)return;
    index=(index+(command==='next'?1:-1)+songs.length)%songs.length;
    enabled=true;player.currentTime=0;break;
   case 'up':case 'down':
    player.volume=Math.min(1,Math.max(0,player.volume+(command==='up'?.1:-.1)));break;
   default:return;
  }
  sync();
 }
 player.onended=()=>{if(active())receive('next')};
 player.onerror=()=>{if(active()){enabled=false;status('Ошибка • N — другой трек')}};
 document.addEventListener('quietchange',sync);
 return {receive,update,close(){
  closed=true;stop();document.removeEventListener('quietchange',sync);
  player.onerror=player.onended=null;player.removeAttribute('src');player.load();
 }};
}
