'use strict';
// Координаты в метрах. Одна геометрия для обоих глаз, разные матрицы и области вывода.
function orbitRenderer(canvas) {
  const gl = canvas.getContext('webgl', {alpha:false, antialias:true, xrCompatible:true});
  if (!gl) throw Error('WebGL');
  const program = gl.createProgram();
  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s,source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  shader(gl.VERTEX_SHADER, `
    attribute vec3 point, color;
    attribute vec2 uv;
    uniform mat4 projection, view, stage;
    varying vec3 tint;
    varying vec2 tex;
    void main(){
      gl_Position=projection*view*stage*vec4(point,1.);
      tint=color;
      tex=uv;
    }`);
  shader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec3 tint;
    varying vec2 tex;
    uniform sampler2D panel;
    void main(){
      gl_FragColor=tex.x<0.?vec4(tint,1.):texture2D(panel,tex);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  const uniforms=['projection','view','stage'].map(k=>gl.getUniformLocation(program,k));
  const buffers=[gl.createBuffer(),gl.createBuffer()];
  const attributes=['point','color','uv'].map(k=>gl.getAttribLocation(program,k));
  for(const a of attributes)gl.enableVertexAttribArray(a);
  const data=new Float32Array(8*60000);
  let n=0;
  function vertex(p,c,u=-1,v=-1){
    data[n++]=p[0];data[n++]=p[1];data[n++]=p[2];
    data[n++]=(c>>16)/255;data[n++]=(c>>8&255)/255;data[n++]=(c&255)/255;
    data[n++]=u;data[n++]=v;
  }
  function tri(a,b,c,color){vertex(a,color);vertex(b,color);vertex(c,color)}
  function quad(a,b,c,d,color,end=color){
    vertex(a,color);vertex(b,color);vertex(c,end);
    vertex(c,end);vertex(d,end);vertex(a,color);
  }
  const tau=Math.PI*2, sin=Math.sin, cos=Math.cos;
  function ring(p,r,width,color,arc=1,tilt=0,angle=0){
    function at(a,size){
      const x=cos(a)*size,y=sin(a)*size*cos(tilt);
      return [p[0]+x*cos(angle)-y*sin(angle),p[1]+x*sin(angle)+y*cos(angle),p[2]+size*sin(a)*sin(tilt)];
    }
    for(let i=0;i<48*arc;i++){
      const a=tau*i/48,b=tau*(i+1)/48;
      quad(at(a,r),at(b,r),at(b,r-width),at(a,r-width),color);
    }
  }
  function diamond([x,y,z],r,color){
    quad([x-r,y,z],[x,y-r,z],[x+r,y,z],[x,y+r,z],color);
  }
  function skyline(){
    const point=(a,r,y)=>[sin(a)*r,y,-cos(a)*r];
    let seed=140;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    for(let i=0;i<72;i++){
      const a=tau*i/72,b=tau*(i+1)/72;
      const heights=[-6,0,6,19,53];
      const colors=[0x8542be,0xf3898f,0x482a90,0x111345,0x060821];
      for(let j=1;j<heights.length;j++){
        const y=heights[j-1],h=heights[j];
        quad(point(a,51,y),point(b,51,y),point(b,51,h),point(a,51,h),colors[j-1],colors[j]);
      }
    }
    for(let i=0;i<920;i++){
      const a=rand()*tau,r=39,y=rand()*34;
      const size=.018+rand()*.06;
      quad(point(a-size/r,r,y),point(a,r,y-size),point(a+size/r,r,y),point(a,r,y+size),i%3?0xadbaff:0xfff2cf);
    }
    const planet=[-10,6.1,-17];
    ring(planet,4.35,.12,0xffbbcd,1,1.36,.31);
    for(let i=0;i<32;i++){
      const y=-1+2*i/32,b=y+2/32;
      const loc=(k,s)=>[planet[0]+s*2.6*Math.sqrt(1-k*k),planet[1]+k*2.6,planet[2]];
      quad(loc(y,-1),loc(y,1),loc(b,1),loc(b,-1),[0x5332a1,0x7451c5,0xca65dd,0xff9ba1,0xffda98][Math.floor(i*5/32)]);
    }
    ring(planet,4.05,.045,0xffecbd,1,1.36,.31);
    for(let row=0;row<2;row++){
      const r=26-row*10,base=-2.6;
      for(let i=0;i<90;i++){
        const a=tau*i/90,b=tau*(i+1)/90,peak=point((a+b)/2,r,rand()*3.1-row*1.3);
        const mid=point((a+b)/2,r-.8,base);
        tri(point(a-.04,r,base),mid,peak,row?0x211954:0x62319b);
        tri(mid,point(b+.04,r,base),peak,row?0x121442:0x3b2477);
      }
    }
    for(let i=0;i<110;i++){
      const a=tau*i/110,w=.016+rand()*.011,r=11+rand()*2;
      const h=rand()*1.16-.79;
      const face=(x,y)=>point(a+x,r,y);
      quad(face(-w,-1.7),face(w,-1.7),face(w,h),face(-w,h),0x0c1239,0x271958);
      quad(face(-w,h),face(w,h),face(w,h+.025),face(-w,h+.025),0x965cff);
      for(let y=h-.12;y>-1.5;y-=.15){
        for(let k=-1;k<=1;k++)if(rand()<.45){
          const x=k*w*.58;
          const windowPoint=(dx,dy)=>point(a+x+dx,r-.03,y+dy);
          quad(windowPoint(0,0),windowPoint(.004,0),windowPoint(.004,.06),windowPoint(0,.06),rand()>.6?0xffb362:0x3bbbd7);
        }
      }
    }
    const ground=(x,z)=>[x,-1.55,z];
    quad(ground(-34,-34),ground(34,-34),ground(34,34),ground(-34,34),0x0a1035);
    for(let i=-22;i<=22;i++){
      quad(ground(i,-24),ground(i+.012,-24),ground(i+.012,24),ground(i,24),0x253182);
      quad(ground(-24,i),ground(24,i),ground(24,i+.012),ground(-24,i+.012),0x253182);
    }
    for(const r of [2,2.05,5.2,5.28,8.5])ring([0,-1.54,0],r,.015,r<3?0x41e6f4:0xa054ff,1,Math.PI/2);
  }
  function crystal([x,y,z],r,t,hot){
    const top=[x,y+r,z],bottom=[x,y-r,z];
    const side=i=>[x+r*.67*cos(t+i*tau/6),y+r*.09,z+r*.67*sin(t+i*tau/6)];
    const colors=[0xffdd58,0xfffaad,0xff9f31,0xff632d,0xffb536,0xffefd0];
    for(let i=0;i<6;i++){
      tri(side(i),side(i+1),top,colors[i]);
      tri(side(i),side(i+1),bottom,[0xe63852,0xff9744,0xff722f][i%3]);
    }
    ring([x,y,z],r*1.15,hot ? .025 : .012,hot?0xffffff:0x68ffff,1,.35*sin(t),.4*cos(t));
    ring([x,y-.02,z],r*1.34,.012,0xff81da,.32,0,t*1.7);
    ring([x,-1.53,z],r*1.15,.025,0x33a7c7,1,Math.PI/2);
  }
  const hud=document.createElement('canvas');
  hud.width=1024;hud.height=128;
  const ctx=hud.getContext('2d');
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  for(const pname of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,pname,gl.LINEAR);
  for(const pname of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,pname,gl.CLAMP_TO_EDGE);
  let last='';
  function panel(text,detail){
    if(last!==text+detail){
      last=text+detail;
      ctx.fillStyle='#121337';ctx.fillRect(0,0,1024,128);
      ctx.lineWidth=6;ctx.strokeStyle='#66f3ff';ctx.strokeRect(2,2,1020,124);
      ctx.textAlign='center';ctx.fillStyle='#ffe998';ctx.font='bold 54px Arial';
      ctx.fillText(text,512,60,980);
      ctx.fillStyle='#dcfaff';ctx.font='34px Arial';ctx.fillText(detail,512,108,970);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,hud);
    }
    const a=[-1.65,1.48,-3.6],b=[1.65,1.48,-3.6],c=[1.65,1.0675,-3.6],d=[-1.65,1.0675,-3.6];
    vertex(a,0,0,0);vertex(b,0,1,0);vertex(c,0,1,1);
    vertex(c,0,1,1);vertex(d,0,0,1);vertex(a,0,0,0);
  }
  function upload(index){
    gl.bindBuffer(gl.ARRAY_BUFFER,buffers[index]);
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,n),index?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
    const count=n/8;n=0;
    return count;
  }
  skyline();
  const count=upload(0);
  panel('Пульс орбиты','IgriOnlain');n=0;
  let moving=0;
  function frame({time,targets,rays,sparks,label,detail,progress},layer,stage){
    if(layer)panel(label,detail);
    for(const o of targets)crystal(o.p,o.r,time+o.phase,rays.some(ray=>ray.hit===o));
    for(const spark of sparks)diamond(spark.p,.035*spark.life,spark.color);
    for(const ray of rays){
      const [x,y,z]=ray.end;
      if(ray.hand){
        const [a,b,c]=ray.start;
        for(const s of [[.005,0],[0,.005]]){
          quad([a,b,c],[a+s[0],b+s[1],c],[x+s[0],y+s[1],z],[x,y,z],ray.hit?0xffdb66:0x65ffff);
        }
      }
      ring(ray.end,.043,.012,0xffffff);
      if(progress)ring(ray.end,.065,.018,0xffda44,progress);
    }
    moving=upload(1);
    gl.bindFramebuffer(gl.FRAMEBUFFER,layer?.framebuffer||null);
    gl.clearColor(.025,.03,.12,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(uniforms[2],false,stage);
  }
  function draw(projection,view,{x,y,width,height}){
    gl.viewport(x,y,width,height);
    gl.uniformMatrix4fv(uniforms[0],false,projection);
    gl.uniformMatrix4fv(uniforms[1],false,view);
    for(let i=0;i<2;i++){
      gl.bindBuffer(gl.ARRAY_BUFFER,buffers[i]);
      gl.vertexAttribPointer(attributes[0],3,gl.FLOAT,false,32,0);
      gl.vertexAttribPointer(attributes[1],3,gl.FLOAT,false,32,12);
      gl.vertexAttribPointer(attributes[2],2,gl.FLOAT,false,32,24);
      gl.drawArrays(gl.TRIANGLES,0,i?moving:count);
    }
  }
  return {gl,frame,draw};
}
