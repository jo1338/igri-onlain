'use strict';
const durability={bike:330,coupe:520,sedan:610,taxi:610,pickup:740,suv:820,patrol:750,heli:920};
const fleet={
 coupe:  {name:'Купе «Искра»',w:1.02,l:2.28,h:1.49,axle:1.45,power:13,limit:46,grip:10,mass:1},
 sedan:  {name:'Седан «Мираж»',w:1.04,l:2.4,h:1.59,axle:1.52,power:11,limit:40,grip:8.4,mass:1.24},
 suv:    {name:'Джип «Беркут»',w:1.12,l:2.48,h:1.96,axle:1.55,power:9,limit:35,grip:7.3,mass:1.9},
 taxi:   {name:'Такси',w:1.04,l:2.4,h:1.59,axle:1.52,power:11,limit:39,grip:8.4,mass:1.24},
 patrol: {name:'Патруль',w:1.06,l:2.4,h:1.64,axle:1.52,power:13,limit:46,grip:10,mass:1.36},
 pickup: {name:'Пикап «Риф»',w:1.09,l:2.64,h:1.83,axle:1.71,power:9.8,limit:37,grip:7.1,mass:1.65},
 bike:   {name:'Мото «Стрела»',w:.42,l:1.24,h:1.35,axle:.83,power:16,limit:51,grip:11,mass:.31}
};
const glazing=new T.MeshPhongMaterial({color:0x89cff6,specular:0xb6e0ff,shininess:55,transparent:true,opacity:.23,side:T.DoubleSide,depthWrite:false});
const headlights=new T.MeshBasicMaterial({color:0xffefac});
const tailLight=new T.MeshBasicMaterial({color:0xf12639});
const trimMetal=0xb8c6cf,tyre=0x141422;
const paintMetal=new T.MeshPhongMaterial({vertexColors:true,shininess:34,specular:0x676375});
// Chamfered rings form the rocker panels, shoulder, bonnet and roof.
function panel(b,color,sections){
 const vertices=[],indices=[];
 sections.forEach(([y,x,f,r,cut],i)=>{
  const q=i*8;
  for(const [a,z] of [[x,r-cut],[x,f+cut],[x-cut,f],[-x+cut,f],[-x,f+cut],[-x,r-cut],[-x+cut,r],[x-cut,r]])vertices.push(a,y,z);
  if(!i)return;
  for(let j=0;j<8;j++){
   const k=q+j,l=q+(j+1)%8;
   indices.push(k-8,l-8,k,l-8,l,k);
  }
 });
 const end=(sections.length-1)*8;
 for(let j=1;j<7;j++)indices.push(0,j+1,j,end,end+j,end+j+1);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);
 const flat=g.toNonIndexed();flat.computeVertexNormals();b(color,0,0,0,1,1,1,0,0,0,flat);
}
function carBody(c,color){
 const {model,kind,spec:{w,l,h}}=c;
 const truck=kind==='pickup',suv=kind==='suv',sport=kind==='coupe',taxi=kind==='taxi';
 const belt=sport?.87:suv||truck?1.11:.966;
 const baseFront=truck?-1.31:-1.14,baseRear=truck?.61:suv?2.17:1.62;
 const topFront=baseFront+(sport?.72:suv||truck?.43:.62),topRear=baseRear-(sport?.76:suv||truck?.17:.49);
 const roofW=w-(sport?.235:.178),bw=w-.078,cap=h-.079;
 c.belt=belt;
 c.body=batch(model,b=>{
  panel(b,color,[[.279,w-.12,-l+.064,l-.07,.216],[.49,w,-l,l,.22],
   [belt-.168,w,-l+.045,l-.06,.21],[belt,w-.068,-l+.29,l-.21,.17]]);
  panel(b,color,[[cap,roofW+.046,topFront-.04,topRear+.04,.101],[h,roofW-.055,topFront+.055,topRear-.051,.109]]);
  b(tyre,0,.33,0,1.87*w,.13,2*l-.18);
  b(tyre,0,.63,-l+.023,1.16,.25,.093);
  for(let j=0;j<3;j++)b(trimMetal,0,.563+j*.067,-l-.031,.99,.017,.017);
  b(tyre,0,belt-.213,l+.002,1.81,.19,.053);
  b(0xffd15e,0,.553,l+.02,.515,.135,.035);
  b(ink,0,.556,l+.042,.34,.042,.012);
  b(sport?tyre:trimMetal,0,.372,l-.016,w*1.84,.103,.096);
  b(sport?tyre:trimMetal,0,.36,-l+.018,w*1.84,.098,.108);
  for(const s of [-1,1]){
   const dx=s*(roofW-bw);
   for(const [lo,hi] of [[baseFront,topFront],[baseRear,topRear],[.32,.29]]){
    if(truck&&lo===.32)continue;
    const dz=hi-lo,dy=cap-belt;
    b(lo===.32?tyre:color,s*(roofW+bw)*.5,(belt+cap)*.5,(lo+hi)*.5,.082,Math.hypot(dx,dy,dz)+.05,.087,0,Math.atan2(dz,dy),-Math.atan2(dx,Math.hypot(dy,dz)));
   }
   b(tyre,s*bw,belt+.017,(baseRear+baseFront)*.5,.044,.042,baseRear-baseFront);
   b(color,s*(w+.067),belt+.126,-.732,.226,.114,.192);
   b(trimMetal,s*(w+.067),belt+.132,-.623,.165,.069,.026);
   b(tyre,s*w,.43,0,.039,.117,2.34);
   b(trimMetal,s*w,belt-.19,.147,.04,.038,.21);
   if(!sport&&!truck)b(trimMetal,s*w,belt-.19,.963,.04,.038,.21);
   b(tyre,s*w,.633,.325,.014,.397,.019);
   b(tyre,s*.671,.41,l+.057,.212,.083,.094);
   for(const z of [-c.spec.axle,c.spec.axle]){
    for(let k=-2;k<=2;k++){
     const a=k*.5;
     b(suv?tyre:color,s*(w+.005),.419+.49*cos(a),z+.49*sin(a),.067,.066,.269,0,-a);
    }
   }
   if(c.cop)b(blue,s*(w+.01),.729,0,.032,.198,l*1.76);
   if(taxi)for(let j=0;j<10;j++)b(ink,s*(w+.02),.73+j%2*.084,-.9+j*.188,.03,.086,.185);
   if(sport){
    b(0x321a32,s*.21,belt+.009,-1.551,.22,.018,.819);
    b(tyre,s*.631,belt+.112,1.89,.095,.218,.095);
   }
   if(suv)b(tyre,s*.63,h+.054,.48,.084,.093,2.42);
   if(truck)b(color,s*(w-.065),belt+.092,1.56,.143,.186,1.85);
  }
  if(truck){b(tyre,0,belt+.01,1.56,1.91,.044,1.72);b(color,0,belt+.098,2.46,2,.196,.134)}
  if(sport)b(tyre,0,belt+.243,1.89,1.92,.09,.32);
  if(suv){
   b(tyre,0,1.15,l+.086,.887,.22,.887,0,pi/2,0,tube(18));
   b(trimMetal,0,1.15,l+.215,.54,.04,.54,0,pi/2,0,tube(12));
  }
  if(taxi){b(0xffdf54,0,h+.13,.226,.76,.224,.226);b(ink,0,h+.13,.354,.48,.098,.016)}
  // Seats, steering wheel, rear parcel shelf.
  for(const x of [-.416,.416]){
   b(0x393448,x,belt-.014,.33,.493,.331,.135,0,.115);
   b(0x383849,x,belt+.186,.366,.229,.104,.155);
  }
  b(ink,-.416,belt+.092,-.481,.376,.057,.376,0,1.09,0,tube(14));
  b(ink,0,belt+.012,baseFront+.167,bw*1.89,.059,.281);
 });
 c.body.material=paintMetal;
 c.glass=batch(model,b=>panel(b,white,[[belt,bw,baseFront,baseRear,.052],[cap,roofW,topFront,topRear,.045]]));
 c.glass.material=glazing;c.glass.castShadow=false;c.glass.renderOrder=2;
 c.flash=c.cop?batch(model,b=>{b(red,-.33,h+.127,.15,.66,.172,.294);b(blue,.33,h+.127,.15,.66,.172,.294)}):null;
}
function motorcycle(c,color){
 c.belt=.795;
 c.body=batch(c.model,b=>{
  b(tyre,0,.51,0,.43,.35,.79);
  for(const s of [-1,1]){
   b(trimMetal,.135*s,.71,-.693,.052,.963,.055,0,.26);
   b(ink,.145*s,.46,.474,.067,.089,.908,0,.19);
   b(trimMetal,.208*s,.457,.466,.131,.762,.131,0,1.43,0,tube(9));
   b(tyre,.21*s,.622,.029,.246,.056,.246,0,0,pi/2,tube(10));
   b(ink,.302*s,1.129,-.487,.26,.073,.097);
   b(trimMetal,s*.23,.42,-.026,.32,.05,.091);
  }
  b(ink,0,1.119,-.483,.86,.042,.077);
  b(color,0,.861,-.258,.271,.215,.368,0,0,0,oval);
  b(tyre,0,.777,.29,.42,.137,.727,0,.092);
  b(color,0,.846,.665,.412,.175,.524,0,.22);
  b(color,0,1.05,-.655,.41,.283,.312,0,.38);
  b(0x354768,0,1.214,-.587,.33,.183,.11,0,.46);
  b(color,0,.771,-.816,.243,.069,.563);
 });
 c.body.material=paintMetal;
}
function wheelsFor(c){
 const {w,axle}=c.spec;
 const radius=c.bike?.356:c.kind==='suv'||c.kind==='pickup'?.446:.397;
 c.radius=radius;
 for(const s of c.bike?[0]:[-1,1])for(const t of [-1,1]){
  const pivot=group(c.model,s*(w-.087),radius,t*axle);
  const rim=batch(pivot,b=>{
   const thick=c.bike?.186:.266;
   b(tyre,0,0,0,2*radius,thick,2*radius,0,0,pi/2,tube(20));
   for(const side of c.bike?[-1,1]:[s]){
    const x=side*thick*.5;
    b(trimMetal,x,0,0,1.46*radius,.023,1.46*radius,0,0,pi/2,tube(16));
    b(ink,x*1.12,0,0,1.253*radius,.018,1.253*radius,0,0,pi/2,tube(16));
    for(let j=0;j<5;j++)b(white,x*1.24,0,0,.021,radius*1.26,.032,0,j*pi/5);
    b(tyre,x*1.31,0,0,.13,.035,.13,0,0,pi/2,tube(8));
   }
  });
  c.wheels.push({pivot,rim,front:t<0});
 }
}
function sit(c,actor){
 c.model.add(actor.root);
 actor.root.position.set(c.bike?0:-.416,c.belt-(c.bike?.91:c.kind==='coupe'?1.114:1.071),c.bike?.127:.098);
 actor.root.rotation.set(0,0,0);actor.root.scale.setScalar(c.bike?.93:.825);
 actor.root.visible=true;actor.sh.visible=false;actor.seated(c.bike);
}
function auto(x,z,yaw,color,moving=false,cop=false,kind=null){
 kind=cop?'patrol':kind||pick(['coupe','sedan','pickup','sedan','taxi','suv','bike']);
 const spec=fleet[kind],bike=kind==='bike',root=group(world,x,0,z);
 const c={root,model:group(root),sh:shade(root,spec.w*1.21,spec.l*1.1),kind,bike,spec,cop,moving,yaw,
  cruiseSpeed:7+rand()*5,speed:0,vy:0,hp:durability[kind],turn:0,wheels:[],side:0,spin:0,tilt:0,spring:0,impact:0,
  discs:[spec.w-spec.l,0,spec.l-spec.w]};
 c.finish=kind==='taxi'?0xffb119:color;
 if(bike)motorcycle(c,color);else carBody(c,kind==='taxi'?0xffb119:color);
 wheelsFor(c);
 function lights(front){
  const light=batch(c.model,b=>{
   if(bike)b(white,0,front?1.07:.871,front?-.845:.945,.242,.119,.063);
   else for(const s of [-1,1]){
    const z=(front?-1:1)*(spec.l+.024);
    b(white,s*(spec.w-.353),c.belt-.227,z,.447,kind==='coupe'?.094:.157,.095);
    b(white,s*(spec.w-.13),c.belt-.227,z*.974,.126,.117,.103,s*(front?.48:-.48));
   }
  });
  light.material=front?headlights:tailLight;
  return light;
 }
 c.head=lights(true);c.tail=lights(false);c.brake=lights(false);c.brake.position.z=.009;c.brake.material=stopLight;
 if(moving){c.speed=c.cruiseSpeed;c.driver=figure(false,cop);sit(c,c.driver)}
 root.rotation.y=yaw;cars.push(c);return c;
}
function person(x,z,cop=false,actor=null){
 const p=actor||figure(false,cop);
 if(actor){
  world.add(p.root);p.root.rotation.set(0,0,0);p.root.scale.setScalar(.97);p.sh.visible=true;
  p.pose(0,0,false,false,0);
 }
 p.root.position.set(x,0,z);
 Object.assign(p,{cop,hp:cop?90:55,yaw:rand()*pi*2,panic:0,wait:0,cool:1.4,think:0,walkTime:0});
 if(cop)p.equip(2);
 people.push(p);return p;
}
const demoCar=auto(-2.8,9,0,0xec3046,true,false,'coupe');
demoCar.moving=false;demoCar.speed=0;
auto(4.45,1,pi,0xf8a129,false,false,'taxi');
auto(-9.7,14,-.6,0x37c5cb,false,false,'bike');
for(const line of roads){
 for(const s of [-1,1]){
  auto(line+2.55*s,s*(29+rand()*138),s===1?0:pi,pick(paint),true);
  auto(-s*(20+rand()*146),line+2.55*s,-s*pi/2,pick(paint),true);
  auto(line+4.68*s,s*(rand()<.5?72:165),s===1?0:pi,pick(paint));
  auto(line+s*6.4,s*39,pi/2,pick(paint),false,false,'bike');
  for(let j=0;j<3;j++){
   person(line+s*7.2,rand()*380-190);
   person(rand()*380-190,line+s*7.2);
  }
 }
}
person(-7,-2);person(7,6);person(7,8);
// Evening foot traffic on the promenade and around the main plaza.
for(const x of [-48,0,48])for(const z of [-48,0,48]){
 for(const s of [-1,1]){
  person(x+s*7.32,z+12+rand()*18);
  person(x-12-rand()*18,z+s*7.32);
 }
}
for(const s of [-1,1])for(const x of [-96,-48,0,48,96]){
 auto(x+2.55*s,s*(15+rand()*9),s===1?0:pi,pick(paint),true);
 auto(-s*(14+rand()*10),x+2.55*s,-s*pi/2,pick(paint),true);
}
