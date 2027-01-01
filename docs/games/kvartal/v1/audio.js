'use strict';
// Synthesise short effects and reuse filtered noise for continuous ambience.
// All world sounds go through the same bus. The portal owns the radio.
let soundscape,stepDistance=0,nextBird=0,nextHorn=0,grounded=true;
function audioScene(){
 if(!audio||soundscape)return;
 const bus=audio.createGain(),limiter=audio.createDynamicsCompressor();
 bus.gain.value=progress.effects/100;
 limiter.threshold.value=-13;limiter.ratio.value=5;
 bus.connect(limiter);limiter.connect(audio.destination);
 const buffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
 const data=buffer.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 function source(type,hz){
  const gain=audio.createGain(),filter=audio.createBiquadFilter(),pan=audio.createStereoPanner();
  const node=type==='noise'?audio.createBufferSource():audio.createOscillator();
  if(type==='noise'){node.buffer=buffer;node.loop=true}
  else{node.type=type;node.frequency.value=hz}
  filter.type='lowpass';filter.frequency.value=type==='noise'?hz:1500;
  gain.gain.value=0;node.connect(filter).connect(gain).connect(pan).connect(bus);
  node.start();return {node,filter,gain:gain.gain,pan:pan.pan};
 }
 soundscape={bus,buffer,wind:source('noise',330),sea:source('noise',980),rain:source('noise',4900),
  fire:source('noise',1450),road:source('noise',800),slide:source('triangle',640),
  traffic:source('sawtooth',64),siren:source('sine',640),rotor:source('triangle',37)};
}
function relativePan(p){
 if(!p)return 0;
 const v=origin();
 return clamp(((p.x-v.x)*cos(yaw)-(p.z-v.z)*sin(yaw))/Math.max(4,distance(p,v)),-.94,.94);
}
function hitNoise(hz,duration,gain,p=null,delay=0,type='lowpass'){
 if(!soundscape||mode!=='play')return;
 const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),env=audio.createGain(),pan=audio.createStereoPanner();
 const time=audio.currentTime+delay;
 src.buffer=soundscape.buffer;src.loop=true;
 filter.type=type;filter.frequency.value=hz;pan.pan.value=relativePan(p);
 env.gain.setValueAtTime(gain/(1+(p?origin().distanceTo(p)*.11:0)),time);
 env.gain.exponentialRampToValueAtTime(.0001,time+duration);
 src.connect(filter).connect(env).connect(pan).connect(soundscape.bus);
 src.start(time,Math.random());src.stop(time+duration);
}
function blastSound(v){
 const scale=1/(1+v.distanceTo(origin())*.13);
 sound(116,23,.96,.4*scale,'sine');sound(73,29,1.55,.25*scale,'triangle');
 hitNoise(4700,.34,.51,v);hitNoise(420,1.95,1.51,v,.041);
 for(let i=0;i<7;i++)hitNoise(1800+Math.random()*3900,.22,.19,v,.22+Math.random()*.79,'bandpass');
}
function impactAudio(v,strength){
 const g=clamp(strength*.007,.046,.48);
 hitNoise(930,.37,g*1.8,v);hitNoise(4600,.15,g,v,.023);
 sound(161,40,.22,g/(1+distance(origin(),v)*.32),'triangle');
 if(strength>35)for(let i=0;i<3;i++)hitNoise(6300,.17,g*.43,v,.064+i*.07,'highpass');
}
function sceneAudio(dt){
 if(!soundscape||mode!=='play')return;
 const t=audio.currentTime,a=soundscape,v=origin(),speed=driving?Math.abs(driving.speed):0;
 function update(s,g,hz,p){
  s.gain.setTargetAtTime(g,t,.066);
  if(hz)s.node.frequency.setTargetAtTime(hz,t,.04);
  if(p)s.pan.setTargetAtTime(relativePan(p),t,.08);
 }
 const shoreMix=clamp((Math.max(Math.abs(v.x),Math.abs(v.z))-169)/43,0,1);
 update(a.sea,shoreMix*(.066+.027*sin(elapsed*1.5)));
 update(a.rain,weather.rain*(driving?.046:.084));
 update(a.wind,.052+clamp((speed+v.y)*.0022,0,.19));
 update(a.road,driving&&!driving.air&&!driving.airborne?speed*(.002+weather.wet*.0018):0);
 const slide=driving&&!driving.air&&!driving.airborne&&speed>5&&(Math.abs(driving.side)>3.5||down('Space'));
 update(a.slide,slide?.033:0,674+sin(elapsed*33)*76+speed*3);
 let close=null,patrolCar=null,burning=null;
 for(const c of cars){
  if(c.burn&&(!burning||distance(c.root.position,v)<distance(burning.root.position,v)))burning=c;
  if(c===driving||!c.driver||!c.moving)continue;
  if(c.cop&&(!patrolCar||distance(c.root.position,v)<distance(patrolCar.root.position,v)))patrolCar=c;
  if(!close||distance(c.root.position,v)<distance(close.root.position,v))close=c;
 }
 const proximity=(p,r)=>p?clamp(1-p.distanceTo(v)/r,0,1):0;
 const car=close?.root.position,police=patrolCar?.root.position,flame=burning?.root.position;
 update(a.traffic,proximity(car,36)*.035,43+(close?.speed||0)*3.7,car);
 update(a.siren,heat?proximity(police,64)*.067:0,811+sin(elapsed*5)*281,police);
 update(a.fire,proximity(flame,22)*.14,0,flame);
 if(flame&&proximity(flame,22)&&Math.random()<dt*9)hitNoise(3300,.082,.21,flame);
 update(a.rotor,patrol.visible?proximity(patrol.position,76)*(.083+.038*sin(elapsed*48)):0,37,patrol.position);
 if(car&&close.speed<.53&&proximity(car,12)&&elapsed>nextHorn){
  nextHorn=elapsed+9+Math.random()*9;
  sound(361,353,.36,.036,'triangle');sound(458,452,.33,.021,'triangle');
 }
 if(elapsed>nextBird&&domeUniforms.dark.value<.54&&!driving){
  nextBird=elapsed+4+Math.random()*6;
  sound(1740,2810,.15,.009,'sine');sound(2300,1470,.29,.009,'sine');
 }
 const onGround=!driving&&!jump&&!taking&&Math.abs(vy)<.05;
 if(onGround){
  if(!grounded)hitNoise(525,.22,.21);
  stepDistance+=strideVelocity.length()*dt;
  if(stepDistance>(strideVelocity.length()>6?1.91:1.55)){
   stepDistance=0;hitNoise(480,.145,duck?.057:.155);hitNoise(weather.wet>.35?3800:1520,.088,.043);
  }
 }
 grounded=onGround;
}
