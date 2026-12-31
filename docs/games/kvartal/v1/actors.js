'use strict';
const ink=0x211d35,white=0xfff6df,red=0xff324c,blue=0x206af2,gold=0xffb632;
const shadowMesh=new T.Mesh(new T.CircleGeometry(1,18),new T.MeshBasicMaterial({color:0x1e1030,transparent:true,opacity:.42,depthWrite:false}));
function shade(parent,w,l){
 const sh=shadowMesh.clone();sh.rotation.x=-pi/2;sh.scale.set(w,l,1);sh.position.y=.031;parent.add(sh);return sh;
}
// Rings follow the cross sections of the clothes and body. The last two values
// shift the centre in depth and width, e.g. the toe of a shoe or the chin.
function loft(rows,n=10){
 const g=new T.BufferGeometry(),v=[],index=[];
 for(const [j,[y,w,d,z=0,x=0]] of rows.entries()){
  for(let i=0;i<n;i++){
   const a=i*2*pi/n;
   v.push(x+sin(a)*w,y,z+cos(a)*d);
   if(!j)continue;
   const k=(j-1)*n+i,l=(j-1)*n+(i+1)%n;
   index.push(k,l,k+n,k+n,l,l+n);
  }
 }
 const top=(rows.length-1)*n;
 for(let i=1;i<n-1;i++)index.push(0,i+1,i,top,top+i,top+i+1);
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(index);
 g.computeVertexNormals();return g.toNonIndexed();
}
const oval=new T.SphereGeometry(1,12,8).toNonIndexed();
const outfits=[
 [0x2d998b,0xe6c695,'print'],[white,0x335581,'tank'],[0x39273a,0x66743a,'leather'],
 [0x138195,0x353652,'tee'],[0x89325b,0x302744,'polo'],[0x3565a2,0x395276,'jacket'],
 [0xdcc5a2,0x4c3b39,'polo'],[0x464251,0x282433,'suit'],[0xe68432,0x8e462d,'jacket'],
 [0x28503c,0x272c3c,'tee'],[0xe9e0d7,0x8b634b,'tank'],[0x862e44,0x355271,'print']
];
let wardrobe=0;
function figure(hero=false,cop=false){
 const root=group(world),body=group(root,0,.95,0),limbs=[];
 const look=hero?0:cop?1:wardrobe++%outfits.length;
 const [jacket,pants,style]=hero?[0x432556,0x374363,'varsity']:cop?[0x273960,0x1e273d,'police']:outfits[look];
 const open=['leather','jacket','suit','varsity'].includes(style),tank=style==='tank';
 const long=open||cop,skin=hero?0xb56d45:pick([0x945331,0xe7ac7c,0xbe764d,0x683c2a,0xd18c60]);
 const hair=pick([0x241919,0x19131f,0x492b20,0x362527]),cap=hero||cop||look===9;
 const sh=shade(root,.42,.25),dark=0x171523;
 // Reuse immutable body geometry for pedestrians in the same outfit.
 const pieces=hero||cop?null:(figure.templates[look]??=[]);
 let part=0;
 function meshAt(parent,draw){
  if(!pieces)return batch(parent,draw);
  const i=part++;
  if(!pieces[i])return pieces[i]=batch(parent,draw);
  const copy=pieces[i].clone();parent.add(copy);return copy;
 }
 root.scale.setScalar(hero?1.06:cop?1:.93+rand()*.112);
 const cut=(b,c,rows,n)=>b(c,0,0,0,1,1,1,0,0,0,loft(rows,n));
 const ball=(b,c,x,y,z,w,h,d,r=0)=>b(c,x,y,z,w,h,d,0,0,r,oval);
 meshAt(body,b=>{
  cut(b,skin,[[.53,.106,.08],[.675,.078,.081],[.782,.087,.082]]);
  cut(b,jacket,[[-.087,.207,.146],[.002,.21,.155],[.133,.192,.135],[.38,.237,.157,-.012],
   [.505,.253,.145],[.56,.241,.127],[.609,.15,.098],[.629,.096,.091]],16);
  cut(b,hero?0x302143:dark,[[-.091,.207,.146],[-.04,.216,.155]]);
  if(open||cop){
   cut(b,cop?0x263854:white,[[.014,.08,.024,-.139],[.32,.084,.035,-.15],[.52,.095,.036,-.128],[.595,.074,.024,-.085]]);
   for(const s of [-1,1]){
    b(jacket,s*.105,.297,-.137,.055,.56,.036,0,-.01,s*-.053);
    b(cop?ink:jacket,s*.098,.53,-.145,.084,.186,.039,0,-.18,-s*.43);
   }
  }
  if(hero){
   for(const s of [-1,1]){
    b(gold,s*.052,.511,-.174,.011,.205,.012,0,-.13,-s*.48);

   }
   ball(b,gold,0,.405,-.197,.026,.032,.009);
   // Stitched number 08.
   for(const x of [-.063,.063]){
    for(const dx of [-.041,.041])b(cream,x+dx,.323,.15,.025,.19,.019);
    for(const dy of [-.091,.091])b(cream,x,.323+dy,.15,.094,.028,.019);
   }
   b(cream,.063,.323,.15,.079,.023,.023);
   for(const y of [-.075,-.044])cut(b,gold,[[y,.216,.155],[y+.012,.216,.155]],14);
  }else if(cop){
   b(ink,0,.325,-.174,.062,.418,.024);
   ball(b,gold,.133,.424,-.146,.035,.047,.012);
   b(white,0,.41,.149,.281,.062,.017);
   b(ink,0,.022,0,.436,.065,.31);
  }else if(style==='print'){
   for(let k=0;k<33;k++){
    const a=k*2.4;
    ball(b,k%2?0xdfe6b2:0x355a49,.222*sin(a),.085+rand()*.44,.151*cos(a),.022,.033,.014,a);
   }
  }else if(style==='polo')for(const s of [-1,1])b(cream,.06*s,.555,-.121,.065,.107,.013,0,-.19,-s*.48);
  // Cheekbones, jaw, brow and forehead.
  cut(b,skin,[[.688,.055,.061,-.066],[.717,.094,.092,-.041],[.779,.126,.125,-.022],
   [.84,.132,.129,-.011],[.908,.127,.132],[.972,.095,.104],[.998,.045,.063]],16);
  ball(b,skin,0,.808,-.148,.024,.044,.029);
  ball(b,0x783e35,0,.749,-.147,.043,.007,.005);
  for(const s of [-1,1]){
   ball(b,skin,.13*s,.803,.002,.024,.045,.026);
   ball(b,0xf2ded0,.055*s,.844,-.131,.031,.012,.009);
   ball(b,dark,.054*s,.843,-.14,.009,.011,.006);
   ball(b,hair,.054*s,.867,-.13,.041,.009,.01,s*.12);
   if(hero||look===2||cop){
    ball(b,dark,.061*s,.843,-.145,.058,.036,.022);
    b(dark,0,.851,-.156,.063,.009,.012);
    b(dark,.121*s,.851,-.068,.009,.012,.133,-s*.19);
    b(0x7e748c,.057*s,.855,-.166,.044,.005,.003);
   }
   if(hero)ball(b,gold,s*.139,.778,-.009,.009,.011,.009);
  }
  if(look!==3||hero){
   ball(b,hair,0,.908,.052,.137,.131,.115);
   cut(b,hair,[[.891,.134,.14],[.965,.126,.131],[1.017,.072,.087]],14);
   if([2,6,10].includes(look)&&!cop)ball(b,hair,0,.816,.112,.158,.226,.102);
  }
  if(cap){
   const cloth=cop?0x1d2d4c:hero?0xc52c47:0x26372c;
   cut(b,cloth,[[.888,.149,.165],[.967,.146,.155],[1.019,.11,.12],[1.041,.046,.053]],16);
   ball(b,cloth,0,.899,-.143,.143,.018,.136);
   ball(b,gold,0,.959,-.155,.027,.034,.007);
  }
 });
 for(const s of [-1,1]){
  const leg=group(root,s*.107,.936,0),knee=group(leg,0,-.442,0);
  const arm=group(body,s*.254,.506,0),elbow=group(arm,0,-.313,0);
  meshAt(leg,b=>{
   cut(b,pants,[[-.49,.088,.097,-.018],[-.396,.092,.106,-.012],[-.19,.111,.133],[.014,.113,.14],[.076,.09,.114]]);
   if(hero||look===2)ball(b,0x434f6b,s*.082,-.231,.003,.041,.109,.098);
  });
  meshAt(knee,b=>{
   cut(b,pants,[[-.396,.095,.103],[-.366,.102,.107],[-.31,.081,.094],[-.155,.088,.111,.014],[0,.092,.096],[.052,.084,.093]]);
   const shoe=cop||style==='suit'?dark:white;
   cut(b,shoe,[[-.488,.099,.163,-.053],[-.427,.095,.16,-.054],[-.403,.084,.117,-.022],[-.343,.081,.093,.006]],12);
   cut(b,hero?0xe1424f:dark,[[-.494,.099,.164,-.054],[-.468,.101,.168,-.054]],12);
  });
  const sleeve=hero?cream:jacket;
  meshAt(arm,b=>{
   cut(b,skin,[[-.353,.058,.062],[-.194,.068,.072],[-.068,.076,.084],[.05,.065,.072]]);
   if(!tank)cut(b,sleeve,[[long?-.356:-.18,.081,.087],[-.103,.087,.103],[.005,.091,.104],[.061,.068,.083],[.083,.025,.053]]);
   if(hero)ball(b,jacket,s*.078,-.114,.006,.016,.059,.054);
  });
  meshAt(elbow,b=>{
   cut(b,long?sleeve:skin,[[-.304,.048,.054],[-.226,.054,.058],[-.101,.07,.076],[.038,.071,.072]]);
   if(hero)cut(b,jacket,[[-.302,.054,.057],[-.255,.058,.066]]);
   ball(b,skin,0,-.356,-.018,.054,.088,.064);
   ball(b,skin,-s*.041,-.34,-.058,.025,.04,.03);
  });
  limbs.push({leg,arm,knee,elbow,s});
 }
 const tool=group(limbs[1].elbow,0,-.361,-.045);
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
  phase+=dt*(pace>0?6+pace*.92:1.85);
  const amplitude=Math.min(1,pace*.245),stride=sin(phase)*amplitude,run=Math.min(1,pace/8);
  const lift=Math.abs(stride)*.048;
  body.position.y=.95+(duck?-.235:lift)+(!pace?.004*sin(phase):0);
  body.rotation.x=duck?-.335:-run*.196;
  body.rotation.y=aim?.19:-stride*.19;
  for(const {leg,knee,arm,elbow,s} of limbs){
   const step=stride*s,bend=Math.max(0,-cos(phase)*s)*amplitude;
   leg.position.y=body.position.y-.014;
   leg.rotation.z=s*(duck?.23:.06);
   leg.rotation.x=duck?.781+step*.4:jump?.46+s*.58:step*(.54+run*.29)+bend*.38;
   knee.rotation.x=duck?-1.47:jump?-.91:-bend*(.73+run*.52)-.064;
   arm.rotation.x=aim?(s>0?1.17:.94):s>0&&blow>0?1.49*blow:-step*.58-.05;
   arm.rotation.z=s*(aim?.09:.145);
   arm.rotation.y=aim?(s>0?.015:-.58):0;
   elbow.rotation.x=aim?(s>0?.4:.63):.205+run*.82;
  }
 }
 return {root,sh,equip,pose};
}
figure.templates=[];
const cars=[],people=[],stopLight=new T.MeshBasicMaterial({color:0xff653d});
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

  }
  if(low){b(ink,0,1.168,2,2,.095,.34);for(const s of [-1,1])b(ink,s*.72,1.09,2,.09,.21,.1)}
 });
 const wheels=[];
 for(const s of [-1,1])for(const t of [-1,1]){
  const pivot=group(root,s*1.014,.432,t*1.455);
  const rim=batch(pivot,b=>{
   b(0x16172a,0,0,0,.84,.285,.84,0,0,pi/2,tube(16));
   b(0xa5aec0,s*.149,0,0,.524,.044,.524,0,0,pi/2,tube(12));
   b(ink,s*.176,0,0,.398,.04,.398,0,0,pi/2,tube(12));
   for(let j=0;j<3;j++)b(cream,s*.199,0,0,.017,.425,.044,0,j*pi/3);
  });
  wheels.push({pivot,rim,front:t<0});
 }
 const brake=batch(model,b=>{for(const s of [-1,1])b(0xff2828,s*.733,.81,2.34,.49,.21,.018)});
 brake.material=stopLight;brake.visible=false;
 const flash=cop?batch(model,b=>{b(red,-.33,roof+.13,.15,.66,.18,.29);b(blue,.33,roof+.13,.15,.66,.18,.29)}):null;
 const car={root,model,body,sh,flash,cop,moving,yaw,wheels,brake,low,side:0,spin:0,tilt:0,spring:0,impact:0,speed:moving?6+rand()*4:0,vy:0,hp:120,turn:0};
 root.rotation.y=yaw;cars.push(car);return car;
}
function person(x,z,cop=false){
 const p=figure(false,cop);
 p.root.position.set(x,0,z);
 Object.assign(p,{cop,hp:cop?90:55,yaw:rand()*pi*2,panic:0,wait:0,cool:0});
 if(cop)p.equip(2);
 people.push(p);return p;
}
auto(-2.8,9,0,0xf03d60);
auto(4.45,1,pi,0xf8a129);
for(const line of roads){
 for(const s of [-1,1]){
  auto(line+2.55*s,s*(29+rand()*138),s===1?0:pi,pick(paint),true);
  auto(-s*(20+rand()*146),line+2.55*s,-s*pi/2,pick(paint),true);
  auto(line+4.68*s,s*(rand()<.5?72:165),s===1?0:pi,pick(paint));
  for(let j=0;j<3;j++){
   person(line+s*7.2,rand()*380-190);
   person(rand()*380-190,line+s*7.2);
  }
 }
}
person(-7,-2);person(7,6);person(7,8);
