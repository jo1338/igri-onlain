'use strict';
const hero=figure(true),pos=hero.root.position;
pos.set(-5.04,0,14);
const weapons=[
 // название, урон, интервал, обойма, запас, дальность, силуэт
 ['Кулаки',23,.36,0,0,2.4,'M30 18v-7h8V6h10v-2h10v4h9v10l5-4 5 5-11 17v6H37v-6l-8-9v-8z'],
 ['Бита',51,.52,0,0,3.5,'M16 37l7 6 4-5-1-1L76 14Q88 4 76 2L24 33l-4-1z'],
 ['Пистолет',34,.28,12,96,62,'M22 8h60v12H54l-5 8H38l-3 14H20l6-23h-4zm18 12-2 6h9l4-6z'],
 ['ПП',19,.082,30,210,54,'M11 10h60v4h16v6H56v21H44V23H32l-4 14H16l6-15H11z'],
 ['Дробовик',17,.72,6,48,36,'M4 31l23-16h66v6H68v5H46l-5 5-9-6-22 14z'],
 ['Винтовка',42,.15,24,144,105,'M2 17l26-2 8-5h17l4 4h21v3h20v4H72v4H54l6 13-12 3-5-16h-6l-6 12-9-3 5-12L3 30z']
];
let mode='menu',yaw=0,pitch=-.145,slot=0,driving=null,nearest=null,vy=0,health=100,heat=0,cash=0;
let aim=false,fire=false,duck=false,drag=false,flash=0,hurt=0,cool=0,reload=0,notice=0,crimeTime=0,spawner=0,respawn=0,elapsed=0;
const keys=new Set(),down=k=>keys.has(k),ammo=weapons.map(w=>w[3]),reserve=weapons.map(w=>w[4]);
const fx=[],loot=[],origin=()=>driving?driving.root.position:pos;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function facing(a){return V(-sin(a),0,-cos(a))}
function turn(current,target,k){return current+Math.atan2(sin(target-current),cos(target-current))*Math.min(k,1)}
function say(message,t=1.8){$('toast').textContent=message;notice=t}
function crime(amount){
 heat=Math.min(5,heat+amount);crimeTime=8;
 for(const p of people)if(!p.cop && distance(p.root.position,origin())<28)p.panic=5;
}
let audio,engine,volume;
function motor(){
 if(!audio)return;
 if(!engine){
  engine=audio.createOscillator();volume=audio.createGain();engine.type='triangle';
  volume.gain.value=0;engine.connect(volume);volume.connect(audio.destination);engine.start();
 }
 const speed=driving?Math.abs(driving.speed):0;
 engine.frequency.setTargetAtTime(44+speed*2.3+(speed%11)*3.7,audio.currentTime,.075);
 volume.gain.setTargetAtTime(driving&&mode==='play'?.085:0,audio.currentTime,.045);
}
const shops=[[-7,-11],[41,41],[89,-55],[-55,40]];
for(const [x,z] of shops){
 const s=group(world,x,.15,z);
 batch(s,b=>{
  b(0x1c223b,0,1.23,0,1.4,2.46,.82);
  b(teal,0,1.48,0,1.18,1.65,.85);b(0x92ffcb,0,1.7,0,.89,.61,.89);
  b(ink,0,1.09,0,.63,.13,.93);
 });
 board(s,'24 ЧАСА','#146a75','#fff490',0,2.3,.46,1.38,.38);
}
function shopNearby(){return shops.some(([x,z])=>distance(origin(),{x,z})<4.15)}
function buy(){
 if(!shopNearby())return;
 if(cash<100){say('Нужно 100 ₽  •  Собирай монеты');return}
 cash-=100;
 if(driving){driving.hp=120;say('Машина отремонтирована')}
 else{health=100;for(let i=2;i<6;i++)reserve[i]+=weapons[i][3];say('Здоровье и боезапас пополнены')}
 sound(580,920,.2,.06,'sine');
}
function sound(f,to,d=.1,amp=.06,type='square'){
 if(!audio||audio.state!=='running')return;
 const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime;
 o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d);
 v.gain.setValueAtTime(amp,t);v.gain.exponentialRampToValueAtTime(.0001,t+d);
 o.connect(v);v.connect(audio.destination);o.start();o.stop(t+d);
}
function damage(n){
 if(respawn)return;
 if(driving && driving.hp>0){driving.hp-=n;if(driving.hp>0)return;leave();say('Машина заглохла');}
 health=Math.max(0,health-n);hurt=.72;sound(135,32,.18);
 if(!health){respawn=2.6;fire=false;heat=0;say('В больницу…',2.6)}
}
function effect(a,b,color,time=.085){
 const line=new T.Line(new T.BufferGeometry().setFromPoints([a,b]),new T.LineBasicMaterial({color}));
 world.add(line);fx.push({line,time});
}
function burst(point,color){
 for(let i=0;i<7;i++)effect(point,point.clone().add(V(rand()-.5,rand()*.71,rand()-.5)),color,.18);
}
for(let i=0;i<34;i++){
 const kind=i%3;
 const root=group(world,pick(roads)+(rand()<.5?-1:1)*6.95,1,rand()*184-92);
 if(i===0)root.position.set(-6.85,1,4);
 batch(root,b=>{
  if(kind===1){b(white,0,0,0,.76,.68,.31);for(const s of [-1,1]){b(red,0,0,s*.16,.52,.139,.03);b(red,0,0,s*.16,.14,.52,.03)}}
  else if(kind===2){b(teal,0,0,0,.8,.51,.46);for(let k=-1;k<=1;k++)b(gold,k*.2,.29,0,.13,.43,.13)}
  else{b(gold,0,0,0,.75,.16,.75,0,pi/2,0,tube(12));b(cream,0,0,0,.34,.19,.34,0,pi/2,0,tube(6))}
 });
 loot.push({kind,root,t:0});
}
// Sweep along each axis separately so the player can slide along walls.
function blocked(x,z,r,h=0){
 for(const b of blocks)if(b.h>h&&Math.abs(b.x-x)<b.w+r&&Math.abs(b.z-z)<b.d+r)return true;
 return Math.abs(x)>123-r||Math.abs(z)>123-r;
}
function move(p,dx,dz,r){
 let hit=false;
 if(!blocked(p.x+dx,p.z,r,p.y))p.x+=dx;else hit=true;
 if(!blocked(p.x,p.z+dz,r,p.y))p.z+=dz;else hit=true;
 return hit;
}
function carDist(car,p){
 const a=car.yaw,x=p.x-car.root.position.x,z=p.z-car.root.position.z;
 return Math.hypot(Math.max(0,Math.abs(x*cos(a)-z*sin(a))-1.08),Math.max(0,Math.abs(x*sin(a)+z*cos(a))-2.25));
}
function leave(){
 if(!driving)return;
 const c=driving,a=c.yaw;
 for(const [dx,dz] of [[-1.85,0],[1.85,0],[0,3.2],[0,-3.2],[3,0],[-3,0]]){
  const spot=c.root.position.clone().add(V(dx*cos(a)+dz*sin(a),0,dz*cos(a)-dx*sin(a)));
  if(blocked(spot.x,spot.z,.38)||cars.some(other=>other!==c&&carDist(other,spot)<.4))continue;
  pos.copy(spot);hero.root.visible=true;driving=null;vy=0;c.moving=false;hero.root.rotation.y=yaw;
  sound(230,55,.14);return;
 }
 say('Двери заблокированы');
}
function enter(){
 if(driving){leave();return}
 if(!nearest){say('Подойди к машине');return}
 if(nearest.hp<=0){say('Мотор сломан');return}
 if(nearest.moving||nearest.cop)crime(nearest.cop?2:1);
 driving=nearest;driving.moving=false;hero.root.visible=false;
 yaw=driving.yaw;pitch=-.18;aim=false;reload=0;fire=false;duck=false;
 sound(76,246,.35,.08,'sawtooth');say('Пробел  •  Ручник');
}
function switchGun(n){
 if(driving)return;
 slot=(n+weapons.length)%weapons.length;reload=0;cool=.16;hero.equip(slot);
 sound(550,180,.071,.034);
}
function refill(){
 if(!driving&&!reload&&reserve[slot]&&ammo[slot]<weapons[slot][3]){
  reload=slot===4?1.5:1.05;sound(260,745,.15,.04);
 }
}
const ray=new T.Ray(),box=new T.Box3(),point=V();
function wallDist(start,dir,max){
 ray.set(start,dir);
 for(const b of blocks){
  box.min.set(b.x-b.w,-1,b.z-b.d);box.max.set(b.x+b.w,b.h,b.z+b.d);
  if(ray.intersectBox(box,point))max=Math.min(max,point.distanceTo(start));
 }
 return max;
}
function strike(p,n){
 if(p.hp<=0)return;
 p.hp-=n;p.panic=6;
 if(p.hp<=0){
  p.wait=10;burst(p.root.position.clone().add(V(0,1,0)),gold);
  if(!p.cop)cash+=15;
 }
}
function attack(){
 const w=weapons[slot];
 if(driving||cool>0||reload||respawn)return;
 if(slot>=2&&ammo[slot]<=0){refill();if(!reload){say('Нет патронов');cool=.4}return}
 cool=w[2];if(slot>=2){ammo[slot]--;crime(.12);sound(slot===4?180:315,29,.21,.13,'sawtooth');sound(900,60,.095,.075)}
 else sound(134,49,.13,.045,'triangle');
 const forward=cam.getWorldDirection(V()),start=pos.clone().add(V(0,duck?1.16:1.52,0));
 let hit=false;
 for(let i=0;i<(slot===4?8:1);i++){
  let d=forward.clone();
  if(slot>=2){
   let depth=wallDist(cam.position,d,w[5]+8);
   ray.set(cam.position,d);
   for(const p of people){
    if(p.hp<=0)continue;
    const v=p.root.position;
    box.min.set(v.x-.38,0,v.z-.38);box.max.set(v.x+.38,2.1,v.z+.38);
    if(ray.intersectBox(box,point))depth=Math.min(depth,point.distanceTo(cam.position)+.15);
   }
   const target=cam.position.clone().addScaledVector(d,Math.max(depth,cam.position.distanceTo(start)+.25));
   d=target.sub(start).normalize();
   const spread=slot===4?.115:(aim?.002:.014);
   d.add(V((rand()-.5)*spread,(rand()-.5)*spread,(rand()-.5)*spread)).normalize();
  }else d=facing(yaw);
  let range=wallDist(start,d,w[5]),enemy=null,vehicle=null;
  ray.set(start,d);
  for(const p of people){
   if(p.hp<=0)continue;
   const v=p.root.position,r=slot<2?.83:.425;
   box.min.set(v.x-r,0,v.z-r);box.max.set(v.x+r,2.14,v.z+r);
   if(ray.intersectBox(box,point)&&point.distanceTo(start)<range){range=point.distanceTo(start);enemy=p}
  }
  for(const c of cars){
   const v=c.root.position,x=1.1+Math.abs(sin(c.yaw))*1.13,z=1.1+Math.abs(cos(c.yaw))*1.13;
   box.min.set(v.x-x,v.y,v.z-z);box.max.set(v.x+x,v.y+1.6,v.z+z);
   if(ray.intersectBox(box,point)&&point.distanceTo(start)<range){range=point.distanceTo(start);vehicle=c;enemy=null}
  }
  const end=start.clone().addScaledVector(d,range);
  if(enemy){strike(enemy,w[1]);crime(enemy.cop?1.3:.68);hit=true}
  if(vehicle&&vehicle.hp>0){
   vehicle.hp-=w[1];hit=true;crime(.35);
   if(vehicle.hp<=0){vehicle.moving=false;vehicle.body.material=new T.MeshLambertMaterial({color:0x383448});burst(end,0xff7619)}
  }
  if(slot>=2)effect(start.clone().addScaledVector(d,.7),end,0xffed9c);
 }
 if(slot>=2)pitch=Math.min(.55,pitch+(aim?.006:.018));
 if(hit){flash=.16;sound(825,510,.08,.03)}
}
function walk(dt){
 const f=+down('KeyW')-down('KeyS'),r=+down('KeyD')-down('KeyA');
 const pace=duck?2.3:aim?3.45:down('ShiftLeft')||down('ShiftRight')?9.25:5.1;
 const velocity=facing(yaw).multiplyScalar(f).add(V(r*cos(yaw),0,-r*sin(yaw))).normalize();
 const moving=f||r;
 if(moving||fire||aim){
  const angle=aim||fire?yaw:Math.atan2(-velocity.x,-velocity.z);
  hero.root.rotation.y=turn(hero.root.rotation.y,angle,dt*15);
 }
 vy-=22*dt;pos.y=Math.max(0,pos.y+vy*dt);
 const old=pos.clone();move(pos,velocity.x*pace*dt,velocity.z*pace*dt,.36);
 nearest=null;let min=3.12;
 for(const c of cars){
  const d=carDist(c,pos);
  if(d<min&&Math.abs(c.root.position.y-pos.y)<1.5){min=d;nearest=c}
  if(d<.32&&pos.y<1.12){
   if(Math.abs(c.speed)>5&&hurt<=0){damage(12);c.speed=0;c.moving=false}
   pos.x=old.x;pos.z=old.z;
   if(carDist(c,pos)<.32){
    const away=pos.clone().sub(c.root.position).setY(0).normalize();move(pos,away.x*.19,away.z*.19,.36);
   }
  }
 }
 if(fire)attack();
 hero.pose(dt,moving?pace:0,aim||slot>=2&&cool>.04,pos.y>.14,duck,slot<2?cool/weapons[slot][2]:0);
}
function traffic(dt){
 for(const c of cars){
  const v=c.root.position,player=c===driving,hand=down('Space');
  if(!player&&!c.moving&&Math.abs(c.speed)<.05&&v.y===0){c.model.rotation.z=0;continue}
  if(player){
   const throttle=+down('KeyW')-down('KeyS');
   c.speed=clamp(c.speed+dt*throttle*(c.speed*throttle<0?26:14),-13,37);
   c.speed*=Math.exp(-dt*(hand?3.1:throttle?.135:.87));
   c.turn+=(+down('KeyA')-down('KeyD')-c.turn)*Math.min(1,dt*9);
   c.yaw+=c.turn*clamp(c.speed*.23,-1,1)*dt*(hand?3.28:1.79);
   if(!drag&&!down('ArrowLeft')&&!down('ArrowRight'))yaw=turn(yaw,c.yaw,dt*3.5);
   c.model.rotation.z=c.turn*c.speed*.0028;
  }else if(!c.moving)c.speed*=Math.exp(-dt*3);
  else if(c.cop){
   const target=origin(),dx=target.x-v.x,dz=target.z-v.z;
   if(!heat){c.moving=false;continue}
   c.yaw=turn(c.yaw,Math.atan2(-dx,-dz),dt*3);
   c.speed=Math.min(19,Math.max(0,Math.hypot(dx,dz)-3)*1.8);
  }else{
   if(Math.abs(v.x)>101)v.x=-Math.sign(v.x)*100;
   if(Math.abs(v.z)>101)v.z=-Math.sign(v.z)*100;
  }
  if(!player&&c.moving&&driving&&distance(v,driving.root.position)<4.4&&Math.abs(c.speed)>3){c.moving=false;c.speed=0;damage(6);continue}
  const dir=facing(c.yaw),delta=dir.multiplyScalar(c.speed*dt),old=v.clone();
  let collision=move(v,delta.x,delta.z,1.32);
  if(player){
   for(const r of ramps)if(Math.abs(r.x-v.x)<2.26&&Math.abs(v.z-r.z)<3.5&&delta.z>0){
    const y=(v.z-r.z+3.5)*.277;
    if(v.y<=y+.15){v.y=y;c.vy=Math.abs(c.speed)*.29}
   }
   for(const other of cars)if(other!==c&&v.y<1.3&&carDist(other,v)<1.17){
    if(Math.abs(c.speed)>5){other.speed=-c.speed*.29;other.moving=false;crime(.23)}
    collision=true;v.copy(old);break;
   }
   for(const p of people)if(p.hp>0&&Math.abs(c.speed)>4&&carDist(c,p.root.position)<.39&&v.y<1.8){
    strike(p,130);crime(p.cop?1.5:1)
   }
   if(collision&&Math.abs(c.speed)>6){
    burst(v.clone().add(V(0,1,0)),gold);sound(140,26,.27,.14);
    damage(Math.floor(Math.abs(c.speed)*.73));
   }
  }
  if(collision)c.speed*=-.28;
  c.vy-=20*dt;v.y=Math.max(0,v.y+c.vy*dt);if(v.y===0)c.vy=0;
  c.model.rotation.x=clamp(c.vy*.028,-.14,.25);c.sh.position.y=.031-v.y;
  c.root.rotation.y=c.yaw;if(c.flash)c.flash.rotation.y=elapsed*11;
 }
}
function crowd(dt){
 const me=origin();
 spawner-=dt;crimeTime-=dt;
 if(crimeTime<0)heat=Math.max(0,heat-dt*.135);
 if(heat>0&&spawner<=0){
  spawner=3;
  let n=people.filter(p=>p.cop&&p.hp>0).length;
  if(n<Math.ceil(heat)+1)for(let k=0;k<14;k++){
   const a=rand()*pi*2,x=me.x+sin(a)*24,z=me.z+cos(a)*24;
   if(!blocked(x,z,.5)){person(x,z,true);break}
  }
  if(heat>1&&!cars.some(c=>c.cop&&c!==driving&&c.moving)){
   const x=clamp(Math.round(me.x/48),-2,2)*48;
   const z=me.z+(me.z>0?-29:29);
   const idle=cars.find(c=>c.cop&&c!==driving);
   if(idle){idle.root.position.set(x,0,z);idle.moving=true;idle.hp=120;idle.body.material=material}
   else auto(x,z,0,white,true,true);
  }
 }
 for(let i=people.length-1;i>=0;i--){
  const p=people[i],v=p.root.position,d=distance(v,me);
  if(p.cop&&(!heat||d>56||p.hp<=0&&p.wait<8)){
   world.remove(p.root);p.root.traverse(o=>{if(o.geometry&&o!==p.sh)o.geometry.dispose()});people.splice(i,1);continue;
  }
  if(p.hp<=0){
   p.wait-=dt;p.root.rotation.x=Math.min(pi/2,p.root.rotation.x+dt*5);
   p.root.visible=p.wait>8;
   if(p.wait<=0){v.set(pick(roads)+7,0,rand()*180-90);p.root.rotation.x=0;p.hp=55;p.root.visible=true}
   continue;
  }
  if(d>73){p.root.visible=false;continue}
  p.root.visible=true;p.panic-=dt;p.cool-=dt;
  let speed=p.panic>0?5.18:1.25;
  const toward=Math.atan2(v.x-me.x,v.z-me.z);
  if(p.cop){
   p.yaw=toward;speed=d<7?0:5.35;
   if(d<17&&p.cool<=0&&!respawn){
    const from=v.clone().add(V(0,1.5,0)),to=me.clone().add(V(0,1.2,0));
    const dir=to.clone().sub(from).normalize();
    if(wallDist(from,dir,19)>=d){
     p.cool=1.45+rand();effect(from,to,0xff8163);sound(185,47,.18,.032);
     if(rand()<(driving?.56:duck?.33:.66))damage(5+Math.floor(heat));
    }
   }
  }else if(p.panic>0||d<1.45)p.yaw=toward+pi;
  else if(rand()<dt*.21)p.yaw+=rand()*2.7-1.35;
  if(move(v,-sin(p.yaw)*speed*dt,-cos(p.yaw)*speed*dt,.36))p.yaw+=pi*.67;
  p.root.rotation.y=turn(p.root.rotation.y,p.yaw,dt*8);p.pose(dt,speed,p.cop,false,false,0);
 }
}
function collect(dt){
 for(const item of loot){
  const {root,kind}=item;
  item.t-=dt;root.visible=item.t<=0;
  if(!root.visible)continue;
  root.rotation.y=elapsed*2.6;root.position.y=1+.14*sin(elapsed*3+root.position.x);
  if(distance(root.position,origin())>1.66)continue;
  if(kind===1){if(health===100)continue;health=Math.min(100,health+45);say('Здоровье +45')}
  else if(kind===2){for(let i=2;i<6;i++)reserve[i]+=weapons[i][3];say('Боезапас пополнен')}
  else{cash+=250;say('+250 ₽')}
  item.t=42;root.visible=false;sound(480,1120,.19,.07,'sine');
 }
}
function camera(dt){
 if(mode==='menu'){
  cam.position.set(-4.59,1.27,17.19);cam.lookAt(-6.63,1.2,13.35);
  hero.root.rotation.y=pi+.48;hero.pose(dt,0,false,false,0);
 }else{
  const focus=origin().clone();focus.y+=driving?1.46:duck?1.12:1.73;
  const dir=V(-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch));
  const offset=V(cos(yaw),0,-sin(yaw)).multiplyScalar(driving?0:aim?.74:.67);
  offset.addScaledVector(dir,driving?-8.36:aim?-2.15:-4.56);
  const length=offset.length();offset.normalize();
  cam.position.copy(focus).addScaledVector(offset,Math.max(.15,wallDist(focus,offset,length+.22)-.22));
  cam.position.y=Math.max(.34,cam.position.y);
  cam.lookAt(cam.position.clone().add(dir));
  const goal=aim?43:driving?64+Math.abs(driving.speed)*.37:61;
  cam.fov+=(goal-cam.fov)*Math.min(1,dt*10);cam.updateProjectionMatrix();
 }
 lightAt(origin());sky.position.copy(cam.position);
}
const zones=['Старый порт','Квартал 56К','Кинорайон','Восточные дворы'];
function radar(full=false){
 const canvas=$(full?'map':'radar'),a=canvas.getContext('2d'),m=canvas.width/2,me=origin();
 const scale=full?m/135:m/48;
 a.fillStyle='#427f9b';a.fillRect(0,0,m*2,m*2);
 a.save();a.translate(m,m);a.scale(scale,scale);
 if(!full){a.rotate(yaw);a.translate(-me.x,-me.z)}
 a.fillStyle='#d7aa79';a.fillRect(-125,-125,250,250);
 a.fillStyle='#eee0bc';a.fillRect(-104,-104,208,208);
 a.fillStyle='#715f76';
 for(const x of roads){a.fillRect(x-5.5,-104,11,208);a.fillRect(-104,x-5.5,208,11)}
 a.fillStyle='#428066';for(const p of parks)a.fillRect(p.x-15,p.z-15,30,30);
 a.fillStyle='#bfa48f';for(const b of blocks)a.fillRect(b.x-b.w,b.z-b.d,b.w*2,b.d*2);
 function mark(p,s,color,size){
  a.save();a.translate(p.x,p.z);if(!full)a.rotate(-yaw);
  a.fillStyle=color;a.font='bold '+size+'px Arial';a.strokeStyle='#241533';a.lineWidth=1.55;
  a.textAlign='center';a.textBaseline='middle';a.strokeText(s,0,0);a.fillText(s,0,0);a.restore()
 }
 for(const c of cars)if(c!==driving)mark(c.root.position,c.cop?'▲':'●',c.cop?'#ff4679':'#fff',4);
 for(const p of people)if(p.cop&&p.hp>0)mark(p.root.position,'▲','#ff4679',5.5);
 for(const [x,z] of shops)mark({x,z},'₽','#aafff6',7);
 for(const i of loot)if(i.root.visible)mark(i.root.position,['◆','✚','▣'][i.kind],['#ffd54b','#51ffbf','#6edfff'][i.kind],6.5);
 a.translate(me.x,me.z);a.rotate(-yaw);
 a.beginPath();a.moveTo(0,-5);a.lineTo(3.6,3.3);a.lineTo(0,2);a.lineTo(-3.6,3.3);a.closePath();
 a.lineWidth=1.35;a.strokeStyle='#181027';a.stroke();a.fillStyle='#ff6051';a.fill();a.restore();
}
function hud(){
 const v=origin(),w=weapons[slot];
 $('place').textContent=Math.max(Math.abs(v.x),Math.abs(v.z))>103?'Пляж FM':zones[clamp(Math.floor((v.x+96)/48),0,3)];
 $('hp').style.width=health+'%';$('health').textContent=health;
 $('gun').textContent=driving?driving.cop?'Патруль':'Скорость':w[0];
 $('icon').setAttribute('d',driving?'M5 25l17-5 10-12h32l14 12 16 4v11H5z M34 19h32l-7-7H39z':w[6]);
 $('ammo').textContent=driving?Math.round(Math.abs(driving.speed)*3.6)+' км/ч':reload?'Зарядка…':slot<2?'∞':ammo[slot]+' / '+reserve[slot];
 $('stars').textContent='★'.repeat(Math.ceil(heat))+'☆'.repeat(5-Math.ceil(heat));
 $('money').textContent=cash+' ₽';
 $('speed').textContent=driving?'Мотор '+Math.ceil(driving.hp/1.2)+'%':'';
 $('aim').hidden=!!driving||slot<2;$('aim').classList.toggle('zoom',aim);
 motor();
 $('hint').textContent=shopNearby()?(driving?'E • Починить за 100 ₽':'E • Лечение и патроны за 100 ₽'):driving?'':nearest?'F  •  Сесть за руль':'';
 $('hit').hidden=flash<=0;$('hurt').style.opacity=Math.max(0,hurt);
 $('toast').hidden=notice<=0;
 radar();
}
function clearInput(){keys.clear();aim=fire=drag=false}
function setMode(next){
 mode=next;clearInput();
 $('hud').hidden=mode!=='play';$('atlas').hidden=mode!=='map';$('menu').hidden=!['pause','menu'].includes(mode);
 if(mode==='map')radar(true);
 if(mode!=='play')motor();
 if(mode==='pause'){$('start').textContent='▶ Продолжить';$('keys').hidden=false}
 if(mode==='play'){
  if(!audio&&window.AudioContext)audio=new AudioContext();
  audio?.resume().catch(()=>{});
  try{$('view').requestPointerLock()?.catch(()=>{})}catch{}
 }else if(document.pointerLockElement)document.exitPointerLock();
}
$('start').onclick=()=>{if(mode==='menu'){hero.root.rotation.y=0;say('Свободная игра',2.5)}setMode('play')};
$('help').onclick=()=>{$('keys').hidden=!$('keys').hidden};
$('closemap').onclick=()=>setMode('play');
addEventListener('keydown',e=>{
 const k=e.code;
 if(k==='Tab')return;
 if(mode==='menu'&&k==='Enter'){$('start').click();return}
 if(!e.repeat&&(k==='Escape'||k==='KeyP')&&mode!=='menu'){setMode(mode==='play'?'pause':'play');return}
 if(!e.repeat&&k==='KeyM'&&(mode==='play'||mode==='map')){setMode(mode==='map'?'play':'map');return}
 if(mode!=='play'||respawn)return;
 e.preventDefault();keys.add(k);
 if(e.repeat)return;
 if(k==='KeyF'||k==='Enter')enter();
 if(k==='KeyR')refill();
 if(k==='KeyE')buy();
 if(k==='KeyH'&&driving){sound(350,347,.44,.053);sound(439,436,.44,.036)}
 if(k==='KeyC'&&!driving)duck=!duck;
 if(k==='Space'&&!driving&&pos.y<.01){vy=8.6;duck=false;sound(140,250,.11,.025)}
 if(/^Digit[1-6]$/.test(k))switchGun(+k.at(-1)-1);
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{if(mode==='play')setMode('pause')});
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('wheel',e=>{if(mode==='play')switchGun(slot+Math.sign(e.deltaY))});
$('view').onmousedown=e=>{
 if(mode!=='play')return;
 if(e.button===0)fire=true;
 if(e.button===2){drag=true;if(!driving)aim=true}
};
addEventListener('mouseup',e=>{if(!e.button)fire=false;if(e.button===2)drag=aim=false});
addEventListener('mousemove',e=>{
 if(mode!=='play'||!document.pointerLockElement&&!drag)return;
 const rate=aim?.00165:.0031;
 yaw-=e.movementX*rate;pitch=clamp(pitch-e.movementY*rate,-1.12,.61);
});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&mode==='play')setMode('pause')});
function tick(dt){
 elapsed+=dt;notice-=dt;flash-=dt;hurt-=dt*2;cool-=dt;
 if(respawn){
  respawn-=dt;
  if(respawn<=0){respawn=0;driving=null;hero.root.visible=true;health=100;pos.set(-5,0,14);cash=Math.max(0,cash-100);clearInput();yaw=0;pitch=-.145;vy=0}
  else return;
 }
 if(reload>0){
  reload=Math.max(0,reload-dt);
  if(!reload){
   const n=Math.min(weapons[slot][3]-ammo[slot],reserve[slot]);reserve[slot]-=n;ammo[slot]+=n;sound(700,190,.14);
  }
 }
 yaw+=(+down('ArrowLeft')-down('ArrowRight'))*dt*2.4;
 pitch=clamp(pitch+(+down('ArrowUp')-down('ArrowDown'))*dt*1.36,-1.12,.61);
 if(!driving)walk(dt);
 traffic(dt);crowd(dt);collect(dt);
 for(let i=fx.length-1;i>=0;i--){
  const item=fx[i];item.time-=dt;
  if(item.time<=0){world.remove(item.line);item.line.geometry.dispose();item.line.material.dispose();fx.splice(i,1)}
 }
}
let last=performance.now(),ui=0;
function frame(now){
 const dt=Math.min(.088,Math.max(.001,(now-last)/1000));last=now;
 if(mode==='play'){
  const steps=Math.ceil(dt/.018);
  for(let i=0;i<steps;i++)tick(dt/steps);
  ui+=dt;if(ui>.045){hud();ui=0}
 }
 if(mode==='play'||mode==='menu')camera(dt);
 renderer.render(world,cam);
 requestAnimationFrame(frame);
}
$('start').disabled=false;$('start').textContent='▶ Играть';
frame(last);
