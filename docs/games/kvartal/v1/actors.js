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
 function seated(bike){
  body.rotation.set(bike?-.354:-.048,0,0);body.position.y=.949;
  for(const {leg,knee,arm,elbow,s} of limbs){
   leg.position.y=.932;
   leg.rotation.set(bike?1.03:1.42,0,s*(bike?.51:.104));
   knee.rotation.set(bike?-1.55:-1.06,0,0);
   arm.rotation.set(bike?1.18:1.17,s*(bike?-.18:.227),0);
   elbow.rotation.x=bike?.63:.77;
  }
 }
 function canopy(){
  for(const {arm,elbow,s} of limbs){
   arm.rotation.set(2.59,0,-s*.21);
   elbow.rotation.x=.87;
  }
 }
 function gesture(t,talking,scared){
  for(const {arm,elbow,s} of limbs){
   if(scared){
    arm.rotation.x=1.36+s*.16*sin(t*11);arm.rotation.z=s*.42;elbow.rotation.x=1.43;
   }else if(s>0&&talking){
    arm.rotation.x=.57+.23*sin(t*4);arm.rotation.z=.28+.17*cos(t*3);
    elbow.rotation.x=.95+.31*cos(t*4);
   }
  }
  if(!scared)body.rotation.y=.12*sin(t*2.7);
 }
 return {root,sh,equip,pose,seated,canopy,gesture};
}
figure.templates=[];
const cars=[],people=[],stopLight=new T.MeshBasicMaterial({color:0xff653d});
const paint=[0xe3325a,0xffaf30,0x1ab9ae,0x5935ae,0xffe3b0,0x2367bb,0x90b243];
