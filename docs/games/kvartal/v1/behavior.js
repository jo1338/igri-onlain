'use strict';
// Local flood fill is shared by pursuers. Rebuild only when the target changes cell.
const fields=new Map();
function routeField(target,r){
 const ox=Math.round(target.x/2)*2-64,oz=Math.round(target.z/2)*2-64;
 const prev=fields.get(r);
 if(prev&&prev.ox===ox&&prev.oz===oz)return prev;
 const costs=new Int16Array(65*65).fill(-1),queue=[];
 for(const b of blocks){
  const x0=Math.max(0,Math.ceil((b.x-b.w-r-ox)/2)),x1=Math.min(64,Math.floor((b.x+b.w+r-ox)/2));
  const z0=Math.max(0,Math.ceil((b.z-b.d-r-oz)/2)),z1=Math.min(64,Math.floor((b.z+b.d+r-oz)/2));
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)costs[z*65+x]=-2;
 }
 const steps=[1,-1,65,-65];
 queue.push(2112);costs[2112]=0;
 for(let i=0;i<queue.length;i++){
  const k=queue[i];
  for(const s of steps){
   if((s===1&&k%65===64)||(s===-1&&k%65===0)||costs[k+s]!==-1)continue;
   costs[k+s]=costs[k]+1;queue.push(k+s);
  }
 }
 const field={costs,ox,oz};fields.set(r,field);return field;
}
function chasePoint(p,target,r){
 const d=distance(p,target);
 if(d<2)return target;
 const dir=target.clone().sub(p).setY(0).normalize();
 if(wallDist(V(p.x,.53,p.z),dir,d)>=d&&!blocked(p.x+dir.x*2,p.z+dir.z*2,r))return target;
 const {costs,ox,oz}=routeField(target,r);
 const x=Math.round((p.x-ox)/2),z=Math.round((p.z-oz)/2);
 let best=Infinity,to=target;
 for(let i=x-2;i<=x+2;i++)for(let j=z-2;j<=z+2;j++){
  if(i<0||i>64||j<0||j>64)continue;
  const cost=costs[i+65*j],a=ox+2*i,b=oz+2*j;
  if(cost<0)continue;
  const score=cost+Math.hypot(a-p.x,b-p.z)*.12;
  if(score>=best||blocked((p.x+a)*.5,(p.z+b)*.5,r))continue;
  best=score;to=V(a,0,b);
 }
 return to;
}
function vehicleHit(car,from,dir){
 const {x,y,z}=car.root.position,s=sin(car.yaw),k=cos(car.yaw);
 const local=V((from.x-x)*k-(from.z-z)*s,from.y-y,(from.x-x)*s+(from.z-z)*k);
 ray.set(local,V(dir.x*k-dir.z*s,dir.y,dir.x*s+dir.z*k));
 const {w,l,h}=car.spec;
 box.min.set(-w,.14,-l);box.max.set(w,car.bike?1.74:h,l);
 return ray.intersectBox(box,point)?point.distanceTo(local):Infinity;
}
function clearRange(from,dir,max){
 let range=wallDist(from,dir,max);
 if(dir.y<-.001)range=Math.min(range,-from.y/dir.y);
 for(const c of cars){
  if(c===driving||distance(from,c.root.position)>max+3)continue;
  range=Math.min(range,vehicleHit(c,from,dir));
 }
 for(const r of ramps){
  if(distance(from,r)>max+6)continue;
  const slope=r.slope*r.sign;
  const t=(r.rise/2+slope*(from.z-r.z)-from.y)/(dir.y-dir.z*slope);
  if(t>0&&t<range&&rampAt(from.x+t*dir.x,from.z+t*dir.z)===r)range=t;
 }
 return range;
}
function officerShot(from,target,spread,angle=rand()*pi*2,radius=Math.sqrt(rand())){
 // The resolved ray drives both the visible tracer and the damage.
 const dir=target.clone().sub(from).normalize();
 const end=target.clone().add(V(-dir.z*cos(angle),sin(angle),dir.x*cos(angle)).multiplyScalar(spread*radius));
 dir.copy(end).sub(from).normalize();
 const obstruction=clearRange(from,dir,42);
 let hit=Infinity;
 if(driving)hit=vehicleHit(driving,from,dir);
 else{
  box.min.set(pos.x-.32,pos.y+.05,pos.z-.32);box.max.set(pos.x+.32,pos.y+(duck?1.44:2),pos.z+.32);
  ray.set(from,dir);
  if(ray.intersectBox(box,point))hit=from.distanceTo(point);
 }
 const impact=from.clone().addScaledVector(dir,Math.min(hit,obstruction));
 effect(from,impact,0xffb16c,.12);
 if(hit>obstruction&&obstruction<41)burst(impact,0xffdb8c);
 return hit<obstruction;
}
function officer(p,me,d,dt){
 const v=p.root.position,from=v.clone().add(V(0,1.51,0));
 const target=me.clone().add(V(0,driving?1:duck?.95:1.22,0));
 const line=target.clone().sub(from),range=line.length();
 const sight=d<26&&clearRange(from,line.normalize(),range+.1)>=range;
 if(sight){p.lastSeen=me.clone();p.alert=4}
 else p.alert=Math.max(0,(p.alert||0)-dt);
 const goal=sight?me:p.alert?p.lastSeen:lastSight;
 const waypoint=chasePoint(v,goal,.45);
 p.yaw=Math.atan2(v.x-waypoint.x,v.z-waypoint.z);
 if(!sight){p.steady=0;return 5.05}
 p.steady=(p.steady||0)+dt;
 p.yaw=Math.atan2(v.x-me.x,v.z-me.z);
 if(d<21&&p.cool<=0&&p.steady>.55&&!respawn){
  const speed=driving?Math.abs(driving.speed):Math.hypot(+down('KeyW')-down('KeyS'),+down('KeyD')-down('KeyA'))*(down('ShiftLeft')?8:4);
  const spread=.44+d*.061+Math.min(1.6,speed*.115)+(duck?.23:0)+(driving?.89:0);
  const hit=officerShot(from,target,spread*level.accuracy);
  p.cool=1.11+rand()*1.07;
  hitNoise(3790,.18,.26,from);sound(185,47,.18,.032);if(hit)damage(5+Math.floor(heat));
 }
 if(d>13)return 4.56;
 if(d<4)return -2.55;
 if(p.think<=0){p.strafe=pick([-1,0,1]);p.think=1+rand()}
 return 0;
}
function civilian(p,me,d,dt){
 const v=p.root.position;
 if(p.friend){
  const q=p.friend;
  if(elapsed>=p.chatEnd||p.panic>0||q.panic>0||q.hp<=0||d<1.42||distance(v,q.root.position)>3){
   p.friend=q.friend=null;p.social=q.social=elapsed+14;
  }else{
   p.yaw=Math.atan2(v.x-q.root.position.x,v.z-q.root.position.z);
   return 0;
  }
 }
 if(p.panic>0||d<1.32&&me.y<2.2){
  if(p.goal)resetWalk(p);
  if(p.think<=0||d<1.32||!p.escape){
   // Pick a clear route away from the last threat, preferring the sidewalk.
   const danger=p.danger||me;
   let best=-Infinity;
   const away=Math.atan2(danger.x-v.x,danger.z-v.z);
   for(const offset of [0,.64,-.64,1.27,-1.27,1.96,-1.96,pi]){
    const a=away+offset,x=v.x-sin(a)*2.45,z=v.z-cos(a)*2.45;
    if(blocked(x,z,.47)||blocked((x+v.x)/2,(z+v.z)/2,.4))continue;
    const score=cos(offset)+(pavement({x,z,y:0})>.04?.57:0)+rand()*.13;
    if(score>best){best=score;p.yaw=a}
   }
   p.escape=true;p.think=.46;
  }
  return p.panic>0?5.3:2.9;
 }
 p.escape=false;p.danger=null;
 const speed=stroll(p,dt);
 if(p.think<=0&&!p.runner&&!p.waitAt&&!p.crossing&&!(p.social>elapsed)){
  p.think=1.6+rand()*1.6;
  if(rand()<.39)meet(p);
 }
 return p.friend?0:speed;
}
function pedestrian(p,dt,me,d){
 const v=p.root.position;
 p.think-=dt;
 let speed=p.cop?officer(p,me,d,dt):civilian(p,me,d,dt);
 let side=p.cop&&speed===0?p.strafe*1.67:0;
 for(const c of cars){
  const q=c.root.position,dx=v.x-q.x,dz=v.z-q.z;
  if(Math.abs(dx)>12||Math.abs(dz)>12||q.y>1.7)continue;
  const ahead=-dx*sin(c.yaw)-dz*cos(c.yaw),cross=dx*cos(c.yaw)-dz*sin(c.yaw);
  if(ahead>0&&ahead<Math.min(12,c.speed*.92+1)&&c.speed>3&&Math.abs(cross)<c.spec.w+1.3){
   p.yaw=c.yaw+(cross>0?-pi/2:pi/2);speed=4.8;side=0;p.think=.37;
  }else if(carDist(c,v)<.62){p.yaw=Math.atan2(-dx,-dz);speed=2.9;side=0}
 }
 let dx=-sin(p.yaw)*speed+cos(p.yaw)*side,dz=-cos(p.yaw)*speed-sin(p.yaw)*side;
 for(const other of people){
  if(p===other||other.hp<=0)continue;
  const a=v.x-other.root.position.x,b=v.z-other.root.position.z,r=a*a+b*b;
  if(r<.92){dx+=a*3.7;dz+=b*3.7}
 }
 const old=v.clone();
 if(!p.cop&&p.goal&&speed>0){
  // Break a deadlock in a crowd or behind parked vehicles.
  p.stuck=(p.stuck||0)+dt;
  if(!p.anchor||distance(p.anchor,v)>.64){p.anchor=v.clone();p.stuck=0}
  if(p.stuck>2){resetWalk(p);p.panic=.58;p.think=0}
 }
 if(move(v,dx*dt,dz*dt,.365)){
  p.yaw+=pi*.56;p.think=.62;
 }
 const ramp=rampAt(v.x,v.z),height=rampY(ramp,v.z);
 if(height>v.y+.21){v.copy(old);p.yaw+=pi/2}
 else v.y=Math.max(v.y-5*dt,height,pavement({x:v.x,z:v.z,y:0}));
 p.root.rotation.y=turn(p.root.rotation.y,p.yaw,dt*8);
 p.pose(dt,Math.abs(speed)+Math.abs(side),p.cop&&p.steady>.24,false,false,0);
 if(!p.cop&&(p.friend||p.panic>0))p.gesture(elapsed,p.talkFirst===(Math.floor(elapsed/1.72)%2===0),p.panic>0);
}
