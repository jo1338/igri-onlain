'use strict';
// Eight minutes of driving or walking per day. The menu and pause stop the clock.
let clockOffset=17.22;
const palette={noon:new T.Color(0xc5e6ff),dusk:new T.Color(0xffbca3),night:new T.Color(0x363456),
 moon:new T.Color(0x97b8ff),warm:new T.Color(0xffdfad),white:new T.Color(0xfff8f1)};
const beam=new T.SpotLight(0xffecb8,0,33,.53,.65,1.34);
world.add(beam,beam.target);
const streetLights=Array.from({length:4},()=>{
 const light=new T.PointLight(0xffbf68,0,14,1.4);world.add(light);return light;
});
const flashLight=new T.PointLight(0x5578ff,0,11,1.2);
world.add(flashLight);
const canvasGlow=document.createElement('canvas');canvasGlow.width=canvasGlow.height=64;
const glowPen=canvasGlow.getContext('2d'),fade=glowPen.createRadialGradient(32,32,0,32,32,32);
fade.addColorStop(0,'#fffddd');fade.addColorStop(.21,'#ffcd7b64');fade.addColorStop(1,'#ffbc6000');
glowPen.fillStyle=fade;glowPen.fillRect(0,0,64,64);
const halos=new T.SpriteMaterial({map:new T.CanvasTexture(canvasGlow),depthWrite:false,transparent:true,blending:T.AdditiveBlending});
for(const lamp of lamps){
 const sprite=new T.Sprite(halos);
 sprite.scale.set(3.6,3.6,1);sprite.position.set(lamp.x+1.1,5.31,lamp.z);
 world.add(sprite);lamp.sprite=sprite;
}
// The warm window panes and lamp shades are baked into the city meshes.
material.onBeforeCompile=shader=>{
 shader.uniforms.night=domeUniforms.dark;
 shader.fragmentShader='uniform float night;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
  '#include <emissivemap_fragment>\nif(diffuseColor.r>.99 && diffuseColor.g>.59 && diffuseColor.b<.36) totalEmissiveRadiance+=diffuseColor.rgb*night*.97;');
};
let lampTime=-1;
function dayCycle(t,focus){
 const hour=(clockOffset+t/20)%24,phase=pi*(hour-6)/12;
 const altitude=sin(phase),dark=1-T.MathUtils.smoothstep(altitude,-.28,.125);
 const noon=T.MathUtils.smoothstep(altitude,.23,.67);
 const u=domeUniforms;u.altitude.value=altitude;u.east.value=-cos(phase);u.dark.value=dark;
 const h=Math.floor(hour),min=Math.floor(hour*60)%60;
 $('clock').textContent=(dark>.55?'☾  ':'☀  ')+String(h).padStart(2,'0')+':'+String(min).padStart(2,'0');
 ambient.color.set(0xfff0e5).lerp(palette.white,noon).lerp(palette.moon,dark);
 ambient.groundColor.set(0xd9b7fc).lerp(palette.night,dark);
 ambient.intensity=2.08-.59*dark;
 sun.color.copy(palette.warm).lerp(palette.white,noon).lerp(palette.moon,dark);
 sun.intensity=2.34-1.46*dark;
 world.fog.color.copy(palette.dusk).lerp(palette.noon,noon).lerp(palette.night,dark);
 halos.opacity=dark;
 if(t-lampTime>.32||lampTime<0){
  lampTime=t;
  for(const l of lamps){l.d=distance(l,focus);l.sprite.visible=dark>.03&&l.d<90}
  lamps.sort((a,b)=>a.d-b.d);
  streetLights.forEach((light,i)=>light.position.copy(lamps[i].sprite.position));
 }
 for(const l of streetLights)l.intensity=dark*49;
 beam.intensity=driving?dark*169:0;
 if(driving){
  beam.position.copy(beside(driving,0,-driving.spec.l-.15));beam.position.y+=1.04;
  beam.target.position.copy(beside(driving,0,-14));beam.target.position.y=0;
 }
 let closest=20;flashLight.intensity=0;
 for(const c of cars){
  const d=distance(c.root.position,focus);
  c.root.visible=d<157;
  if(c.driver)c.driver.root.visible=d<48;
  if(c.flash&&d<closest&&c.moving){
   closest=d;flashLight.color.set(Math.floor(t*7)%2?0x346dff:0xff2538);
   flashLight.position.copy(c.root.position);flashLight.position.y+=2.33;flashLight.intensity=17+dark*21;
  }
 }
}
