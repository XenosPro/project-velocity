'use strict';
// Project Velocity: lightweight, batched WebGL rooftop runner. No external assets.
const $=id=>document.getElementById(id), canvas=$('game');let gpu=null;try{gpu=canvas.getContext('webgl',{alpha:true,antialias:false,powerPreference:'low-power'})}catch{}
const software=!gpu, ctx=software?canvas.getContext('2d',{alpha:true}):null;
const noop=()=>{}, gl=gpu||new Proxy({}, {get:(_,k)=>k==='getShaderParameter'||k==='getProgramParameter'?()=>true:noop});
let softStatic=[],softDynamic=[],nearby=[],section=null,fixedView='',fixedFaces=[];
const VERT='attribute vec3 aPos;attribute vec3 aColor;uniform mat4 uVP;uniform vec3 uEye;varying vec3 vColor;varying float vFog;void main(){gl_Position=uVP*vec4(aPos,1.0);vColor=aColor;vFog=1.0-exp(-length(aPos-uEye)*0.010);}', FRAG='precision mediump float;varying vec3 vColor;varying float vFog;void main(){gl_FragColor=vec4(mix(vColor,vec3(0.064,0.141,0.228),clamp(vFog,0.0,0.92)),1.0);}';
function shader(t,s){let sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh}
const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,VERT));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
const pos=gl.getAttribLocation(prog,'aPos'),col=gl.getAttribLocation(prog,'aColor'),vp=gl.getUniformLocation(prog,'uVP'),eyeU=gl.getUniformLocation(prog,'uEye');
gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(col);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
const staticBuffer=gl.createBuffer(), dynamicBuffer=gl.createBuffer();let mesh=[],dyn=[];
const C={roof:[.073,.142,.203],edge:[.055,.099,.153],wall:[.073,.176,.27],metal:[.17,.29,.39],light:[.19,.88,1],dark:[.027,.06,.107],orange:[1,.49,.115],red:[1,.065,.24],white:[.74,.93,1],purple:[.72,.29,1]};
const shade=(c,k)=>c.map(v=>Math.min(1,v*k));function face(out,p,c){for(let j of [0,1,2,0,2,3])out.push(...p[j],...c)}
function box(out,x,y,z,w,h,d,c){if(software){if(out!==dyn&&Math.min(w,h,d)<.12&&Math.max(w,h,d)<3&&y<-8)return;(out===dyn?softDynamic:softStatic).push({x,y,z,w,h,d,c});return}const a=x-w/2,b=x+w/2,l=y-h/2,u=y+h/2,f=z-d/2,k=z+d/2;face(out,[[a,l,f],[b,l,f],[b,u,f],[a,u,f]],shade(c,.77));face(out,[[b,l,k],[a,l,k],[a,u,k],[b,u,k]],shade(c,.95));face(out,[[a,l,k],[a,l,f],[a,u,f],[a,u,k]],shade(c,.68));face(out,[[b,l,f],[b,l,k],[b,u,k],[b,u,f]],shade(c,.89));face(out,[[a,u,f],[b,u,f],[b,u,k],[a,u,k]],shade(c,1.17));face(out,[[a,l,k],[b,l,k],[b,l,f],[a,l,f]],shade(c,.5))}
function quad(out,y,x,z,w,d,c){if(software){(out===dyn?softDynamic:softStatic).push({x,y,z,w,h:0,d,c});return}face(out,[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]],c)}
let seed=88453;function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)};
function lookAt(e,f,roll){const z=unit(f.map(v=>-v)),baseX=unit(cross([0,1,0],z)),baseY=cross(z,baseX),c=Math.cos(roll),s=Math.sin(roll),x=baseX.map((v,i)=>v*c+baseY[i]*s),y=baseY.map((v,i)=>v*c-baseX[i]*s);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1]}
function perspective(fov,a,n,f){let t=1/Math.tan(fov/2);return [t/a,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,(2*f*n)/(n-f),0]}
function mult(a,b){let c=new Array(16);for(let j=0;j<4;j++)for(let i=0;i<4;i++){c[j*4+i]=0;for(let k=0;k<4;k++)c[j*4+i]+=a[k*4+i]*b[j*4+k]}return c}
function bind(buffer){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(col,3,gl.FLOAT,false,24,12)}
function softwareRender(e,f,roll,playing){
 const W=canvas.width,H=canvas.height,mat=lookAt(e,f,roll),focal=H/(2*Math.tan((playing?camFov:72)*Math.PI/360)),near=.10;
 ctx.clearRect(0,0,W,H);
 const toCam=(x,y,z)=>[mat[0]*x+mat[4]*y+mat[8]*z+mat[12],mat[1]*x+mat[5]*y+mat[9]*z+mat[13],-(mat[2]*x+mat[6]*y+mat[10]*z+mat[14])];
 const polys=[];function poly(world,color){const cv=world.map(p=>toCam(...p));let clipped=[];for(let i=0;i<cv.length;i++){let a=cv[i],b=cv[(i+1)%cv.length],ina=a[2]>=near,inb=b[2]>=near;if(ina)clipped.push(a);if(ina!==inb){let t=(near-a[2])/(b[2]-a[2]);clipped.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,near])}}if(clipped.length<3)return;let pts=clipped.map(p=>[W/2+focal*p[0]/p[2],H/2-focal*p[1]/p[2]]);if(pts.every(p=>p[0]<0)||pts.every(p=>p[0]>W)||pts.every(p=>p[1]<0)||pts.every(p=>p[1]>H))return;let d=clipped.reduce((sum,p)=>sum+p[2],0)/clipped.length;polys.push({pts,d,color})}
 // Restrict the software renderer to nearby geometry and reuse projected
 // rooftops when stationary, including the launch sequence.
 const zone=Math.floor(e[2]/16),limit=quality<1?54:61;
 if(zone!==section){
  nearby=softStatic.filter(o=>Math.abs(o.z-zone*16-8)<70);
  section=zone
 }
 const viewKey=[W,H,camFov,...e,...f,roll,quality].join(',');
 function projectList(objects){
 for(let o of objects){let dx=o.x-e[0],dz=o.z-e[2],dist=Math.sqrt(dx*dx+dz*dz);if((quality<1&&dist>28&&o.w<1.7&&o.h<1&&o.d<1)||dist>limit||dx*f[0]+dz*f[2]<-Math.max(o.w,o.d)-3)continue;if(dist>36&&Math.min(o.w,o.h,o.d)<.12&&Math.max(o.w,o.h,o.d)<3)continue;let a=o.x-o.w/2,b=o.x+o.w/2,l=o.y-o.h/2,u=o.y+o.h/2,m=o.z-o.d/2,n=o.z+o.d/2,c=o.c;
 if(e[1]>=u||o.h===0)poly([[a,u,m],[b,u,m],[b,u,n],[a,u,n]],shade(c,1.17));
 if(o.h===0)continue;
 if(e[2]<m)poly([[a,l,m],[b,l,m],[b,u,m],[a,u,m]],shade(c,.77));
 if(e[2]>n)poly([[b,l,n],[a,l,n],[a,u,n],[b,u,n]],shade(c,.95));
 if(e[0]<a)poly([[a,l,n],[a,l,m],[a,u,m],[a,u,n]],shade(c,.68));
 if(e[0]>b)poly([[b,l,m],[b,l,n],[b,u,n],[b,u,m]],shade(c,.89));
 if(e[1]<l)poly([[a,l,n],[b,l,n],[b,l,m],[a,l,m]],shade(c,.5));
 }
 }
 if(fixedView!==viewKey){
  projectList(nearby);fixedFaces=polys.slice();fixedView=viewKey
 }else for(const p of fixedFaces)polys.push(p);
 projectList(softDynamic);
 polys.sort((a,b)=>b.d-a.d);for(const p of polys){if(!p.paint){let fog=clamp(1-Math.exp(-p.d*.009),0,.88),rgb=p.color.map((v,i)=>Math.round(255*(v*(1-fog)+[.064,.141,.228][i]*fog)));p.paint='rgb('+rgb.join(',')+')'}ctx.fillStyle=p.paint;ctx.strokeStyle=p.paint;ctx.lineWidth=.7;ctx.beginPath();p.pts.forEach((q,i)=>i===0?ctx.moveTo(...q):ctx.lineTo(...q));ctx.closePath();ctx.fill();if(p.d<9&&quality>=1)ctx.stroke()}
}

const fx=$('fx'), ink=fx.getContext('2d'),music=$('sound'),clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
import {levels,createRun,chargeTime} from '/simulation';
let run,carry=0,ticks=0,log=[],lastInput='',pending=0,scaleFactor=1,slow=0,fast=0;
let chunks=[],builtLevel=-1,camFov=77,lastHud=-100;
let level=0,state='menu',roofs=[],tasks=[],signs=[],shards=[],walls=[],finishLine=0,staticCount=0;
let P={};const keys={};let elapsed=0,score=0,combo=1,cp=0,retries=0,shardCount=0,killCount=0,scoreAtCp=0,deathTime=0;
let lastMsg=0,quality=.7,volume=42,lookSpeed=1,rain=true,last=0,fpsTime=0,frames=0,moveX=0,moveY=0;
const read=(k,d)=>{try{return localStorage.getItem('pv2.'+k)??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem('pv2.'+k,v)}catch{}};
const fmt=n=>{let t=Math.floor(n*10);return Math.floor(t/600).toString().padStart(2,'0')+':'+(t%600/10).toFixed(1).padStart(4,'0')};
function select(n){
 level=(n+3)%3;let l=levels[level];$('number').textContent='Level 0'+(level+1);$('level').textContent=l.name;$('difficulty').textContent=l.difficulty;
 let best=read('time'+level,0);$('best').textContent=best?'Best time  '+fmt(+best)+'   /   Target  '+l.par+'s':'';
}
function B(x,y,s,w,h,d,c){box(mesh,x,y,-s,w,h,d,c)}
function tile(x,y,s,w,d,c){quad(mesh,y,x,-s,w,d,c)}
function city(x,s,top,w){
 const dark=shade(C.dark,1+rng()*.55);
 B(x,top-24,s,w,48,13,dark);
 B(x,top-.2,s,w+.4,.48,13.5,C.wall);
 B(x,top+1.2,s,w*.64,2.4,8,C.edge);
 B(x,top+3.6,s,.15,5,.15,C.metal);B(x,top+6.16,s,.27,.29,.27,C.red);
 for(let v=-1;v<=1;v+=2)B(x+v*(w/2-.25),top-11,s-6.6,.14,22,.2,C.wall);
 for(let y=top-1.2;y>top-(software?12:22);y-=2.1){
  for(let j=0;j<5;j++){if(rng()<.22)continue;let col=rng()<.21?[.84,.63,.33]:shade([.34,.71,.94],.2+.76*rng());
  B(x+(j-2)*w*.174,y,s-6.52,w*.114,.67,.06,col);
  if(!software)B(x-Math.sign(x)*(w/2+.03),y,s+(j-2)*2.4,.08,.7,1.5,col)}
 }
}
function build(){
 if(builtLevel===level)return;
 chunks=[];builtLevel=level;
 function mark(s,range){
  if(!software)chunks.push({s,range,offset:mesh.length/6})
 }
 section=null;fixedView='';fixedFaces=[];seed=5431+level;mesh=[];softStatic=[];roofs=[];tasks=[];shards=[];walls=[];signs=[];
 let l=levels[level],a=-6;
 l.centers.forEach((x,i)=>{
   let b=a+30,w=l.widths[i],r={x,a,b,w,i,check:i%3===0&&i<l.centers.length-1};
   mark(a+15,37);
   for(let j=0;j<10;j++){
    let s=a+j*3+1.5;
    tile(x,0,s,w,3.005,shade(C.roof,.94+rng()*.13));
    for(let side of [-1,1]){
      let xx=x+side*(w/2-.14);
      B(xx,.052,s,.28,.11,2.96,C.edge);
      tile(xx,.112,s,.09,2.85,C.light);
      tile(xx-side*.32,.006,s,.32,2.9,shade(C.wall,.85));
      if(j%3===0)B(xx,.22,s,.24,.4,.3,C.white);
      if(!software){tile(x+side*w*.25,.008,s,.025,2.98,C.edge);for(let k=0;k<7;k++)tile(xx-side*(.5+rng()*2),.009,s+rng()*2-1,.02+rng()*.12,.1+rng()*.7,shade(C.light,.15+rng()*.16))}
    }
    if(j%2===0)tile(x,.018,s,.1,1.55,C.light);
    if(!software){tile(x,.011,s+1.44,w,.025,C.dark);for(let k=-2;k<=2;k++)tile(x+k*w/5,.013,s,w*.005,2.95,C.edge)}
   }
   B(x,-19,a+.15,w,38,.3,C.edge);B(x,-19,b-.15,w,38,.3,C.edge);
   for(let side of [-1,1])B(x+side*(w/2-.12),-19,a+15,.24,38,30,C.dark);
   for(let j=0;j<6;j++)B(x,-1-j*3,a-.02,w*.88,.1,.07,shade(C.light,.7-j*.08));
   for(let end of [a+.22,b-.22]){tile(x,.022,end,w-.4,.28,end<b-1?C.light:C.orange)}
   for(let j=-2;j<=2;j++)tile(x+j*.75,.024,b-1,.42,.36,C.orange);
   let row=l.tasks[i];row.forEach((type,j)=>{
     let s=a+(i===0&&j===0&&level===0?16:j===0?11:21),t={type,x,s,w,i,done:false};
     if(type==='jump'){
      B(x,.36,s,w,.72,.54,C.edge);B(x,.735,s,w,.07,.6,C.orange);
      for(let n=-Math.floor(w/2)+1;n<w/2;n++)B(x+n,.34,s-.285,.48,.18,.04,C.orange);
     }else if(type==='slide'){
      for(let side of [-1,1])B(x+side*(w/2-.25),1.7,s,.46,3.4,.72,C.metal);
      B(x,2.07,s,w,1.86,.72,C.wall);B(x,1.16,s,w,.15,.78,C.purple);
      for(let n=-2;n<=2;n++)B(x+n,1.9,s-.4,.36,.44,.09,C.purple);
     }else if(type==='sweep'){
      for(let side of [-1,1])B(x+side*(w/2-.16),.76,s,.3,1.5,.42,C.red);
      tile(x,.017,s,w,.16,[.5,.04,.13]);
     }
   });
   if(r.check&&i>0)gate(x,a+3,w,C.light);
   if(l.gaps[i]>8||i===1){
    let long=l.gaps[i]>8,X=x+(long?1.6:w/2-.2),start=b-6,end=b+l.gaps[i]+4;
    for(let s=start;s<end;s+=1.5){B(X+.19,1.35,s+.75,.38,5,1.48,C.wall);B(X-.01,1.5,s+.75,.08,.15,1.46,C.light);B(X-.01,3.6,s+.75,.08,.08,1.46,C.light)}
   }
   a=b+(l.gaps[i]||0);
 });
 finishLine=a-3;mark(finishLine,10);gate(0,finishLine,l.widths.at(-1),C.white);
 for(let i=0;i<Math.ceil(finishLine/20)+2;i++){
  for(let side of [-1,1]){
   let x=side*(17+rng()*5),s=20*i+2,top=-4+rng()*9;
   if(i%3===(side>0?2:0))top=7;else if(software&&i%2===0)continue;
   mark(s,16);city(x,s,top,13);
   if(i%3===(side>0?2:0)){signs.push({x,s:s-6.8,y:top+2});B(x,top+1.9,s-6.54,12,3.8,.36,C.dark)}
  }
 }
 if(!software){gl.bindBuffer(gl.ARRAY_BUFFER,staticBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.STATIC_DRAW);staticCount=mesh.length/6;mesh=[]}
}
function gate(x,s,w,c){
 for(let d of [-1,1])B(x+d*(w/2-.2),2.5,s,.28,5,.35,c);
 B(x,5,s,w,.22,.36,c);tile(x,.022,s,w,.55,c)
}
function toast(msg){$('msg').textContent=msg;lastMsg=performance.now()}
function clearInput(){pending=0;for(let k in keys)keys[k]=false;moveX=moveY=0;$('pad').firstElementChild.style.transform='none'}
function start(){
 build();clearInput();carry=pending=ticks=slow=fast=0;lastInput='';log=[];lastHud=-100;
 run=createRun(level,(event,m)=>event==='blast'?playEffect(blast):toast(m));
 syncState();beginRace();play();
}
function syncState(){
 const r=run.snapshot();
 ({P,roofs,tasks,shards,walls,finishLine,elapsed,ticks,score,combo,cp,retries,shardCount,killCount,deathTime,shot}=r);
 if(r.finished)finish(r)
}
function tick(){
 const x=Math.round(100*clamp(moveX+Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft)),-1,1));
 const z=Math.round(100*clamp(moveY+Number(!!(keys.KeyW||keys.ArrowUp))-Number(!!(keys.KeyS||keys.ArrowDown)),-1,1));
 const angle=Math.round(Math.atan2(Math.sin(P.yaw),Math.cos(P.yaw))*10000);
 const buttons=(keys.ShiftLeft||keys.ShiftRight?1:0)|(keys.Space?2:0)|pending;
 if(ticks<18000){
  const sig=[x,z,angle,buttons].join(',');
  if(sig!==lastInput){log.push([ticks,x,z,angle,buttons]);lastInput=sig}
 }
 pending=0;run.tick(x,z,angle,buttons);syncState()
}
const thunder=$('thunder'), blast=$('blast'), hand=$('hand'), bolts=$('bolts'), skyInk=bolts.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let motion=!!+read('motion',reduced?0:1);
$('motion').checked=motion;
$('motion').onchange=e=>{motion=e.target.checked;save('motion',+motion)};
let effects=+read('effects',75), lightning=!!+read('lightning',reduced?0:1);
const introLength=3.6;
let count=0,beat=-1,skyTime=0,nextStrike=0,lightAge=10,rumbleIn=-1,flash=0,shot=null;
function volumes(){
 thunder.volume=effects/100;blast.volume=effects*.008;
 $('effects').value=effects;
}
function playEffect(clip){
 if(!effects||state!=='playing'||document.hidden)return;
 clip.currentTime=0;clip.play().catch(()=>{});
}
function stopEffects(){thunder.pause();blast.pause()}
function countUI(){
 let b=Math.max(0,Math.floor((introLength-count+.00001)/1.2));
 const banner=$('launch');
 if(count<=-.72){banner.hidden=true;return}
 banner.hidden=false;
 if(beat!==b){
  beat=b;
  $('call').textContent=['ONE','TWO','THREE',"LET’S GO!"][b];
  banner.className=b===3?'go':'';
  [...$('flights').children].forEach((el,i)=>el.className=i<=b?'lit':'');
 }
 const age=introLength-count-1.2*b;
 $('call').style.transform=reduced?'none':'scale('+(1+Math.max(0,.22-age)*.67)+')';
 banner.style.opacity=b===3?clamp((.72-age)*4,0,1):1;
}
function beginRace(){
 count=introLength;beat=-1;skyTime=0;nextStrike=1.66;lightAge=10;rumbleIn=-1;flash=0;
 $('msg').textContent='';skyInk.clearRect(0,0,bolts.width,bolts.height);bolts.style.opacity='0';
 stopEffects();music.currentTime=0;countUI()
}
function branch(ctx,x,y,x2,y2,n,width,forks){
 const pts=[[x,y]];
 function split(a,b,c,d,j){
  if(j<=0){pts.push([c,d]);return}
  let xx=(a+c)/2+(Math.random()-.5)*Math.abs(d-b)*.57,yy=(b+d)/2;
  split(a,b,xx,yy,j-1);split(xx,yy,c,d,j-1)
 }
 split(x,y,x2,y2,n);
 if(forks)for(let k=0;k<6;k++){
  const [a,b]=pts[7+k*8];let len=(y2-y)*(.12+.26*Math.random());
  branch(ctx,a,b,a+len*(k%2?1:-1),b+len,4,width*.42,false)
 }
 ctx.beginPath();for(let p of pts)ctx.lineTo(...p);
 ctx.lineJoin='round';ctx.strokeStyle='#61abff68';ctx.lineWidth=width*4;ctx.stroke();
 ctx.strokeStyle='#dffaff';ctx.lineWidth=width;ctx.stroke()
}
function strike(){
 const w=bolts.width,h=bolts.height;
 let x=w*(.31+Math.random()*.38),y=h*(.34+Math.random()*.13);
 skyInk.clearRect(0,0,w,h);
 let bloom=skyInk.createRadialGradient(x,h*.16,0,x,h*.16,h*.49);
 bloom.addColorStop(0,'#b4dbff9c');bloom.addColorStop(1,'#428aff00');
 skyInk.fillStyle=bloom;skyInk.fillRect(0,0,w,h);
 branch(skyInk,x+(Math.random()-.5)*w*.18,0,x,y,6,Math.max(1.4,w/700),true);
 lightAge=0
}
function weather(dt){
 skyTime+=dt;lightAge+=dt;
 if(rumbleIn>=0){rumbleIn-=dt;if(rumbleIn<0)playEffect(thunder)}
 if(skyTime>=nextStrike){
  if(lightning)strike();
  rumbleIn=.34+Math.random()*.45;nextStrike=skyTime+7+Math.random()*6
 }
 flash=lightning?Math.max(0,1-lightAge/.63)**2:0;
 bolts.style.opacity=flash;
}
function pulse(){if(state==='playing'&&count<=0&&!deathTime)pending|=8}
function drawHands(W,H,t,bob,project){
 const scale=Math.min(W*.335,H*.58),swing=Math.min(1,Math.hypot(P.vx,P.vs)/10);
 const pop=shot?Math.sin(Math.min(1,shot.age/.48)*Math.PI):0;
 const reach=P.slide?.63:P.ground?0:.3;
 const size=scale*(touch?.90:1),height=size*.66667;
 let emitter;
 for(let side of [-1,1]){
  const thrust=side===1?pop:0;
  const advance=reach*.16+thrust*.34;
  let x=W/2+side*(W*.5-size*(.84+advance)+Math.cos(t*9)*swing*size*.032);
  let y=H-height*(.84+advance*.76)+side*bob*H*.78+height*.022*Math.sin(t*3+side);
  if(touch)y-=height*.035;
  const angle=.035+side*P.lean*.45+.048*swing*Math.sin(t*11+side)+thrust*.20;
  ink.save();ink.translate(x,y);ink.scale(side,1);ink.rotate(angle);
  if(hand.complete&&hand.naturalWidth)ink.drawImage(hand,0,0,size,height);
  const ex=.428*size,ey=.40*height;
  if(side===1)emitter=[x+ex*Math.cos(angle)-ey*Math.sin(angle),y+ex*Math.sin(angle)+ey*Math.cos(angle)];
  if(flash>0||thrust>0){
   ink.globalAlpha=.18*flash+.62*thrust;
   ink.fillStyle='#5efaff';ink.shadowBlur=22;ink.shadowColor='#16eaff';
   ink.beginPath();ink.arc(ex,ey,.044*size,0,Math.PI*2);ink.fill()
  }
  ink.restore()
 }
 if(!shot)return;
 const q=project(shot.x,shot.y,shot.s)||[W/2,H/2];
 const age=shot.age,k=Math.min(1,age/.14),r=Math.min(W,H)*(.025+age*.35);
 const x=emitter[0]+(q[0]-emitter[0])*k,y=emitter[1]+(q[1]-emitter[1])*k;
 ink.save();ink.globalAlpha=clamp(1-age/.5,0,1);
 ink.shadowBlur=12;ink.shadowColor='#43dfff';ink.strokeStyle='#71f9ff';
 if(age<.24){
  ink.beginPath();ink.moveTo(...emitter);ink.lineTo(x,y);ink.lineWidth=7;ink.stroke();
  ink.strokeStyle='#f0ffff';ink.lineWidth=2;ink.stroke()
 }
 for(let i of [1,.73]){ink.beginPath();ink.ellipse(x,y,r*i,r*i*.8,.2,0,Math.PI*2);ink.lineWidth=i===1?3:1;ink.stroke()}
 if(shot.hit)for(let j=0;j<16;j++){
  const a=j*2.4,d=r*(1+Math.sin(23*j)*.34);
  ink.beginPath();ink.moveTo(x+d*Math.cos(a),y+d*Math.sin(a));ink.lineTo(x+d*1.28*Math.cos(a),y+d*1.28*Math.sin(a));ink.stroke()
 }
 ink.restore()
}

function obstacleX(t){return run.obstacleX(t)}
const touch=matchMedia('(pointer:coarse)').matches;
function message(){
 if(count>0)return touch?'Push the pad up to run':'Hold W to run';
 if(deathTime)return 'Respawning…';
 let r=roofs.find(o=>P.s>=o.a&&P.s<o.b);
 if(P.s<.6&&P.ground)return touch?'Push the pad up to run':'W to run • follow the cyan route';
 const jump=touch?'Jump':'Space',slide=touch?'Slide':'Shift',hit=touch?'Pulse':'Click / F';
 if(P.wall)return 'Wall run • keep holding '+jump;
 if(r&&r!==roofs.at(-1)&&r.b-P.s<8.4&&!tasks.some(q=>q.i===r.i&&!q.done&&q.s>P.s-.55)){
  let next=roofs[r.i+1],long=next.a-r.b>8,dir=Math.abs(next.x-P.x)<next.w/2-.7?'':(next.x>P.x?' right':' left');
  if(long)return 'Center lane • hold '+jump+' at edge';
  if(!P.ground)return '';
  return r.b-P.s<3.35?jump+' • jump'+dir+' now':'Gap ahead'+(dir?' • aim'+dir:'');
 }
 const o=tasks.find(t=>!t.done&&t.s>P.s-.48&&t.s-P.s<9);
 if(o){
  let cue=o.s-P.s<4.4?' now':'';
  if(o.disabled>elapsed)return 'Laser offline • pass now';
  if(!P.cool&&['sweep','drone'].includes(o.type))return hit+' • '+(o.type==='sweep'?'Disable laser':'Blast drone');
  return {jump:jump+' • jump'+cue,slide:slide+' • slide'+cue,drone:'Dodge the drone',sweep:jump+' • jump'+cue+' or sidestep'}[o.type];
 }
 
 if(P.s>finishLine-7)return 'Cross the white gate';
 return ''
}
const hudCache={};
function label(id,value){if(hudCache[id]!==value){$(id).textContent=value;hudCache[id]=value}}
function hud(){
 $('fill').style.transform='scaleX('+(1-P.cool/chargeTime)+')';
 label('capacitor',P.cool?'Pulse  '+P.cool.toFixed(1)+'s':'Pulse ready');
 countUI();
 label('clock',fmt(elapsed));label('course',levels[level].name);label('score',score.toLocaleString());label('combo','×'+Number(combo.toFixed(2))+'  /  '+shardCount+' ◆');
 label('speed',Math.round(3.6*Math.hypot(P.vx,P.vs)));$('progress').style.transform='scaleX('+clamp(P.s/finishLine,0,1)+')';label('meters',Math.max(0,Math.ceil(finishLine-P.s))+' m left');
 label('cp','CP '+(1+cp/3)+' / '+roofs.filter(r=>r.check).length);label('hint',message());
}
function resize(){
 let width=Math.min(innerWidth*quality,software?(quality<1?760:1024):quality<1?1280:quality===1?1600:2048);
 if(innerHeight>innerWidth)width=Math.min(width,1280*innerWidth/innerHeight);
 width*=scaleFactor;canvas.width=Math.ceil(width);canvas.height=Math.round(width*innerHeight/innerWidth);
 fx.width=software?canvas.width:Math.min(innerWidth,quality<1?Math.round(1440*scaleFactor):1920);
 fx.height=Math.round(fx.width*innerHeight/innerWidth);gl.viewport(0,0,canvas.width,canvas.height);bolts.width=canvas.width;bolts.height=canvas.height;
}
function D(x,y,s,w,h,d,c){box(dyn,x,y,-s,w,h,d,c)}
function render(t){
 const speed=Math.hypot(P.vx,P.vs),rush=motion?clamp((speed-6)/6,0,1):0;
 camFov=76+6*rush;
 const kick=motion&&shot?Math.max(0,1-shot.age*7):0;
 const bob=motion?Math.sin(t*12)*.029*rush*(P.ground?1:0)-.155*P.impact+.042*kick*Math.sin(t*72):0;
 const roll=motion?P.lean+.012*Math.sin(65*t)*P.impact:0;
 const e=[P.x,P.y+P.eye+bob,-P.s],f=[Math.sin(P.yaw)*Math.cos(P.pitch),Math.sin(P.pitch),-Math.cos(P.yaw)*Math.cos(P.pitch)];
 const view=lookAt(e,f,roll),mat=mult(perspective(camFov*Math.PI/180,canvas.width/canvas.height,.08,180),view);
 $('sky').style.transform='translate('+(-6*Math.sin(P.yaw))+'%,'+(P.pitch*7)+'%) scale(1.19) rotate('+(-roll*20)+'deg)';
 dyn=[];softDynamic=[];
 for(let o of tasks){
  if(Math.abs(P.s-o.s)>65)continue;
  const x=obstacleX(o),y=1.18+.1*Math.sin(t*5),s=o.s;
  if(o.type==='drone'&&!o.done){
   D(x,y,s,1.22,.54,.8,C.dark);D(x,y+.28,s,.84,.14,.73,C.metal);D(x,y,s-.42,.85,.14,.08,C.red);
   for(let j of [-1,1]){
    D(x+j*.78,y+.03,s,.52,.18,.56,C.wall);D(x+j*.97,y+.2,s,.39,.38,.56,C.metal);
    D(x+j*.97,y+.43,s,.84,.07,.84,C.red);D(x+j*.97,y+.51,s,.7,.06,.7,C.dark);D(x+j*.97,y-.08,s,.16,.18,.2,C.light)
   }
  }
  if(o.type==='sweep'&&!(o.disabled>elapsed)){D(x,.58,s,o.w*.46,.14,.26,C.red);for(let a of [-1,1])D(x+a*o.w*.23,.4,s,.14,.86,.28,C.red)}
 }
 for(let q of shards)if(!q.got&&Math.abs(P.s-q.s)<55){
  let y=1.23+.16*Math.sin(t*3);for(let i=-2;i<=2;i++)D(q.x,y+i*.14,q.s,(3-Math.abs(i))*.18,.15,.22,i===0?C.white:C.light)
 }
 if(software)softwareRender(e,f,roll,true);
 else{
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(vp,false,new Float32Array(mat));gl.uniform3fv(eyeU,e);
  bind(staticBuffer);let first=-1;
  const far=quality<1?100:155;
  for(let j=0;j<=chunks.length;j++){
   const part=chunks[j],ds=part?part.s-P.s:0;
   if(part&&Math.abs(ds)<far+part.range&&-f[2]*ds>-part.range-24){
    if(first<0)first=part.offset;
   }else if(first>=0){gl.drawArrays(gl.TRIANGLES,first,(part?part.offset:staticCount)-first);first=-1}
  }
 gl.bindBuffer(gl.ARRAY_BUFFER,dynamicBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(dyn),gl.DYNAMIC_DRAW);bind(dynamicBuffer);gl.drawArrays(gl.TRIANGLES,0,dyn.length/6);
 }
 const W=fx.width,H=fx.height;ink.clearRect(0,0,W,H);
 function project(x,y,s){
  let z=-s,d=mat[3]*x+mat[7]*y+mat[11]*z+mat[15];if(d<1)return null;
  return [(1+(mat[0]*x+mat[4]*y+mat[8]*z+mat[12])/d)*W/2,(1-(mat[1]*x+mat[5]*y+mat[9]*z+mat[13])/d)*H/2,d]
 }
 for(let o of signs){
  let p=project(o.x,o.y,o.s);if(!p||p[2]>53||o.s<P.s)continue;
  const size=H*1.88/p[2];if(size>H*.25)continue;
  ink.save();ink.translate(p[0],p[1]);ink.rotate(-roll);
  ink.textAlign='center';ink.textBaseline='middle';ink.font='900 '+size+'px Arial';ink.fillStyle='#e1ffff';
  ink.shadowColor='#24ddff';ink.shadowBlur=software?0:Math.min(size*.35,13);ink.globalAlpha=clamp((55-p[2])/15,.2,1);
  ink.fillText('A N I S',0,0);ink.fillText('A N I S',0,0);ink.restore()
 }
 if(rain){
  ink.strokeStyle='rgba(159,213,255,.24)';ink.lineWidth=.85;ink.beginPath();
  for(let j=0;j<(quality<1?56:132);j++){let y=(j*313.8+t*H*(.88+j%9*.08))%(H+30)-20,x=((j*973.1-y*.12-P.yaw*300)%(W+30)+W+30)%(W+30);ink.moveTo(x,y);ink.lineTo(x-1.5,y+6+j%10)}
  ink.stroke()
 }
 if(flash>0){ink.fillStyle='rgba(151,210,255,'+flash*.18+')';ink.fillRect(0,0,W,H)}
 if(rush>.1){
  ink.save();ink.lineWidth=1.15;ink.strokeStyle='rgba(147,234,255,'+(.26*rush)+')';ink.beginPath();
  for(let j=0;j<24;j++){
   const a=j*2.4,phase=(t*(2+j%4*.2)+j*.37)%1,d=.38+phase*.31;
   const x=Math.cos(a)*W,y=Math.sin(a)*H;
   ink.moveTo(.5*W+d*x,.5*H+d*y);ink.lineTo(.5*W+(d+.075*rush)*x,.5*H+(d+.075*rush)*y)
  }
  ink.stroke();ink.restore()
 }
 drawHands(W,H,t,bob,project);
 if(deathTime){ink.fillStyle='rgba(181,15,59,'+deathTime*.49+')';ink.fillRect(0,0,W,H)}
}
function musicUI(){
 music.volume=volume/100;$('music').querySelector('use').setAttribute('href',volume?'#speaker':'#silent');
 $('music').querySelector('span').textContent=volume?'Music on':'Music off';
 $('volume').value=volume;save('volume',volume)
}
function syncMusic(){
 musicUI();
 if(!music.getAttribute('src'))return;
 if(!volume||document.hidden||state==='pause'||state==='finish'){music.pause();return}
 music.play().catch(()=>{if(state==='playing'&&volume&&music.paused)toast('Audio blocked • check browser')})
}
function screen(s){
 state=s;$('menu').hidden=s!=='menu'&&s!=='settings';$('world').hidden=!$('menu').hidden;
 $('hud').hidden=s!=='playing';$('overlay').hidden=s==='playing'||s==='menu';
 if(s!=='playing'){stopEffects();clearInput();if(document.pointerLockElement===canvas)document.exitPointerLock?.()}
 if(s==='pause'||s==='settings'||s==='finish'){
  let done=s==='finish',settings=s==='settings';
  $('results').hidden=!done;$('options').hidden=done;$('restart').hidden=settings;$('exit').hidden=settings;
  $('sub').textContent='Level 0'+(level+1)+' / '+levels[level].name;
  $('heading').textContent=done?'Level complete':settings?'Settings':'Paused';
  $('accept').textContent=done?(level===2?'Play again':'Next level'):settings?'Done':'Resume';
  $('stats').textContent=settings?'':done?fmt(elapsed)+'  •  '+score.toLocaleString()+' points  •  '+retries+' retries. '+shardCount+'/'+shards.length+' shards collected. '+killCount+' drones disabled. '+(elapsed<=levels[level].par?'Target time beaten!':'Target time '+levels[level].par+'s.'):'Time '+fmt(elapsed)+'  •  '+score+' points';
 }
}
function lock(){
 if(touch||!canvas.requestPointerLock)return;
 try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
}
function play(){screen('playing');last=fpsTime=performance.now();frames=0;$('fps').textContent='';lock();syncMusic();hud()}
function finish(r){screen('finish');music.pause();complete(r)}
function pause(){if(state==='playing'){screen('pause');music.pause()}}
function menu(){select(level);screen('menu');music.pause()}
$('prev').onclick=()=>select(level-1);$('next').onclick=()=>select(level+1);
$('start').onclick=start;$('settings').onclick=()=>screen('settings');$('pauseBtn').onclick=pause;
$('restart').onclick=start;$('exit').onclick=menu;
$('accept').onclick=()=>{if(state==='finish'){select(level+1);start()}else if(state==='settings')screen('menu');else play()};
$('music').onclick=()=>{if(!music.getAttribute('src'))return;volume=volume?0:42;syncMusic()};
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('full').hidden=true}};
if(!document.fullscreenEnabled)$('full').hidden=true;
$('quality').onchange=e=>{scaleFactor=1;quality=+e.target.value;save('quality',quality);resize()};
$('rain').onchange=e=>{rain=e.target.checked;save('rain',+rain)};
$('volume').oninput=e=>{volume=+e.target.value;syncMusic()};
$('sensitivity').oninput=e=>{lookSpeed=+e.target.value;save('sens',lookSpeed)};
function down(k){
 if(!keys[k]&&k==='Space'&&count<=0)pending|=4;
 if(!keys[k]&&k==='KeyF')pulse();keys[k]=true
}
window.addEventListener('keydown',e=>{
 if($('board').open)return; if(e.code==='Escape'){if(state==='settings')screen('menu');else pause();return}
 if(state!=='playing')return;
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
 if(e.repeat)return;
 if(e.code==='KeyR')return start();
 if(e.code==='KeyM'){volume=volume?0:42;syncMusic();return}
 if(e.code==='KeyP')return pause();
 down(e.code)
});
window.addEventListener('keyup',e=>keys[e.code]=false);
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();music.pause()}});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&state==='playing')pause()});
function look(dx,dy){P.yaw+=dx*.0024*lookSpeed;P.pitch=clamp(P.pitch-dy*.0024*lookSpeed,-1.15,1.12)}
document.addEventListener('mousemove',e=>{if(state==='playing'&&document.pointerLockElement===canvas)look(e.movementX,e.movementY)});
let drag=null;
canvas.onpointerdown=e=>{
 if(state!=='playing')return;
 if(e.pointerType==='mouse'){if(e.button===0)pulse();if(document.pointerLockElement===canvas)return;lock()}
 drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)
};
canvas.onpointermove=e=>{if(drag?.id===e.pointerId&&document.pointerLockElement!==canvas){look(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY}};
canvas.onlostpointercapture=()=>drag=null;
const pad=$('pad');let padId=null;
function stick(e){let r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width*.5,y=e.clientY-r.top-r.height*.5,d=Math.max(33,Math.hypot(x,y));moveX=x/d;moveY=-y/d;pad.firstElementChild.style.transform='translate('+moveX*33+'px,'+(-moveY*33)+'px)'}
pad.onpointerdown=e=>{padId=e.pointerId;pad.setPointerCapture(padId);stick(e)};
pad.onpointermove=e=>{if(padId===e.pointerId)stick(e)};
pad.onlostpointercapture=()=>{moveX=moveY=0;padId=null;pad.firstElementChild.style.transform='none'};
for(let b of document.querySelectorAll('[data-k]')){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);down(b.dataset.k)};
 b.onlostpointercapture=()=>keys[b.dataset.k]=false;
}
function frame(now){
 if(state==='playing'){
  let delta=Math.max(0,(now-last)/1000);
  weather(delta);
  if(count>0){
   count-=delta;
   if(count<=0){delta=-count;count=0}
   else delta=0
  }else count=Math.max(-1,count-delta);
  carry+=Math.min(.18,delta);
  while(carry>=.009999999&&state==='playing'){carry-=.01;tick()}
  if(state!=='playing'){last=now;requestAnimationFrame(frame);return}
  if(now-lastMsg>1150)$('msg').textContent='';
  if(now-fpsTime>1000){
   const rate=frames*1000/(now-fpsTime);
   slow=rate<39?slow+1:0;fast=rate>54?fast+1:0;
   if(quality<1&&((slow>=2&&scaleFactor>.66)||(fast>=6&&scaleFactor<1))){
    scaleFactor=clamp(scaleFactor+(slow>=2?-.17:.17),.66,1);
    slow=fast=0;resize();
   }
   $('fps').textContent=Math.round(frames*1000/(now-fpsTime))+' FPS'+(software?' • Canvas':'');fpsTime=now;frames=0}
  frames++;
  if(now-lastHud>40||count>-.76){hud();lastHud=now}
  render(skyTime)
 }
 last=now;requestAnimationFrame(frame)
}
const exact=seconds=>{
 const t=Math.round(seconds*100);
 return String(Math.floor(t/6000)).padStart(2,'0')+':'+(t%6000/100).toFixed(2).padStart(5,'0')
};
const rewards=[
 ['First flight','Finish the course.',r=>r.finished],
 ['Untouchable','Finish without a retry.',r=>!r.retries],
 ['Against the clock','Beat the target time.',r=>r.elapsed<=levels[level].par],
 ['Full circuit','Collect every cyan shard in one run.',r=>r.shardCount===shards.length],
 ['Air control','Land a wall run and finish.',r=>r.wallRide]
];
const board=$('board');
let tab=0,selected=0,revision=0,submission=null;
function stat(key,n){return +read(key+n,0)}
function medals(n){return stat('awards',n)|(stat('time',n)?1:0)}
const token=read('runner',null)||Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
save('runner',token);
let tag=read('tag','');
const alias=id=>'Runner '+id.slice(0,6);
function complete(r){
 const best=stat('time',level),old=medals(level),news=[];
 let won=old;
 if(!best||elapsed<best){save('time'+level,elapsed);news.push(best?'New best • '+exact(best-elapsed)+' faster':'First finish')}
 if(score>stat('high',level))save('high'+level,score);
 rewards.forEach(([name,,check],i)=>{
  if(!(old&(1<<i))&&check(r)){won|=1<<i;if(i)news.push(name)}
 });
 save('awards'+level,won);
 $('stats').textContent=exact(elapsed)+'  •  '+score.toLocaleString()+' points  •  '+retries+' '+(retries===1?'retry':'retries')+'  •  '+shardCount+'/'+shards.length+' shards';
 $('medals').textContent=news.join('  /  ')||'Best time  '+exact(stat('time',level));
 submission={course:level,frames:log,total:ticks,key:token};
 $('post').hidden=ticks>18000;$('post').disabled=false;
 $('notice').textContent=ticks>18000?'Runs over 3 minutes count toward personal records only.':'Posting shares your time and points under a generated runner name. Controls are checked and discarded.';
}
$('post').onclick=async()=>{
 const runData=submission;
 $('post').disabled=true;$('notice').textContent='Verifying run…';
 try{
  const res=await fetch('/api/runs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(runData),signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error(res.status);
  const data=await res.json();tag=data.runner;save('tag',tag);
  if(submission!==runData)return;
  $('notice').textContent=(data.updated?'Posted as '+alias(tag):'Your faster or equal result is already on file')+'.';
  $('post').hidden=true
 }catch(err){
  if(submission!==runData)return;
  $('notice').textContent=err.message==='422'?'Run could not be verified. Your personal record is safe.':'Could not post this time. Try again.';
  $('post').disabled=false
 }
};
function element(t,v){const item=document.createElement(t);item.textContent=v;return item}
function openBoard(achievements=false){
 selected=level;tab=+achievements;
 board.showModal();showCourse()
}
$('records').onclick=()=>openBoard();$('ranking').onclick=()=>openBoard();
$('closeBoard').onclick=()=>board.close();
$('topTimes').onclick=()=>{tab=0;showCourse()};
$('trophies').onclick=()=>{tab=1;showCourse()};
levels.forEach((l,i)=>{
 const b=element('button',l.name);b.onclick=()=>{selected=i;showCourse()};$('courses').append(b)
});
async function showCourse(){
 const rev=++revision,n=selected,list=$('entries'),l=levels[n],best=stat('time',n);
 Array.from($('courses').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
 $('topTimes').setAttribute('aria-pressed',String(!tab));$('trophies').setAttribute('aria-pressed',String(!!tab));
 $('myStats').replaceChildren();
 for(const [k,v] of [['Best time',best?exact(best):'—'],['High score',stat('high',n).toLocaleString()],['Target',exact(l.par)]]){
  const group=element('div',k);group.append(element('b',v));$('myStats').append(group)
 }
 list.replaceChildren();
 if(tab){
  let hits=0;
  rewards.forEach(([name,desc],i)=>{
   const ok=!!(medals(n)&(1<<i));if(ok)hits++;
   let row=element('div','');row.className='entry'+(ok?'':' lock');
   const caption=element('span',name);
   caption.append(element('small',desc));row.append(element('b',ok?'◆':'◇'),caption,element('i',ok?'Earned':'Locked'));list.append(row)
  });
  $('legend').textContent=hits+' of '+rewards.length+' earned on this device.';return
 }
 $('legend').textContent='Fastest verified times first. Points break ties. Personal records are saved on this device.';
 list.append(element('p','Loading times…'));
 try{
  const res=await fetch('/api/runs?course='+n,{cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error();
  const {results}=await res.json();
  if(rev!==revision)return;
  list.replaceChildren();
  if(!results.length)list.append(element('p','No times posted yet. Finish '+l.name+' and post your time to take first place.'));
  results.forEach(({runner,ticks,points},i)=>{
   let row=element('div','');const mine=runner===tag;row.className='entry'+(mine?' mine':'');
   row.append(element('b',String(i+1).padStart(2,'0')),element('span',alias(runner)+(mine?' • You':'')),element('i',points.toLocaleString()+' pts'),element('strong',exact(ticks/100)));
   list.append(row)
  })
 }catch{
  if(rev!==revision)return;
  const retry=element('button','Retry');retry.onclick=showCourse;
  list.replaceChildren(element('p','Leaderboard unavailable. You can still play.'),retry)
 }
}

if(software)$('world').className='fallback';
window.addEventListener('resize',resize);quality=+read('quality',.7);$('quality').value=quality;volume=+read('volume',42);musicUI();
rain=!!+read('rain',1);$('rain').checked=rain;lookSpeed=+read('sens',1);$('sensitivity').value=lookSpeed;
$('effects').oninput=e=>{effects=+e.target.value;save('effects',effects);volumes()};
$('lightning').checked=lightning;
$('lightning').onchange=e=>{lightning=e.target.checked;save('lightning',+lightning);bolts.style.opacity='0';flash=0;lightAge=10};
volumes();resize();select(0);screen('menu');requestAnimationFrame(frame);

// The public repository does not redistribute the supplied soundtrack.
fetch('cyberpunk.mp3',{method:'HEAD'}).then(r=>{
 if(r.ok&&r.headers.get('Content-Type')?.startsWith('audio/'))music.src='cyberpunk.mp3';
 else {volume=0;musicUI();$('music').disabled=true;$('music').title='Optional soundtrack not installed';}
}).catch(()=>{volume=0;musicUI();$('music').disabled=true;});
