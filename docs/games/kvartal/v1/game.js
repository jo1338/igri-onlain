'use strict';
const stereo=initStereo();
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
let aim=false,fire=false,duck=false,drag=false,flash=0,hurt=0,cool=0,reload=0,notice=0,spawner=0,respawn=0,elapsed=0;
const keys=new Set(),down=k=>keys.has(k),ammo=weapons.map(w=>w[3]),reserve=weapons.map(w=>w[4]);
const fx=[],loot=[],origin=()=>driving?driving.root.position:pos;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function facing(a){return V(-sin(a),0,-cos(a))}
function turn(current,target,k){return current+Math.atan2(sin(target-current),cos(target-current))*Math.min(k,1)}
function say(message,t=1.8){$('toast').textContent=message;notice=t}
let suspicion=0,lastCrime=-100;
function threshold(){return level.limit*(1+heat*.46)}
function crime(amount){
 lastCrime=elapsed;
 if(heat<5){
  suspicion+=amount;
  if(suspicion>=threshold()){
   suspicion-=threshold();heat++;if(heat===5)suspicion=0;
   sound(530,960,.32,.062,'sine');
  }
 }
 if(heat)resetAlert();
 for(const p of people)if(!p.cop && distance(p.root.position,origin())<28){p.panic=5;p.danger=origin().clone();p.think=0}
}
let audio,engine,volume;
function motor(){
 if(!audio)return;
 if(!engine){
  engine=audio.createOscillator();volume=audio.createGain();engine.type='triangle';
  volume.gain.value=0;engine.connect(volume);volume.connect(soundscape.bus);engine.start();
 }
 const speed=driving?Math.abs(driving.speed):0;
 engine.frequency.setTargetAtTime(driving?.air?29+driving.rotor*56+sin(elapsed*62)*7:(driving?.bike?89:44)+speed*(driving?.bike?4.7:2.3)+(speed%11)*3.7,audio.currentTime,.075);
 volume.gain.setTargetAtTime(driving&&mode==='play'?(driving.air?.082+.052*sin(elapsed*65):boost?.131:.085):0,audio.currentTime,.045);
}
const shops=[[-7,-11],[41,41],[89,-55],[-55,40],[-151,80],[184,114],[-151,-80],[137,-166],[7,-167],[104,163]];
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
 if(cash<100){say('Нужно $100  •  Собирай монеты');return}
 cash-=100;
 if(driving){repair(driving);say('Машина отремонтирована')}
 else{health=100;for(let i=2;i<6;i++)reserve[i]+=weapons[i][3];say('Здоровье и боезапас пополнены')}
 sound(580,920,.2,.06,'sine');
}
function sound(f,to,d=.1,amp=.06,type='square'){
 if(!audio||audio.state!=='running')return;
 const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime;
 o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d);
 v.gain.setValueAtTime(amp,t);v.gain.exponentialRampToValueAtTime(.0001,t+d);
 o.connect(v);v.connect(soundscape.bus);o.start();o.stop(t+d);
}
function damage(n){
 if(respawn)return;
 n=Math.max(1,Math.round(n*level.harm));
 if(driving){dent(driving,n);return}
 health=Math.max(0,health-n);hurt=.72;sound(135,32,.18);
 if(!health){jump=null;chute.visible=false;stereo.set(false);if(taking?.target)taking.target.exiting=false;taking=null;seatedHero.root.removeFromParent();respawn=2.6;fire=false;heat=suspicion=0;say('В больницу…',2.6)}
}
function effect(a,b,color,time=.085){
 const line=new T.Line(new T.BufferGeometry().setFromPoints([a,b]),new T.LineBasicMaterial({color}));
 world.add(line);fx.push({line,time});
}
function burst(point,color){
 for(let i=0;i<7;i++)effect(point,point.clone().add(V(rand()-.5,rand()*.71,rand()-.5)),color,.18);
}
for(let i=0;i<78;i++){
 const kind=i%3;
 const root=group(world,pick(roads)+(rand()<.5?-1:1)*6.95,1,rand()*382-191);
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
 return Math.abs(x)>shore-2-r||Math.abs(z)>shore-2-r;
}
function move(p,dx,dz,r){
 let hit=false;
 if(!blocked(p.x+dx,p.z,r,p.y))p.x+=dx;else hit=true;
 if(!blocked(p.x,p.z+dz,r,p.y))p.z+=dz;else hit=true;
 return hit;
}
let taking=null;
const seatedHero=figure(true);
world.remove(seatedHero.root);
function carDist(car,p){
 const a=car.yaw,x=p.x-car.root.position.x,z=p.z-car.root.position.z;
 return Math.hypot(Math.max(0,Math.abs(x*cos(a)-z*sin(a))-car.spec.w),Math.max(0,Math.abs(x*sin(a)+z*cos(a))-car.spec.l));
}
function beside(c,x,z=0){
 return c.root.position.clone().add(V(x*cos(c.yaw)+z*sin(c.yaw),0,z*cos(c.yaw)-x*sin(c.yaw)));
}
function freeSpot(c,p){
 return !blocked(p.x,p.z,.35)&&!cars.some(other=>other!==c&&carDist(other,p)<.36);
}
function leave(){
 if(!driving||bailOut())return;
 const c=driving;
 if(c.root.position.y>.6&&c.hp>0&&!c.burn){say('Дождись приземления');return}
 const dx=c.spec.w+.789,dz=c.spec.l+.72;
 for(const [x,z] of [[-dx,0],[dx,0],[0,dz],[0,-dz],[3,0],[-3,0]]){
  const spot=beside(c,x,z);
  if(!freeSpot(c,spot)&&!((c.hp<=0||c.burn)&&x===-3))continue;
  if(c.jet)c.jet.visible=false;boost=false;seatedHero.root.removeFromParent();
  stereo.set(false);pos.copy(spot);hero.root.visible=true;driving=null;vy=0;c.moving=false;hero.root.rotation.y=yaw;
  hitNoise(730,.23,.25);sound(230,55,.14);return;
 }
 say('Двери заблокированы');
}
function boardVehicle(c){
 if(c.driver||c.hp<=0||c.burn)return;
 strideVelocity.set(0,0,0);hero.kick=null;driving=c;c.plan=c.arc=null;tune(c);c.moving=false;c.lastMark=null;c.spin=0;
 sit(c,seatedHero);hero.root.visible=false;
 yaw=c.yaw;pitch=-.18;aim=false;reload=0;fire=false;duck=false;
 stereo.set(true);hitNoise(680,.22,.33);sound(76,246,.35,.08,'sawtooth');say(c.air?'Пробел • Взлёт   C • Снижение':c.spec.name);
}
function eject(c,spot){
 const p=person(spot.x,spot.z,c.cop,c.driver);c.driver=null;
 p.panic=7;p.cool=1.7;p.yaw=c.yaw+pi/2;p.root.rotation.y=p.yaw;
 return p;
}
function enter(){
 if(taking||jump)return;
 if(driving){leave();return}
 const c=nearest;
 if(!c){say('Подойди к транспорту');return}
 if(c.hp<=0||c.burn){say(c.burn?'Отойди от огня!':'Мотор сломан');return}
 if(!c.driver){boardVehicle(c);return}
 if(Math.abs(c.speed)>5){say('Дождись остановки');return}
 const door=beside(c,-c.spec.w-.46);
 const out=beside(c,-c.spec.w-1.54,.5);
 if(!freeSpot(c,door)||!freeSpot(c,out)){say('Дверь заблокирована');return}
 const start=pos.clone();
 for(let i=1;i<=12;i++){
  const p=start.clone().lerp(door,i/12);
  if(!freeSpot(c,p)||carDist(c,p)<.18){say('Подойди со стороны водителя');return}
 }
 taking={c,door,out,start,time:0,walk:distance(start,door)/5.5};
 c.moving=false;c.speed=c.side=0;fire=aim=duck=false;vy=0;
}
function takeStep(dt){
 const t=taking,{c,door,out,start,walk}=t;
 t.time+=dt;
 const a=t.time-walk;
 if(a<0){
  pos.lerpVectors(start,door,t.time/walk);
  hero.root.rotation.y=Math.atan2(start.x-door.x,start.z-door.z);
  hero.pose(dt,5,false,false,0);return;
 }
 hero.root.rotation.y=c.yaw-pi/2;
 hero.pose(dt,0,false,false,false,Math.max(0,sin(a*4.36)));
 if(a>.31&&c.driver){
  sound(103,28,.18,.12);crime(c.cop?2:1);
  t.target=eject(c,beside(c,c.bike?-.21:-.42));t.target.exiting=true;
 }
 if(t.target){
  const p=t.target.root,u=clamp((a-.31)/.49,0,1);
  p.position.lerpVectors(beside(c,-.42),out,u);p.rotation.z=.46*sin(u*pi);
 }
 if(a>.83){
  if(t.target)t.target.exiting=false;
  taking=null;boardVehicle(c);
 }
}
function switchGun(n){
 if(driving)return;
 slot=(n+weapons.length)%weapons.length;reload=0;cool=.16;hero.equip(slot);
 sound(550,180,.071,.034);
}
function refill(){
 if(!driving&&!reload&&reserve[slot]&&ammo[slot]<weapons[slot][3]){
  reload=slot===4?1.5:1.05;hitNoise(3100,.14,.18);hitNoise(2400,.11,.17,null,.32);sound(260,745,.15,.04);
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
 cool=w[2];if(slot>=2){ammo[slot]--;crime(.12);hitNoise(4600,.17,.29);hitNoise(585,slot===4?.58:.3,.42);sound(slot===4?180:315,29,.21,.13,'sawtooth');sound(900,60,.095,.075)}
 else sound(134,49,.13,.045,'triangle');
 const forward=cam.getWorldDirection(V()),start=pos.clone().add(V(0,duck?1.16:1.52,0));
 let hit=false;
 for(let i=0;i<(slot===4?8:1);i++){
  let d=forward.clone();
  if(slot>=2){
   let depth=wallDist(cam.position,d,w[5]+8);
   ray.set(cam.position,d);
   for(const p of people){
    if(p.hp<=0||p.exiting)continue;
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
   const dist=vehicleHit(c,start,d);
   if(dist<range){range=dist;vehicle=c;enemy=null}
  }
  const end=start.clone().addScaledVector(d,range);
  if(enemy){strike(enemy,w[1]);if(!hit)crime(enemy.cop?1.3:.68);hit=true}
  if(vehicle&&vehicle.hp>0){
   const door=beside(vehicle,-vehicle.spec.w-.86);
   if(slot<2&&vehicle.driver&&Math.abs(vehicle.speed)<4&&distance(pos,door)<1.77){
    const out=beside(vehicle,-vehicle.spec.w-1.18,1.26);
    if(freeSpot(vehicle,out)){
     vehicle.moving=false;vehicle.speed=0;eject(vehicle,out);crime(vehicle.cop?2:1);
     say('Водитель снаружи  •  F — сесть');hit=true;continue;
    }
   }
   dent(vehicle,w[1]);if(!hit)crime(.35);hit=true;
   impactAudio(end,w[1]);burst(end,0xffba4f);
  }
  if(slot>=2)effect(start.clone().addScaledVector(d,.7),end,0xffed9c);
 }
 if(slot>=2)pitch=Math.min(.55,pitch+(aim?.006:.018));
 if(hit){flash=.16;sound(825,510,.08,.03)}
}
const strideVelocity=V();
function walk(dt){
 recoil(hero,dt);
 const f=+down('KeyW')-down('KeyS'),r=+down('KeyD')-down('KeyA');
 const pace=duck?2.3:aim?3.45:down('ShiftLeft')||down('ShiftRight')?9.25:5.1;
 const velocity=facing(yaw).multiplyScalar(f).add(V(r*cos(yaw),0,-r*sin(yaw))).normalize();
 const moving=f||r;
 if(moving||fire||aim){
  const angle=aim||fire?yaw:Math.atan2(-velocity.x,-velocity.z);
  hero.root.rotation.y=turn(hero.root.rotation.y,angle,dt*15);
 }
 vy-=22*dt;pos.y=Math.max(roofHeight(pos.x,pos.z,.35),pos.y+vy*dt);
 const old=pos.clone();
 strideVelocity.lerp(velocity.multiplyScalar(pace),1-Math.exp(-dt*(pos.y>.28&&vy?5:moving?15:21)));
 move(pos,strideVelocity.x*dt,strideVelocity.z*dt,.36);
 nearest=null;let min=3.12;
 for(const c of cars){
  const d=carDist(c,pos);
  if(d<min&&Math.abs(c.root.position.y-pos.y)<1.5){min=d;nearest=c}
  if(d<.32&&Math.abs(c.root.position.y-pos.y)<1.12){
   if(Math.abs(c.speed)>5&&hurt<=0){damage(12);c.speed=0;c.moving=false}
   pos.x=old.x;pos.z=old.z;
   if(carDist(c,pos)<.32){
    const away=pos.clone().sub(c.root.position).setY(0).normalize();move(pos,away.x*.19,away.z*.19,.36);
   }
  }
 }
 const floor=Math.max(roofHeight(pos.x,pos.z,.35),rampY(rampAt(pos.x,pos.z),pos.z));
 if(floor>pos.y+.22&&old.y<floor){pos.x=old.x;pos.z=old.z}
 else if(pos.y<=floor){pos.y=floor;vy=0}
 if(fire)attack();
 hero.pose(dt,moving?pace:0,aim||slot>=2&&cool>.04,pos.y>floor+.14,duck,slot<2?cool/weapons[slot][2]:0);
}
function crowd(dt){
 const me=origin();
 populate(me);spawner-=dt;pursuit(dt);
 if(heat>0&&!evading&&spawner<=0&&me.y<8){
  spawner=3;
  let n=people.filter(p=>p.cop&&p.hp>0).length;
  if(n<Math.ceil(heat)+1+level.cops)for(let k=0;k<14;k++){
   const a=rand()*pi*2,x=lastSight.x+sin(a)*24,z=lastSight.z+cos(a)*24;
   if(!blocked(x,z,.5)){person(x,z,true);break}
  }
  if(heat>1&&!cars.some(c=>c.cop&&c!==driving&&c.moving&&distance(c.root.position,me)<56)){
   const x=clamp(Math.round(me.x/48),-4,4)*48;
   const z=me.z+(me.z>0?-29:29);
   const idle=cars.find(c=>c.cop&&c!==driving&&c!==taking?.c&&!c.moving&&!c.burn&&distance(c.root.position,me)>28);
   if(idle){if(!idle.driver){idle.driver=figure(false,true);sit(idle,idle.driver)}idle.root.position.set(x,0,clamp(z,-195,195));idle.moving=true;idle.side=0;repair(idle);idle.body.material=paintMetal}
   else if(cars.filter(c=>c.cop).length<4)auto(x,clamp(z,-195,195),0,white,true,true);
  }
 }
 for(let i=people.length-1;i>=0;i--){
  const p=people[i],v=p.root.position,d=distance(v,me);
  if(p.exiting)continue;
  recoil(p,dt);
  if(p.cop&&((!heat&&d>13)||d>56||p.hp<=0&&p.wait<8)){
   world.remove(p.root);p.root.traverse(o=>{if(o.geometry&&o!==p.sh)o.geometry.dispose()});people.splice(i,1);continue;
  }
  if(p.hp<=0){
   p.wait-=dt;p.root.rotation.x=Math.min(pi/2,p.root.rotation.x+dt*5);
   p.root.visible=p.wait>8;
   if(p.wait<=0){resetWalk(p);p.kick=null;v.set(pick(roads)+7,0,rand()*380-190);p.root.rotation.x=0;p.hp=55;p.root.visible=true}
   continue;
  }
  if(d>63){p.root.visible=false;if(p.friend){p.friend.friend=null;p.friend=null}continue}
  p.root.visible=true;p.panic-=dt;p.cool-=dt;
  if(p.kick)continue;
  if(p.cop&&!heat){p.yaw=Math.atan2(me.x-v.x,me.z-v.z);move(v,-sin(p.yaw)*dt*2,-cos(p.yaw)*dt*2,.36);p.pose(dt,2,false,false,0);p.root.rotation.y=p.yaw;continue}
  pedestrian(p,dt,me,d);
 }
}
function collect(dt){
 for(const item of loot){
  const {root,kind}=item;
  item.t-=dt;root.visible=item.t<=0;
  if(!root.visible)continue;
  root.rotation.y=elapsed*2.6;root.position.y=1+.14*sin(elapsed*3+root.position.x);
  if(origin().y>2.4||distance(root.position,origin())>1.66)continue;
  if(kind===1){if(health===100)continue;health=Math.min(100,health+45);say('Здоровье +45')}
  else if(kind===2){for(let i=2;i<6;i++)reserve[i]+=weapons[i][3];say('Боезапас пополнен')}
  else{cash+=250;say('+$250')}
  item.t=42;root.visible=false;sound(480,1120,.19,.07,'sine');
 }
}
function camera(dt){
 if(mode==='menu'){
  cam.position.set(-4.59,1.27,17.19);cam.lookAt(-6.63,1.2,13.35);
  hero.root.rotation.y=pi+.48;hero.pose(dt,0,false,false,0);
 }else{
  const focus=origin().clone();focus.y+=jump?2.3:driving?.air?2.45:driving?(driving.bike?1.15:1.46):duck?1.12:1.73;
  const dir=V(-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch));
  const offset=V(cos(yaw),0,-sin(yaw)).multiplyScalar(driving?0:aim?.74:.67);
  offset.addScaledVector(dir,jump?-12:driving?.air?-15.5:driving?(driving.bike?-5.7:-8.36):aim?-2.15:-4.56);
  const length=offset.length();offset.normalize();
  cam.position.copy(focus).addScaledVector(offset,Math.max(.15,wallDist(focus,offset,length+.22)-.22));
  cam.position.y=Math.max(.34,cam.position.y);
  if(shock>.001){cam.position.x+=shock*sin(elapsed*83);cam.position.y+=shock*cos(elapsed*67)}
  cam.lookAt(cam.position.clone().add(dir));
  const goal=aim?43:driving?64+(boost?7:0)+Math.abs(driving.speed)*.37:61;
  cam.fov+=(goal-cam.fov)*Math.min(1,dt*10);cam.updateProjectionMatrix();
 }
 dayCycle(elapsed,origin());world.fog.density=.0094-.004*clamp(origin().y/60,0,1);updateCity(origin(),elapsed);atmosphere(elapsed,origin());lightAt(origin());sky.position.copy(cam.position);
 if(jump&&jump.from.root.position.distanceTo(cam.position)<14)jump.from.root.visible=false;
}

function radar(full=false){
 const canvas=$(full?'map':'radar'),a=canvas.getContext('2d'),m=canvas.width/2,me=origin();
 const scale=full?m/228:m/48;
 a.fillStyle='#427f9b';a.fillRect(0,0,m*2,m*2);
 a.save();a.translate(m,m);a.scale(scale,scale);
 if(!full){a.rotate(yaw);a.translate(-me.x,-me.z)}
 a.fillStyle='#d7aa79';a.fillRect(-221,-221,442,442);
 a.fillStyle='#eee0bc';a.fillRect(-200,-200,400,400);
 a.fillStyle='#715f76';
 for(const x of roads){a.fillRect(x-5.5,-200,11,400);a.fillRect(-200,x-5.5,400,11)}
 a.fillStyle='#428066';for(const p of parks)a.fillRect(p.x-15,p.z-15,30,30);
 a.fillStyle='#bfa48f';for(const b of blocks)a.fillRect(b.x-b.w,b.z-b.d,b.w*2,b.d*2);
 function mark(p,s,color,size){
  a.save();a.translate(p.x,p.z);if(!full)a.rotate(-yaw);
  a.fillStyle=color;a.font='bold '+size+'px Arial';a.strokeStyle='#241533';a.lineWidth=1.55;
  a.textAlign='center';a.textBaseline='middle';a.strokeText(s,0,0);a.fillText(s,0,0);a.restore()
 }
 for(const c of cars)if(!c.air&&c!==driving)mark(c.root.position,c.cop?'▲':c.bike?'◇':'●',c.cop?'#ff4679':c.bike?'#61ffec':'#fff',c.bike?6:4);
 for(const p of people)if(p.cop&&p.hp>0)mark(p.root.position,'▲','#ff4679',5.5);
 for(const [x,z] of shops)mark({x,z},'$','#aafff6',7);
 for(const i of loot)if(i.root.visible)mark(i.root.position,['◆','✚','▣'][i.kind],['#ffd54b','#51ffbf','#6edfff'][i.kind],6.5);
 if(full)for(const [x,z,name] of landmarks){
  a.font='900 10px Arial';a.textAlign='center';a.lineWidth=2.6;a.strokeStyle='#211331';
  a.strokeText(name,x,z);a.fillStyle='#fff7da';a.fillText(name,x,z);
 }
 for(const c of helicopters)if(c!==driving&&c.hp>0)mark(c.root.position,'H','#82fcff',full?12:8);
 if(heat&&evading){
  a.beginPath();a.arc(lastSight.x,lastSight.z,16,0,pi*2);a.fillStyle='#ff365956';a.fill();a.strokeStyle='#ff285b';a.lineWidth=.62;a.stroke()
 }
 if(patrol.visible)mark(patrol.position,'✦','#ff4760',10);
 mapRoute(a,full,me);
 a.translate(me.x,me.z);a.rotate(-yaw);
 a.beginPath();a.moveTo(0,-5);a.lineTo(3.6,3.3);a.lineTo(0,2);a.lineTo(-3.6,3.3);a.closePath();
 a.lineWidth=1.35;a.strokeStyle='#181027';a.stroke();a.fillStyle='#ff6051';a.fill();a.restore();
}
function hud(){
 const v=origin(),w=weapons[slot];
 $('place').textContent=district(v.x,v.z);
 $('hp').style.width=health+'%';$('health').textContent=health;
 $('gun').textContent=driving?driving.spec.name:w[0];
 $('icon').setAttribute('d',driving?.air?'M18 3h67v3H57v6h11l16 12v5H43L27 20H10L3 10h8l5 6h15l12-5h9V6H18z M40 33h34l8-3v6H38z':driving?.bike?'M20 22a11 11 0 1 0 .1 0M77 22a11 11 0 1 0 .1 0M15 14h25l7 6 13-6-4-8h15v5h-7l15 21-5 2-10-13-10 14H37z':driving?'M5 25l17-5 10-12h32l14 12 16 4v11H5z M34 19h32l-7-7H39z':w[6]);
 $('ammo').textContent=driving?Math.round(Math.abs(driving.speed)*3.6)+' км/ч':reload?'Зарядка…':slot<2?'∞':ammo[slot]+' / '+reserve[slot];
 $('wanted').textContent='★'.repeat(Math.ceil(heat));
 $('risk').hidden=!suspicion;
 $('risk').textContent=(heat?'До следующей ★  ':'Внимание полиции  ')+Math.floor(suspicion/threshold()*100)+'%';
 $('inactive').textContent='★'.repeat(5-Math.ceil(heat));
 $('money').textContent='$'+cash;
 $('speed').textContent=driving?.air?'Высота '+Math.round(origin().y)+' м':driving?'Мотор '+Math.ceil(driving.hp*100/durability[driving.kind])+'%':'';
 $('aim').hidden=!!driving||slot<2;$('aim').classList.toggle('zoom',aim);
 motor();
 $('hint').textContent=taking?'Высаживаешь водителя…':shopNearby()?(driving?'E • Починить за $100':'E • Лечение и патроны за $100'):driving?'':nearest?(nearest.driver?'F  •  Вытащить водителя':nearest.air?'F  •  Вертолёт':nearest.bike?'F  •  Сесть на мотоцикл':'F  •  Сесть за руль'):'';
 $('hit').hidden=flash<=0;$('hurt').style.opacity=Math.max(0,hurt);
 $('toast').hidden=notice<=0;
 $('combo').hidden=comboTime<=0;
 $('nitro').hidden=!driving||driving.air;
 $('nitro').lastElementChild.style.width=(nitro*100)+'%';
 $('aim').hidden=$('aim').hidden||!!jump;
 if(jump)$('hint').textContent=jump.open?'A / D  •  Поворот    W / S  •  Скорость':'Пробел  •  Парашют';
 if(driving?.air)$('hint').textContent='';
 if(driving?.burn)$('hint').textContent='ОГОНЬ  •  F — выйти!   '+Math.ceil(driving.burn)+' с';
 if(!driving&&nearest?.burn)$('hint').textContent='Опасность взрыва! Отойди от машины';
 $('shortcuts').textContent=jump?'Парашют   /   '+Math.round(pos.y)+' м':driving?.air?'Пробел ↑   C ↓   Q/E ⇆   F  Прыжок':driving?'Shift  Нитро    G  Гараж    M  Карта    F  Выйти':'F  Транспорт    1–6  Оружие    M  Карта    P  Пауза';
 pursuitHUD();waypoint();
 radar();
}
function clearInput(){strideVelocity.set(0,0,0);keys.clear();aim=fire=drag=false}
function setMode(next){
 mode=next;clearInput();stereo.set(mode==='play'&&!!driving);
 $('hud').hidden=mode!=='play';$('atlas').hidden=mode!=='map';$('menu').hidden=!['pause','menu'].includes(mode);
 $('garage').hidden=mode!=='garage';
 if(mode==='map'){refreshRoute();radar(true)}
 if(mode!=='play'){motor();rememberGame()}
 $('flyStart').hidden=mode!=='menu';
 $('difficulty').hidden=mode!=='menu';
 if(mode==='pause'){$('start').textContent='▶ Продолжить';$('keys').hidden=false}
 if(mode==='play'){
  if(!audio&&window.AudioContext)audio=new AudioContext();
  audioScene();
  audio?.resume().catch(()=>{});
  try{$('view').requestPointerLock()?.catch(()=>{})}catch{}
 }else if(document.pointerLockElement)document.exitPointerLock();
 if(soundscape)soundscape.bus.gain.setTargetAtTime(mode==='play'?progress.effects/100:0,audio.currentTime,.028);
}
$('start').onclick=()=>{if(mode==='menu'){hero.root.rotation.y=0;say('Свободная игра',2.5)}setMode('play')};
$('flyStart').onclick=()=>{
 if(mode!=='menu')return;
 setMode('play');boardVehicle(helicopters[0]);
};
$('help').onclick=()=>{$('keys').hidden=!$('keys').hidden};
$('closemap').onclick=()=>setMode('play');
addEventListener('keydown',e=>{
 const k=e.code;
 if(k==='Tab'||(k==='Enter'||k==='Space')&&mode!=='play'&&e.target.tagName==='BUTTON')return;
 if(k==='KeyG'&&!e.repeat){if(mode==='garage')setMode('play');else if(mode==='play'&&!taking&&!jump&&!respawn)openWorkshop();return}
 if(mode==='menu'&&k==='Enter'){$('start').click();return}
 if(!e.repeat&&(k==='Escape'||k==='KeyP')&&mode!=='menu'){setMode(mode==='play'?'pause':'play');return}
 if(!e.repeat&&k==='KeyM'&&(mode==='play'||mode==='map')){setMode(mode==='map'?'play':'map');return}
 if(mode!=='play'||respawn||taking)return;
 e.preventDefault();keys.add(k);
 if(e.repeat)return;
 if(jump)return;
 if(k==='KeyF'||k==='Enter')enter();
 stereo.key(k);
 if(k==='KeyR')refill();
 if(k==='KeyE'&&!driving?.air&&!jump)buy();
 if(k==='KeyH'&&driving){for(const p of people)if(!p.cop&&distance(origin(),p.root.position)<12){p.think=0;p.danger=origin().clone();p.panic=1.35}sound(350,347,.44,.053);sound(439,436,.44,.036)}
 if(k==='KeyC'&&!driving&&!jump)duck=!duck;
 if(k==='Space'&&!driving&&!jump&&pos.y<=Math.max(roofHeight(pos.x,pos.z,.35),rampY(rampAt(pos.x,pos.z),pos.z))+.012){vy=8.6;duck=false;sound(140,250,.11,.025)}
 if(/^Digit[1-6]$/.test(k))switchGun(+k.at(-1)-1);
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{if(mode==='play')setMode('pause')});
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('wheel',e=>{if(mode==='play')switchGun(slot+Math.sign(e.deltaY))});
$('view').onmousedown=e=>{
 if(mode!=='play'||taking||jump)return;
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
 elapsed+=dt;rainAt(elapsed);
 if(suspicion&&elapsed-lastCrime>3.5)suspicion=Math.max(0,suspicion-dt*.32);
 notice-=dt;flash-=dt;hurt-=dt*2;cool-=dt;
 if(respawn){
  respawn-=dt;
  if(respawn<=0){respawn=0;stereo.set(false);driving=null;hero.root.visible=true;health=100;hero.kick=null;pos.set(-5,0,14);cash=Math.max(0,cash-100);clearInput();yaw=0;pitch=-.145;vy=0}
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
 if(jump)glide(dt);else if(taking)takeStep(dt);else if(!driving)walk(dt);
 traffic(dt);damageEffects(dt);drivingScore(dt);crowd(dt);collect(dt);
 for(let i=fx.length-1;i>=0;i--){
  const item=fx[i];item.time-=dt;
  if(item.time<=0){world.remove(item.line);item.line.geometry.dispose();item.line.material.dispose();fx.splice(i,1)}
 }
}
chat(person(-7.54,11.45),person(-7.08,10.13),7.6);
chat(person(7.47,-12.2),person(7.05,-13.6),9);
restoreGame();
setInterval(()=>{if(mode==='play'){rememberGame();resetAircraft()}},900);
addEventListener('pagehide',rememberGame);
let last=performance.now(),ui=0;
function frame(now){
 const dt=Math.min(.088,Math.max(.001,(now-last)/1000));last=now;
 if(mode==='play'){
  const steps=Math.ceil(dt/.018);
  for(let i=0;i<steps;i++)tick(dt/steps);
  ui+=dt;if(ui>.045){sceneAudio(ui);hud();ui=0}
 }
 if(mode==='play'||mode==='menu')camera(dt);
 if(mode==='garage')renderWorkshop(dt);else renderer.render(world,cam);
 requestAnimationFrame(frame);
}
$('flyStart').disabled=false;$('start').disabled=false;$('start').textContent='▶ Играть';
frame(last);
