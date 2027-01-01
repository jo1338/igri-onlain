'use strict';
const colours=[
 ['Арбуз',0xfb3150],['Манго',0xff7d21],['Золото',0xffbf36],['Лайм',0x94e844],
 ['Лагуна',0x1ee2bf],['Кобальт',0x296aff],['Сирень',0xab63ff],['Фуксия',0xff48a3],
 ['Снег',0xe6eef5],['Графит',0x252734]
];
const parts=[['engine','Двигатель','+25% к разгону',350],['turbo','Закись азота','Двойной запас',500],['armor','Броня','−40% урона',450]];
let levelPicked=false,mixed=false;
const levels=[
 {limit:5.2,harm:.62,accuracy:1.39,cops:-1,time:.73,hint:'Редкие погони, меньше урона и быстрый уход от полиции.'},
 {limit:3.6,harm:1,accuracy:1,cops:0,time:1,hint:'Полиция реагирует на серию нарушений.'},
 {limit:2.75,harm:1.24,accuracy:.87,cops:1,time:1.26,hint:'Больше патрулей, выше урон и дольше поиск.'},
 {limit:2.1,harm:1.53,accuracy:.75,cops:2,time:1.56,hint:'Меткие патрули, долгие погони и высокий урон.'}
];
let level=levels[1];
const progress={effects:75,difficulty:1,paint:{},engine:false,turbo:false,armor:false,longest:0,slide:0};
let sendSave=()=>{},latestSave='',nitro=1,boost=false,slideTime=0,comboTime=0,stuntCar=null;
function selectLevel(i){
 level=levels[i];progress.difficulty=i;$('levelHint').textContent=level.hint;
 [...$('difficulty').querySelectorAll('button')].forEach((b,j)=>{
  b.setAttribute('aria-pressed',i===j);
  b.onclick=()=>{levelPicked=true;selectLevel(j);rememberGame()};
 });
}
selectLevel(1);
function effectsLevel(value){
 progress.effects=clamp(value,0,100);
 $('effects').value=progress.effects;$('effectValue').textContent=progress.effects+'%';
 if(soundscape&&mode==='play')soundscape.bus.gain.setTargetAtTime(progress.effects/100,audio.currentTime,.025);
}
$('effects').oninput=e=>{mixed=true;effectsLevel(Number(e.target.value));rememberGame()};
function rememberGame(){
 const state=JSON.stringify({...progress,cash});
 if(state!==latestSave){sendSave(state);latestSave=state}
}
function restoreGame(){
 function restore(state){
  try{
   const data=JSON.parse(state||'{}');
   if(!data||typeof data!=='object')return;
   if(!mixed&&Number.isInteger(data.effects))effectsLevel(data.effects);
   if(!levelPicked&&Number.isInteger(data.difficulty)&&levels[data.difficulty])selectLevel(data.difficulty);
   for(const [id] of parts)progress[id]=data[id]===true;
   for(const kind of Object.keys(fleet))if(Number.isInteger(data.paint?.[kind])&&colours[data.paint[kind]])progress.paint[kind]=data.paint[kind];
   for(const key of ['longest','slide'])if(Number.isFinite(data[key]))progress[key]=clamp(data[key],0,9999);
   if(Number.isSafeInteger(data.cash))cash+=clamp(data.cash,0,99999999);
  }catch{}
 }
 if(parent===window){
  try{restore(localStorage.getItem('kvartal-v13'));sendSave=s=>{try{localStorage.setItem('kvartal-v13',s)}catch{}}}catch{}
 }else{
  const ch=new MessageChannel();
  ch.port1.onmessage=e=>{restore(e.data);sendSave=s=>ch.port1.postMessage(s);latestSave=''};
  parent.postMessage('kvartal-save','*',[ch.port2]);
 }
}
function repaint(c,index){
 if(!colours[index]||c.air)return;
 const attr=c.body.geometry.attributes.color;
 if(!c.paintMask){
  const old=new T.Color(c.finish);
  c.paintMask=[];
  for(let i=0;i<attr.count;i++)if(Math.abs(attr.getX(i)-old.r)+Math.abs(attr.getY(i)-old.g)+Math.abs(attr.getZ(i)-old.b)<.001)c.paintMask.push(i);
 }
 const next=new T.Color(colours[index][1]);
 for(const i of c.paintMask)attr.setXYZ(i,next.r,next.g,next.b);
 attr.needsUpdate=true;
}
function tune(c){
 if(c.air)return;
 repaint(c,progress.paint[c.kind]);nitro=1;stuntCar=c;slideTime=0;c.hang=0;
 if(!c.jet){
  c.jet=batch(c.model,b=>{
   for(const s of c.bike?[.2]:[-.641,.641])b(0x63fcff,s,c.bike?.52:.41,c.spec.l+.42,.122,.113,.681,0,0,0,oval);
  });
  c.jet.material=new T.MeshBasicMaterial({color:0x6cffff});c.jet.visible=false;
 }
}
const workshop=new T.Scene(),showCam=new T.PerspectiveCamera(40,1,.05,80);
workshop.background=new T.Color(0x18142e);
workshop.fog=new T.Fog(0x18142e,10,26);
const shopSun=new T.DirectionalLight(0xffdcc0,3.1),rimLamp=new T.DirectionalLight(0x79f8ff,3);
shopSun.position.set(-3,5,-4);rimLamp.position.set(5,2,1);
workshop.add(shopSun,rimLamp,new T.HemisphereLight(0xfff3fe,0xae78ff,1.65));
const turntable=group(workshop);
const grid=new T.GridHelper(60,56,0x45386e,0x45386e);grid.position.y=-.16;workshop.add(grid);
batch(workshop,b=>{
 b(0x373452,0,-.1,0,7.5,.2,7.5,0,0,0,tube(64));
 b(0x141228,0,-.023,0,7.26,.064,7.26,0,0,0,tube(64));
 for(let i=0;i<40;i++)b(i%5?0x41dbc7:0xffb13c,sin(i*pi/20)*3.54,.018,cos(i*pi/20)*3.54,.38,.025,.068,i*pi/20);
});
function renderWorkshop(dt){
 showCam.aspect=cam.aspect;showCam.updateProjectionMatrix();
 const zoom=Math.max(1,1.6/cam.aspect)*(driving.bike?.8:1);
 showCam.position.set(0,2.35*zoom,8.46*zoom);showCam.lookAt(0,.845,0);
 showCam.setViewOffset(innerWidth,innerHeight,-innerWidth*.198,0,innerWidth,innerHeight);
 turntable.rotation.y-=dt*.37;
 renderer.render(workshop,showCam);
}
function openWorkshop(){
 if(!driving||driving.air){say('Сядь в машину или на мотоцикл');return}
 if(Math.abs(driving.speed)+Math.abs(driving.side)>1.1||driving.airborne){say('Остановись для тюнинга');return}
 if(heat>0){say('Сначала уйди от погони');return}
 setMode('garage');turntable.clear();turntable.rotation.y=2.18;
 const clone=driving.model.clone();clone.position.set(0,0,0);clone.rotation.set(0,0,0);turntable.add(clone);
 $('modelName').textContent=driving.spec.name;shopUI();
}
function shopUI(){
 $('balance').textContent='$'+cash;
 $('finishes').replaceChildren();
 colours.forEach(([title,colour],i)=>{
  const b=document.createElement('button');b.style.background='#'+colour.toString(16).padStart(6,'0');
  b.title=title;b.setAttribute('aria-label',title);b.setAttribute('aria-pressed',String(progress.paint[driving.kind]===i));
  b.onclick=()=>{progress.paint[driving.kind]=i;repaint(driving,i);rememberGame();shopUI()};$('finishes').append(b);
 });
 $('parts').replaceChildren();
 for(const [id,title,info,cost] of parts){
  const b=document.createElement('button'),name=document.createElement('span'),note=document.createElement('small');
  name.textContent=title;note.textContent=info;name.append(note);b.append(name,progress[id]?'✓':'$'+cost);
  b.disabled=progress[id]||cash<cost;
  b.onclick=()=>{if(cash<cost||progress[id])return;cash-=cost;progress[id]=true;sound(370,980,.17,.03);rememberGame();shopUI()};
  $('parts').append(b);
 }
 $('record').textContent='Прыжок '+progress.longest+' м   •   Занос '+progress.slide+' с';
}
$('backRoad').onclick=()=>setMode('play');
function trick(label,value){
 cash+=value;comboTime=2.3;
 $('combo').textContent=label+'   +$'+value;sound(550,980,.16,.036);rememberGame();
}
function drivingScore(dt){
 const c=driving;
 comboTime-=dt;
 if(!c||c.air||c!==stuntCar){boost=false;return}
 const speed=Math.abs(c.speed);
 boost=c.hp>0&&nitro>0&&down('KeyW')&&(down('ShiftLeft')||down('ShiftRight'))&&!down('Space')&&!c.airborne;
 if(boost){
  nitro=Math.max(0,nitro-dt/(progress.turbo?6:3));c.speed=Math.min(c.spec.limit+18,c.speed+dt*21);
 }else if(!down('ShiftLeft')&&!down('ShiftRight'))nitro=Math.min(1,nitro+dt*.059);
 if(c.jet){c.jet.visible=boost;c.jet.scale.z=.98+.1*sin(elapsed*47)}
 if(c.airborne){
  if(!c.hang)c.launch=c.root.position.clone();
  c.hang+=dt;
 }else if(c.hang){
  const meters=Math.round(distance(c.root.position,c.launch));
  if(c.hang>.36&&meters>=5&&c.impact<=0){
   progress.longest=Math.max(progress.longest,meters);trick('Прыжок '+meters+' м',meters*9);
  }
  c.hang=0;
 }
 if(!c.airborne&&speed>5&&Math.abs(c.side)>3.6&&c.impact<=0){
  slideTime+=dt;comboTime=.35;$('combo').textContent='Занос   '+slideTime.toFixed(1)+' с';
 }else if(slideTime){
  if(slideTime>.46&&c.impact<=0){
   const score=Math.round(slideTime*10)/10;progress.slide=Math.max(progress.slide,score);trick('Занос '+score+' с',Math.round(score*130));
  }
  slideTime=0;
 }
}
