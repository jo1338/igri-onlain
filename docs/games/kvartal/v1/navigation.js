'use strict';
let destination=null,route=[],nextRoute=0;
const navPoints=[
 ['Ближайший вертолёт','H',()=>helicopters.filter(c=>c.hp>0).sort((a,b)=>distance(origin(),a.root.position)-distance(origin(),b.root.position))[0]?.root.position],
 ['Ближайший автомат','$',()=>shops.map(([x,z])=>V(x,0,z)).sort((a,b)=>distance(origin(),a)-distance(origin(),b))[0]],
 ['Трамплины','»',()=>V(-127,0,125)],['Колесо обозрения','★',()=>V(-159,0,-24)],
 ['Взлётная полоса','✈',()=>V(-81,0,168)],['Деловой центр','▥',()=>V(144,0,-143)]
];
function guideTo(target,label){
 if(!target){$('routeName').textContent='Пока недоступно';return}
 if(blocked(target.x,target.z,.37)){
  const x=Math.round(target.x/48)*48,z=Math.round(target.z/48)*48;
  target=Math.abs(x-target.x)<Math.abs(z-target.z)?{x,z:target.z}:{x:target.x,z};
 }
 destination={x:target.x,z:target.z,label};nextRoute=0;
 refreshRoute();radar(true);
}
for(const [name,icon,fn] of navPoints){
 const btn=document.createElement('button'),badge=document.createElement('b');badge.textContent=icon;
 btn.append(badge,name);btn.onclick=()=>guideTo(fn(),name);$('places').append(btn);
}
$('clearRoute').onclick=()=>{destination=null;route=[];refreshRoute();radar(true)};
$('map').onclick=e=>{
 const rect=e.currentTarget.getBoundingClientRect(),axis=v=>clamp((v-.5)*456,-218,218);
 const x=axis((e.clientX-rect.left)/rect.width),z=axis((e.clientY-rect.top)/rect.height);
 guideTo({x,z},district(x,z));
};
function refreshRoute(){
 $('clearRoute').disabled=!destination;
 if(!destination){
  $('routeName').textContent='Выбери место на карте';$('nav').hidden=true;return;
 }
 const p=origin(),d=destination;
 if(distance(p,d)<6.4&&mode==='play'&&p.y<4){
  destination=null;route=[];$('nav').hidden=true;say('Ты на месте');sound(700,910,.19,.027);return;
 }
 // Connect the two nearest open streets, then follow the shortest L-shaped route.
 const snap=v=>clamp(Math.round(v/48)*48,-192,192);
 function street(v){
  const x=snap(v.x),z=snap(v.z),vertical=Math.abs(v.x-x)<Math.abs(v.z-z);
  return {x:vertical?x:v.x,z:vertical?v.z:z,vertical};
 }
 const a=street(p),b=street(d);
 const start=V(p.x,p.y+1,p.z),end=V(d.x,.8,d.z);
 const direct=distance(p,d)<39&&canSee(start,end);
 route=[p.clone()];
 if(!driving?.air&&!jump&&!direct&&distance(p,d)>10){
  route.push(a);
  if(a.vertical!==b.vertical)route.push(a.vertical?{x:a.x,z:b.z}:{x:b.x,z:a.z});
  else if(a.vertical&&a.x!==b.x){
   const z=snap((a.z+b.z)/2);route.push({x:a.x,z},{x:b.x,z});
  }else if(!a.vertical&&a.z!==b.z){
   const x=snap((a.x+b.x)/2);route.push({x,z:a.z},{x,z:b.z});
  }
  route.push(b);
 }
 route.push(d);
 const meters=Math.round(route.reduce((n,pt,i)=>i?n+distance(pt,route[i-1]):0,0));
 const label=d.label+' · '+meters+' м';
 $('routeName').textContent=label;$('nav').textContent='◆  '+label;$('nav').hidden=false;
}
function mapRoute(a,full,me){
 if(!destination)return;
 a.beginPath();a.moveTo(me.x,me.z);
 for(const p of route.slice(1))a.lineTo(p.x,p.z);
 a.lineJoin='round';a.lineWidth=full?4.3:2.76;a.strokeStyle='#312244';a.stroke();
 a.lineWidth=full?2.85:1.72;a.strokeStyle='#36ffe4';a.stroke();
 const factor=full?1:Math.min(1,42/Math.max(1,distance(destination,me)));
 a.save();a.translate(me.x+(destination.x-me.x)*factor,me.z+(destination.z-me.z)*factor);
 a.rotate(pi/4);a.fillStyle='#43ffe6';a.strokeStyle='#18112a';a.lineWidth=1.2;
 a.fillRect(-2.7,-2.7,5.4,5.4);a.strokeRect(-2.7,-2.7,5.4,5.4);a.restore();
}
function waypoint(){
 if(!destination){$('pin').hidden=true;return}
 if(elapsed>=nextRoute){refreshRoute();nextRoute=elapsed+.34}
 if(!destination){$('pin').hidden=true;return}
 const {x,z}=destination,loc=V(x,roofHeight(x,z,0)+4.7+.26*sin(elapsed*3),z).project(cam);
 $('pin').hidden=loc.z<0||loc.z>1||Math.abs(loc.x)>.92||Math.abs(loc.y)>.84;
 $('pin').style.left=(50+loc.x*50)+'%';$('pin').style.top=(50-loc.y*50)+'%';
}
