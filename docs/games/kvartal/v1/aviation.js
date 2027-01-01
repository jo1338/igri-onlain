'use strict';
const pads=[[-24,14,'Квартал 56К'],[-24,168,'Аэродром'],[210,40,'Пляж FM'],[-145,-209,'Северный мыс']];
const helicopters=[],heliSpec={name:'Вертолёт «Касатка»',w:1.33,l:2.42,h:3.18,mass:3.4};
function helicopter(x,z,index){
 const root=group(world,x,0,z),model=group(root),color=[0xff5725,0x2ce0cd,0xffbe39,0x4e73fb][index];
 const c={kind:'heli',spec:heliSpec,air:true,root,model,hp:durability.heli,vy:0,speed:0,side:0,yaw:0,spin:0,rotor:0,
  turn:0,belt:1.47,discs:[-1.08,0,1.1],sh:shade(root,1.9,3.7),home:V(x,0,z),pad:index};
 const base=group(world,x,.24,z);
 batch(base,b=>{
  b(0x383952,0,-.055,0,11.8,.12,11.8,0,0,0,tube(32));
  for(let i=0;i<32;i++){
   const a=i*pi/16;
   b(i%4===0?0xffcd55:0xeee4c7,sin(a)*5.1,.026,cos(a)*5.1,1.03,.027,.23,a);
  }
  for(const s of [-1,1])b(white,1.54*s,.033,0,.61,.025,5.8);
  b(white,0,.032,0,3.12,.024,.6);
 });
 const rotor=group(model,0,3.45,0),tail=group(model,.34,2.36,6.17);
 c.mainRotor=rotor;c.tailRotor=tail;
 batch(rotor,b=>{
  for(let i=0;i<4;i++){
   const a=i*pi/2;
   b(ink,2.95*sin(a),0,2.95*cos(a),.29,.061,5.76,a);
   b(gold,5.78*sin(a),0,5.78*cos(a),.312,.076,.42,a);
  }
  b(trimMetal,0,.05,0,.64,.14,.64,0,0,0,tube(12));
 });
 batch(tail,b=>{
  b(ink,0,0,0,.06,2.16,.164);b(white,0,0,0,.066,.172,2.13);
  for(const s of [-1,1])b(red,0,s*.99,0,.091,.205,.178);
 });
 function ellipsoid(b,col,x,y,z,w,h,d){b(col,x,y,z,w,h,d,0,0,0,oval)}
 c.body=batch(model,b=>{
  ellipsoid(b,color,0,1.39,.26,1.24,.96,2.34);
  ellipsoid(b,color,0,1.14,-.89,1.19,.53,1.72);
  ellipsoid(b,color,0,2.27,.49,1.093,.51,1.93);
  b(ink,0,2.977,0,.22,.88,.22,0,0,0,tube());
  b(color,0,1.91,4,.84,5,.84,0,1.426,0,tube(12,.35));
  b(color,0,2.54,6.06,.177,2.27,.69,0,.312);
  b(ink,0,2.98,6.18,.191,.208,.758,0,.312);
  b(color,0,2.31,5.21,2.98,.101,.635);
  for(const s of [-1,1]){
   b(ink,s*1.12,.13,0,.111,.11,4.38);
   b(ink,s*1.12,.281,-2.36,.113,.114,.63,0,.57);
   for(const u of [-1,1])b(trimMetal,s*.92,.537,u*1.23,.106,.98,.107,0,0,s*.47);
   b(ink,s*.59,2.41,1.83,.49,.98,.49,0,pi/2,0,tube(12));
   b(ink,s*1.188,1.89,.13,.08,1.01,.123);
   b(white,s*1.208,1.33,0,.043,.128,2.04);
   b(ink,s*.883,1.936,-1.737,.1,1.41,.097,0,.36,s*.23);
  }
  for(const s of [-1,1]){
   b(ink,s*1.228,1.818,-.567,.037,.579,1.174,0,.012,s*.044);
   b(0x467392,s*1.258,1.837,-.565,.036,.458,1.029,0,.012,s*.044);
   b(0x25375d,s*1.142,1.773,.626,.113,.466,.854);
   b(0xffdf77,s*1.235,1.122,.56,.058,.105,1.069);
   b(white,s*.236,2.357,4.782,.05,.152,.511,0,.193);
  }
  b(ink,0,1.92,-2.19,.076,1.23,.119,0,.41);
  b(0xfff2b3,0,.917,-2.44,.52,.2,.23);
 });
 c.body.material=paintMetal;
 batch(model,b=>ellipsoid(b,0x375675,0,1.828,-.767,1.236,.905,1.755)).material=glazing;
 const light=batch(model,b=>b(red,0,3.69,6.4,.21,.158,.216));
 light.material=tailLight;c.beacon=light;
 helicopters.push(c);cars.push(c);
}
pads.forEach(([x,z],i)=>helicopter(x,z,i));
let jump=null;
const chute=group(world);chute.visible=false;
batch(chute,b=>{
 for(let i=-6;i<=6;i++){
  const a=i*.148;
  b(i%3===0?cream:i%2?0xff5737:0xd63559,sin(a)*4,2.1+cos(a)*4,0,.398,.31,1.38,0,0,-a,oval);
  if(i%2===0)for(const s of [-1,1]){
   const dx=sin(a)*4-Math.sign(i)*.32,dy=cos(a)*4+.67,dz=s*.955;
   b(ink,sin(a)*4-dx/2,1.43+dy/2,dz/2,.018,Math.hypot(dx,dy,dz),.018,0,Math.atan2(dz,dy),-Math.atan2(dx,Math.hypot(dy,dz)));
  }
 }
});
function fly(c,dt){
 const v=c.root.position,pilot=c===driving,live=pilot&&c.hp>0;
 const command=(a,b)=>live?Number(down(a))-Number(down(b)):0;
 c.rotor=clamp(c.rotor+(live?1:-.42)*dt,0,1);
 c.mainRotor.rotation.y+=dt*c.rotor*23;c.tailRotor.rotation.x+=dt*c.rotor*42;
 c.beacon.visible=c.rotor>0&&sin(elapsed*8)>0;
 if(!live&&v.y<.01&&c.rotor===0)return;
 const lift=command('Space','KeyC')-(live&&down('ControlLeft')?1:0);
 const moving=v.y>.26||lift>0;
 c.vy+=((live?lift*11*c.rotor:-6)-c.vy)*dt*4.2;
 c.turn+=(command('KeyA','KeyD')-c.turn)*dt*5;
 c.yaw+=c.turn*dt*1.69;
 c.speed+=((moving?command('KeyW','KeyS')*32*c.rotor:0)-c.speed)*dt*1.8;
 c.side+=((moving?command('KeyE','KeyQ')*13:0)-c.side)*dt*3;
 const dx=(-sin(c.yaw)*c.speed+cos(c.yaw)*c.side)*dt,dz=(-cos(c.yaw)*c.speed-sin(c.yaw)*c.side)*dt;
 const floor=roofHeight(v.x,v.z,1.4);
 v.y=clamp(v.y+c.vy*dt,floor,94);
 if(v.y===floor||v.y===94)c.vy=0;
 if(move(v,dx,dz,1.4)){
  if(live&&Math.abs(c.speed)>9){damage(Math.ceil(Math.abs(c.speed)*1.6));sound(91,24,.22);say('Препятствие • набери высоту')}
  c.speed*=-.19;c.side*=.18;
 }
 c.sh.position.y=roofHeight(v.x,v.z,0)-v.y+.046;c.sh.visible=v.y>.35;
 c.model.position.y=.27;c.root.rotation.y=c.yaw;
 c.model.rotation.x=-c.speed*.007;c.model.rotation.z=c.turn*.15-c.side*.014;
 if(pilot&&!drag&&!down('ArrowLeft')&&!down('ArrowRight')){
  yaw=turn(yaw,c.yaw,dt*3.1);pitch+=(-.31-pitch)*dt*1.6;
 }
}
function roofHeight(x,z,r){
 let floor=0;
 for(const b of blocks)if(Math.abs(x-b.x)<b.w+r&&Math.abs(z-b.z)<b.d+r)floor=Math.max(floor,b.h);
 return floor;
}
function bailOut(){
 const c=driving;
 if(!c?.air||c.root.position.y<.65)return false;
 if(c.root.position.y-roofHeight(c.root.position.x,c.root.position.z,1.4)<4){
  say('Спустись на улицу или набери высоту');return true;
 }
 seatedHero.root.removeFromParent();hero.root.visible=true;
 pos.copy(c.root.position);pos.y=Math.max(0,pos.y-1);
 jump={open:false,from:c,pace:Math.max(c.speed,7)};
 nearest=null;yaw=c.yaw+.99;pitch=-.26;vy=-3;driving=null;stereo.set(false);
 say('Пробел  •  Раскрыть парашют',2.5);return true;
}
function glide(dt){
 const floor=roofHeight(pos.x,pos.z,.35);
 if(!jump.open&&(down('Space')||pos.y-floor<12)){
  notice=0;jump.open=true;chute.visible=true;vy=-3.6;sound(68,385,.3,.05,'triangle');
 }
 yaw+=dt*1.7*(+down('KeyA')-down('KeyD'));
 jump.pace+=((jump.open?8:12)+6*down('KeyW')-5*down('KeyS')-jump.pace)*dt*2;
 vy=jump.open?-3.6:Math.max(-25,vy-23*dt);
 move(pos,-sin(yaw)*jump.pace*dt,-cos(yaw)*jump.pace*dt,.35);
 pos.y+=vy*dt;hero.root.rotation.y=yaw;hero.pose(dt,0,true,true,false,0);if(jump.open)hero.canopy();
 chute.position.copy(pos);chute.rotation.y=yaw;
 if(pos.y<=roofHeight(pos.x,pos.z,.35)){
  pos.y=roofHeight(pos.x,pos.z,.35);jump=null;chute.visible=false;vy=0;
  sound(120,44,.13);say('Приземление');pitch=-.17;
 }
}
function resetAircraft(){
 for(const c of helicopters)if(c!==driving&&distance(origin(),c.root.position)>48&&c.rotor===0&&
   (c.root.position.y>1||c.hp<=0)){
  c.root.position.copy(c.home);repair(c);c.speed=c.vy=c.side=0;c.body.material=paintMetal;
 }
}
