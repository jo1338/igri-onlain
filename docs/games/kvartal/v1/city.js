'use strict';
const $=id=>document.getElementById(id), T=THREE, pi=Math.PI, sin=Math.sin,cos=Math.cos;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),V=(x,y,z)=>new T.Vector3(x,y,z);
const world=new T.Scene(),cam=new T.PerspectiveCamera(61,1,.065,430);
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.45,1550/innerWidth));
  renderer.setSize(innerWidth,innerHeight,false);
  cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
}
resize();addEventListener('resize',resize);
let seed=9434;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const pick=a=>a[Math.floor(rand()*a.length)];
world.fog=new T.FogExp2(0xffbc9d,.0094);
const ambient=new T.HemisphereLight(0xfff0e5,0xd9b7fc,2.08);world.add(ambient);
const sun=new T.DirectionalLight(0xffdfad,2.34);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,near:1,far:190});
sun.shadow.normalBias=.034;sun.shadow.bias=-.00025;sun.shadow.camera.updateProjectionMatrix();
world.add(sun,sun.target);
function lightAt(p){
 const x=Math.round(p.x/3)*3,z=Math.round(p.z/3)*3;
 sun.position.set(x+48*domeUniforms.east.value,53+46*Math.abs(domeUniforms.altitude.value),z-48*domeUniforms.east.value);sun.target.position.set(x,0,z);
}
// Seamless noise shared by the atmosphere and the road surface.
const grain=new Uint8Array(256*256);
for(let i=0,h=441;i<grain.length;i++){
 h=(Math.imul(h,1664525)+1013904223)>>>0;grain[i]=h>>>24;
}
const noiseMap=new T.DataTexture(grain,256,256,T.RedFormat);
noiseMap.wrapS=noiseMap.wrapT=T.RepeatWrapping;
noiseMap.magFilter=T.LinearFilter;noiseMap.minFilter=T.LinearMipmapLinearFilter;
noiseMap.generateMipmaps=noiseMap.needsUpdate=true;
const weather={rain:0,wet:0};
const domeUniforms={grainMap:{value:noiseMap},time:{value:0},storm:{value:0},altitude:{value:.2},east:{value:1},dark:{value:0}};
const sky=new T.Mesh(new T.SphereGeometry(320,36,20),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:domeUniforms,
 vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 v;
 uniform float altitude,east,dark,time,storm;
 uniform sampler2D grainMap;
 float clouds(vec2 p){
  return texture2D(grainMap,p).r*.52+texture2D(grainMap,p*2.14).r*.27
    +texture2D(grainMap,p*4.63).r*.14+texture2D(grainMap,p*9.3).r*.07;
 }
 void main(){
  vec3 d=normalize(v);
  float y=max(0.,d.y),r=distance(d,normalize(vec3(.31*east,altitude,-east)));
  vec3 dusk=mix(vec3(1.,.69,.46),vec3(1.,.38,.43),smoothstep(0.,.29,y));
  dusk=mix(dusk,vec3(.22,.19,.55),smoothstep(.19,.85,y));
  vec3 noon=mix(vec3(.86,.94,1.),vec3(.12,.47,.9),smoothstep(0.,.69,y));
  vec3 c=mix(dusk,noon,smoothstep(.23,.67,altitude));
  c+=vec3(.45,.33,.15)*exp(-5.*r);
  c=mix(c,vec3(1.,.96,.67),1.-smoothstep(.094,.1,r));
  vec3 night=mix(vec3(.243,.21,.43),vec3(.025,.034,.13),smoothstep(0.,.54,y));
  vec2 uv=vec2(atan(d.z,d.x),asin(clamp(y,0.,1.)))*145.;
  float rnd=fract(sin(dot(floor(uv),vec2(12.9898,78.233)))*43758.545);
  night+=smoothstep(.991,1.,rnd)*(1.-smoothstep(.03,.215,length(fract(uv)-.5)))*smoothstep(0.,.28,y);
  float m=distance(d,normalize(vec3(-.32,max(.16,-altitude*.54),-1.)));
  night+=vec3(.17,.25,.34)*exp(-10.*m);
  night=mix(night,vec3(.86,.95,1.),1.-smoothstep(.047,.05,m));
  vec3 base=mix(c,night,dark);
  vec2 wind=vec2(time*.00067,time*.00018);
  float n=clouds(d.xz/(y+.085)*vec2(.019,.037)+wind);
  float coverage=smoothstep(.542-storm*.28,.72-storm*.16,n)*smoothstep(.005,.13,y);
  vec3 edge=mix(vec3(1.,.77,.64),vec3(1.,.99,.94),smoothstep(.24,.7,altitude));
  vec3 cloud=mix(edge,vec3(.5,.43,.58),smoothstep(.51,.8,n));
  cloud=mix(cloud,vec3(.19,.19,.35),dark);
  cloud=mix(cloud,vec3(.35,.4,.53)*(.7+n)*(1.-dark*.65),storm);
  base=mix(base,vec3(.46,.53,.63)*(1.-dark*.67),storm*.67);
  gl_FragColor=vec4(mix(base,cloud,coverage*(.68+storm*.28)),1.);
 }`
}));sky.renderOrder=-5;world.add(sky);

// Bake the small pieces of each block or moving body part into one vertex-coloured mesh.
const cube=new T.BoxGeometry().toNonIndexed(),material=new T.MeshLambertMaterial({vertexColors:true,flatShading:false});
const shapes=new Map();
function tube(n=9,t=1){
 const key=n+'_'+t;
 if(!shapes.has(key))shapes.set(key,new T.CylinderGeometry(t/2,.5,1,n).toNonIndexed());
 return shapes.get(key);
}
function batch(parent,build){
 const pos=[],norm=[],cols=[],p=V(),m=new T.Matrix4(),nm=new T.Matrix3(),c=new T.Color();
 function piece(color,x,y,z,w,h,l,ry=0,rx=0,rz=0,shape=cube){
  m.makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).scale(V(w,h,l)).setPosition(x,y,z);
  nm.getNormalMatrix(m);c.set(color);
  const a=shape.attributes;
  for(let i=0;i<a.position.count;i++){
   p.fromBufferAttribute(a.position,i).applyMatrix4(m);pos.push(p.x,p.y,p.z);
   p.fromBufferAttribute(a.normal,i).applyMatrix3(nm).normalize();norm.push(p.x,p.y,p.z);
   cols.push(c.r,c.g,c.b);
  }
 }
 build(piece);
 const g=new T.BufferGeometry();
 for(const [attr,list] of [['position',pos],['normal',norm],['color',cols]])g.setAttribute(attr,new T.Float32BufferAttribute(list,3));
 const mesh=new T.Mesh(g,material);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
function board(parent,label,bg,fg,x,y,z,w,h,angle=0){
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=128;
 const a=canvas.getContext('2d');a.fillStyle=bg;a.fillRect(0,0,640,128);
 a.fillStyle=fg;a.fillRect(6,6,628,4);a.fillRect(6,118,628,4);
 a.font='italic 1000 85px Arial';a.textAlign='center';a.fillText(label,320,94,600);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const b=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));
 b.position.set(x,y,z);b.rotation.y=angle;parent.add(b);
}
const edge=192,shore=221;
function ramp(b,x,z,sign=x-Math.round(x/48)*48>0?-1:1){
 const len=10,rise=2.55,w=2.34,slope=rise/len;
 ramps.push({x,z,sign,len,rise,w,slope});
 const a=-Math.atan(slope)*sign,hyp=Math.hypot(len,rise);
 b(0x514665,x,rise/2-.087,z,2*w,.17,hyp,0,a);
 for(const s of [-1,1]){
  b(0xffb935,x+s*(w-.13),rise/2+.013,z,.235,.031,hyp,0,a);
  const g=new T.BufferGeometry();
  const vs=[0,0,-sign*len/2,0,0,sign*len/2,0,rise,sign*len/2];
  g.setAttribute('position',new T.Float32BufferAttribute(s===sign?vs.slice(0,3).concat(vs.slice(6),vs.slice(3,6)):vs,3));g.computeVertexNormals();
  b(0x35283a,x+s*w,0,z,1,1,1,0,0,0,g);
 }
 b(0x241b33,x,rise/2,z+sign*(len/2-.05),2*w,rise,.1);
 for(let k=-3;k<=3;k++)b(0xffab36,x+k*.63,rise*.5,z+sign*len/2,.25,2.17,.055,0,0,-.31);
 for(let k=-3;k<=3;k+=2)for(const s of [-1,1]){
  const angle=s*sign*.526;
  // Offset both ends of the chevrons along the incline.
  const g=cube.clone();g.scale(1.97,.034,.345);g.rotateY(angle);
  const v=g.attributes.position;
  for(let i=0;i<v.count;i++)v.setY(i,v.getY(i)+v.getZ(i)*slope*sign);
  b(0xffe575,x+s*.846,rise/2+k*slope+.026,z+sign*k,1,1,1,0,0,0,g);
 }
}
function rampAt(x,z){
 for(const r of ramps)if(Math.abs(x-r.x)<=r.w&&Math.abs(z-r.z)<=r.len/2)return r;
 return null;
}
function rampY(r,z){return r?clamp(r.rise*.5+(z-r.z)*r.sign*r.slope,0,r.rise):0}
const roads=Array.from({length:9},(_,i)=>48*(i-4)),blocks=[],lamps=[],ramps=[],parks=[];
function solid(x,z,w,d,h){blocks.push({x,z,w:w/2,d:d/2,h})}
const asphalt=0x53516a,cream=0xffe2b0,glass=0x353751,teal=0x208b91,pink=0xf05470;
batch(world,b=>{
 // Textured asphalt is drawn separately so only the road reflects the sky.
 b(0xf2bd83,0,-.53,0,442,.98,442);
 b(0x319fbc,0,-1,0,820,1,820);
 for(let i=0;i<180;i++){
  const a=rand()*pi*2,r=320+rand()*57,h=3+rand()*29;
  b(pick([0x514275,0xbf6680,0x8c6991]),sin(a)*r,h/2-1,cos(a)*r,10+rand()*14,h,15,a);
 }
 for(let i=0;i<135;i++){
  const a=rand()*6.28,r=(222+rand()*30)/Math.max(Math.abs(sin(a)),Math.abs(cos(a)));
  b(0x95e7da,sin(a)*r,-.48,cos(a)*r,2+rand()*8,.03,.27,a);
 }
 for(const x of roads)for(const s of [-1,1]){
  b(cream,x+s*5.55,.007,0,.1,.01,397);
  b(cream,0,.007,x+s*5.55,397,.01,.1);
  for(let k=-190;k<192;k+=4){
   if(Math.abs(k-Math.round(k/48)*48)<7)continue;
   b(0xfcc24e,x+s*.145,.009,k,.08,.012,2.3);
   b(0xfcc24e,k,.009,x+s*.145,2.3,.012,.08);
  }
 }
 for(const x of roads)for(const z of roads)for(let i=-4;i<=4;i++){
  b(0xe6c5af,x+i*1.18,.01,z+6.8,.6,.013,1.95);
  b(0xe6c5af,x+6.8,.012,z+i*1.18,1.95,.013,.6);
 }
});
function palm(b,x,z,h){
 const brown=0x724249;
 b(brown,x,h/2,z,.39,h,.39,0,0,0,tube(7,.57));
 for(let i=0;i<9;i++){
  const a=i*2.4,y=h+(i%3)*.38;
  b(i%2?0x176357:0x28835e,x+sin(a)*1.18,y,z+cos(a)*1.18,.85,.18,2.8,a,-.22);
  b(i%2?0x277961:0x438954,x+sin(a)*2.9,y-.21,z+cos(a)*2.9,.51,.14,1.42,a,.72);
 }

}
function lamp(b,x,z){
 b(glass,x,2.75,z,.12,5.5,.12);b(glass,x+.62,5.5,z,1.35,.13,.15);
 b(0xfff99a,x+1.1,5.4,z,.68,.18,.38);lamps.push({x,z});
}
const names=['ПИКСЕЛЬ','КИНО • 24','АВТО 2006','ПИЦЦА','КЛУБ 56К','КОФЕ','МОДЕМ','АРКАДА','ВОЛНА','ШАУРМА','IGRI ONLINE'];
function building(b,x,z,w,d,floors,side,label){
 const h=floors*3.05+3.8,wall=pick([0xea8977,0xe9af84,0x8cbbbc,0xe2c6b8,0xbd91ad,0xffcc87]);
 const trim=pick([teal,0x55427d,pink,0xae424d]),front=z+side*d/2;
 solid(x,z,w,d,h+.55);
 b(wall,x,h/2,z,w,h,d);b(cream,x,h,z,w+.52,.44,d+.52);
 b(trim,x,h-.44,z,w+.24,.36,d+.24);
 b(0x796279,x+1,h+.84,z,3,1.6,2.4);
 b(glass,x,1.64,front,w-.54,3,.1);
 for(let i=-2;i<=2;i++)b(cream,x+i*w/5,1.5,front,.15,3,.29);
 b(trim,x,3.56,z,w+.18,.62,d+.18);
 // Recessed doors, illuminated display shelves, mullions and handles.
 for(const s of [-1,1]){
  b(0x1f233f,x+s*.57,1.39,front+side*.09,1.11,2.47,.075);
  b(0x7097a5,x+s*.57,1.62,front+side*.14,.9,1.79,.04);
  b(cream,x+s*.18,1.33,front+side*.19,.054,.46,.07);
  for(const y of [.62,1.46]){
   b(0x965755,x+s*w*.29,y,front+side*.083,w*.31,.103,.087);
   for(let k=-2;k<=2;k++)b(k%2?trim:0xffd77f,x+s*w*(.29+k*.053),y+.22,front+side*.073,.41,.36,.05);
  }
  b(0xffd47e,x+s*w*.304,2.54,front+side*.083,w*.31,.074,.05);
 }
 for(let j=0;j<floors;j++){
  const y=5.32+j*3.05;
  for(const s of [-1,1]){
   for(let i=-1;i<=1;i++){
    const pane=rand()<.22?0xffcd72:pick([0x474566,0x456886,0x443859]);
    b(pane,x+i*w*.302,y,z+s*d/2,w*.202,1.7,.07);
    b(glass,x+s*w/2,y,z+i*d*.304,.07,1.68,d*.19);
    b(0x362f50,x+i*w*.302,y,z+s*d/2,.086,1.74,.12);
    b(0x221c3b,x+i*w*.302,y+.84,z+s*d/2,w*.214,.13,.22);
   }
   b(cream,x,y-.99,z+s*d/2,w,.16,.42);
  }
 }
 if(floors>=3&&x<0){
  const X=x-w*.23;
  for(const s of [-1,1])b(glass,X+s*.79,h+.94,z,.19,1.9,.19);
  b(0xa4543d,X,h+2.73,z,2.72,2.61,2.72,0,0,0,tube(12));
  for(const r of [1.62,3.65])b(glass,X,h+r,z,2.8,.135,2.8,0,0,0,tube(12));
  b(0x433354,X,h+4.37,z,3.19,.86,3.19,0,0,0,tube(12,.07));
 }
 if(floors>2)for(const s of [-1,1])b(trim,x+s*(w/2-.5),h/2,front,.33,h,.3);
 for(let i=-4;i<=4;i++)b(i%2?cream:trim,x+i*w/9,2.95,front+side*.53,w/9,.18,1.24,0,side*.25);
 board(world,label,'#322044',pick(['#ffd25c','#7dffe5','#ff83ab']),x,3.94,front+side*.2,w*.84,1.59,side>0?0:pi);
}
for(let i=0;i<4;i++)for(let j=0;j<4;j++){
 const x=-72+i*48,z=-72+j*48;
 batch(world,b=>{
  b(0xf8d8b0,x,.05,z,36,.15,36);
  b(0xb99994,x,.12,z,35.45,.04,35.45);
  lamp(b,x+17,z-9);lamp(b,x-17,z+11);
  for(const s of [-1,1])for(const t of [-1,1])palm(b,x+s*16,z+t*15,5+rand()*4);
  for(let k=-15;k<=15;k+=3){
   b(0x977b80,x+k,.142,z,.026,.002,35.4);b(0x977b80,x,.142,z+k,35.4,.002,.026);
  }
  for(const s of [-1,1])for(let k=-17;k<=17;k+=2){
   const c=k%4===1||k%4===-3?0xf2cd98:0xd55a59;
   b(c,x+k,.084,z+s*17.89,1.98,.165,.26);b(c,x+s*17.89,.084,z+k,.26,.165,1.98);
  }
  if((i===1&&j===2)||(i===2&&j===0)||(i===3&&j===3)){
   parks.push({x,z});b(0x61945d,x,.15,z,30,.05,30);
   b(0xf5bb83,x,.185,z,4,.03,31);b(0xf5bb83,x,.18,z,31,.03,4);
   for(const s of [-1,1])for(const t of [-1,1]){
    palm(b,x+s*9,z+t*9,7);
    b(0x763c3d,x+s*6,.56,z+t*3.4,3,.35,.67);
    b(0xb75b45,x+s*6,.97,z+t*3.73,3,.72,.13);
   }
   b(cream,x,.48,z,6,.75,6,0,0,0,tube(16));b(0x32b8d2,x,.87,z,5.45,.06,5.45,0,0,0,tube(16));
   b(cream,x,1.6,z,.65,1.8,.65);b(cream,x,2.5,z,2.4,.26,2.4,0,0,0,tube());
   solid(x,z,5,5,2.5);
  }else{
   for(const s of [-1,1])for(const t of [-1,1]){
    const hero=i===2&&j===1&&s===-1&&t===1;
    building(b,x+s*7.85,z+t*7.85,13+rand()*1.6,12+rand()*2,hero?2:1+Math.floor(rand()*rand()*6),t,hero?'ИГРЫ ОНЛАЙН':pick(names));
   }
  }
 });
}
batch(world,b=>{
 for(let i=-12;i<=12;i++){
  palm(b,-201,i*16,6+rand()*3);palm(b,201,i*16,6+rand()*3);
  const x=-210+rand()*5,z=i*15;
  b(cream,x,1.28,z,.09,2.6,.09);
  b(i%2?pink:teal,x,2.6,z,3.6,.82,3.6,0,0,0,tube(10,.08));
  b(cream,x+2,.19,z,1.1,.24,2.7);
 }

for(const [x,z] of [[2.7,-28],[-45.3,69],[50.7,24],[-93.3,-71],[98,76],[-141,120],[147,-73],[-189,-165],[50,117],[-46,-165],[194,18]]){
  ramp(b,x,z);
 }
});
board(world,'IGRI  ★  ONLAIN','#3b2051','#ffdb65',-12,6.3,-18,10,2.5,.35);
batch(world,b=>{for(const x of [-15,-9])b(glass,x,2.91,-18-(x+12)*.365,.23,5.83,.23)});
