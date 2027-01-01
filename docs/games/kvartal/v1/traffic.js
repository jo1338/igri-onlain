'use strict';
// Forward and lateral velocity are in the chassis frame (metres / second).
// Steering rotates the chassis first. Tyre grip then aligns the velocity.
const skidSurface=new T.MeshBasicMaterial({color:0x201932,transparent:true,opacity:.55,depthWrite:false});
const skidMesh=new T.Mesh(new T.PlaneGeometry(.19,1),skidSurface);
skidMesh.rotation.x=-pi/2;
const traces=Array.from({length:100},()=>{
 const t=skidMesh.clone();world.add(t);t.visible=false;return t;
});
let traceIndex=0;
function rubber(c){
 const v=c.root.position;
 if(!c.lastMark||distance(v,c.lastMark)>4){c.lastMark=v.clone();return}
 const l=distance(v,c.lastMark);
 if(l<.48)return;
 for(const s of [-1,1]){
  const t=traces[traceIndex++%traces.length];t.visible=true;
  t.position.set((v.x+c.lastMark.x)/2+s*cos(c.yaw)+1.45*sin(c.yaw),.044,
   (v.z+c.lastMark.z)/2-s*sin(c.yaw)+1.45*cos(c.yaw));
  t.rotation.set(-pi/2,Math.atan2(v.x-c.lastMark.x,v.z-c.lastMark.z),0,'YXZ');t.scale.y=l+.13;
 }
 c.lastMark.copy(v);
}
function drive(c,dt){
 const gas=+down('KeyW')-down('KeyS'),hand=down('Space'),v=c.root.position;
 const sand=Math.max(Math.abs(v.x),Math.abs(v.z))>203;
 const ground=v.y<.07||c.ramp;
 const braking=gas*c.speed<0,abs=Math.abs(c.speed);
 const steering=+down('KeyA')-down('KeyD');
 const acceleration=c.spec.power*(progress.engine?1.25:1);
 const steerLimit=.56/(1+abs*.057);
 c.turn+=(steering-c.turn)*(1-Math.exp(-dt*(steering?6.8:10)));
 c.brake.visible=braking||hand;
 if(ground){
  if(braking)c.speed=Math.sign(c.speed)*Math.max(0,abs-dt*23);
  else if(!hand)c.speed+=gas*acceleration*dt*(gas<0?.72:1);
  const drag=(gas?.39:1.68)+.0063*c.speed*c.speed+(hand?9:0)+(sand?abs*.54:0);
  c.speed=Math.sign(c.speed)*Math.max(0,Math.abs(c.speed)-dt*drag);
  c.speed=clamp(c.speed,-14,c.spec.limit+(boost?18:Math.max(0,abs-c.spec.limit-dt*7)));
  const steer=c.turn*steerLimit;
  const rate=clamp(c.speed*Math.tan(steer)/(2*c.spec.axle),-1.48,1.48)*(hand?1.52:1);
  const a=rate*dt,forward=c.speed;
  c.speed=forward*cos(a)-c.side*sin(a);
  c.side=(c.side*cos(a)+forward*sin(a))*Math.exp(-(hand?1.18:sand?4.3:c.spec.grip)*dt);
  c.spin+=(rate-c.spin)*(1-Math.exp(-dt*14));
  c.yaw+=a;
  c.tilt+=((c.bike?clamp(rate*c.speed*.024,-.56,.56):clamp(rate*c.speed*.0034,-.105,.105))-c.tilt)*dt*6;
  if((Math.abs(c.side)>4.7||hand&&abs>5)&&!sand)rubber(c);else c.lastMark=null;
 }
 if(!drag&&!down('ArrowLeft')&&!down('ArrowRight')){
  yaw=turn(yaw,c.yaw-c.spin*.12,dt*4.7);
  pitch+=(-.194-pitch)*dt*1.2;
 }
}
function cruise(c,dt){
 const v=c.root.position;
 c.brake.visible=false;
 if(!c.moving||!c.driver){
  c.speed*=Math.exp(-dt*2.7);c.side*=Math.exp(-dt*4);c.turn*=Math.exp(-dt*8);c.tilt*=Math.exp(-8*dt);
  return;
 }
 let goal=c.cruiseSpeed;
 if(c.cop){
  if(!heat){c.moving=false;return}
  const target=evading?lastSight:origin(),d=distance(v,target);
  const next=chasePoint(v,target,1.35);
  const angle=Math.atan2(v.x-next.x,v.z-next.z);
  c.yaw=turn(c.yaw,angle,dt*2.6);
  goal=Math.min(15+heat*2.5,Math.max(0,d-(driving?3.7:7))*1.7);
  if(cos(c.yaw-angle)<.72)goal*=.4;
  if(d<10&&!driving&&c.speed<2&&freeSpot(c,beside(c,-1.86))){
   eject(c,beside(c,-1.86));c.moving=false;return;
  }
 }else{
  if(Math.abs(v.x)>198)v.x=-Math.sign(v.x)*197;
  if(Math.abs(v.z)>198)v.z=-Math.sign(v.z)*197;
  const a=facing(c.yaw);
  // Predict crossing traffic. Through lanes give way in alternating phases.
  const along=Math.abs(a.x)>.7?v.x*a.x:v.z*a.z;
  const toJunction=Math.ceil(along/48)*48-along;
  if(toJunction>6&&toJunction<17&&Math.floor(elapsed/8)%2===(Math.abs(a.x)>.7?0:1))goal=Math.min(goal,(toJunction-6)*1.55);
  function yieldTo(p,w){
   const dx=p.x-v.x,dz=p.z-v.z;
   if(Math.abs(dx)>17||Math.abs(dz)>17)return;
   const ahead=dx*a.x+dz*a.z,across=Math.abs(dx*a.z-dz*a.x);
   if(ahead>0&&across<c.spec.w+w)goal=Math.min(goal,Math.max(0,(ahead-c.spec.l-w*2-1.2)*1.56));
  }
  for(const o of cars)if(o!==c&&o.root.position.y<1.5)yieldTo(o.root.position,o.spec.w);
  if(!driving)yieldTo(pos,.41);
  if(distance(v,origin())<65)for(const p of people)if(p.hp>0)yieldTo(p.root.position,.37);
 }
 c.brake.visible=goal<c.speed-1;
 c.speed+=clamp(goal-c.speed,-dt*13,dt*5.3);
}
// The axles follow the same incline as the visible mesh. Release at the lip,
// preserving vertical velocity even when the next integration step is over air.
function suspension(c,dt,oldX,oldZ){
 const v=c.root.position,dir=facing(c.yaw),{axle}=c.spec;
 let r=rampAt(v.x,v.z);
 const under=r||rampAt(v.x+dir.x*axle,v.z+dir.z*axle)||rampAt(v.x-dir.x*axle,v.z-dir.z*axle);
 const dz=(v.z-oldZ)/dt;
 if(under&&c.ramp!==under&&v.y+.46<rampY(under,v.z)&&!c.airborne){
  v.x=oldX;v.z=oldZ;c.speed*=-.21;c.side*=-.25;
  if(c===driving&&c.impact<=0){c.impact=.5;sound(142,28,.21);say('Заезжай по стрелкам')}
  return;
 }
 const on=under&&(v.z-under.z)*under.sign<=under.len*.5;
 const at=z=>rampY(under,z);
 const front=on?at(v.z+dir.z*axle):0,rear=on?at(v.z-dir.z*axle):0;
 const y=on?Math.max((front+rear)*.5,at(v.z)):0;
 const freeY=v.y+(c.vy-10*dt)*dt;
 if(on&&freeY<=y+.025&&v.y>=y-Math.max(.38,Math.abs(dz)*dt*.3)){
  c.ramp=under;c.airborne=false;v.y=y;c.vy=under.sign*under.slope*dz;
  c.pitch=Math.atan2(front-rear,axle*2);
  if((v.z-under.z)*under.sign>under.len/2-axle)c.pitch=Math.atan(under.sign*dir.z*under.slope);
 }else{
  c.ramp=null;c.vy-=20*dt;v.y=Math.max(0,freeY);c.airborne=v.y>.025;
  if(v.y===0){
   if(c.vy<-4){c.spring=-.103;if(c===driving)sound(103,38,.19,.068)}
   c.vy=0;
  }
 }
}
// Three overlapping discs approximate a rounded chassis; resolve the deepest contact.
function contact(c,other){
 const p=c.root.position,d=facing(c.yaw);
 let depth=0,nx=0,nz=0;
 const radius=c.spec.w;
 for(const k of c.discs){
  const x=p.x+d.x*k,z=p.z+d.z*k;
  if(other){
   const q=other.root.position,t=facing(other.yaw);
   for(const l of other.discs){
    const dx=x-q.x-t.x*l,dz=z-q.z-t.z*l,len=Math.hypot(dx,dz);
    if(len>0&&radius+other.spec.w-len>depth){depth=radius+other.spec.w-len;nx=dx/len;nz=dz/len}
   }
  }else{
   for(const b of blocks){
    if(p.y>b.h||Math.abs(x-b.x)>b.w+radius||Math.abs(z-b.z)>b.d+radius)continue;
    const dx=x-clamp(x,b.x-b.w,b.x+b.w),dz=z-clamp(z,b.z-b.d,b.z+b.d);
    const len=Math.hypot(dx,dz);
    if(len>0&&radius-len>depth){depth=radius-len;nx=dx/len;nz=dz/len}
   }
   if(Math.abs(x)>shore-2-depth){depth=Math.abs(x)-shore+2;nx=-Math.sign(x);nz=0}
   if(Math.abs(z)>shore-2-depth){depth=Math.abs(z)-shore+2;nz=-Math.sign(z);nx=0}
  }
 }
 if(depth<=0)return 0;
 p.x+=nx*depth;p.z+=nz*depth;
 const right=a=>V(cos(a),0,-sin(a)),normal=V(nx,0,nz);
 function along(car){return facing(car.yaw).dot(normal)*car.speed+right(car.yaw).dot(normal)*car.side}
 function push(car,force){
  car.speed+=force*facing(car.yaw).dot(normal);
  car.side+=force*right(car.yaw).dot(normal);
 }
 const closing=(other?along(other):0)-along(c);
 if(closing<=0)return 0;
 const impulse=closing*(other?1.28*other.spec.mass/(other.spec.mass+c.spec.mass):1.23);
 push(c,impulse);
 if(other){
  other.moving=false;push(other,-impulse*c.spec.mass/other.spec.mass);
  if(closing>6)crime(other.cop?.65:.22);
 }
 return closing;
}
// Render the tyres on raised sidewalks without adding curb height to jump velocity.
function pavement(p){
 if(p.y>.05||rampAt(p.x,p.z))return 0;
 const x=Math.floor(p.x/48)*48+24,z=Math.floor(p.z/48)*48+24;
 const radius=Math.max(Math.abs(x),Math.abs(z)),offset=Math.max(Math.abs(p.x-x),Math.abs(p.z-z));
 if(offset>18||radius>168)return 0;
 if(offset<=15&&parks.some(park=>park.x===x&&park.z===z))return radius<96?.19:.22;
 if(radius<96)return .14;
 if(z>96&&x>=-96&&x<96)return .02;
 if(x>96&&Math.abs(z)<96)return .19;
 return .08;
}
function traffic(dt){
 for(const c of cars){
  if(c.air){fly(c,dt);continue}
  const v=c.root.position,player=c===driving;
  const curb=pavement(v);
  c.ground=c.ground===undefined?curb:c.ground+(curb-c.ground)*Math.min(1,dt*19);
  c.sh.position.y=.031-v.y+c.ground;
  if(!player&&!c.moving&&Math.abs(c.speed)+Math.abs(c.side)<.05&&v.y===0){
   c.model.position.y=c.ground;c.model.rotation.z=c.bike?.077:0;c.model.rotation.x=0;c.brake.visible=false;continue;
  }
  const oldSpeed=c.speed,oldX=v.x,oldZ=v.z;
  if(player)drive(c,dt);else cruise(c,dt);
  const dir=facing(c.yaw);
  v.x+=dt*(dir.x*c.speed+cos(c.yaw)*c.side);
  v.z+=dt*(dir.z*c.speed-sin(c.yaw)*c.side);
  let hit=0;
  if(player||!c.moving||c.cop)hit=contact(c,null);
  if(player){
   for(const other of cars){
    if(other===c||Math.abs(v.y-other.root.position.y)>1.4||distance(v,other.root.position)>5.5)continue;
    hit=Math.max(hit,contact(c,other));
   }
   for(const p of people)if(p.hp>0&&Math.abs(c.speed)>4&&carDist(c,p.root.position)<.39&&v.y<1.8){
    strike(p,130);crime(p.cop?1.5:1);
   }
   if(hit>6&&c.impact<=0){
    c.impact=.4;burst(v.clone().add(V(0,1,0)),gold);sound(140,26,.27,.14);damage(Math.floor(hit*.71));
   }
  }
  c.impact=Math.max(0,c.impact-dt);
  suspension(c,dt,oldX,oldZ);
  c.spring*=Math.exp(-dt*9);
  const pitchTarget=c.ramp?c.pitch:v.y>.01?clamp(c.vy*.034,-.29,.3):clamp((c.speed-oldSpeed)/dt*.003,-.07,.05);
  c.model.rotation.x+=(pitchTarget-c.model.rotation.x)*dt*9;c.model.rotation.z=c.tilt;
  c.model.position.y=c.spring+c.ground;
  c.root.rotation.y=c.yaw;
  for(const {pivot,rim,front} of c.wheels){
   pivot.rotation.y=front?c.turn*.41:0;rim.rotation.x-=dt*c.speed/c.radius;
   pivot.position.y=c.radius-c.spring;
  }
  if(c.flash)c.flash.rotation.y=pi*(Math.floor(elapsed*6)%2);
 }
}
