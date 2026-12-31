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
 const acceleration=c.low?12.8:10.65;
 const steerLimit=.56/(1+abs*.057);
 c.turn+=(steering-c.turn)*(1-Math.exp(-dt*(steering?6.8:10)));
 c.brake.visible=braking||hand;
 if(ground){
  if(braking)c.speed=Math.sign(c.speed)*Math.max(0,abs-dt*23);
  else if(!hand)c.speed+=gas*acceleration*dt*(gas<0?.72:1);
  const drag=(gas?.39:1.68)+.0063*c.speed*c.speed+(hand?9:0)+(sand?abs*.54:0);
  c.speed=Math.sign(c.speed)*Math.max(0,Math.abs(c.speed)-dt*drag);
  c.speed=clamp(c.speed,-14,c.low?45:39);
  const steer=c.turn*steerLimit;
  const rate=clamp(c.speed*Math.tan(steer)/2.91,-1.48,1.48)*(hand?1.52:1);
  const a=rate*dt,forward=c.speed;
  c.speed=forward*cos(a)-c.side*sin(a);
  c.side=(c.side*cos(a)+forward*sin(a))*Math.exp(-(hand?1.18:sand?4.3:c.low?10:8.15)*dt);
  c.spin+=(rate-c.spin)*(1-Math.exp(-dt*14));
  c.yaw+=a;
  c.tilt+=(clamp(rate*c.speed*.0034,-.105,.105)-c.tilt)*dt*6;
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
 if(!c.moving){
  c.speed*=Math.exp(-dt*2.7);c.side*=Math.exp(-dt*4);c.turn*=Math.exp(-dt*8);c.tilt*=Math.exp(-8*dt);
 }else if(c.cop){
  if(!heat){c.moving=false;return}
  const target=origin(),dx=target.x-v.x,dz=target.z-v.z;
  c.yaw=turn(c.yaw,Math.atan2(-dx,-dz),dt*3);
  c.speed=Math.min(19,Math.max(0,Math.hypot(dx,dz)-3)*1.8);
 }else{
  if(Math.abs(v.x)>198)v.x=-Math.sign(v.x)*197;
  if(Math.abs(v.z)>198)v.z=-Math.sign(v.z)*197;
 }
}
// Three overlapping discs approximate a rounded chassis; resolve the deepest contact.
function contact(c,other){
 const p=c.root.position,d=facing(c.yaw);
 let depth=0,nx=0,nz=0;
 for(const k of [-1.22,0,1.22]){
  const x=p.x+d.x*k,z=p.z+d.z*k;
  if(other){
   const q=other.root.position,t=facing(other.yaw);
   for(const l of [-1.22,0,1.22]){
    const dx=x-q.x-t.x*l,dz=z-q.z-t.z*l,len=Math.hypot(dx,dz);
    if(len>0&&2.16-len>depth){depth=2.16-len;nx=dx/len;nz=dz/len}
   }
  }else{
   for(const b of blocks){
    if(p.y>b.h||Math.abs(x-b.x)>b.w+1.1||Math.abs(z-b.z)>b.d+1.1)continue;
    const dx=x-clamp(x,b.x-b.w,b.x+b.w),dz=z-clamp(z,b.z-b.d,b.z+b.d);
    const len=Math.hypot(dx,dz);
    if(len>0&&1.1-len>depth){depth=1.1-len;nx=dx/len;nz=dz/len}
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
 const impulse=closing*(other?.64:1.23);
 push(c,impulse);
 if(other){
  other.moving=false;push(other,-impulse);
  if(closing>6)crime(other.cop?.65:.22);
 }
 return closing;
}
function traffic(dt){
 for(const c of cars){
  const v=c.root.position,player=c===driving;
  if(!player&&!c.moving&&Math.abs(c.speed)+Math.abs(c.side)<.05&&v.y===0){
   c.model.rotation.z=0;c.model.rotation.x=0;c.brake.visible=false;continue;
  }
  const oldSpeed=c.speed,oldY=v.y;
  if(player)drive(c,dt);else cruise(c,dt);
  const dir=facing(c.yaw);
  v.x+=dt*(dir.x*c.speed+cos(c.yaw)*c.side);
  v.z+=dt*(dir.z*c.speed-sin(c.yaw)*c.side);
  let hit=0;
  if(player||!c.moving||c.cop)hit=contact(c,null);
  if(player){
   for(const other of cars){
    if(other===c||Math.abs(v.y-other.root.position.y)>1.4||distance(v,other.root.position)>4.7)continue;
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
  c.vy-=20*dt;v.y+=c.vy*dt;c.ramp=false;
  for(const r of ramps)if(Math.abs(r.x-v.x)<2.44&&Math.abs(v.z-r.z)<3.5){
   const h=(v.z-r.z+3.5)*.277;
   if(v.y<=h+.05&&oldY>=h-.32){
    v.y=h;c.ramp=true;c.vy=(dir.z*c.speed-sin(c.yaw)*c.side)*.277;
   }
  }
  if(v.y<=0){
   if(c.vy<-4){c.spring=-.127;if(player)sound(103,38,.19,.068)}
   v.y=0;c.vy=0;
  }
  c.spring*=Math.exp(-dt*9);
  const pitchTarget=c.ramp?.269*dir.z:v.y>.01?clamp(c.vy*.034,-.29,.3):clamp((c.speed-oldSpeed)/dt*.003,-.07,.05);
  c.model.rotation.x+=(pitchTarget-c.model.rotation.x)*dt*9;c.model.rotation.z=c.tilt;
  c.model.position.y=c.spring;c.sh.position.y=.031-v.y;
  c.root.rotation.y=c.yaw;
  for(const {pivot,rim,front} of c.wheels){
   pivot.rotation.y=front?c.turn*.41:0;rim.rotation.x-=dt*c.speed/.42;
   pivot.position.y=.432+(front?1:-1)*c.model.rotation.x*1.42;
  }
  if(c.flash)c.flash.rotation.y=elapsed*11;
 }
}
