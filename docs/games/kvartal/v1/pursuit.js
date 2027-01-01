'use strict';
let missing=0,seen=false,scan=0,alertLevel=0,evading=false;
const lastSight=V();
const patrol=group(world),sweep=group(patrol,0,1.63,0),tailSpin=group(patrol,.3,.9,5);
patrol.visible=false;
batch(patrol,b=>{
 b(0x1d243d,0,0,0,1.47,1.26,2.75,0,0,0,oval);
 b(0x6893b9,0,.11,-1.051,1.432,1.052,1.847,0,0,0,oval);
 b(white,0,-.36,0,1.49,.46,2.68,0,0,0,oval);
 b(0x19203c,0,.52,3.3,.864,4.51,.864,0,1.4,0,tube(12,.28));
 b(white,0,1,5,.19,2.32,.73,0,.22);
 b(0x1e2441,0,1.36,0,.28,.6,.28);
 for(const s of [-1,1]){
  b(ink,s,-1.4,.06,.13,.15,4.38);
  b(s>0?blue:red,s,.85,.4,.48,.34,.94);
  for(const t of [-1,1])b(ink,s*.86,-1.014,t*1.24,.104,1,.124,0,0,s*.31);
 }
});
batch(sweep,b=>{for(let j=0;j<3;j++)b(ink,0,0,0,.24,.063,12.42,j*pi/3)});
batch(tailSpin,b=>{b(ink,0,0,0,.11,2,.125);b(ink,0,0,0,.11,.125,2)});
const searchlight=new T.SpotLight(0xd8eaff,0,76,.218,.61,1.25);
world.add(searchlight,searchlight.target);
const cone=new T.Mesh(new T.CylinderGeometry(.17,6,1,20,1,true),
 new T.MeshBasicMaterial({color:0xb6d9ff,transparent:true,opacity:.118,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
world.add(cone);cone.visible=false;
const upAxis=V(0,1,0);
function canSee(from,to){
 const dir=to.clone().sub(from),l=dir.length();
 return l<.5||wallDist(from,dir.normalize(),l)>=l-.02;
}
function resetAlert(){
 missing=0;seen=true;alertLevel=Math.max(alertLevel,Math.ceil(heat));
 lastSight.copy(origin());evading=false;
}
function aerialPatrol(dt,target){
 patrol.visible=cone.visible=heat>2&&target.y<55;
 if(!patrol.visible){searchlight.intensity=0;return false}
 const focus=lastSight,ang=elapsed*.48;
 const x=focus.x+sin(ang)*15,z=focus.z+cos(ang)*15;
 const posY=Math.max(22+focus.y,roofHeight(x,z,2)+6);
 patrol.position.set(x,posY,z);patrol.rotation.y=ang;patrol.rotation.z=.112;
 sweep.rotation.y+=dt*22;tailSpin.rotation.x+=dt*45;
 const aimAt=searchlight.target.position;
 aimAt.set(focus.x+cos(ang*2)*6,focus.y+.2,focus.z+sin(ang*2)*6);
 const light=searchlight.position;
 light.copy(patrol.position);light.y-=1.18;
 searchlight.intensity=260;
 cone.position.lerpVectors(light,aimAt,.5);cone.scale.y=light.distanceTo(aimAt);
 cone.quaternion.setFromUnitVectors(upAxis,light.clone().sub(aimAt).normalize());
 return distance(aimAt,target)<4.85&&canSee(light,target);
}
function searchLeft(){return Math.ceil((6+alertLevel*2)*level.time-missing)}
function pursuit(dt){
 const me=origin(),target=me.clone();target.y+=duck?.92:1.38;
 const lit=aerialPatrol(dt,target);
 if(!heat){seen=false;missing=0;evading=false;alertLevel=0;return}
 scan-=dt;
 if(scan<=0){
  scan=.15;seen=lit;
  for(const p of people){
   if(!p.cop||p.hp<=0||distance(p.root.position,me)>(duck?19:30))continue;
   if(canSee(p.root.position.clone().add(V(0,1.47,0)),target)){seen=true;break}
  }
  for(const c of cars){
   if(!c.cop||!c.driver||!c.moving||distance(c.root.position,me)>34)continue;
   if(canSee(c.root.position.clone().add(V(0,1.46,0)),target)){seen=true;break}
  }
 }
 if(seen){lastSight.copy(me);missing=0}else missing+=dt;
 evading=missing>1.3;
 const left=searchLeft();
 if(left<=0){
  const earned=alertLevel*120;
  heat=suspicion=0;missing=0;evading=false;alertLevel=0;
  if(earned)trick('Оторвался от погони',earned);
 }
}
function pursuitHUD(){
 const label=$('pursuit');label.hidden=!heat;
 label.style.borderColor=evading?'#50f5cf':'#fb5869';
 label.textContent=evading?'ПОИСК  •  '+searchLeft()+' с':patrol.visible?'РОЗЫСК  •  С ВОЗДУХА':'ПОГОНЯ';
}
