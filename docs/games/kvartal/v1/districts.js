'use strict';
const districts=[],spinners=[],landmarks=[
 [-168,-24,'ЛУНА-ПАРК'],[120,-120,'СИТИ'],[-24,-168,'ПОРТ'],[168,24,'ВИЛЛЫ'],
 [-72,168,'АЭРОПОРТ'],[120,120,'АРЕНА'],[-120,120,'ТРЮКИ']
];
function district(x,z){
 if(Math.max(Math.abs(x),Math.abs(z))>200)return 'Пляж FM';
 if(x<-96)return z>96?'Автодром':z<-96?'Сосновый мыс':'Луна-парк';
 if(z<-96)return x>48?'Сити':'Грузовой порт';
 if(z>96)return x>48?'Спортпарк':'Аэродром';
 if(x>96)return 'Лазурные виллы';
 return ['Старый порт','Квартал 56К','Кинорайон','Восточные дворы'][clamp(Math.floor((x+96)/48),0,3)];
}
function wheel(x,z){
 const stand=group(world,x,15,z);
 stand.rotation.y=pi/2;
 const spin=group(stand),seats=[];
 batch(stand,b=>{
  for(const s of [-1,1])for(const t of [-1,1])
   b(cream,t*3,-7,2.15*s,.59,16,.59,0,0,t*.4);
  b(0xd34461,0,0,0,2,6,2,0,pi/2,0,tube(16));
 });
 batch(spin,b=>{
  for(let i=0;i<32;i++){
   const a=i*pi/16;
   for(const s of [-1,1])b(i%2?0xff6278:cream,sin(a)*12,cos(a)*12,s*1.3,2.45,.32,.32,0,0,-a);
   if(i%2)continue;
   b(cream,sin(a)*6,cos(a)*6,0,.19,12,.19,0,0,-a);
   const seat=group(spin,12*sin(a),12*cos(a),0);seats.push(seat);
   batch(seat,c=>{
    const col=pick([teal,pink,0xf6b233]);
    c(col,0,-1,0,1.86,.94,2.55);c(col,0,.31,0,1.96,.2,2.69);
    for(const t of [-1,1])c(glass,0,0,t*1.1,.11,1,.13);
   });
  }
 });
 solid(x,z,5,13,15);spinners.push({stand,spin,seats});
}
function harbour(b,x,z){
 for(const s of [-1,0,1]){
  const h=1+Math.floor(rand()*3),col=pick([0xa74347,0xd88230,0x297a84,0x55658a]);
  for(let j=0;j<h;j++){
   b(col,x+s*9,1.49+j*2.8,z,4.3,2.75,12);
   for(let k=-5;k<=5;k++)b(col,x+s*9,1.49+j*2.8,z+k,4.48,2.61,.18);
  }
  solid(x+s*9,z,4.4,12,h*2.8);
 }
 if(z<-140){
  const yellow=0xed9434;
  for(const s of [-1,1]){
   b(yellow,x+s*12,8,z+9,.89,16,.89);solid(x+s*12,z+9,1,1,16);
  }
  b(yellow,x,16,z+9,28,1.2,2);b(glass,x+7,17.67,z+9,3.6,2.7,2.4);
  b(yellow,x+6,18,z+3,1.6,1.25,30);
  b(glass,x+6,14,z-11,.092,8,.092);b(yellow,x+6,10,z-11,.82,.6,.7);
 }
}
function skyline(b,x,z){
 for(const s of [-1,1]){
  const h=23+Math.floor(rand()*39),X=x+s*8.15;
  const col=pick([0x31506b,0x635885,0x414773]);
  b(col,X,h/2,z,12,h,19);solid(X,z,12,19,h+2);
  for(let k=3;k<h;k+=3)b(0xa1b1bd,X,k,z,12.46,.32,19.54);
  for(const f of [-1,1])b(cream,X+f*5.08,h/2,z,.43,h,19.62);
  b(0xc3b6b6,X,h,z,9,3.5,13);b(0xff6442,X,h+4,z,.25,6,.25);
 }
}
function villa(b,x,z){
 const roof=pick([0xc6563b,0x934b58,0xb33e4b]);
 b(0x70a660,x,.1,z,35,.18,35);
 for(const s of [-1,1]){
  const X=x+9*s;
  b(cream,X,2.6,z-7,11,5.2,11);solid(X,z-7,11,11,7);
  b(roof,X,6.35,z-7,17,2.5,17,pi/4,0,0,tube(4,.25));
  b(glass,X,2.8,z-1.45,8,3.7,.15);b(cream,X,2.69,z-1.1,10,.31,1.4);
  palm(b,X+3, z+12,6.5);
 }
 b(cream,x,.24,z+7,14,.18,7);b(0x32bae0,x,.35,z+7,13,.08,6);
}
function football(b,x,z){
 parks.push({x,z});
 for(let k=-4;k<=4;k++)b(k%2?0x328857:0x459957,x,.118,z+3.5*k,23,.2,3.5);
 for(const s of [-1,1]){
  b(cream,x+10*s,.23,z,.14,.02,29);b(cream,x,.23,z+s*14.5,20,.02,.14);
  b(cream,x,2.3,z+s*14.5,7,.16,.16);
  for(const t of [-1,1])b(cream,x+t*3.43,1.2,z+s*14.5,.16,2.3,.16);
  for(let j=0;j<4;j++)b(j%2?cream:teal,x+s*(12+j),.3+j*.29,z,1,.62+j*.58,29);
  solid(x+s*13.5,z,4,29,2.5);
 }
 b(cream,x,.23,z,20,.02,.17);
}
function plane(b,x,z){
 b(cream,x,2.04,z,2.48,17,2.48,0,pi/2,0,tube(12,.44));
 b(teal,x,2,z,19,.43,3.2);b(teal,x,3.44,z+7,.32,4.35,2,0,.32);
 b(cream,x,3,z+6,7,.32,1.32);b(glass,x,2.32,z-7,1.65,.59,1.5);
 for(const s of [-1,1]){
  b(0x67475e,x+s*4,1.42,z,1.35,3.75,1.35,0,pi/2,0,tube(10));
  b(glass,x+s*2,.62,z,1,1.2,.94);
 }
 solid(x,z,18,3,2.5);solid(x,z,2.5,17,4);
}
function ramp(b,x,z){
 ramps.push({x,z});
 b(0x684258,x,.89,z,5,.26,7.2,0,.27);
 for(let k=-3;k<=3;k++)b(0xffce49,x,1.06-k*.277,z+k,4.64,.047,.36,0,.27);
}
for(let i=-4;i<4;i++)for(let j=-4;j<4;j++){
 const x=i*48+24,z=j*48+24;
 if(Math.abs(x)<96&&Math.abs(z)<96)continue;
 const zone=district(x,z);
 const mesh=batch(world,b=>{
  lamp(b,x+17,z-14);
  if(zone==='Аэродром'){
   b(0x595568,x,.006,z,45,.024,45);
   if(z>144){
    for(let n=-20;n<=20;n+=5)b(cream,x+n,.037,z,2.8,.035,.25);
    for(const s of [-1,1])b(cream,x,.036,z+s*8,45,.028,.17);
   }else if(i%2)plane(b,x,z);
   else{
    b(0x89899c,x,4,z,30,8,21);b(glass,x,3,z+10.51,24,6,.07);
    b(cream,x,8,z,31,.46,22);solid(x,z,30,21,8.4);
   }
   return;
  }
  b(zone==='Грузовой порт'?0x837787:0xc4a597,x,.027,z,36,.1,36);
  switch(zone){
   case 'Грузовой порт':harbour(b,x,z);break;
   case 'Сити':skyline(b,x,z);break;
   case 'Лазурные виллы':villa(b,x,z);break;
   case 'Спортпарк':
    if(i===j)football(b,x,z);
    else building(b,x,z,26,23,2,1,'СТАДИОН');
    break;
   case 'Автодром':
    ramp(b,x-7,z-7);ramp(b,x+7,z+8);
    for(const s of [-1,1])for(let n=-6;n<=6;n++){
     b(n%2?pink:cream,x+s*14,.47,z+2*n,.68,.95,2);
    }
    for(const s of [-1,1])solid(x+s*14,z,.68,26,1);
    break;
   case 'Луна-парк':
    if(j===-1&&i===-4)wheel(x,z);
    else if((i+j)%2)building(b,x,z,19,12,1,1,pick(['ДИСКО','АРКАДА','КАРАОКЕ','БИЛЬЯРД']));
    else for(const s of [-1,1])for(const t of [-1,1]){
     const X=x+s*8,Z=z+t*8;
     b(cream,X,1.27,Z,6,2.5,6);b(glass,X,1.56,Z,6.1,1.3,6.1);
     b(t>0?teal:pink,X,4,Z,10,3,10,pi/4,0,0,tube(4,.05));solid(X,Z,6,6,4);
    }
    palm(b,x+14,z-12,7);palm(b,x-13,z+13,8);
    break;
   default:
    b(0x609251,x,.08,z,35,.14,35);parks.push({x,z});
    for(let k=0;k<13;k++){
     const X=x+rand()*31-15,Z=z+rand()*31-15;
     b(0x643e39,X,1.5,Z,.52,3,.52);
     for(let t=0;t<3;t++)b(0x28684e,X,3+t*1.5,Z,5-t,4,5-t,0,0,0,tube(7,.02));
    }
  }
 });
 districts.push({mesh,x,z});
}
function updateCity(p,t){
 for(const {x,z,mesh} of districts)mesh.visible=(p.x-x)**2+(p.z-z)**2<211**2;
 for(const {stand,spin,seats} of spinners){
  stand.visible=stand.position.distanceToSquared(p)<185**2;
  spin.rotation.z=t*.19;
  for(const s of seats)s.rotation.z=-spin.rotation.z;
 }
}
