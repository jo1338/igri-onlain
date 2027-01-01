'use strict';
const charred=new T.MeshLambertMaterial({color:0x282330});
const flashBlast=new T.PointLight(0xff7023,0,20,1.5);
world.add(flashBlast);
let shock=0;
function repair(c){
 c.hp=durability[c.kind];c.burn=0;c.wreck=false;c.plume=0;
 c.body.material=paintMetal;
 if(!c.air){c.head.visible=c.tail.visible=true;c.brake.visible=false}
}
function abandon(c){
 if(!c.driver)return;
 for(const s of [-1,1]){
  const spot=beside(c,s*(c.spec.w+1.02));
  if(freeSpot(c,spot)){
   const p=eject(c,spot);p.danger=c.root.position.clone();p.panic=7;return;
  }
 }
}
function dent(c,n){
 if(c.wreck||n<=0)return;
 const armor=c===driving&&progress.armor&&!c.air?.6:1;
 c.hp=Math.max(0,c.hp-Math.ceil(n*armor));
 if(c.hp<=durability[c.kind]*.16){
  if(!c.burn){
   c.burn=6.5;
   if(c===driving)say('Мотор горит!  F — покинуть транспорт',2.8);
   if(c.driver){c.moving=false;c.plan=c.arc=null;abandon(c)}
  }
  // Even a catastrophic hit leaves a short escape window.
  if(!c.hp)c.burn=Math.min(c.burn,3.1);
 }
}
// Fixed particle budget for smoke, spray, embers and dust.
function puffMap(){
 const c=document.createElement('canvas');c.width=c.height=64;
 const ctx=c.getContext('2d'),f=ctx.createRadialGradient(32,32,0,32,32,32);
 f.addColorStop(0,'#fff');f.addColorStop(.43,'#ffffffab');f.addColorStop(1,'#ffffff00');
 ctx.fillStyle=f;ctx.fillRect(0,0,64,64);
 return new T.CanvasTexture(c);
}
const hazeMap=puffMap(),motes=Array.from({length:156},()=>{
 const sprite=new T.Sprite(new T.SpriteMaterial({map:hazeMap,transparent:true,depthWrite:false}));
 sprite.visible=false;world.add(sprite);return {sprite,v:V(),life:0};
});
let moteIndex=0;
function puff(v,velocity,color,size,seconds,bright=false){
 const m=motes[moteIndex++%motes.length],s=m.sprite;
 m.v.copy(velocity);m.life=m.full=seconds;m.size=size;m.bright=bright;
 s.visible=true;s.position.copy(v);s.material.color.set(color);
 s.material.blending=bright?T.AdditiveBlending:T.NormalBlending;
 s.material.opacity=bright?1:.65;s.scale.setScalar(size*.4);
}
function knock(p,dir,power){
 p.kick=dir.clone().setY(0).normalize().multiplyScalar(power);
 if(p===hero)vy=Math.max(vy,power*.45);
 else p.launch=power*.39;
}
function recoil(p,dt){
 if(!p.kick)return;
 const v=p.root.position;
 move(v,p.kick.x*dt,p.kick.z*dt,.36);
 p.kick.multiplyScalar(Math.exp(-dt*3.2));
 if(p!==hero){
  p.launch-=dt*21;v.y=Math.max(0,v.y+p.launch*dt);
  if(v.y>0)return;
 }
 if(p.kick.lengthSq()<.04)p.kick=null;
}
function explode(c){
 if(c.wreck)return;
 c.hp=0;c.wreck=true;c.burn=0;c.moving=false;c.arc=c.plan=null;
 c.body.material=charred;
 if(!c.air){c.head.visible=c.tail.visible=c.brake.visible=false}
 const center=c.root.position.clone();center.y+=.94;
 if(taking?.c===c){if(taking.target)taking.target.exiting=false;taking=null}
 if(c===driving){
  if(c.jet)c.jet.visible=false;
  seatedHero.root.removeFromParent();stereo.set(false);boost=false;
  hero.root.visible=true;driving=null;nearest=null;
  pos.copy(center);pos.y+=1;
 }
 abandon(c);
 const near=center.distanceTo(origin());
 if(near<80){
  shock=Math.max(shock,.49*clamp(1-near/29,0,1));
  blastSound(center);
  flashBlast.position.copy(center);flashBlast.position.y+=1;flashBlast.intensity=318;
  for(let i=0;i<44;i++){
   const dir=V(rand()-.5,rand()*.77,rand()-.5).normalize();
   puff(center.clone().addScaledVector(dir,rand()*1.6),dir.multiplyScalar(2+rand()*6),
    i<12?0x342d38:i%2?0xff3906:0xffac20,i<12?4.7:4.1,i<12?1.78:.42+rand()*.46,i>=28);
  }
 }
 if(!c.air){c.vy=5.7;c.airborne=true;c.speed*=.29;c.twist=2.37}
 function wave(v){
  const target=v.clone();target.y+=.86;
  const factor=1-target.distanceTo(center)/12;
  return factor>0&&canSee(center,target)?factor:0;
 }
 for(const o of cars){
  if(c===o||o.wreck)continue;
  const q=o.root.position,k=wave(q);
  if(!k)continue;
  const dir=q.clone().sub(center).setY(0).normalize();
  const thrust=clamp(21*k/o.spec.mass,0,28);
  if(!o.air){
   o.speed+=thrust*dir.dot(facing(o.yaw));o.side+=thrust*(dir.x*cos(o.yaw)-dir.z*sin(o.yaw));
   o.vy=thrust*.36;o.airborne=true;o.twist=dir.x*thrust*.22;
   if(o!==driving){o.moving=false;o.arc=o.plan=null;abandon(o)}
  }
  dent(o,Math.round(685*k));
 }
 if(!driving&&!respawn){
  const k=wave(pos);
  if(k){
   const dir=pos.clone().sub(center);if(Math.hypot(dir.x,dir.z)<.05)dir.x=1;
   knock(hero,dir,19*k);damage(Math.ceil(109*k));
  }
 }
 for(const p of people){
  const v=p.root.position;
  if(p.hp<=0||distance(v,center)>26)continue;
  p.think=0;p.panic=6;p.danger=center;resetWalk(p);
  const k=wave(v);
  if(k){knock(p,v.clone().sub(center),21*k);strike(p,Math.ceil(k*125))}
 }
}
function damageEffects(dt){
 shock*=Math.exp(-dt*5);flashBlast.intensity*=Math.exp(-dt*6);
 for(const m of motes){
  if(m.life<=0)continue;
  const s=m.sprite;
  m.life-=dt;
  if(m.life<=0){s.visible=false;continue}
  const f=m.life/m.full;
  s.position.addScaledVector(m.v,dt);m.v.y+=dt*.83;
  s.scale.setScalar(m.size*(1.25-f*.83));
  s.material.opacity=Math.min(1,f*(m.bright?2.4:1.05));
 }
 for(const c of cars){
  if(c.burn){
   c.burn-=dt;
   if(c.burn<=0)explode(c);
  }
  const ratio=c.hp/durability[c.kind];
  if(c.wreck||ratio>.54||distance(c.root.position,origin())>56)continue;
  c.plume=(c.plume||0)-dt;
  if(c.plume>0)continue;
  c.plume=c.burn?.058:.135;
  const hood=beside(c,rand()*.69-.345,c.air?1.2:-c.spec.l*.66);
  hood.y+=c.air?2.1:c.bike?.94:c.belt;
  puff(hood,V(.4,1.9,rand()-.5),ratio>.32?0x8f8990:0x302937,1.52,1.75);
  if(c.burn)for(let i=0;i<3;i++){
   const at=hood.clone();at.x+=rand()-.5;at.z+=rand()-.5;
   puff(at,V(.43,2+rand()*2,rand()-.5),i?0xff4506:0xffb322,1.54,.37+rand()*.32,i===0);
  }
 }
}
function tireMist(c,dt,sand){
 if(c.airborne||Math.abs(c.speed)<5)return;
 c.dust=(c.dust||0)-dt;if(c.dust>0)return;
 const skid=Math.abs(c.side)>3.8||down('Space');
 if(!skid&&!sand&&weather.wet<.28)return;
 c.dust=.065;
 for(const s of c.bike?[0]:[-1,1]){
  const at=beside(c,s*c.spec.w*.84,c.spec.axle);at.y+=.27;
  puff(at,V(s*.69,.73,0),sand?0xd59558:weather.wet>.28?0x92acc9:0xb0a9b5,1.29,skid?.74:.42);
 }
}
