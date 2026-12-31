'use strict';
const ink=0x211d35,white=0xfff6df,red=0xff324c,blue=0x206af2,gold=0xffb632;
const shadowMesh=new T.Mesh(new T.CircleGeometry(1,18),new T.MeshBasicMaterial({color:0x1e1030,transparent:true,opacity:.42,depthWrite:false}));
function shade(parent,w,l){
 const sh=shadowMesh.clone();sh.rotation.x=-pi/2;sh.scale.set(w,l,1);sh.position.y=.031;parent.add(sh);return sh;
}
function figure(hero=false,cop=false){
 const root=group(world),body=group(root,0,1,0),limbs=[];
 const jacket=hero?0x44245b:cop?0x23366d:pick([0xd44b73,teal,0xffa145,cream,0x663b95,0x4176ad]);
 const skin=pick([0xae6744,0xf3ad79,0xd98d61,0x8a533c]),pants=hero?0x364071:cop?ink:pick([ink,0x435070,0x653a59]);
 const sh=shade(root,.52,.34);
 batch(body,b=>{
  b(jacket,0,.285,0,.65,.64,.445,0,0,0,tube(8,1.21));
  b(ink,0,.02,0,.64,.085,.45);
  b(skin,0,.66,0,.25,.28,.24);
  b(skin,0,.905,-.02,.43,.47,.439,0,0,0,tube(8,1.04));
  b(ink,0,1.058,.015,.46,.24,.452,0,0,0,tube(8));
  b(ink,0,.93,-.219,.435,.092,.05);
  b(skin,0,.874,-.245,.083,.088,.079);
  for(const s of [-1,1])b(skin,.217*s,.9,.01,.07,.11,.1);
  if(cop||hero){
   const cap=cop?0x224f89:0xd93954;
   b(cap,0,1.165,0,.545,.225,.555,0,0,0,tube(10,.8));
   b(cap,0,1.09,-.21,.47,.052,.32);b(gold,0,1.16,-.23,.09,.09,.03);
  }
  if(hero){
   b(ink,0,.32,-.23,.035,.57,.022);
   b(white,.145,.41,-.208,.099,.125,.033);
   for(const s of [-1,1])b(gold,s*.086,.483,-.237,.032,.265,.04,0,0,-s*.63);
   b(gold,0,.352,-.255,.095,.095,.043,0,0,.78);
   b(gold,0,.065,0,.65,.035,.471);b(gold,0,.56,0,.52,.068,.46);
   for(const x of [-.103,.103]){
    for(const dx of [-.064,.064])b(white,x+dx,.307,.235,.041,.255,.034);
    for(const dy of [-.123,.123])b(white,x,.307+dy,.235,.158,.048,.03);
   }
   b(white,.103,.307,.235,.134,.042,.03);
  }
  if(cop){b(white,0,.32,.226,.47,.145,.02);b(gold,.15,.41,-.222,.1,.12,.03)}
 });
 for(const s of [-1,1]){
  const leg=group(root,s*.163,1,0),arm=group(body,s*.402,.52,0);
  const knee=group(leg,0,-.44,0);
  batch(leg,b=>b(pants,0,-.21,0,.303,.54,.39));
  batch(knee,b=>{
   b(pants,0,-.171,.008,.29,.407,.36);b(cop?ink:white,0,-.455,-.068,.3,.19,.478);
   b(hero?red:ink,0,-.49,-.071,.31,.054,.49);
  });
  batch(arm,b=>{
   b(hero?cream:jacket,0,-.18,0,.235,.47,.31);
   b(hero?cream:skin,0,-.5,-.065,.202,.323,.234,0,.32);
   b(skin,0,-.687,-.158,.198,.2,.22);
   if(hero)b(jacket,0,-.576,-.101,.222,.078,.254,0,.32);
  });
  limbs.push({leg,arm,knee,s});
 }
 const tool=group(limbs[1].arm,0,-.7,-.16);
 tool.rotation.x=-pi/2;
 function equip(index){
  for(const child of [...tool.children]){tool.remove(child);child.geometry.dispose()}
  if(!index)return;
  batch(tool,b=>{
   if(index===1){b(0xe6a75c,0,0,-.39,.09,1.25,.09,0,-pi/2,0,tube(8,1.8));return}
   const length=[0,0,.39,.64,.97,1.12][index];
   b(ink,0,.02,-length*.31,.115,.165,length);
   b(0x737382,0,.075,-length*.76,.084,.075,length*.45);
   b(ink,0,-.075,0,.09,.24,.106,0,-.2);
   if(index>2)b(index===4?0xb15637:ink,0,-.091,-.21,.09,.24,.14,0,.18);
  });
 }
 let phase=0;
 function pose(dt,pace,aim,jump,duck,blow){
  phase+=dt*pace*1.82;
  const stride=sin(phase)*Math.min(1,pace*.2);
  body.position.y=1+(duck?-.29:Math.abs(stride)*.047);
  body.rotation.x=duck?-.35:-pace*.016;
  for(const {leg,knee,arm,s} of limbs){
   leg.position.y=body.position.y;
   leg.rotation.x=duck?.89+s*stride*.4:jump?.53+s*.5:stride*s*.75;
   knee.rotation.x=duck?-1.48:jump?-.8:Math.min(0,stride*s*.85);
   arm.rotation.x=aim?(s===1?1.52:1.28):s===1&&blow>0?1.7*blow:-stride*s*.72;
   arm.rotation.y=aim?(s===1?.09:-.52):0;
  }
 }
 return {root,sh,equip,pose};
}
const cars=[],people=[];
const paint=[0xe3325a,0xffaf30,0x1ab9ae,0x5935ae,0xffe3b0,0x2367bb,0x90b243];
function auto(x,z,yaw,color,moving=false,cop=false){
 const root=group(world,x,0,z),sh=shade(root,1.36,2.53),model=group(root);
 const low=!cop&&rand()<.54,roof=low?1.33:1.56;
 const body=batch(model,b=>{
  b(ink,0,.44,0,2,.28,4.42);
  b(color,0,.71,0,2.16,.52,4.55);
  b(color,0,.93,0,2.08,.17,4.18);
  b(0x263451,0,(roof+.91)/2,.21,1.91,roof-.91,2.47);
  b(color,0,roof,.22,1.99,.117,2.18);
  for(const s of [-1,1]){
   b(ink,0,.805,s*2.281,2.055,.251,.037);
   b(cream,0,.708,s*2.309,.377,.073,.03);
   b(ink,0,.52,s*2.285,2.19,.15,.09);
   b(s===1?gold:white,0,.669,s*2.311,.48,.177,.035);
   b(s===1?red:0xffffbc,.733,.81,s*2.31,.48,.2,.04);
   b(s===1?red:0xffffbc,-.733,.81,s*2.31,.48,.2,.04);
   b(color,s*.952,1.19,.21,.08,roof-.92,.126);
   b(color,s*1.087,1.04,-.695,.27,.142,.21);
   b(cop?blue:ink,s*1.087,.735,0,.023,cop?.19:.052,4.21);
   b(color,s*.943,(roof+.91)/2,-.899,.11,roof-.84,.135,0,.4);
   b(color,s*.943,(roof+.91)/2,1.337,.11,roof-.84,.14,0,-.42);
   b(white,s*1.085,.85,.423,.04,.051,.21);
   if(!cop&&low)b(cream,s*.23,1.025,-1.506,.16,.025,1.132);
   for(const t of [-1,1]){
    b(0x16172a,s*1.014,.432,t*1.455,.84,.285,.84,0,0,pi/2,tube(14));
    b(0xa5aec0,s*1.163,.432,t*1.455,.524,.044,.524,0,0,pi/2,tube(10));
    b(ink,s*1.19,.432,t*1.455,.32,.04,.32,0,0,pi/2,tube(6));
   }
  }
  if(low){b(ink,0,1.168,2,2,.095,.34);for(const s of [-1,1])b(ink,s*.72,1.09,2,.09,.21,.1)}
 });
 const flash=cop?batch(model,b=>{b(red,-.33,roof+.13,.15,.66,.18,.29);b(blue,.33,roof+.13,.15,.66,.18,.29)}):null;
 const car={root,model,body,sh,flash,cop,moving,yaw,speed:moving?6+rand()*4:0,vy:0,hp:120,turn:0};
 root.rotation.y=yaw;cars.push(car);return car;
}
function person(x,z,cop=false){
 const p=figure(false,cop);
 p.root.position.set(x,0,z);p.root.scale.setScalar(.92);
 Object.assign(p,{cop,hp:cop?90:55,yaw:rand()*pi*2,panic:0,wait:0,cool:0});
 if(cop)p.equip(2);
 people.push(p);return p;
}
auto(-2.8,9,0,0xf03d60);
auto(4.45,1,pi,0xf8a129);
for(const line of roads){
 for(const s of [-1,1]){
  auto(line+2.55*s,s*(26+rand()*40),s===1?0:pi,pick(paint),true);
  auto(-s*(12+rand()*64),line+2.55*s,-s*pi/2,pick(paint),true);
  auto(line+4.68*s,s*72,s===1?0:pi,pick(paint));
  for(let j=0;j<3;j++){
   person(line+s*7.2,rand()*190-95);
   person(rand()*190-95,line+s*7.2);
  }
 }
}
person(-7,-2);person(7,6);person(7,8);
