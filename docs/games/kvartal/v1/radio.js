'use strict';
function initStereo(){
 let active=false,send=()=>{};
 const commands={KeyV:'toggle',KeyB:'prev',KeyN:'next',BracketLeft:'down',BracketRight:'up'};
 function display({text,enabled,volume}){
  $('song').textContent=text;
  $('dial').textContent=enabled?'FM  •  '+volume+'%':'OFF';
 }
 if(parent!==window){
  const channel=new MessageChannel();
  channel.port1.onmessage=e=>display(e.data);
  parent.postMessage('kvartal-radio','*',[channel.port2]);
  send=command=>channel.port1.postMessage(command);
 }else if(location.protocol.startsWith('http')){
  const stream=createCarRadio(display);
  send=stream.receive;
  fetch('../../../content.json',{cache:'no-store'}).then(r=>r.json()).then(data=>stream.update(data.music))
   .catch(()=>display({text:'Нет связи с сайтом',enabled:false}));
 }
 return {
  set(on){
   if(on===active)return;
   active=on;$('stereo').hidden=!on;send(on?'enter':'leave');
  },
  key(code){if(active&&Object.hasOwn(commands,code))send(commands[code])}
 };
}
