'use strict';
// Both sidewalks and lanes use the same two-phase junction clock.
// 9 s green, 1.6 s amber and 1.4 s clearance before cross traffic starts.
function lightPhase(horizontal,t=elapsed){return (t+(horizontal?12:0))%24}
function signal(horizontal,t=elapsed){
 const phase=lightPhase(horizontal,t);
 return phase<9?2:phase<10.6?1:0;
}
const crossings=[],lenses=[[],[]];
for(const x of roads)for(const z of roads){
 const corner=group(world,x,0,z);
 batch(corner,b=>{
  for(let i=0;i<4;i++){
   const a=i*pi/2,s=sin(a),k=cos(a);
   function part(color,X,y,Z,w,h,l){
    b(color,X*k+Z*s,y,Z*k-X*s,w,h,l,a);
   }
   part(0x383047,6.31,2.14,8.52,.14,4.28,.14);
   part(0x292137,6.31,.42,8.52,.32,.78,.32);
   part(0x383047,5.22,4.1,8.52,2.28,.115,.15);
   part(0xffaf33,4.25,3.73,8.52,.62,1.51,.4);
   part(0x171a30,4.25,3.73,8.73,.53,1.43,.09);
   for(let j=0;j<3;j++){
    part(0x231f32,4.25,4.37-j*.45,8.86,.43,.06,.255);
    part(0x3e3340,4.25,4.18-j*.45,8.79,.326,.325,.042);
   }
   part(0xffe5c2,2.83,.021,8.26,5.26,.014,.23);
   if(i>=2)for(let n=-4;n<=4;n++)part(0xe6c5af,n*1.18,.011,6.8,.6,.013,1.95);
   lenses[i%2].push({x:x+4.25*k+8.83*s,z:z+8.83*k-4.25*s,a});
  }
 });
 crossings.push(corner);
}
const signalMeshes=lenses.map(list=>{
 const geo=new T.CircleGeometry(.175,10);
 const dots=new T.InstancedMesh(geo,new T.MeshBasicMaterial(),list.length);
 dots.frustumCulled=false;world.add(dots);return dots;
});
const lampMatrix=new T.Matrix4();
function showLights(focus,t){
 for(const g of crossings)g.visible=g.position.distanceToSquared(focus)<94**2;
 for(let i=0;i<2;i++){
  const light=signal(i,t),mesh=signalMeshes[i];
  mesh.material.color.set([0xff3736,0xffc628,0x43ff9c][light]);
  mesh.count=0;
  for(const {x,z,a} of lenses[i]){
   if((x-focus.x)**2+(z-focus.z)**2>78**2)continue;
   mesh.setMatrixAt(mesh.count++,lampMatrix.makeRotationY(a).setPosition(x,4.18-light*.45,z));
  }
  mesh.instanceMatrix.needsUpdate=true;
 }
}
// A sidewalk node sits on each end of a zebra. Follow one of the two
// pavements, or wait for a full enough green to cross to the opposite one.
const crossingWidth=7.28;
function nearestCorner(v){
 const x=48*clamp(Math.round(v.x/48),-4,4),z=48*clamp(Math.round(v.z/48),-4,4);
 return V(x+(v.x<x?-1:1)*crossingWidth,0,z+(v.z<z?-1:1)*crossingWidth);
}
function nextWalk(p){
 const a=p.goal,paths=[];
 for(const axis of ['x','z']){
  const side=Math.sign(a[axis]-Math.round(a[axis]/48)*48);
  for(const cross of [false,true]){
   const dest=a.clone();
   dest[axis]+=side*(cross?-2*crossingWidth:48-2*crossingWidth);
   if(Math.abs(dest[axis])>200)continue;
   if(p.lastCorner&&distance(dest,p.lastCorner)<1)continue;
   paths.push({dest,cross,horizontal:axis==='x'});
  }
 }
 const leg=pick(paths);
 p.lastCorner=a;p.goal=leg.dest;p.waitAt=leg.cross?leg:null;
 p.crossing=false;
 if(!leg.cross&&!p.runner&&rand()<.23)p.idle=1.4+rand()*3;
}
function resetWalk(p){
 p.goal=null;p.lastCorner=null;p.waitAt=null;p.idle=0;p.crossing=false;p.stuck=0;
}
function crossSafe(p){
 const v=p.root.position,to=p.goal.clone().sub(v).normalize();
 for(const c of cars){
  const q=c.root.position;
  if(q.y>1.8||Math.abs(v.x-q.x)>16||Math.abs(v.z-q.z)>16)continue;
  if(carDist(c,v)<1.15)return false;
  if(c.speed<2)continue;
  const dir=facing(c.yaw);
  for(const t of [.45,.92,1.45]){
   const dx=v.x+to.x*t*2.4-q.x-dir.x*t*c.speed,dz=v.z+to.z*t*2.4-q.z-dir.z*t*c.speed;
   if(dx*dx+dz*dz<8)return false;
  }
 }
 return true;
}
function stroll(p,dt){
 const v=p.root.position;
 if(!p.pace){p.runner=rand()<.16;p.pace=p.runner?3.25+rand():1.26+.58*rand()}
 if(!p.goal)p.goal=nearestCorner(v);
 if(distance(p.goal,v)<.59)nextWalk(p);
 p.yaw=Math.atan2(v.x-p.goal.x,v.z-p.goal.z);
 if(p.waitAt){
  if(lightPhase(p.waitAt.horizontal)>4.25||!crossSafe(p)){
   p.yaw+=.67*sin(elapsed*2.3);return 0;
  }
  p.waitAt=null;p.crossing=true;
 }
 if(p.idle>0){p.idle-=dt;p.yaw+=.5*sin(elapsed*1.6);return 0}
 return p.crossing?Math.max(2.32,p.pace):p.pace;
}
function chat(p,q,time){
 p.friend=q;q.friend=p;p.chatEnd=q.chatEnd=elapsed+time;
 p.talkFirst=true;q.talkFirst=false;
}
function meet(p){
 const v=p.root.position;
 for(const q of people){
  if(p===q||q.cop||q.hp<=0||q.panic>0||q.runner||q.friend||q.crossing||q.waitAt||q.exiting||q.social>elapsed)continue;
  const d=distance(v,q.root.position);
  if(d>1.04&&d<2.35){chat(p,q,3+rand()*5);return}
 }
}
// Vehicles follow arcs between the lane centres instead of snapping to a new heading.
function planJunction(c){
 const v=c.root.position,a=facing(c.yaw),horizontal=Math.abs(a.x)>.7;
 const along=horizontal?v.x*a.x:v.z*a.z;
 const line=Math.ceil(along/48)*48;
 const remaining=line-along;
 if(remaining>24||remaining<=0||line>192)return null;
 const lane=Math.round((horizontal?v.z:v.x)/48)*48;
 if(!c.plan||c.plan.line!==line||c.plan.horizontal!==horizontal){
  const right=horizontal?a.x:-a.z;
  const canRight=Math.abs(lane+right*48)<193;
  const canLeft=Math.abs(lane-right*48)<193;
  const choice=rand();
  let turnDir=choice<.29&&canRight?-1:choice>.87&&canLeft?1:0;
  if(line===192)turnDir=canRight?-1:1;
  if(remaining<8.51)turnDir=0;
  c.plan={line,horizontal,turnDir,lane};
 }
 const plan=c.plan;
 plan.remaining=remaining;return plan;
}
function turnLane(c,dt){
 const v=c.root.position;
 if(!c.arc){
  const plan=c.plan;
  if(!plan?.turnDir||plan.remaining>8.5||plan.remaining<7.8)return false;
  const sign=plan.turnDir,radius=8.5+sign*2.55;
  const a=c.yaw;
  const x=plan.horizontal?-sin(a)*(plan.line-8.5):plan.lane;
  const z=plan.horizontal?plan.lane:-cos(a)*(plan.line-8.5);
  c.arc={a,sign,radius,x:x-sign*8.5*cos(a),z:z+sign*8.5*sin(a),travel:8.5-plan.remaining};
  c.plan=null;
 }
 const arc=c.arc;
 arc.travel+=dt*c.speed;
 const angle=Math.min(pi/2,arc.travel/arc.radius);
 c.yaw=arc.a+angle*arc.sign;
 c.turn=arc.sign*.91;
 v.x=arc.x+arc.sign*arc.radius*cos(c.yaw);
 v.z=arc.z-arc.sign*arc.radius*sin(c.yaw);
 if(angle>=pi/2){c.arc=null;c.yaw=Math.round(c.yaw/(pi/2))*pi/2}
 return true;
}

// Keep distant pedestrians from accumulating at the simulation boundary.
// Reuse the same actors and relocate only well outside the visible crowd.
let populateAt=0;
function populate(me){
 if(elapsed<populateAt)return;
 populateAt=elapsed+.86;
 let nearby=0,spare=null;
 for(const p of people){
  if(p.hp<=0||p.cop||p.exiting)continue;
  const d=distance(me,p.root.position);
  if(d<53)nearby++;
  if(d>76&&!p.friend&&!p.kick)spare=p;
 }
 if(nearby<19&&spare&&me.y<22){
  for(let i=0;i<14;i++){
   const a=rand()*pi*2;
   const v=nearestCorner(V(me.x+sin(a)*48,0,me.z+cos(a)*48));
   const d=distance(me,v);
   if(d<39||d>53||blocked(v.x,v.z,.45)||people.some(q=>distance(v,q.root.position)<1.9))continue;
   resetWalk(spare);spare.panic=0;spare.root.position.copy(v);
   break;
  }
 }
 for(const c of cars){
  if(!c.driver||c.cop||!c.moving||c===driving||c.burn)continue;
  if(c.speed>1.15){c.idleSince=elapsed;continue}
  c.idleSince??=elapsed;
  if(elapsed-c.idleSince<26||distance(c.root.position,me)<94)continue;
  for(let i=0;i<8;i++){
   const angle=Math.floor(rand()*4)*pi/2;
   const along=48*(Math.floor(rand()*8)-4)+24,lane=pick(roads);
   const X=cos(angle)*(lane+2.55)+sin(angle)*along,Z=cos(angle)*along-sin(angle)*(lane+2.55);
   const v=V(X,0,Z),d=distance(v,me);
   if(d<96||d>188||rampAt(X,Z)||cars.some(o=>distance(v,o.root.position)<8))continue;
   c.root.position.copy(v);c.yaw=angle;c.plan=c.arc=null;c.idleSince=elapsed;
   c.speed=c.cruiseSpeed*.63;c.side=0;break;
  }
 }
}
