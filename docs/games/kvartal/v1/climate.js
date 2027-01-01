'use strict';
const roadPaint=new T.MeshPhongMaterial({color:0x4b475d,specular:0x11101c,shininess:16});
const road=new T.Mesh(new T.PlaneGeometry(407,407),roadPaint);
road.rotation.x=-pi/2;road.position.y=-.009;road.receiveShadow=true;world.add(road);
const moisture={value:0};
roadPaint.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,{wet:moisture,grainMap:domeUniforms.grainMap,night:domeUniforms.dark});
 shader.vertexShader='varying vec2 street;\n'+shader.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\nstreet=position.xy;');
 shader.fragmentShader='varying vec2 street; uniform sampler2D grainMap; uniform float wet,night;\n'+shader.fragmentShader
 .replace('#include <color_fragment>',`#include <color_fragment>
  vec2 lane=abs(mod(street+24.,48.)-24.);
  float tracks=abs(min(lane.x,lane.y)-2.6);
  float noise=texture2D(grainMap,street*.0625).r;
  float mottle=texture2D(grainMap,street*.0026).r;
  float puddle=wet*smoothstep(.3,.73,mottle+noise*.13);
  diffuseColor.rgb*=(.69+.54*noise+.23*mottle)*(1.-.21*(1.-smoothstep(.05,.56,abs(tracks-.85))))*(1.-.45*wet);`)
 .replace('#include <specularmap_fragment>',`#include <specularmap_fragment>
  specularStrength*=.28+puddle*9.;`)
 .replace('#include <opaque_fragment>',`
  float sheen=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
  outgoingLight+=mix(vec3(.42,.38,.48),vec3(.09,.12,.25),night)*puddle*sheen;
  #include <opaque_fragment>`);
};
// Preallocated rain streaks follow the camera. Floor wrapping is in world space.
const rainLines=new Float32Array(6*1050);
const rainGeo=new T.BufferGeometry();
rainGeo.setAttribute('position',new T.BufferAttribute(rainLines,3).setUsage(T.DynamicDrawUsage));
const shower=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xcee7ff,transparent:true,opacity:.3,depthWrite:false}));
shower.frustumCulled=false;world.add(shower);
function rainAt(t){
 const cycle=t%224;
 weather.rain=T.MathUtils.smoothstep(cycle,38,55)*(1-T.MathUtils.smoothstep(cycle,80,99));
 weather.wet=T.MathUtils.smoothstep(cycle,40,62)*(1-T.MathUtils.smoothstep(cycle,91,154));
}
const overcast=new T.Color(0x9294ad);
function atmosphere(t,focus){
 const rain=weather.rain,night=domeUniforms.dark.value;
 domeUniforms.time.value=t;domeUniforms.storm.value=rain;moisture.value=weather.wet;
 world.fog.color.lerp(overcast,rain*(.62-night*.47));
 world.fog.density+=rain*.0041;
 sun.intensity*=1-rain*.68;
 ambient.intensity+=rain*.13;
 shower.visible=rain>.02;
 if(shower.visible){
  const count=Math.floor(1050*rain),wrap=x=>x-Math.floor(x/32)*32;
  for(let i=0;i<count;i++){
   const j=i*6;
   const x=wrap(grain[i]*.48+3*t-cam.position.x)-16+cam.position.x;
   const z=wrap(grain[1200+i]*.53-cam.position.z)-16+cam.position.z;
   const y=wrap(grain[2600+i]*.64-t*24-cam.position.y)-14+cam.position.y;
   rainLines[j]=x;rainLines[j+1]=y;rainLines[j+2]=z;
   rainLines[j+3]=x+.068;rainLines[j+4]=y-.54;rainLines[j+5]=z;
  }
  rainGeo.setDrawRange(0,count*2);rainGeo.attributes.position.needsUpdate=true;
 }
 showLights(focus,t);streetGlow(focus,night);waterfront(t,focus);
}
// Light pools share one transparent draw call. Stretch the pools on wet streets.
const pools=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
 map:halos.map,blending:T.AdditiveBlending,depthWrite:false,transparent:true
}),196);
pools.frustumCulled=false;world.add(pools);
const poolTransform=new T.Object3D(),poolTint=new T.Color();
function streetGlow(focus,night){
 pools.visible=night>.015||weather.rain>.02;
 if(!pools.visible)return;
 pools.count=0;
 const wet=weather.wet;
 function add(x,z,y,a,w,l,tint,strength){
  if(pools.count>=196)return;
  poolTransform.position.set(x,y,z);poolTransform.rotation.set(-pi/2,a,0,'YXZ');
  poolTransform.scale.set(w,l,1);poolTransform.updateMatrix();
  pools.setMatrixAt(pools.count,poolTransform.matrix);
  pools.setColorAt(pools.count++,poolTint.set(tint).multiplyScalar(strength));
 }
 for(const c of cars){
  const v=c.root.position;
  if(c.air||c.hp<=0||(!c.driver&&c!==driving)||v.y>.45||distance(v,focus)>72)continue;
  const l=c.spec.l+2.58,back=c.spec.l+.6;
  add(v.x-sin(c.yaw)*l,v.z-cos(c.yaw)*l,.039,c.yaw,c.bike?3.6:6.8,10+4*wet,0xfff6da,.55+wet*.51);
  add(v.x+sin(c.yaw)*back,v.z+cos(c.yaw)*back,.041,c.yaw,3.87,4+3*wet,0xff2634,c.brake.visible?1.6:.71);
 }
 for(const l of lamps){
  if(l.d>74)break;
  add(l.x+1.1,l.z,.155,0,10.5,10.5,0xffb157,.61);
 }
 for(let j=0;j<2;j++)for(const lens of lenses[j]){
  if(distance(lens,focus)>53)continue;
  add(lens.x,lens.z,.036,lens.a,2.95,4.5+6*wet,[0xff1a38,0xffb446,0x2affbb][signal(j)],.28+wet*.81);
 }
 pools.material.opacity=.84*night+.13*weather.rain;
 pools.instanceMatrix.needsUpdate=true;
 if(pools.instanceColor)pools.instanceColor.needsUpdate=true;
}
// Fountain spray, boardwalk kiosks, harbour traffic and gulls.
const fountains=[],boats=[],gulls=[];
for(const [x,z] of [[-24,24],[24,-72],[72,72]]){
 const spray=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0x96efff,size:.084}));
 spray.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(288),3));
 spray.frustumCulled=false;world.add(spray);spray.position.set(x,0,z);fountains.push(spray);
}
for(const [x,z,col,label] of [[-168,-24,teal,'СОКИ'],[-120,24,pink,'КВАС'],[-207,54,teal,'ПЛЯЖ FM'],[-207,-81,pink,'ФРУКТЫ'],[72,72,pink,'СОДА'],[-24,24,teal,'МОРОЖЕНОЕ']]){
 const stall=group(world,x+6,0,z-10);
 if(x<-200)stall.position.x=-212;
 batch(stall,b=>{
  b(col,0,.63,0,3.35,1.21,1.42);
  b(cream,0,1.29,0,3.65,.15,1.65);
  for(const s of [-1,1]){
   b(cream,s*1.47,2,0,.093,2.28,.093);
   b(ink,s*1.22,.32,.69,.58,.13,.58,0,pi/2,0,tube(12));
  }
  for(let n=-4;n<=4;n++){
   b(n%2?cream:col,n*.42,2.96,0,.42,.15,2.1,0,.14);
   b(n%2?cream:col,n*.42,2.65,1,.42,.26,.14);
   b([0xf47734,0x88c553,0xffcd53][(n+4)%3],n*.326,1.51,0,.29,.34,.29,0,0,0,tube(7,.79));
  }
 });
 board(stall,label,'#302341','#ffe8ab',0,.81,.726,2.81,.74);
 solid(stall.position.x,stall.position.z,3.36,1.4,2.9);
}
for(let i=0;i<8;i++){
 const boat=group(world);
 batch(boat,b=>{
  b(cream,0,.41,0,3,1.21,8,0,0,0,tube(8,1.26));
  b(i%2?teal:pink,0,1,0,3.85,.19,9.95,0,0,0,tube(8));
  b(glass,0,1.67,.49,2.1,1.26,3.18);b(white,0,2.33,.49,2.61,.21,3.71);
  b(cream,0,3.2,1,.11,2.3,.11);
  b(pink,0,4,1.58,.072,.56,1.15);
  for(const s of [-1,1])b(0xa6fbf2,s*1.93,-.42,6.11,.34,.07,10,s*.24);
 });
 boats.push(boat);
}
for(let i=0;i<12;i++){
 const bird=group(world);
 for(const s of [-1,1])batch(bird,b=>{
  b(cream,s*.377,0,0,.88,.078,.28,-s*.24,0,s*.17);
  b(glass,s*.832,.061,.12,.3,.063,.22,-s*.24,0,-s*.14);
 });
 gulls.push(bird);
}
function waterfront(t,focus){
 for(const f of fountains){
  f.visible=distance(f.position,focus)<58;
  if(!f.visible)continue;
  const arr=f.geometry.attributes.position;
  for(let i=0;i<96;i++){
   const a=i*pi/4,u=(i/96+t*1.17)%1,r=.89+u*1.38;
   arr.setXYZ(i,sin(a)*r,2.64+u*2.1-u*u*3.87,cos(a)*r);
  }
  arr.needsUpdate=true;
 }
 boats.forEach((b,i)=>{
  const a=i*pi/2,r=233+(i%3)*5,d=(i*133+t*5.8)%442-221;
  b.position.set(r*cos(a)-d*sin(a),.094*sin(t*2+i),-r*sin(a)-d*cos(a));
  b.rotation.set(.04*sin(i+t),a,.045*sin(t*1.7+i),'YXZ');
  b.visible=distance(b.position,focus)<169;
 });
 gulls.forEach((b,i)=>{
  const a=t*.19+i*.14,r=23+i*1.53;
  b.position.set((i<6?-24:-185)+sin(a)*r,14+i*.62+sin(a*3), (i<6?24:-132)+cos(a)*r);
  b.rotation.y=a-pi/2;b.rotation.z=-.18;
  for(let k=0;k<2;k++)b.children[k].rotation.z=(k?1:-1)*.46*sin(i+t*6);
 });
}
