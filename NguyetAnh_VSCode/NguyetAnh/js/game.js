(()=>{
const cv=document.getElementById('c'),g=cv.getContext('2d');
const $=id=>document.getElementById(id);
const ARENA=520;
const P=(...a)=>a,K=(...k)=>k,CROUCH=[80,-25,12,-90];
// ───── Âm thanh tổng hợp
let ac=null,soundOn=false;
function tone(f,d,type,vol,end){if(!soundOn||!ac)return;const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime;o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end||f*.5,t+d);v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(v).connect(ac.destination);o.start(t);o.stop(t+d)}
function noise(d,f,vol){if(!soundOn||!ac)return;const n=Math.floor(ac.sampleRate*d),b=ac.createBuffer(1,n,ac.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),v=ac.createGain();s.buffer=b;fl.type='bandpass';fl.frequency.value=f;v.gain.value=vol;s.connect(fl).connect(v).connect(ac.destination);s.start()}
const sfx={swing:()=>noise(.14,2600,.35),hit:()=>{noise(.12,700,.8);tone(150,.14,'square',.12,50)},clash:()=>{tone(1900,.22,'triangle',.18,1200);noise(.08,5000,.4)},cut:()=>{noise(.2,4200,.5);tone(900,.18,'sawtooth',.05,200)}};

// ───── Trạng thái chung
let me,foe,sparks=[],lines=[],fields=[],ghosts=[],bolts=[],fx=[],shots=[],timers=[],stop=0,shake=0,frame=0,demo=true,script=null,label='',labelT=0,combo=0,comboT=0,dark=0,overT=0,wid='moon';

function Fighter(x,name,isFoe){const w=WEAPONS[isFoe?'moon':wid];return{base:w,formT:0,pet:0,petCd:0,x,y:0,vy:0,face:isFoe?-1:1,name,foe:isFoe,w,max:isFoe?200:130,hp:isFoe?200:130,state:'idle',t:0,dur:0,m:null,mk:'',hit:false,queue:null,push:0,launched:false,juggles:0,block:false,blockT:0,inv:false,focus:0,blinkCd:0,cds:w.skills.map(()=>0),tok:0,dash:null,burn:0,iceCd:0,pull:null,noWeapon:false,pose:w.stance.slice(),rot:0,trail:[],prev:null,flash:0,cloth:[]}}
function reset(){me=Fighter(-130,demo?'Nguyệt Khách':'Bạn',false);foe=Fighter(130,demo?'Hình Nhân':'Hắc Y Nhân',true);sparks=[];lines=[];fields=[];ghosts=[];bolts=[];fx=[];shots=[];timers=[];dark=0;overT=0;combo=0;stop=0}
const other=f=>f===me?foe:me;
const set=(f,s,d)=>{f.state=s;f.t=0;f.dur=d||0};
const canAct=f=>f.state==='idle'||f.state==='walk'||f.state==='block';
const skillReady=f=>canAct(f)||(f.state==='atk'&&f.hit);
const clampX=x=>Math.max(-ARENA,Math.min(ARENA,x));
// hẹn giờ cho chiêu thức; bị hủy nếu người ra chiêu trúng đòn
function after(f,n,fn){timers.push({f,n,fn,tok:f.tok})}
function say(s,t){label=s;labelT=t||70}

function start(f,k){const m=f.w.moves[k];f.m=m;f.mk=k;f.hit=false;f.queue=null;f.prev=null;set(f,'atk',m.dur);if(m.dive&&f.y>0)f.vy=-m.dive;if(f===me&&m.n)say(m.n);
  if(m.shoot){f.hit=false;after(f,Math.round(m.dur*.45),()=>SHOTS[m.shoot](f))}sfx.swing()}
function attack(f,heavy,down,fwd){
  if(f.state==='dead'||f.state==='win')return;
  const air=f.state==='jump'||f.y>3;
  const w=air?(heavy?'dive':'a1'):heavy?(down?'launcher':fwd?'stinger':'heavy'):(down?'low':'s1');
  if(f.state==='atk'){f.queue=(!heavy&&!down&&f.m.next)?f.m.next:w;return}
  if(canAct(f)||f.state==='jump')start(f,w);
}
function jump(f){const cancel=f.state==='atk'&&f.m.launch&&f.hit;if(!canAct(f)&&!cancel)return;f.vy=11;set(f,'jump')}
function ghost(f){ghosts.push({j:joints(f),col:f.w.accent,life:18})}
function teleport(f,x){ghost(f);f.x=clampX(x);f.face=other(f).x>=f.x?1:-1;if(f.state==='atk'&&f.y<=0)set(f,'idle');f.prev=null;f.trail=[];burst(f.x,f.y+85,f.w.accent,12);sfx.cut()}
function blink(f){const o=other(f);if(f.blinkCd>0||!(skillReady(f)||f.state==='jump'))return;f.blinkCd=80;const s=o.x>=f.x?1:-1;let x=o.x+s*95;if(Math.abs(x)>ARENA)x=o.x-s*95;teleport(f,x);if(f===me)say('Thuấn bộ',50)}
function useSkill(f,i){
  const s=f.w.skills[i];if(!s||!skillReady(f)||f.cds[i]>0)return false;
  if(s.ult&&f.focus<100)return false;
  if(s.ult)f.focus=0;f.cds[i]=s.cd||0;
  const o=other(f);f.face=o.x>=f.x?1:-1;
  start(f,s.anim);say(s.name,s.ult?130:80);s.run(f,o);return true;
}

const petPos=f=>[f.x-f.face*58,f.y+150+Math.sin(frame*.08)*7];
function petStrike(a,v){const[x,y]=petPos(a),dx=v.x-x,dy=v.y+70-y,l=Math.hypot(dx,dy)||1;
  shots.push({o:a,type:'gale',x,y,vx:dx/l*15,vy:dy/l*15,r:16,life:40,age:0,done:false,dir:Math.sign(dx)||a.face,spec:{dmg:3.5,stun:24,assist:true,noFocus:true}});
  addFx({type:'ring',x,y,r:34,life:12,col:'#c8ff6a'})}
function slashLine(x,y,len,w,life,col){lines.push({x,y,a:Math.random()*Math.PI,len,w,life,max:life,col})}
function burst(x,y,col,n){for(let i=0;i<n;i++){const a=Math.random()*6.283,s=2+Math.random()*8;sparks.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:10+Math.random()*14,col})}}
function bolt(x1,y1,x2,y2,life,w){const p=[[x1,y1]],n=9,dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy)||1;for(let i=1;i<n;i++){const j=(Math.random()-.5)*Math.min(60,l*.16);p.push([x1+dx*i/n-dy/l*j,y1+dy*i/n+dx/l*j])}p.push([x2,y2]);bolts.push({p,life:life||14,max:life||14,w:w||5})}
function addFx(o){o.max=o.life;fx.push(o)}
function spawnField(a,v,ticks,dmg,delay,down){const x=v.x,y=v.y+(v.state==='down'&&v.y<=0?25:80);fields.push({a,v,x,y,ticks,dmg,wait:delay,down});slashLine(x,y,150,1.5,delay+6)}
function stagger(f,d){if(f.state==='dead')return;f.queue=null;f.tok++;f.dash=null;f.inv=false;f.noWeapon=false;set(f,'hit',d)}
function canBeHit(f){if(f.inv||f.state==='getup'||f.state==='dead'||f.state==='win')return false;if(f.state==='down')return f.launched&&f.y>14&&f.juggles<7;return true}
// đánh nạn nhân nếu đứng trong tầm quanh x
function area(a,x,range,spec,yMax){const v=other(a);if(canBeHit(v)&&Math.abs(v.x-x)<=range&&v.y<(yMax||260))return takeHit(v,a,spec,v.x,v.y+80);return false}

function takeHit(v,a,m,px,py){
  const shield=v.w.shield,guard=v.state==='block'&&(!m.low||shield)&&Math.sign((m.from??a.x)-v.x||v.face)===v.face;
  if(guard&&!v.foe&&v.blockT<=12){burst(px,py,'#fff3c4',30);if(Math.abs(a.x-v.x)<190)stagger(a,50);stop=10;shake=9;sfx.clash();say('Phản đòn!',60);return false}
  if(guard&&!m.gb){if(!shield)v.hp=Math.max(1,v.hp-m.dmg*.15);v.push=(m.kb||0)*(shield?1.5:3)+5;burst(px,py,'#ffe59a',14);stop=3;shake=3;sfx.clash();return false}
  let dmg=m.dmg*(1+.3*a.focus/100);
  const shatter=v.state==='frozen';
  if(shatter){dmg*=1.25;burst(px,py,'#bfefff',22)}
  v.hp=Math.max(0,v.hp-dmg);v.push=(m.kb||0)*4;v.flash=6;
  burst(px,py,m.burn?'#ff9a2e':m.freeze?'#9fe8ff':'#ff3d52',14);stop=m.dmg>=12?7:3;shake=Math.max(shake,m.dmg>=12?9:4);sfx.hit();
  a.focus=Math.min(100,a.focus+(m.noFocus?0:8));v.focus=Math.max(0,v.focus-14);
  if(a===me){combo++;comboT=110}else combo=0;
  if(a.pet>0&&a.petCd<=0&&!m.assist){a.petCd=40;petStrike(a,v)}
  v.queue=null;v.tok++;v.dash=null;v.inv=false;v.noWeapon=false;v.pull=null;
  if(m.burn)v.burn=m.burn;
  if(v.hp<=0){v.launched=true;v.vy=6;set(v,'dead');overT=180}
  else if(m.freeze&&(v.iceCd<=0||m.hardIce)){v.iceCd=m.freeze+150;v.push=0;set(v,'frozen',m.freeze);burst(px,py,'#dff8ff',18)}
  else if(m.launch||v.y>3){v.launched=true;v.juggles++;v.push=m.launch?0:6;v.vy=m.launch?m.launch:m.dive?-10:3.4;set(v,'down',60)}
  else if(m.down){v.vy=0;set(v,'down',55)}
  else set(v,'hit',m.stun||32);
  return true;
}

// ───── Khung xương
const D=a=>{const r=a*Math.PI/180;return[Math.sin(r),Math.cos(r)]};
function joints(f){
  const p=f.pose,w=f.w,at=(o,a,l)=>{const d=D(a);return[o[0]+d[0]*l,o[1]+d[1]*l]};
  const hip=[0,0],tr=p[0]*Math.PI/180;
  const neck=[Math.sin(tr)*52,-Math.cos(tr)*52],chest=[neck[0]*.7,neck[1]*.7],head=[neck[0]+Math.sin(tr)*16,neck[1]-Math.cos(tr)*16],sh=[neck[0]*.9,neck[1]*.9];
  const e1=at(sh,p[1],28),h1=at(e1,p[2],28),e2=at(sh,p[3],28),h2=at(e2,p[4],28),k1=at(hip,p[5],40),f1=at(k1,p[6],40),k2=at(hip,p[7],40),f2=at(k2,p[8],40),t1=at(f1,p[6]+82,12),t2=at(f2,p[8]+82,12);
  const guard=at(h1,p[9],9),tip=at(h1,p[9],w.len),pommel=at(h1,p[9],-w.back);
  const J={hip,neck,chest,head,sh,e1,h1,e2,h2,k1,f1,k2,f2,t1,t2,guard,tip,pommel};
  if(f.rot){const r=f.rot*Math.PI/180,c=Math.cos(r),s=Math.sin(r),cy=-18;for(const k in J){const[x,y]=J[k],yy=y-cy;J[k]=[x*c-yy*s,x*s+yy*c+cy]}}
  let low=-1e9;for(const k of['hip','f1','f2','k1','k2','head','h2','neck']){const v=J[k][1]+(k==='head'?12:k==='neck'?8:4);if(v>low)low=v}
  for(const k in J){const[x,y]=J[k];J[k]=[f.x+f.face*x,f.y+(low-y)]}
  return J;
}
const lerp=(a,b,k)=>a+(b-a)*k;
function sample(m,u){
  const ks=[[0,m.base],...m.keys,[1,m.base]];
  for(let i=1;i<ks.length;i++)if(u<=ks[i][0]){const[u0,a]=ks[i-1],[u1,b]=ks[i];let k=(u-u0)/(u1-u0||1);k=k*k*(3-2*k);return a.map((v,j)=>lerp(v,b[j],k))}
  return m.base;
}
function animate(f){
  if(f.state==='frozen')return;
  const w=f.w,S=w.stance;let t=S,k=.3,rot=0;const br=Math.sin(frame*.07+(f.foe?2:0));
  if(f.state==='idle'){t=S.slice();t[0]+=br*1.5;t[1]+=br*3;t[9]+=br*3}
  else if(f.state==='walk'){const s=Math.sin(f.t*.22),c=Math.cos(f.t*.22),a=6+30*s,b=6-30*s;t=[14,S[1],S[2],S[3],S[4],a,a-10-34*Math.max(0,c),b,b-10-34*Math.max(0,-c),S[9]]}
  else if(f.state==='jump')t=w.air;
  else if(f.state==='block'){t=w.guard;k=.55}
  else if(f.state==='atk'){t=sample(f.m,Math.min(1,f.t/f.dur));if(f.m.spin){t=t.slice();t[9]=f.t*f.m.spin}k=.75}
  else if(f.state==='hit'){t=P(-24,10,40,-45,-10,20,-4,-30,-48,45);k=.45}
  else if(f.state==='down'||f.state==='dead'){t=P(-6,150,165,-150,-165,22,6,-6,-14,150);rot=f.y>3?-55:-90;k=.22}
  else if(f.state==='getup'){t=P(36,30,50,10,30,...CROUCH,70);k=.18}
  else if(f.state==='win'){t=P(-4,20,30,-20,10,16,-2,-16,-6,12);k=.08}
  while(f.pose[9]-t[9]>180)f.pose[9]-=360;while(t[9]-f.pose[9]>180)f.pose[9]+=360;
  for(let i=0;i<10;i++)f.pose[i]=lerp(f.pose[i],t[i],k);
  f.rot=lerp(f.rot,rot,k);
}

// ───── Cập nhật một khung
function update(f){
  const o=other(f);f.t++;
  if(f.blinkCd>0)f.blinkCd--;f.cds=f.cds.map(c=>c>0?c-1:0);if(f.flash>0)f.flash--;if(f.iceCd>0)f.iceCd--;
  if(f.pet>0)f.pet--;if(f.petCd>0)f.petCd--;
  if(f.formT>0){if(f.formT>1)f.formT--;else if(canAct(f)){f.w=f.base;f.formT=0;f.trail=[];f.prev=null;burst(f.x,f.y+85,f.w.accent,18)}}
  if(f.burn>0&&f.state!=='dead'){f.burn--;if(f.burn%30===0){f.hp=Math.max(1,f.hp-1.6);f.flash=4}if(f.burn%4===0)sparks.push({x:f.x+(Math.random()-.5)*34,y:f.y+30+Math.random()*80,vx:0,vy:4,life:14,col:'#ff9a2e'})}
  f.blockT=f.state==='block'?f.blockT+1:0;
  if(canAct(f)||f.state==='jump')f.face=o.x>=f.x?1:-1;
  if(canAct(f)){
    if(f.block){if(f.state!=='block'){set(f,'block');f.blockT=0}}
    else if(f.mx){if(f.state!=='walk')set(f,'walk');f.x+=f.mx*(f.mx===f.face?3.6:2.8)}
    else if(f.state!=='idle')set(f,'idle');
  }else if(f.state==='jump'){f.x+=(f.mx||0)*4;if(f.y<=0&&f.vy<0)set(f,'idle')}
  else if(f.state==='atk'){
    const m=f.m,u=f.t/f.dur,end=Math.min(.7,m.hit[1]);
    if(m.lunge&&!f.hit&&u>.12&&u<end){const near=Math.abs(o.x-f.x)<f.w.stop;if(!near||o.x*f.face<f.x*f.face)f.x+=f.face*m.lunge/((end-.12)*f.dur)}
    if(m.glide)f.x+=f.face*m.glide;
    if(f.queue&&u>=Math.min(.82,Math.max(Math.min(m.hit[1],.9),.6))&&(f.y<=0||f.w.moves[f.queue].air))start(f,f.queue);
    else if(u>=1&&f.y<=0&&!f.dash)set(f,'idle');
  }else if(f.state==='hit'||f.state==='frozen'){if(f.t>=f.dur)set(f,'idle')}
  else if(f.state==='down'){if(f.y>0)f.dur=Math.max(f.dur,f.t+36);if(f.t>=f.dur&&f.y<=0){f.launched=false;f.juggles=0;set(f,'getup',26)}}
  else if(f.state==='getup'){if(f.t>=f.dur)set(f,'idle')}
  if(f.dash){const d=f.dash,px=f.x;f.x=clampX(f.x+d.vx);if(f.t%2===0)ghost(f);
    if(d.spec&&!d.done&&canBeHit(o)&&o.x>=Math.min(px,f.x)-45&&o.x<=Math.max(px,f.x)+45){d.done=true;takeHit(o,f,{...d.spec,from:f.x-d.vx*40},o.x,o.y+80)}
    if(f.dash===d){if(d.stop&&Math.abs(o.x-f.x)<d.stop)d.n=1;if(--d.n<=0)f.dash=null}}
  if(f.pull){f.x+=(f.pull.x-f.x)*.2;if(--f.pull.n<=0)f.pull=null}
  if(f.y>0||f.vy>0){f.vy-=f.state==='down'&&f.launched?.34:.62;f.y=Math.max(0,f.y+f.vy)}
  if(f.push>.3){const s=f.push*.18;f.x-=f.face*s;f.push-=s}
  if(!f.dash&&!o.dash&&f.state!=='dead'&&o.state!=='dead'&&f.y<60&&o.y<60){const d=f.x-o.x;if(Math.abs(d)<48){const s=d===0?-f.face:Math.sign(d);f.x+=s*(48-Math.abs(d))*.5}}
  f.x=clampX(f.x);
  animate(f);
}
function checkHit(f){
  const o=other(f),J=joints(f),segs=f.w.segs(J,f);
  const u=f.state==='atk'?f.t/f.dur:0,swinging=f.state==='atk'&&(f.m.spin||(u>f.m.hit[0]-.12&&u<f.m.hit[1]+.1));
  if(swinging&&!f.noWeapon)f.trail.push(segs[0]);else if(f.trail.length)f.trail.shift();
  while(f.trail.length>7)f.trail.shift();
  const prev=f.prev||segs;f.prev=segs;
  if(f.state!=='atk'||f.hit||f.m.shoot||!canBeHit(o))return;
  const m=f.m;if(u<m.hit[0]||u>m.hit[1])return;
  const O=joints(o),pts=['head','neck','chest','hip','k1','k2','f1','f2'].map(k=>O[k]);
  if(m.bash)segs.push([J.h2,[J.h2[0]+f.face*30,J.h2[1]]]);
  for(let n=0;n<segs.length;n++){const p=prev[n]||segs[n],c=segs[n];
    for(let s=0;s<=4;s++){
      const a=[lerp(p[0][0],c[0][0],s/4),lerp(p[0][1],c[0][1],s/4)],b=[lerp(p[1][0],c[1][0],s/4),lerp(p[1][1],c[1][1],s/4)];
      for(let i=0;i<=9;i++){const x=lerp(a[0],b[0],i/9),y=lerp(a[1],b[1],i/9);
        if(pts.some(q=>Math.hypot(q[0]-x,q[1]-y)<22)){
          f.hit=true;
          if(takeHit(o,f,m,x,y)){
            if(m.air&&!m.dive&&f.y>0)f.vy=Math.max(f.vy,6.2);
            if(m.bloom)spawnField(f,o,3,4,5,true);
            if(m.zap)bolt(o.x+30,o.y+300,o.x,o.y+60);
          }
          return;
        }
      }
    }
  }
}
function updateWorld(){
  for(const q of timers.slice()){if(--q.n<=0){timers.splice(timers.indexOf(q),1);if(q.f.tok===q.tok&&q.f.state!=='dead')q.fn()}}
  for(const F of fields){
    if(--F.wait>0)continue;
    if(F.ticks<=0){F.done=true;continue}
    F.ticks--;F.wait=6;
    for(let i=0;i<3;i++)slashLine(F.x+(Math.random()-.5)*60,F.y+(Math.random()-.5)*70,110+Math.random()*130,3.5,13,F.a.w.lineCol);
    sfx.cut();
    const v=F.v;
    if(canBeHit(v)&&Math.hypot(v.x-F.x,v.y+(v.state==='down'&&v.y<=0?25:80)-F.y)<105)takeHit(v,F.a,{dmg:F.dmg,kb:0,down:F.down&&F.ticks===0},v.x,F.y);
  }
  fields=fields.filter(F=>!F.done);
  for(const s of shots){
    s.age++;s.x+=s.vx;s.y+=s.vy;s.vx+=s.ax||0;if(s.tick)s.tick(s);
    const v=other(s.o);
    if(s.back&&!s.turned&&Math.sign(s.vx)!==s.dir){s.turned=true;s.done=false}
    if(!s.done&&canBeHit(v)){
      const V=joints(v);
      if(['head','chest','hip','k1','k2'].some(k=>Math.hypot(V[k][0]-s.x,V[k][1]-s.y)<s.r+14)){
        const landed=takeHit(v,s.o,{...s.spec,from:s.x-s.vx*30},s.x,s.y);
        if(landed&&s.heal)s.o.hp=Math.min(s.o.max,s.o.hp+s.heal);
        s.done=true;
        if(s.rehit)after(s.o,s.rehit,()=>s.done=false);else if(!s.pierce)s.life=0;
        if(s.onHit)s.onHit(s);
      }
    }
    if(s.back&&s.turned&&Math.abs(s.x-s.o.x)<30){s.life=0;s.o.noWeapon=false;s.o.noShield=false}
    if(s.y<0){if(s.onGround)s.onGround(s);s.life=0}
    if(--s.life<=0&&s.back){s.o.noShield=false}
  }
  shots=shots.filter(s=>s.life>0&&Math.abs(s.x)<ARENA+300);
}
function poly(pts,fill){g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fillStyle=fill;g.fill()}
function background(){
  const sky=g.createLinearGradient(0,0,0,cam.gy);sky.addColorStop(0,'#12071f');sky.addColorStop(.55,'#4a1d5c');sky.addColorStop(1,'#d8577a');g.fillStyle=sky;g.fillRect(0,0,W,H);
  const mx=W*.66-cam.x*.05,my=cam.gy-Math.min(cam.gy*.55,250*cam.s),mr=Math.min(W,H)*.15;
  const glow=g.createRadialGradient(mx,my,mr*.8,mx,my,mr*2.6);glow.addColorStop(0,'rgba(255,214,230,.45)');glow.addColorStop(1,'rgba(255,214,230,0)');g.fillStyle=glow;g.fillRect(0,0,W,H);
  g.fillStyle='#ffe6ee';g.beginPath();g.arc(mx,my,mr,0,7);g.fill();
  const layer=(par,h,amp,col,seed)=>{const pts=[[0,H]];const off=cam.x*par*cam.s;for(let x=-20;x<=W+30;x+=24){const wx=(x+off)/cam.s;pts.push([x,cam.gy-(h+Math.sin(wx*.007+seed)*amp+Math.sin(wx*.019+seed*3)*amp*.4)*cam.s])}pts.push([W,H]);poly(pts,col)};
  layer(.15,120,50,'#5b2457',1);layer(.3,70,34,'#391642',4);
  // tháp xa
  for(const[px,sc]of[[-360,1],[420,.75]]){const x=W/2+(px-cam.x*.55)*cam.s,s=cam.s*sc;for(let i=0;i<4;i++){const y=cam.gy-(40+i*46)*s,w=(58-i*10)*s;poly([[x-w,y-26*s],[x-w*.5,y-34*s],[x+w*.5,y-34*s],[x+w,y-26*s],[x+w*.55,y-28*s],[x+w*.45,y],[x-w*.45,y],[x-w*.55,y-28*s]],'#220c2c')}g.fillStyle='#220c2c';g.fillRect(x-30*s,cam.gy-42*s,60*s,42*s);g.fillRect(x-2*s,cam.gy-250*s,4*s,40*s)}
  g.fillStyle='#07040c';g.fillRect(0,cam.gy-2,W,H-cam.gy+2);
  g.fillStyle='rgba(214,150,255,.35)';g.fillRect(0,cam.gy-2,W,1.5);
  g.fillStyle='rgba(255,190,215,.75)';for(let i=0;i<34;i++){const x=((i*173+frame*(.5+i%4*.2))%(W+40))-20,y=((i*97+frame*(.35+i%3*.18)+Math.sin(frame*.02+i)*20)%(H+20))-10;g.beginPath();g.ellipse(x,y,3,1.6,frame*.03+i,0,7);g.fill()}
}
function capsule(a,b,r1,r2){
  const x1=SX(a[0]),y1=SY(a[1]),x2=SX(b[0]),y2=SY(b[1]),R1=r1*cam.s,R2=r2*cam.s,an=Math.atan2(y2-y1,x2-x1);
  g.beginPath();g.arc(x1,y1,R1,an+Math.PI/2,an-Math.PI/2);g.arc(x2,y2,R2,an-Math.PI/2,an+Math.PI/2);g.closePath();g.fill();
}
function body(J,col,backCol){
  g.fillStyle=backCol;capsule(J.hip,J.k2,9,6);capsule(J.k2,J.f2,6,3.6);capsule(J.f2,J.t2,4,2.6);capsule(J.sh,J.e2,6.5,4.6);capsule(J.e2,J.h2,4.6,3.4);capsule(J.h2,J.h2,4.8,4.8);
  g.fillStyle=col;capsule(J.hip,J.chest,9,13);capsule(J.chest,J.neck,13,6);capsule(J.head,J.head,12,12);
  capsule(J.hip,J.k1,9.5,6.2);capsule(J.k1,J.f1,6.2,3.8);capsule(J.f1,J.t1,4.2,2.8);capsule(J.sh,J.e1,7,4.8);capsule(J.e1,J.h1,4.8,3.5);capsule(J.h1,J.h1,5,5);
}
// ───── Bộ đòn cơ bản (kiếm một lưỡi), các vũ khí khác biến đổi từ đây
const STANCE=P(12,35,85,15,70,28,-4,-26,-38,118);
const AIR=P(8,60,110,-20,60,70,-20,10,-70,120);
const GUARD=P(-2,62,128,45,135,28,-6,-32,-42,178);
const BASE={
 s1:{n:'Liên trảm I',dur:26,hit:[.28,.62],dmg:7,kb:.6,lunge:22,next:'s2',keys:K([.2,P(-4,150,195,110,170,30,-4,-28,-40,245)],[.45,P(24,78,82,40,90,40,5,-34,-38,70)],[.68,P(28,42,42,20,70,40,5,-34,-38,18)])},
 s2:{n:'Liên trảm II',dur:26,hit:[.28,.62],dmg:7,kb:.6,lunge:22,next:'s3',keys:K([.2,P(28,20,15,0,40,36,0,-30,-40,-25)],[.45,P(10,98,104,60,100,36,0,-30,-40,98)],[.68,P(-8,150,168,110,150,26,-4,-28,-38,190)])},
 s3:{n:'Liên trảm III',dur:28,hit:[.3,.64],dmg:9,kb:.6,lunge:24,keys:K([.22,P(-12,-55,-75,40,100,20,-10,-30,-45,-105)],[.47,P(24,90,93,-30,20,48,2,-40,-45,92)],[.7,P(18,135,155,-40,10,40,0,-36,-42,195)])},
 heavy:{n:'Trọng trảm',dur:46,hit:[.4,.66],dmg:16,kb:9,lunge:48,gb:true,keys:K([.3,P(-20,182,218,160,200,22,-8,-30,-45,262)],[.5,P(40,66,62,50,60,56,2,-42,-48,55)],[.78,P(42,48,42,30,50,56,2,-42,-48,32)])},
 stinger:{n:'Đâm lướt',dur:40,hit:[.2,.75],dmg:13,kb:12,lunge:230,down:true,keys:K([.14,P(6,-55,45,60,110,40,-30,-35,-60,92)],[.28,P(36,91,91,-60,-30,66,0,-56,-62,91)],[.76,P(36,91,91,-60,-30,66,0,-56,-62,91)])},
 launcher:{n:'Hất tung',dur:34,hit:[.28,.66],dmg:9,kb:0,lunge:26,launch:9.6,keys:K([.22,P(38,5,-10,-20,30,...CROUCH,-45)],[.44,P(2,108,128,40,90,42,-8,-26,-40,138)],[.68,P(-16,162,184,-30,20,14,-4,-20,-26,205)])},
 low:{n:'Chém thấp',dur:34,hit:[.3,.65],dmg:9,kb:4,lunge:22,low:true,down:true,keys:K([.26,P(34,-40,-55,30,80,...CROUCH,-75)],[.48,P(46,48,46,-30,30,...CROUCH,64)],[.72,P(42,92,100,-30,30,...CROUCH,100)])},
 a1:{n:'Không trảm I',air:true,dur:24,hit:[.15,.7],dmg:7,kb:2,lunge:18,next:'a2',keys:K([.15,P(-6,150,195,110,170,70,-20,10,-70,245)],[.45,P(26,75,78,30,70,60,-30,0,-70,62)],[.7,P(30,35,30,10,50,60,-30,0,-70,5)])},
 a2:{n:'Không trảm II',air:true,dur:24,hit:[.15,.7],dmg:7,kb:2,lunge:18,next:'a3',keys:K([.15,P(26,10,0,-10,30,60,-30,0,-70,-40)],[.45,P(8,100,106,50,90,75,-15,15,-60,98)],[.7,P(-10,155,175,100,140,75,-15,15,-60,196)])},
 a3:{n:'Không trảm III',air:true,dur:30,hit:[.18,.7],dmg:10,kb:5,lunge:20,down:true,keys:K([.2,P(-22,188,225,160,200,90,-10,30,-50,270)],[.48,P(36,62,58,40,60,45,-40,-15,-70,40)],[.75,P(38,40,34,20,50,45,-40,-15,-70,14)])},
 dive:{n:'Bổ xuống',air:true,dur:30,hit:[.08,.95],dmg:14,kb:5,lunge:42,dive:12,down:true,keys:K([.18,P(30,42,30,20,40,60,10,-35,-75,30)],[.95,P(30,42,30,20,40,60,10,-35,-75,30)])}
};
// động tác thi triển chiêu: không tự gây sát thương
const cast=(dur,keys,extra)=>({dur,hit:[2,2],dmg:0,kb:0,lunge:0,keys,...extra});
const CASTS={
 draw:cast(30,K([.3,P(28,-15,45,-30,40,46,-6,-34,-50,-80)],[.46,P(6,102,104,-40,10,34,-4,-30,-40,134)],[.72,P(6,102,104,-40,10,34,-4,-30,-40,134)])),
 iai:cast(40,K([.2,P(40,-20,40,10,60,66,-20,-50,-70,-75)],[.42,P(40,-20,40,10,60,66,-20,-50,-70,-75)],[.52,P(34,95,96,-40,0,62,0,-52,-60,96)],[.85,P(34,95,96,-40,0,62,0,-52,-60,96)])),
 iaiLong:cast(96,K([.1,P(40,-20,40,10,60,66,-20,-50,-70,-75)],[.3,P(44,-25,35,10,60,70,-25,-55,-75,-80)],[.36,P(34,95,96,-40,0,62,0,-52,-60,96)],[.9,P(34,95,96,-40,0,62,0,-52,-60,96)])),
 raise:cast(48,K([.25,P(-8,165,178,40,90,26,-4,-28,-40,180)],[.8,P(-12,170,182,40,90,26,-4,-28,-40,182)])),
 raiseLong:cast(90,K([.15,P(-8,165,178,150,175,26,-4,-28,-40,180)],[.88,P(-12,170,182,150,178,26,-4,-28,-40,182)])),
 point:cast(34,K([.28,P(0,20,80,-30,40,30,-8,-30,-45,140)],[.45,P(20,90,94,-40,10,44,0,-38,-46,98)],[.75,P(20,90,94,-40,10,44,0,-38,-46,98)])),
 slam:cast(44,K([.28,P(-18,175,205,150,190,24,-6,-28,-40,250)],[.42,P(44,55,40,40,50,...CROUCH,30)],[.8,P(44,55,40,40,50,...CROUCH,30)])),
 toss:cast(36,K([.26,P(-16,-80,-60,60,110,24,-8,-32,-46,-70)],[.42,P(28,95,95,-30,20,46,0,-40,-48,95)],[.7,P(24,70,60,-30,20,46,0,-40,-48,55)])),
 spin:cast(60,K([.1,P(14,92,96,-60,-80,44,-6,-40,-52,90)],[.9,P(14,92,96,-60,-80,44,-6,-40,-52,90)]),{spin:34}),
 charge:cast(34,K([.15,P(30,20,60,85,100,56,-10,-45,-62,60)],[.8,P(32,20,60,88,96,60,-10,-48,-62,60)])),
 stabs:cast(54,K([.1,P(10,-35,55,30,90,40,-4,-36,-50,92)],[.18,P(30,92,94,40,80,48,0,-42,-50,98)],[.28,P(14,-25,60,30,90,44,-2,-38,-50,86)],[.37,P(30,88,86,40,80,50,0,-44,-50,80)],[.46,P(14,-25,60,30,90,44,-2,-38,-50,96)],[.55,P(32,96,102,40,80,50,0,-44,-50,102)],[.65,P(14,-25,60,30,90,44,-2,-38,-50,90)],[.76,P(36,92,92,40,80,60,0,-50,-56,91)],[.9,P(36,92,92,40,80,60,0,-50,-56,91)])),
 leap:cast(56,K([.2,P(-14,170,200,150,185,80,-20,20,-70,250)],[.6,P(-18,180,212,160,195,80,-20,20,-70,260)],[.7,P(44,50,36,40,50,...CROUCH,26)],[.9,P(44,50,36,40,50,...CROUCH,26)]))
};
// tạo bộ đòn cho một vũ khí
function moveset(w,over,speed,power){
  const out={};
  const all={...BASE,...CASTS};
  for(const k of Object.keys({...all,...over})){
    const m={...(all[k]||{}),...(over[k]||{})};
    if(BASE[k]){m.dur=Math.round(m.dur*speed);m.dmg=+(m.dmg*power).toFixed(1)}
    if(w.pose)m.keys=m.keys.map(([u,p])=>[u,w.pose(p,k)]);
    m.base=m.air?w.air:w.stance;out[k]=m;
  }
  return out;
}

// ───── Đạn phép
function shot(o,s){shots.push({o,x:o.x+o.face*60,y:o.y+85,vx:o.face*12,vy:0,r:16,life:90,age:0,done:false,dir:o.face,...s})}
const SHOTS={fireSmall:f=>{sfx.cut();shot(f,{type:'fire',vx:f.face*10,r:14,spec:{dmg:10,kb:5,burn:60}})}};
const done=(f,n,fn)=>after(f,n,fn);
function rush(f,dist,n,spec,stopAt){f.dash={vx:f.face*dist/n,n,spec,done:false,stop:stopAt};sfx.cut()}
function strikeBolt(f,x,spec,range){bolt(x+(Math.random()-.5)*90,520,x,0,16,8);bolt(x+(Math.random()-.5)*60,360,x,0,12,3);burst(x,6,'#fff3a0',14);shake=8;sfx.clash();area(f,x,range||55,spec,400)}

// ───── Hình vẽ vũ khí
const W_=(a,b,w,c)=>{g.strokeStyle=c;g.lineWidth=w*cam.s;g.lineCap='round';g.beginPath();g.moveTo(SX(a[0]),SY(a[1]));g.lineTo(SX(b[0]),SY(b[1]));g.stroke()};
const dot=(p,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(SX(p[0]),SY(p[1]),r*cam.s,0,7);g.fill()};
function axis(J){const dx=J.tip[0]-J.guard[0],dy=J.tip[1]-J.guard[1],l=Math.hypot(dx,dy)||1;return{u:[dx/l,dy/l],n:[-dy/l,dx/l],l}}
const mv=(p,a,k,b,j)=>[p[0]+a[0]*k+(b?b[0]*j:0),p[1]+a[1]*k+(b?b[1]*j:0)];
const shape=(pts,fill,edge,w)=>{g.beginPath();pts.forEach((p,i)=>i?g.lineTo(SX(p[0]),SY(p[1])):g.moveTo(SX(p[0]),SY(p[1])));g.closePath();g.fillStyle=fill;g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=(w||1.6)*cam.s;g.lineJoin='round';g.stroke()}};
function drawKatana(J,edge,f){
  // lưỡi lồi về phía cắt, mũi hất lên; đổi chiều theo hướng quay mặt
  const{u,n,l}=axis(J),mid=mv(J.guard,u,l*.55,n,-7*f.face);
  const curve=(w,c)=>{g.strokeStyle=c;g.lineWidth=w*cam.s;g.beginPath();g.moveTo(SX(J.guard[0]),SY(J.guard[1]));g.quadraticCurveTo(SX(mid[0]),SY(mid[1]),SX(J.tip[0]),SY(J.tip[1]));g.stroke()};
  curve(4.6,edge);curve(2.2,'#07040c');
  W_(J.pommel,J.guard,4.5,'#07040c');W_(mv(J.guard,n,6),mv(J.guard,n,-6),3,edge);
}
function drawThunder(J,edge,f){
  drawKatana(J,edge,f);
  const{u,n,l}=axis(J);g.strokeStyle='#fffbe0';g.lineWidth=1.4*cam.s;g.beginPath();
  for(let i=0;i<=7;i++){const p=mv(J.guard,u,l*i/7,n,(i%2?1:-1)*(2+Math.random()*(f.state==='atk'?8:3)));i?g.lineTo(SX(p[0]),SY(p[1])):g.moveTo(SX(p[0]),SY(p[1]))}g.stroke();
}
function drawSword(J,edge){
  const{u,n,l}=axis(J);
  shape([mv(J.guard,n,5),mv(J.guard,u,l-12,n,4),J.tip,mv(J.guard,u,l-12,n,-4),mv(J.guard,n,-5)],'#07040c',edge);
  W_(J.pommel,J.guard,5,'#07040c');W_(mv(J.guard,n,10),mv(J.guard,n,-10),3.5,edge);dot(J.pommel,3.5,edge);
}
function drawShield(p,edge){shape([[-20,26],[20,26],[22,0],[13,-22],[0,-32],[-13,-22],[-22,0]].map(q=>[p[0]+q[0]*.8,p[1]+q[1]]),'#0d0716',edge,3);dot(p,5,edge)}
function drawSpear(J,edge){
  const{u,n}=axis(J),neck=mv(J.tip,u,-36);
  // cán bạc, đuôi bịt nhọn
  W_(J.pommel,neck,6.5,'#dbe9f7');W_(J.pommel,neck,3,'#1a2740');
  shape([mv(J.pommel,n,4),mv(J.pommel,u,-15),mv(J.pommel,n,-4)],'#dbe9f7');
  // tua đỏ buông xuống theo trọng lực
  for(let i=-3;i<=3;i++){const sway=Math.sin(frame*.18+i)*4;W_(mv(neck,u,-2),[neck[0]+i*4-u[0]*10+sway,neck[1]-20-Math.abs(i)],2.2,i%2?'#ff3b46':'#c81e32')}
  // đầu rồng vàng ngậm lưỡi giáo
  for(const k of[1,-1]){shape([mv(neck,u,-4,n,3*k),mv(neck,u,2,n,10*k),mv(neck,u,16,n,8*k),mv(neck,u,9,n,3*k)],'#ffc94a','#7a4a00',1);W_(mv(neck,u,0,n,7*k),mv(neck,u,-12,n,14*k),2.4,'#ffc94a')}
  // lưỡi giáo
  shape([mv(neck,u,7,n,3.5),mv(neck,u,16,n,9),J.tip,mv(neck,u,16,n,-9),mv(neck,u,7,n,-3.5)],'#eef8ff',edge,2);
  W_(mv(neck,u,10),mv(J.tip,u,-7),1.5,edge);
}
// rồng phương đông vẽ dọc theo một đường đi, điểm cuối là đầu
function drawDragon(pts,R){
  const n=pts.length;if(n<3)return;
  const dir=i=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return[dx/l,dy/l]};
  const rad=i=>R*(.12+.5*Math.pow(i/(n-1),.7));
  const side=(i,k)=>{const d=dir(i),r=rad(i)*k,up=d[0]>=0?1:-1;return[pts[i][0]-d[1]*r*up,pts[i][1]+d[0]*r*up]};
  for(let i=2;i<n-2;i+=2)shape([side(i,.7),side(i-1,2),side(i+1,.8)],'#ffd36b');
  for(const i of[Math.floor(n*.35),Math.floor(n*.72)]){const a=side(i,-.6),b=side(i,-2),d=dir(i);W_(a,b,R*.16,'#7fd6ff');for(const k of[-1,0,1])W_(b,[b[0]+d[0]*(R*.35)+k*R*.14,b[1]-R*.28],R*.06,'#fff')}
  const outline=k=>{const top=[],bot=[];for(let i=0;i<n;i++){top.push(side(i,k));bot.unshift(side(i,-k))}return top.concat(bot)};
  shape(outline(1.25),'rgba(90,190,255,.35)');shape(outline(1),'#3fa9f5','#e8fbff',1.5);
  for(let i=1;i<n-1;i+=1){W_(side(i,-.45),side(i+1,-.45),rad(i)*.5,'#cdf1ff');if(i%2)dot(side(i,.35),rad(i)*.22,'#8fe0ff')}
  shape([pts[0],side(1,1.8),side(0,-1.8)],'#ffd36b');
  // đầu
  const h=pts[n-1],d=dir(n-1);
  g.save();g.translate(SX(h[0]),SY(h[1]));g.rotate(Math.atan2(-d[1],d[0]));g.scale(cam.s*R/26,cam.s*R/26*(d[0]<0?-1:1));g.lineJoin='round';g.lineCap='round';
  const poly2=(a,fill,stroke)=>{g.beginPath();a.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=1.6;g.stroke()}};
  const curve=(x0,y0,cx,cy,x,y,w,c)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo(cx,cy,x,y);g.stroke()};
  const wob=Math.sin(frame*.25)*6;
  for(const k of[0,1,2])poly2([[-4,-6+k*8],[-38-k*3,-20+k*17+wob*.4],[-6,4+k*6]],k%2?'#ffd36b':'#ff9f43');
  curve(2,-14,-12,-34,-34,-34+wob*.3,5,'#ffe9a8');curve(-14,-26,-18,-38,-12,-44,3,'#ffe9a8');
  poly2([[-14,-14],[8,-19],[22,-11],[44,-10],[48,-3],[22,0],[-2,2],[-16,0]],'#3fa9f5','#e8fbff');
  poly2([[-10,3],[14,6],[38,17],[30,21],[6,16],[-12,10]],'#2d8fd8','#e8fbff');
  for(const x of[24,32,40]){poly2([[x,-1],[x+3,6],[x+6,-1.5]],'#fff');poly2([[x-4,13],[x-1,7],[x+2,15]],'#fff')}
  curve(40,-6,58,-26,24,-32+wob,2.2,'#fff');curve(38,2,56,26,16,28-wob,2.2,'#fff');
  poly2([[5,-13],[15,-12],[10,-7]],'#fff');g.fillStyle='#d1162c';g.beginPath();g.arc(11,-11,2.2,0,7);g.fill();
  g.restore();
}
// lấy mẫu thân rồng theo hàm đường đi path(u), đầu ở vị trí u
function dragonAlong(path,u,len,R){const pts=[];for(let i=0;i<=18;i++){const v=u-len*(1-i/18);if(v>=0)pts.push(path(v))}drawDragon(pts,R)}
const dragonFx=(path,life,len,R,reach)=>addFx({type:'drg',path,life,len,R,reach:reach||1.25});
function scythePts(J,face){const{u}=axis(J),n=[u[1]*face,-u[0]*face];return{u,n,c:mv(J.tip,n,38,u,10),e:mv(J.tip,n,54,u,-26)}}
function drawScythe(J,edge,f){
  const{u,n,c,e}=scythePts(J,f.face);
  W_(J.pommel,J.tip,7,edge);W_(J.pommel,J.tip,3.6,'#07040c');
  g.beginPath();const a=mv(J.tip,u,6),b=mv(J.tip,u,-12);
  g.moveTo(SX(a[0]),SY(a[1]));g.quadraticCurveTo(SX(c[0]+u[0]*8),SY(c[1]+u[1]*8),SX(e[0]),SY(e[1]));g.quadraticCurveTo(SX(c[0]-u[0]*9),SY(c[1]-u[1]*9),SX(b[0]),SY(b[1]));g.closePath();
  g.fillStyle='#0d0716';g.fill();g.strokeStyle=edge;g.lineWidth=2*cam.s;g.stroke();dot(J.tip,4,edge);dot(J.pommel,3.5,edge);
}
function drawStaff(J,edge){
  const{u}=axis(J),orb=(p,c,glow)=>{dot(p,13+Math.sin(frame*.15)*2,glow);dot(p,7,c);dot(p,3,'#fff')};
  W_(J.pommel,J.tip,7,edge);W_(J.pommel,J.tip,3.6,'#07040c');W_(mv(J.tip,u,-14),mv(J.tip,u,-6),8,edge);
  orb(J.tip,'#ff8a1f','rgba(255,120,30,.35)');orb(J.pommel,'#49c9ff','rgba(80,200,255,.35)');
}

// ───── Chiêu của Nguyệt Ảnh
function moonStorm(f,o){
  f.inv=true;stagger(o,100);
  for(let i=0;i<6;i++)done(f,15+i*9,()=>{teleport(f,o.x+(i%2?-100:100));start(f,i%2?'s2':'s1');f.hit=true;say('Nguyệt Ảnh Loạn Vũ',90);spawnField(f,o,1,4,1,false)});
  done(f,66,()=>{start(f,'draw');if(o.state!=='dead')stagger(o,60)});
  done(f,92,()=>{spawnField(f,o,1,24,1,true);for(let i=0;i<12;i++)slashLine(o.x,o.y+80,380,4,24)});
  done(f,112,()=>f.inv=false);
}

// ───── Danh sách vũ khí
const WEAPONS={};
function weapon(w){
  Object.assign(w,{stance:w.stance||STANCE,air:w.airPose||AIR,guard:w.guard||GUARD,stop:w.stop||62,back:w.back??17});
  w.segs=w.segs||(J=>[[[lerp(J.guard[0],J.tip[0],w.from??-.25),lerp(J.guard[1],J.tip[1],w.from??-.25)],J.tip]]);
  w.moves=moveset(w,w.over||{},w.speed||1,w.power||1);
  WEAPONS[w.id]=w;
}

weapon({id:'moon',name:'Nguyệt Ảnh (katana)',accent:'#b47cff',trail:'190,140,255',len:82,range:100,draw:drawKatana,sheath:true,
 over:{s1:{kb:.6},s3:{next:'s4'},s4:{n:'Hoa Nguyệt',dur:34,hit:[.2,.65],dmg:6,kb:0,lunge:12,bloom:true,keys:K([.14,P(0,-35,70,30,90,30,-5,-30,-42,90)],[.26,P(30,92,94,-30,20,52,0,-44,-48,92)],[.4,P(10,-10,75,20,80,40,-5,-36,-44,88)],[.55,P(32,98,100,-35,10,54,0,-46,-50,78)],[.8,P(14,50,30,10,60,30,-4,-28,-40,-20)])},launcher:{n:'Thăng Nguyệt'},dive:{n:'Trụy Nguyệt'}},
 skills:[
  {name:'Không Trảm',hint:'Xé không gian tại chỗ đối thủ',cd:240,anim:'draw',dist:260,run:(f,o)=>spawnField(f,o,4,5,20,true)},
  {name:'Đoạn Nguyệt',hint:'Rút kiếm lướt xuyên qua đối thủ',cd:150,anim:'iai',dist:220,run:(f,o)=>done(f,18,()=>{rush(f,Math.abs(o.x-f.x)+120,7,{dmg:13,down:true});done(f,10,()=>spawnField(f,o,2,4,2,false))})},
  {name:'Nguyệt Ảnh Loạn Vũ',hint:'Tuyệt kỹ',ult:true,anim:'draw',dist:150,run:moonStorm}
 ]});

weapon({id:'thunder',name:'Lôi Ảnh (kiếm sét, 7 thức)',accent:'#ffe14a',trail:'255,225,74',len:80,range:100,speed:.9,draw:drawThunder,sheath:true,
 over:{s3:{zap:true,down:true,n:'Lôi trảm'},launcher:{n:'Lôi Thăng'},stinger:{lunge:270,dur:36}},
 skills:[
  {name:'Nhất thức · Điện Quang',hint:'Thu mình rồi lao xuyên qua trong chớp mắt',cd:90,anim:'iai',dist:260,run:(f,o)=>done(f,18,()=>{const x=f.x;rush(f,Math.abs(o.x-f.x)+130,5,{dmg:15,down:true});done(f,5,()=>{bolt(x,f.y+75,f.x,f.y+75,20,8);bolt(x,f.y+55,f.x,f.y+90,14,3)})})},
  {name:'Nhị thức · Song Lôi',hint:'Lướt đi rồi lướt ngược lại',cd:150,anim:'iaiLong',dist:230,run:(f,o)=>{const pass=(n,spec)=>done(f,n,()=>{f.face=o.x>=f.x?1:-1;const x=f.x;rush(f,Math.abs(o.x-f.x)+130,6,spec);done(f,6,()=>bolt(x,f.y+(n>40?100:60),f.x,f.y+(n>40?60:100),20,7))});pass(30,{dmg:8,stun:50});pass(52,{dmg:10,down:true})}},
  {name:'Tam thức · Lôi Hoàn',hint:'Xoay tròn, vòng điện chém liên tiếp quanh người',cd:150,anim:'spin',dist:105,run:f=>{for(let i=0;i<5;i++)done(f,8+i*9,()=>{addFx({type:'ring',x:f.x,y:f.y+70,r:135,life:14,col:'#ffe14a'});for(let k=0;k<3;k++){const a=Math.random()*6.28;bolt(f.x,f.y+70,f.x+Math.cos(a)*135,f.y+70+Math.sin(a)*100,10,3)}sfx.cut();area(f,f.x,140,{dmg:4.5,stun:20,down:i===4})})}},
  {name:'Tứ thức · Địa Điện',hint:'Chém xuống đất, sóng điện chạy tới hất tung',cd:120,anim:'slam',dist:280,run:f=>done(f,19,()=>{shake=8;shot(f,{type:'wave',y:30,vx:f.face*13,r:30,pierce:true,spec:{dmg:13,launch:8.5},tick:s=>{if(s.age%2===0)bolt(s.x,0,s.x+(Math.random()-.5)*50,70+Math.random()*50,9,4)}})})},
  {name:'Ngũ thức · Thiên Lôi',hint:'Gọi sét đánh thẳng xuống đầu đối thủ',cd:180,anim:'raise',dist:270,run:(f,o)=>{done(f,8,()=>{const x=o.x;addFx({type:'mark',x,life:18,col:'#ffe14a'});done(f,18,()=>strikeBolt(f,x,{dmg:17,launch:8}))})}},
  {name:'Lục thức · Lôi Võng',hint:'Lưới sét phủ cả vùng quanh đối thủ',cd:240,anim:'raiseLong',dist:260,run:(f,o)=>{[-150,130,-70,80,0,0,0].forEach((dx,i)=>done(f,16+i*9,()=>strikeBolt(f,o.x+dx,{dmg:5,stun:24,down:i===6},60)))}},
  {name:'Thất thức · Long Lôi',hint:'Tuyệt kỹ: hóa thành rồng sét lao qua',ult:true,anim:'iaiLong',dist:280,run:(f,o)=>{f.inv=true;dark=100;stagger(o,60);
    done(f,32,()=>{shot(f,{type:'dragon',x:f.x-f.face*40,y:90,vx:f.face*11,r:44,pierce:true,rehit:7,life:80,spec:{dmg:7,stun:26,noFocus:true},tick:s=>{s.y=90+Math.sin(s.age*.35)*38;(s.path=s.path||[]).push([s.x,s.y]);if(s.path.length>18)s.path.shift();if(s.age%3===0)bolt(s.x,s.y,s.x+(Math.random()-.5)*180,0,8,3)}});say('Thất thức · Long Lôi',90)});
    done(f,60,()=>{f.face=o.x>=f.x?1:-1;const x=f.x;rush(f,Math.abs(o.x-f.x)+140,6,{dmg:20,down:true,noFocus:true});done(f,6,()=>{bolt(x,f.y+75,f.x,f.y+75,26,12);strikeBolt(f,o.x,{dmg:6,down:true,noFocus:true},90)})});
    done(f,92,()=>f.inv=false)}}
 ]});

// khiên giữ ở tay sau trong mọi tư thế
const withShield=p=>[p[0],p[1],p[2],55,108,...p.slice(5)];
weapon({id:'shield',name:'Kiếm và Khiên',accent:'#59d9a4',trail:'89,217,164',len:60,back:12,range:82,stop:56,shield:true,draw:drawSword,
 stance:withShield(STANCE),airPose:withShield(AIR),guard:P(14,20,70,88,112,34,-12,-34,-46,100),
 pose:(p,k)=>k==='charge'?p:k==='heavy'?p:withShield(p),
 over:{s1:{n:'Kiếm I'},s2:{n:'Kiếm II'},s3:{n:'Kiếm III',down:true},
  heavy:{n:'Dộng khiên',dur:38,bash:true,hit:[.36,.62],kb:12,lunge:60,keys:K([.28,P(-4,10,60,-20,90,30,-8,-30,-46,60)],[.46,P(30,0,40,95,95,56,-4,-46,-56,40)],[.75,P(30,0,40,92,95,56,-4,-46,-56,40)])}},
 skills:[
  {name:'Khiên Xung',hint:'Giơ khiên lao tới, phá thế đỡ',cd:100,anim:'charge',dist:260,run:f=>{done(f,4,()=>{f.inv=true;rush(f,330,18,{dmg:13,down:true,gb:true,kb:12},55)});done(f,26,()=>f.inv=false)}},
  {name:'Phi Khiên',hint:'Ném khiên, khiên bay về',cd:150,anim:'toss',dist:250,run:f=>done(f,14,()=>{f.noShield=true;shot(f,{type:'shield',vx:f.face*17,ax:-f.face*.55,r:24,life:90,back:true,pierce:true,spec:{dmg:9,stun:40}})})},
  {name:'Địa Chấn',hint:'Tuyệt kỹ: nhảy lên rồi dộng xuống, sóng chấn hai bên',ult:true,anim:'leap',dist:140,run:f=>{f.inv=true;f.vy=13;done(f,26,()=>f.vy=-17);done(f,39,()=>{shake=18;for(const r of[90,170,250])addFx({type:'ring',x:f.x,y:4,r,flat:true,life:26,col:'#59d9a4'});for(let i=0;i<40;i++)sparks.push({x:f.x+(Math.random()-.5)*420,y:2,vx:0,vy:5+Math.random()*7,life:22,col:'#9cf2cf'});area(f,f.x,240,{dmg:28,launch:10,gb:true},90)});done(f,52,()=>f.inv=false)}}
 ]});

const thrust=(h,lean)=>K([.22,P(2,-38,52,20,80,30,-6,-30,-44,90+h)],[.45,P(lean,80+h,86+h,30,80,50,0,-44,-50,90+h)],[.68,P(lean,80+h,86+h,30,80,50,0,-44,-50,90+h)]);
const LUNGE=P(36,90,91,-40,0,68,0,-56,-62,90);
weapon({id:'spear',name:'Long Đảm Thương (Triệu Vân)',accent:'#7fd6ff',trail:'127,214,255',len:140,back:56,range:160,stop:118,from:.55,draw:drawSpear,cape:true,
 stance:P(14,15,70,40,80,30,-4,-28,-40,95),
 over:{s1:{n:'Long thích I',keys:thrust(0,26),hit:[.3,.68],lunge:34},s2:{n:'Long thích II',keys:thrust(11,22),hit:[.3,.68],lunge:34},s3:{n:'Long thích III',keys:thrust(-16,34),hit:[.3,.68],lunge:34,down:true},
  heavy:{n:'Xuyên kích',dur:46,keys:K([.32,P(-12,-60,30,10,70,30,-12,-34,-50,92)],[.46,LUNGE],[.78,LUNGE]),hit:[.38,.75],lunge:120},
  stinger:{n:'Lướt thương',lunge:290,keys:thrust(0,40),hit:[.2,.75]},
  launcher:{n:'Khiêu thiên'},
  dive:{n:'Giáng long',keys:K([.18,P(30,50,42,20,40,60,10,-35,-75,42)],[.95,P(30,50,42,20,40,60,10,-35,-75,42)])},
  pierce:cast(44,K([.22,P(-10,-55,35,20,70,32,-12,-34,-50,92)],[.42,LUNGE],[.85,LUNGE])),
  rising:cast(48,K([.24,P(38,10,15,-10,40,...CROUCH,35)],[.46,P(-10,135,155,60,120,30,-4,-26,-36,162)],[.85,P(-12,140,160,60,120,30,-4,-26,-36,168)])),
  rush7:cast(118,K([.04,LUNGE],[.95,LUNGE]))},
 skills:[
  {name:'Long Vũ Liên Thích',hint:'Đâm liên hoàn, mỗi nhát phóng ra khí rồng',cd:150,anim:'stabs',dist:200,run:f=>{[10,20,30,40,48].forEach((n,i)=>done(f,n,()=>{const x=f.x+f.face*60,y=f.y+55+Math.random()*50,d=f.face,big=i===4;dragonFx(u=>[x+d*u*(big?290:210),y+Math.sin(u*9+i*2)*14],big?22:14,.75,big?30:17);sfx.swing();area(f,f.x+d*150,130,{dmg:big?10:4,stun:22,down:big})}))}},
  {name:'Long Đảm Xuyên Vân',hint:'Phóng thanh long bay xuyên đối thủ',cd:170,anim:'pierce',dist:300,run:f=>done(f,18,()=>{shake=10;sfx.cut();const y0=f.y+80;shot(f,{type:'azure',y:y0,vx:f.face*12,r:36,pierce:true,life:75,path:[],spec:{dmg:18,down:true,kb:12},tick:s=>{s.y=y0+Math.sin(s.age*.32)*26;s.path.push([s.x,s.y]);if(s.path.length>20)s.path.shift()}})})},
  {name:'Thăng Long Kích',hint:'Hất giáo lên, rồng vọt từ đất cuốn đối thủ lên trời',cd:190,anim:'rising',dist:230,run:(f,o)=>done(f,8,()=>{const x=o.x,d=f.face;addFx({type:'mark',x,life:16,col:'#7fd6ff'});done(f,14,()=>{dragonFx(u=>[x+d*Math.sin(u*8)*48,u*400-30],46,.6,34,1.55);shake=12;sfx.hit();burst(x,10,'#bfeaff',24);area(f,x,90,{dmg:19,launch:10.5},200)})})},
  {name:'Thất Tiến Thất Xuất',hint:'Bảy lần xông vào, bảy lần xông ra',cd:360,anim:'rush7',dist:220,run:(f,o)=>{f.inv=true;for(let i=0;i<7;i++)done(f,8+i*15,()=>{f.face=o.x>=f.x?1:-1;if(Math.abs(o.x)>ARENA-150&&Math.sign(o.x-f.x)===Math.sign(o.x))o.x-=Math.sign(o.x)*170;const x=f.x,d=f.face,len=Math.abs(o.x-x)+135;rush(f,len,6,{dmg:i===6?9:4,stun:30,down:i===6,noFocus:true});dragonFx(u=>[x+d*u*(len+60),f.y+75+Math.sin(u*10+i)*16],20,.55,20);say('Thất Tiến Thất Xuất · '+(i+1),40)});done(f,114,()=>f.inv=false)}},
  {name:'Cửu Long Giáng Thế',hint:'Tuyệt kỹ: tám rồng từ trời giáng xuống, rồng thứ chín khổng lồ kết liễu',ult:true,anim:'raiseLong',dist:300,run:(f,o)=>{f.inv=true;dark=140;stagger(o,60);
    for(let i=0;i<8;i++)done(f,14+i*7,()=>{const side=i%2?1:-1,x=o.x+(Math.random()-.5)*50,sx=x+side*(200+i*14);dragonFx(u=>[lerp(sx,x,u)+Math.sin(u*9)*30*(1-u),lerp(480,45,u*u*.6+u*.4)],24,.55,21,1.35);done(f,16,()=>{burst(x,40,'#9fe0ff',16);shake=8;sfx.cut();area(f,x,120,{dmg:3.5,stun:30,noFocus:true},300)})});
    done(f,84,()=>{start(f,'pierce');say('Cửu Long Giáng Thế',100)});
    done(f,102,()=>{shake=20;sfx.clash();f.face=o.x>=f.x?1:-1;const y0=105;shot(f,{type:'azure',x:f.x,y:y0,vx:f.face*13,r:62,R:64,pierce:true,life:80,path:[],spec:{dmg:30,down:true,kb:16,gb:true,noFocus:true},tick:s=>{s.y=y0+Math.sin(s.age*.28)*34;s.path.push([s.x,s.y]);if(s.path.length>24)s.path.shift()}})});
    done(f,132,()=>f.inv=false)}}
 ]});

// đòn bổ và hất tung áp sát nên tính trúng cả phần cán gần tay
{const w=WEAPONS.spear;w.segs=(J,f)=>{const k=f.mk==='dive'||f.mk==='launcher'||f.m&&f.m.air?.05:.55;return[[[lerp(J.guard[0],J.tip[0],k),lerp(J.guard[1],J.tip[1],k)],J.tip]]}}

weapon({id:'scythe',name:'Huyết Liềm (liềm)',accent:'#ff5c7a',trail:'255,92,122',len:98,back:34,range:112,stop:80,speed:1.12,power:1.12,from:.6,draw:drawScythe,
 stance:P(12,30,80,5,60,28,-4,-26,-38,148),
 segs:null,
 over:{s1:{n:'Gặt I'},s2:{n:'Gặt II'},s3:{n:'Gặt III',down:true},heavy:{n:'Bổ liềm'},low:{n:'Quét liềm'}},
 skills:[
  {name:'Câu Hồn',hint:'Phóng xích móc đối thủ về trước mặt',cd:140,anim:'toss',dist:320,run:(f,o)=>done(f,14,()=>{const reach=Math.min(440,Math.abs(o.x-f.x));addFx({type:'chain',x:f.x+f.face*50,x2:f.x+f.face*reach,y:f.y+80,life:20,col:'#ff5c7a'});if(Math.abs(o.x-f.x)<=440&&area(f,o.x,10,{dmg:8,stun:55},120)){o.pull={x:clampX(f.x+f.face*88),n:16};done(f,22,()=>{start(f,'s1');say('Câu Hồn → Gặt',60)})}})},
  {name:'Lốc Liềm',hint:'Xoay liềm tiến tới, cuốn đối thủ',cd:180,anim:'spin',dist:170,run:(f,o)=>{for(let i=0;i<24;i++)done(f,6+i*2,()=>{if(Math.abs(o.x-f.x)>60)f.x=clampX(f.x+f.face*4)});for(let i=0;i<5;i++)done(f,10+i*10,()=>{addFx({type:'ring',x:f.x,y:f.y+75,r:130,life:12,col:'#ff5c7a'});sfx.swing();if(area(f,f.x,140,{dmg:5,stun:22,launch:i===4?8:0})&&i<4)o.pull={x:clampX(f.x+f.face*85),n:5}})}},
  {name:'Huyết Nguyệt',hint:'Tuyệt kỹ: ba vầng trăng máu, hút lại sinh lực',ult:true,anim:'raiseLong',dist:300,run:f=>{dark=90;f.inv=true;[20,40,62].forEach((n,i)=>done(f,n,()=>{sfx.cut();shot(f,{type:'crescent',y:80+(i-1)*14,vx:f.face*11,r:48,pierce:true,heal:6,spec:{dmg:i===2?20:13,stun:44,down:i===2,noFocus:true}})}));done(f,88,()=>f.inv=false)}}
 ]});
{const w=WEAPONS.scythe;w.segs=(J,f)=>{const p=scythePts(J,f.face),mid=[lerp(J.guard[0],J.tip[0],.6),lerp(J.guard[1],J.tip[1],.6)];return[[mid,J.tip],[J.tip,p.c],[p.c,p.e]]}}

weapon({id:'staff',name:'Băng Hỏa Trượng (phép lửa và băng)',accent:'#ff9a3c',trail:'255,160,70',len:84,back:56,range:100,draw:drawStaff,power:.8,
 stance:P(8,30,75,10,60,22,-4,-22,-34,165),
 over:{s1:{n:'Gõ trượng I'},s2:{n:'Gõ trượng II'},s3:{n:'Gõ trượng III',down:true},
  heavy:{n:'Hỏa đạn',dur:38,shoot:'fireSmall',hit:[2,2],gb:false,lunge:0,keys:CASTS.point.keys}},
 skills:[
  {name:'Hỏa Cầu',hint:'Cầu lửa gây bỏng, mất máu dần',cd:70,anim:'point',dist:300,run:f=>done(f,15,()=>{sfx.cut();shot(f,{type:'fire',vx:f.face*11,r:24,spec:{dmg:13,burn:150,down:true,kb:6},onHit:s=>{addFx({type:'ring',x:s.x,y:s.y,r:80,life:16,col:'#ff8a1f'});burst(s.x,s.y,'#ffb03a',26)}})})},
  {name:'Băng Tiễn',hint:'Mũi băng đóng băng đối thủ',cd:130,anim:'point',dist:300,run:f=>done(f,15,()=>{sfx.clash();shot(f,{type:'ice',vx:f.face*17,r:16,spec:{dmg:7,freeze:100}})})},
  {name:'Hỏa Trụ',hint:'Cột lửa phun dưới chân, hất tung',cd:180,anim:'raise',dist:260,run:(f,o)=>done(f,8,()=>{const x=o.x;addFx({type:'mark',x,life:22,col:'#ff8a1f'});done(f,22,()=>{addFx({type:'pillar',x,life:30,col:'#ff8a1f'});shake=10;sfx.hit();area(f,x,65,{dmg:16,launch:9,burn:90})})})},
  {name:'Băng Địa',hint:'Gai băng mọc lan về phía trước',cd:210,anim:'slam',dist:280,run:f=>{const x0=f.x,d=f.face;for(let i=0;i<8;i++)done(f,19+i*4,()=>{const x=x0+d*(70+i*55);addFx({type:'spike',x,life:44,col:'#9fe8ff',h:60+i*6});if(i%2===0)sfx.clash();area(f,x,40,{dmg:10,freeze:110},60)})}},
  {name:'Băng Hỏa Tương Sinh',hint:'Tuyệt kỹ: bão tuyết đóng băng rồi thiên thạch giáng xuống',ult:true,anim:'raiseLong',dist:260,run:(f,o)=>{f.inv=true;dark=100;
    done(f,10,()=>addFx({type:'snow',x:o.x,life:46,col:'#bfefff'}));
    done(f,28,()=>area(f,o.x,500,{dmg:8,freeze:75,hardIce:true,noFocus:true},400));
    done(f,44,()=>{const x=o.x;shot(f,{type:'meteor',x:x-f.face*260,y:470,vx:f.face*9.6,vy:-15,r:30,life:60,pierce:true,done:true,spec:{dmg:0},onGround:s=>{addFx({type:'pillar',x:s.x,life:36,col:'#ff8a1f'});for(const r of[70,150])addFx({type:'ring',x:s.x,y:20,r,life:24,col:'#ffb03a'});burst(s.x,30,'#ffb03a',50);shake=22;stop=9;area(f,s.x,130,{dmg:36,launch:9,burn:150,gb:true,noFocus:true},300)}})});
    done(f,88,()=>f.inv=false)}}
 ]});

// ───── Phong Linh Đao: đại đao tách thành song đao
function drawGlaive(J,edge,f){
  const{u,n}=axis(J),neck=mv(J.tip,u,-44),k=-f.face;
  W_(J.pommel,neck,6.5,edge);W_(J.pommel,neck,3.2,'#0d1408');
  shape([mv(neck,u,0,n,4*k),mv(neck,u,14,n,14*k),mv(neck,u,30,n,12*k),mv(J.tip,n,-8*k),mv(neck,u,24,n,-4*k),mv(neck,u,0,n,-4*k)],'#07040c',edge,2.4);
  W_(mv(neck,u,8,n,3*k),mv(neck,u,32,n,2*k),1.4,'#f2ffd9');
  g.strokeStyle=edge;g.lineWidth=2*cam.s;g.beginPath();const r=mv(neck,u,-5);g.arc(SX(r[0]),SY(r[1]),7*cam.s,0,7);g.stroke();
  shape([mv(J.pommel,n,4),mv(J.pommel,u,-10),mv(J.pommel,n,-4)],edge);
}
// lưỡi thứ hai nằm ở tay sau, chếch lên theo cẳng tay
function offBlade(J,f){const dx=J.h2[0]-J.e2[0],dy=J.h2[1]-J.e2[1],l=Math.hypot(dx,dy)||1,a=.65*f.face,c=Math.cos(a),s=Math.sin(a),x=dx/l,y=dy/l;return[J.h2,[J.h2[0]+(x*c-y*s)*f.w.len,J.h2[1]+(x*s+y*c)*f.w.len]]}
function drawTwin(J,edge,f){
  const[a,b]=offBlade(J,f);
  for(const q of[{guard:a,tip:b,pommel:mv(a,[(a[0]-b[0])/f.w.len,(a[1]-b[1])/f.w.len],10)},J])drawKatana(q,edge,f);
}
const WIND='rgba(150,230,60,.6)';
function crossCut(x,y,len,w){for(const a of[.7,-.7])lines.push({x,y,a,len,w,life:20,max:20,col:WIND})}
const windSkills=[
  {name:'Phong Linh Hộ Chiến',hint:'Gọi chuông gió: mỗi khi bạn đánh trúng, chuông phóng thêm phong nhận (12 giây)',cd:600,anim:'raise',dist:130,follow:true,run:f=>done(f,14,()=>{f.pet=720;f.petCd=0;sfx.clash();addFx({type:'ring',x:f.x-f.face*58,y:f.y+150,r:90,life:22,col:'#c8ff6a'})})},
  {name:'Xuyên Phong Bộ',hint:'Lướt xuyên qua đối thủ, vết gió nổ theo sau',cd:180,anim:'pierce',dist:220,run:(f,o)=>done(f,16,()=>{const len=Math.abs(o.x-f.x)+130;rush(f,len,7,{dmg:10,stun:50,noFocus:true});done(f,14,()=>{if(canBeHit(o))spawnField(f,o,4,3.5,3,true)})})},
  {name:'Song Phong Khai Nhận',hint:'Tuyệt kỹ: chém chữ thập rồi tách đại đao thành song đao bọc điện tím trong 9 giây',ult:true,anim:'leap',dist:150,follow:true,run:(f,o)=>{f.inv=true;dark=70;f.vy=9;
    done(f,36,()=>{const x=f.x+f.face*120;shake=18;sfx.clash();crossCut(x,85,520,13);for(const r of[80,160])addFx({type:'ring',x,y:80,r,life:24,col:'#c8ff6a'});burst(x,80,'#e6ffb8',36);area(f,x,150,{dmg:22,down:true,kb:7,gb:true,noFocus:true},240)});
    done(f,54,()=>{f.w=TWIN;f.formT=540;f.trail=[];f.prev=null;f.inv=false;burst(f.x,f.y+80,'#c77dff',40);shake=12;for(let i=-1;i<=1;i++){bolt(f.x+i*110+(Math.random()-.5)*50,500,f.x+i*26,i?4:70,20,7);bolts[bolts.length-1].col='#a94dff'}say('Song đao!',60)})}}
 ];
const cut2=(a,b,c)=>K([.2,a],[.45,b],[.7,c]);
weapon({id:'twin',name:'Phong Linh Song Đao',accent:'#c8ff6a',trail:'200,255,106',lineCol:WIND,len:64,back:10,range:104,stop:56,speed:.84,power:1.15,from:0,draw:drawTwin,
 stance:P(18,45,90,20,75,36,-8,-34,-48,125),
 over:{
  s1:{n:'Song nhận I'},
  s2:{n:'Song nhận II',keys:cut2(P(6,40,60,-40,20,36,0,-32,-44,60),P(24,30,60,85,92,42,-4,-40,-50,40),P(26,20,40,100,130,42,-4,-40,-50,20))},
  s3:{n:'Song nhận III',next:'s4',keys:cut2(P(-10,160,205,140,190,24,-6,-30,-42,255),P(36,66,66,60,70,46,0,-40,-48,50),P(40,36,26,30,40,46,0,-40,-48,5))},
  s4:{n:'Song nhận IV',next:'s5',dur:20,hit:[.25,.65],dmg:7,kb:.6,lunge:20,keys:cut2(P(30,10,0,-20,10,44,-4,-36,-46,-40),P(8,105,112,95,100,34,-4,-30,-40,120),P(-8,155,175,150,170,24,-4,-28,-38,200))},
  s5:{n:'Giao phong',dur:30,hit:[.3,.65],dmg:12,kb:7,lunge:30,down:true,bloom:true,keys:cut2(P(-16,175,215,165,200,24,-8,-30,-45,260),P(40,70,60,75,68,56,2,-44,-50,45),P(44,40,20,45,30,56,2,-44,-50,0))},
  heavy:{n:'Thập tự trảm',lunge:70,bloom:true},
  pierce:cast(44,K([.22,P(-10,-55,35,-20,40,32,-12,-34,-50,-70)],[.42,P(34,95,96,-50,-30,66,0,-54,-62,96)],[.85,P(34,95,96,-50,-30,66,0,-54,-62,96)]))
 },
 segs:null,skills:windSkills});
const TWIN=WEAPONS.twin;delete WEAPONS.twin;
TWIN.segs=(J,f)=>[[J.guard,J.tip],offBlade(J,f)];
weapon({id:'wind',name:'Phong Linh Đao (đổi dạng)',accent:'#c8ff6a',trail:'200,255,106',lineCol:WIND,len:112,back:46,range:132,stop:92,from:.4,draw:drawGlaive,
 stance:P(12,25,75,35,75,30,-4,-28,-40,115),
 over:{
  s1:{n:'Phong trảm I'},s2:{n:'Phong trảm II'},
  s3:{n:'Phong trảm III',next:'s4',keys:thrust(0,26),hit:[.3,.68],lunge:30},
  s4:{n:'Phong trảm IV',next:'s5',dur:28,hit:[.3,.64],dmg:8,kb:.6,lunge:26,keys:BASE.s2.keys},
  s5:{n:'Phong trảm V',dur:36,hit:[.34,.66],dmg:13,kb:8,lunge:34,down:true,keys:BASE.heavy.keys.map(([u,p],i)=>[[.28,.5,.76][i],p])},
  pierce:cast(44,K([.22,P(-10,-55,35,20,70,32,-12,-34,-50,92)],[.42,LUNGE],[.85,LUNGE]))
 },
 skills:windSkills});
// ───── Máy tự đánh
const ai={cd:30,blk:0,seen:null};
function think(){
  const f=foe,o=me,d=Math.abs(o.x-f.x),to=Math.sign(o.x-f.x)||1;
  f.mx=0;f.block=false;
  if(o.state==='atk'&&o.m!==ai.seen){ai.seen=o.m;if(d<170&&Math.random()<.28)ai.blk=30}
  if(o.state!=='atk')ai.seen=null;
  if(shots.some(s=>s.o===o&&Math.abs(s.x-f.x)<120)&&Math.random()<.04)ai.blk=24;
  if(ai.blk>0){ai.blk--;f.block=true;return}
  if(f.state==='atk'){if(f.m.next&&f.t===8&&Math.random()<.4)attack(f,false);return}
  if(!canAct(f)||o.state==='dead')return;
  if(d>120)f.mx=to;
  if(--ai.cd>0){if(d<75)f.mx=-to;return}
  ai.cd=26+Math.random()*34;
  if(!canBeHit(o))return;
  if(d<135){const r=Math.random();if(r<.55)attack(f,false);else if(r<.72)attack(f,true);else if(r<.86)attack(f,false,true);else ai.blk=24}
  else if(d<230&&Math.random()<.3)attack(f,true,false,true);
  else if(d>200&&f.focus>=100)useSkill(f,2);
  else if(d>180&&Math.random()<.15)useSkill(f,Math.random()<.5?0:1);
}

// ───── Kịch bản tự đánh mẫu
function* wait(n){while(n-->0)yield}
function* until(c,max=150){while(!c()&&max-->0)yield}
function* approach(d){
  yield*until(()=>canAct(me)&&['idle','walk'].includes(foe.state),260);
  for(let i=0;i<240&&Math.abs(Math.abs(foe.x-me.x)-d)>8;i++){
    const to=Math.sign(foe.x-me.x)||1;me.mx=Math.abs(foe.x-me.x)>d?to:-to;
    if(Math.abs(me.x)>ARENA-5&&me.mx===Math.sign(me.x)){foe.x=clampX(me.x-Math.sign(me.x)*d);break}
    yield}
  me.mx=0;yield*wait(8);
}
function* chain(n){for(let i=1;i<n;i++){yield*until(()=>me.hit||me.state!=='atk',40);const cur=me.mk;attack(me,false);yield*until(()=>me.mk!==cur||me.state!=='atk',45)}}
const hits=()=>{let n=1,m=me.w.moves.s1;while(m.next&&n<8){m=me.w.moves[m.next];n++}return n};
function* sCombo(){yield*approach(me.w.range-4);attack(me,false);yield*chain(hits());yield*wait(30)}
function* sAir(){yield*approach(me.w.range-6);attack(me,true,true);yield*until(()=>me.hit,36);yield*wait(5);jump(me);yield*wait(8);attack(me,false);yield*chain(3);yield*until(()=>me.hit||me.state!=='atk',30);yield*wait(5);attack(me,true);yield*until(()=>me.y<=0&&me.state!=='atk',120)}
function* sHeavy(){yield*approach(me.w.range+10);yield*wait(12);attack(me,true);yield*wait(60);yield*approach(270);yield*wait(10);attack(me,true,false,true);yield*wait(55)}
function* sParry(){yield*approach(96);yield*wait(20);attack(foe,false);yield*wait(2);me.block=true;yield*until(()=>foe.state==='hit',30);me.block=false;yield*wait(8);attack(me,false);yield*chain(hits());yield*wait(30)}
const sSkill=i=>function*(){const s=me.w.skills[i];yield*approach(s.dist);yield*wait(14);me.cds[i]=0;me.focus=100;useSkill(me,i);yield*wait(16);yield*until(()=>me.state==='idle'&&!timers.some(q=>q.f===me),260);yield*wait(24);if(s.follow){yield*sCombo();if(me.formT){yield*approach(me.w.range);attack(me,true);yield*wait(50)}}};
function demos(){
  const w=WEAPONS[wid];
  return[
    ['all','Tất cả',null,'Diễn lần lượt mọi chiêu của vũ khí này'],
    ...w.skills.map((s,i)=>['k'+i,s.name,sSkill(i),`<b>Phím ${i+1}</b> · ${s.hint}`]),
    ['combo','Đòn thường',sCombo,'<b>J J J</b> · liên hoàn'],
    ['air','Không chiến',sAir,'<b>S+K, W, J J J, K</b> · hất tung, chém trên không, bổ xuống'],
    ['heavy','Đòn mạnh',sHeavy,'<b>K</b> và <b>Tiến + K</b>'],
    ['parry','Phản đòn',sParry,'<b>L đúng lúc</b> rồi phản công']
  ];
}
function refresh(){me.pet=0;if(me.formT)me.formT=1;foe.hp=foe.max;me.hp=me.max;me.focus=0;foe.focus=0;foe.burn=0;me.mx=0;me.block=false;if(Math.abs(me.x)>250||Math.abs(foe.x)>400)reset()}
function* repeat(list){for(;;)for(const fn of list){yield*wait(16);yield*fn();yield*wait(36);refresh()}}
let skill='all';
function pick(id){
  skill=id;setMode(true);
}
function chips(){
  const box=$('chips');box.textContent='';
  for(const[id,name]of demos()){const b=document.createElement('button');b.textContent=name;b.setAttribute('aria-pressed',String(id===skill));b.onclick=()=>pick(id);box.appendChild(b)}
}

function step(){
  frame++;
  if(shake>0)shake*=.85;if(labelT>0)labelT--;if(comboT>0&&--comboT===0)combo=0;
  for(const s of sparks){s.x+=s.vx;s.y+=s.vy;s.vy-=.35;s.vx*=.93;s.life--}sparks=sparks.filter(s=>s.life>0);
  for(const list of[lines,ghosts,bolts,fx])for(const q of list)q.life--;
  lines=lines.filter(l=>l.life>0);ghosts=ghosts.filter(q=>q.life>0);bolts=bolts.filter(q=>q.life>0);fx=fx.filter(q=>q.life>0);
  if(stop>0){stop--;return}
  if(dark>0)dark--;
  if(demo){foe.hp=Math.max(foe.hp,30);foe.mx=0;foe.block=false;script.next()}
  else{human();think()}
  update(me);update(foe);checkHit(me);checkHit(foe);updateWorld();
  if(overT>0){const w=me.state==='dead'?foe:me;if(overT<110&&w.y<=0&&canAct(w))set(w,'win');if(--overT===0)reset()}
}

// ───── Điều khiển
const held={},pressed=new Set();
const KEYS={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyS:'down',ArrowDown:'down',KeyW:'up',ArrowUp:'up',KeyJ:'slash',KeyK:'heavy',KeyL:'block',Space:'blink',KeyU:'sk0',KeyI:'ult'};
for(let i=1;i<=7;i++)KEYS['Digit'+i]=KEYS['Numpad'+i]='sk'+(i-1);
function press(k){if(!held[k])pressed.add(k);held[k]=true}
addEventListener('keydown',e=>{if(e.target.tagName==='SELECT')return;const k=KEYS[e.code];if(!k)return;if(demo){if(k==='slash'||k==='heavy')setMode(false);else return}e.preventDefault();if(!e.repeat)press(k)});
addEventListener('keyup',e=>{const k=KEYS[e.code];if(k)held[k]=false});
addEventListener('blur',()=>{for(const k in held)held[k]=false});
function human(){
  const f=me;
  if(f.inv){f.mx=0;f.block=false;pressed.clear();return}
  f.mx=(held.right?1:0)-(held.left?1:0);f.block=!!held.block;
  const fwd=f.mx===f.face,dn=!!held.down;
  if(pressed.has('up'))jump(f);
  if(pressed.has('slash'))attack(f,false,dn,fwd);
  if(pressed.has('heavy'))attack(f,true,dn,fwd);
  if(pressed.has('blink'))blink(f);
  for(let i=0;i<f.w.skills.length;i++)if(pressed.has('sk'+i))useSkill(f,i);
  if(pressed.has('ult'))useSkill(f,f.w.skills.findIndex(s=>s.ult));
  pressed.clear();
}
function bindPad(b){
  const k=b.dataset.k;
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('on');press(k)});
  const up=()=>{b.classList.remove('on');held[k]=false};
  b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('lostpointercapture',up);
  b.addEventListener('contextmenu',e=>e.preventDefault());
}
document.querySelectorAll('.pad button').forEach(bindPad);
const touch=matchMedia('(pointer: coarse)').matches;
function setMode(d){
  demo=d;pressed.clear();for(const k in held)held[k]=false;reset();
  const list=demos(),sk=list.find(k=>k[0]===skill)||list[0];
  script=repeat(sk[2]?[sk[2]]:[...me.w.skills.map((s,i)=>sSkill(i)),sCombo,sAir]);
  $('keys').innerHTML=sk[3];chips();$('skills').hidden=!d;$('mode').textContent=d?'Tự chơi':'Xem đánh mẫu';
  $('dpad').hidden=$('acts').hidden=d||!touch;$('sk').hidden=d;
  const box=$('sk');box.textContent='';
  me.w.skills.forEach((s,i)=>{const b=document.createElement('button');b.dataset.k='sk'+i;b.title=s.name;b.textContent=i+1;b.setAttribute('aria-label',s.name);bindPad(b);box.appendChild(b)});
  label='';labelT=0;
}
for(const w of Object.values(WEAPONS)){const o=document.createElement('option');o.value=w.id;o.textContent=w.name;$('weapon').appendChild(o)}
$('weapon').onchange=e=>{wid=e.target.value;skill='all';setMode(demo);fillHelp();e.target.blur()};
function fillHelp(){$('skillRows').innerHTML=WEAPONS[wid].skills.map((s,i)=>`<tr><td>Phím ${i+1}</td><td><b>${s.name}</b>. ${s.hint}${s.ult?' (cần đầy thanh Tập trung)':''}</td></tr>`).join('')}
let speed=1;
$('slow').onclick=e=>{speed=speed===1?.4:1;e.currentTarget.textContent='Chậm: '+(speed<1?'bật':'tắt');e.currentTarget.setAttribute('aria-pressed',String(speed<1));e.currentTarget.blur()};
$('mode').onclick=e=>{setMode(!demo);e.currentTarget.blur()};
$('helpBtn').onclick=e=>{$('help').hidden=!$('help').hidden;e.currentTarget.blur()};
$('close').onclick=()=>{$('help').hidden=true};
$('snd').onclick=e=>{soundOn=!soundOn;if(soundOn){ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume()}e.currentTarget.textContent='Tiếng: '+(soundOn?'bật':'tắt');e.currentTarget.blur()};

// ───── Vẽ
let W=0,H=0,dpr=1,cam={x:0,s:1,gy:0},hudTop=100;
function resize(){dpr=Math.min(2,devicePixelRatio||1);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*dpr;cv.height=H*dpr}
addEventListener('resize',resize);
const SX=x=>(x-cam.x)*cam.s+W/2,SY=y=>cam.gy-y*cam.s;
function drawFighter(f){
  const J=joints(f),acc=f.foe?'#ff4358':f.w.accent,w=f.w,ice=f.state==='frozen';
  g.fillStyle='rgba(0,0,0,.4)';g.beginPath();g.ellipse(SX(f.x),cam.gy+4,Math.max(12,40-f.y*.15)*cam.s,5*cam.s,0,0,7);g.fill();
  if(f.trail.length>1)for(let i=1;i<f.trail.length;i++){const a=f.trail[i-1],b=f.trail[i];poly([[SX(a[0][0]),SY(a[0][1])],[SX(a[1][0]),SY(a[1][1])],[SX(b[1][0]),SY(b[1][1])],[SX(b[0][0]),SY(b[0][1])]],`rgba(${f.foe?'255,80,100':w.trail},${i/f.trail.length*.7})`)}
  if(!f.cloth.length)for(let i=0;i<7;i++)f.cloth.push([J.head[0],J.head[1]]);
  f.cloth[0]=[J.head[0]-f.face*8,J.head[1]+3];
  for(let i=1;i<f.cloth.length;i++){const p=f.cloth[i],q=f.cloth[i-1];if(!ice){p[0]-=f.face*2.4;p[1]+=Math.sin(frame*.2+i)*.7-.7}const dx=p[0]-q[0],dy=p[1]-q[1],d=Math.hypot(dx,dy)||1;p[0]=q[0]+dx/d*8;p[1]=Math.max(3,q[1]+dy/d*8)}
  g.strokeStyle=acc;g.lineCap='round';for(let i=1;i<f.cloth.length;i++){g.lineWidth=(7-i)*.9*cam.s;g.beginPath();g.moveTo(SX(f.cloth[i-1][0]),SY(f.cloth[i-1][1]));g.lineTo(SX(f.cloth[i][0]),SY(f.cloth[i][1]));g.stroke()}
  if(w.cape)drawCape(f,J,ice);
  if(w.sheath&&f.state!=='down'&&f.state!=='dead')W_([f.x+f.face*10,J.hip[1]+5],[f.x-f.face*52,J.hip[1]-24],5,'#07040c');
  drawAura(f,J,true);
  g.save();g.translate(-f.face*1.8,-1.2);body(J,acc,acc);g.restore();
  const flash=f.flash>3,c=flash?'#fff':ice?'#2b5f7a':'#07040c';
  body(J,c,flash?'#fff':ice?'#3b7f9c':'#120a1c');
  if(w.cape)shape([[J.head[0]-f.face*2,J.head[1]+10],[J.head[0]-f.face*16,J.head[1]+30],[J.head[0]-f.face*40,J.head[1]+18+Math.sin(frame*.18)*5],[J.head[0]-f.face*18,J.head[1]+17],[J.head[0]-f.face*8,J.head[1]+7]],'#e5263a','#ff8a8a',1);
  if(!f.noWeapon)w.draw(J,acc,f);
  drawAura(f,J,false);
  if(f.pet>0&&(f.pet>120||f.pet%12<8))drawBell(petPos(f),f);
  if(w.shield&&!f.noShield)drawShield([J.h2[0]+f.face*6,J.h2[1]],acc);
  g.strokeStyle='#fff';g.lineWidth=2*cam.s;g.beginPath();g.moveTo(SX(J.head[0]+f.face*3),SY(J.head[1]+2));g.lineTo(SX(J.head[0]+f.face*10),SY(J.head[1]+3.5));g.stroke();
  if(ice){const x=f.x,y=f.y;shape([[x-48,y],[x-40,y+88],[x-18,y+150],[x+6,y+132],[x+30,y+158],[x+44,y+80],[x+50,y]],'rgba(150,225,255,.32)','rgba(220,248,255,.9)',2);W_([x-24,y+30],[x-6,y+110],1.5,'rgba(255,255,255,.7)')}
}
// điện tím bao quanh khi ở dạng song đao; đổi hình mỗi 3 khung
function zig(a,b,j){const p=[a],n=7,dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;for(let i=1;i<n;i++){const o=(Math.random()-.5)*j;p.push([a[0]+dx*i/n-dy/l*o,Math.max(1,a[1]+dy*i/n+dx/l*o)])}p.push(b);return p}
function auraArcs(f,J){
  const keys=['head','chest','hip','h1','h2','e1','k1','k2','f1','f2'],any=()=>J[keys[Math.random()*keys.length|0]];
  const out=[],ray=(p,len,j,back,w)=>{const a=Math.random()*6.283;out.push({p:zig(p,[p[0]+Math.cos(a)*len,Math.max(1,p[1]+Math.sin(a)*len)],j),back,w})};
  for(let i=0;i<7;i++)ray(any(),30+Math.random()*55,24,i<4,1.5);
  for(let i=0;i<3;i++)out.push({p:zig(any(),any(),30),back:false,w:1});
  for(const[a,b]of[[J.guard,J.tip],offBlade(J,f)])out.push({p:zig(a,b,16),back:false,w:1.2});
  for(const k of['f1','f2'])out.push({p:zig([J[k][0],f.y+3],[J[k][0]+(Math.random()-.5)*170,f.y+3],14),back:false,w:1});
  return out;
}
function drawAura(f,J,back){
  if(f.formT<=0)return;
  if(back){
    if(!f.aura||frame-f.auraAt>=3||frame<f.auraAt){f.aura=auraArcs(f,J);f.auraAt=frame}
    const x=SX(J.chest[0]),y=SY(J.chest[1]),r=105*cam.s,gr=g.createRadialGradient(x,y,4,x,y,r);gr.addColorStop(0,'rgba(170,70,255,.45)');gr.addColorStop(1,'rgba(120,40,255,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);
  }
  g.lineJoin='round';g.lineCap='round';
  for(const a of f.aura||[]){if(a.back!==back)continue;
    for(const[w,c]of[[6,'rgba(150,50,255,.35)'],[2.4,'#b45cff'],[.9,'#fbeaff']]){g.strokeStyle=c;g.lineWidth=w*a.w*cam.s;g.beginPath();a.p.forEach((p,i)=>i?g.lineTo(SX(p[0]),SY(p[1])):g.moveTo(SX(p[0]),SY(p[1])));g.stroke()}}
}
// chuông gió treo dải giấy, lơ lửng sau vai
function drawBell([x,y],f){const sw=Math.sin(frame*.11)*7;
  dot([x,y],25+Math.sin(frame*.2)*2,'rgba(200,255,106,.18)');
  shape([[x-15,y-9],[x-12,y+6],[x-6,y+13],[x+6,y+13],[x+12,y+6],[x+15,y-9]],'rgba(225,255,170,.85)','#fff',1.8);
  W_([x,y+13],[x,y+22],2,'#c8ff6a');W_([x,y-9],[x+sw*.4,y-19],1.4,'#fff');dot([x+sw*.4,y-19],3,'#ffc24a');
  shape([[x+sw*.5-5,y-22],[x+sw*.5+5,y-22],[x+sw+5,y-44],[x+sw-5,y-42]],'#f4ffe0','#8fbf3a',1)}
// áo choàng trắng bay phía sau
function drawCape(f,J,still){
  const top=J.neck;
  if(!f.capePts)f.capePts=Array.from({length:7},()=>[top[0],top[1]]);
  const c=f.capePts;c[0]=[top[0]-f.face*6,top[1]];
  for(let i=1;i<c.length;i++){const p=c[i],q=c[i-1];if(!still){p[0]-=f.face*1.7;p[1]+=Math.sin(frame*.16+i*.8)*.8-1.5}const dx=p[0]-q[0],dy=p[1]-q[1],d=Math.hypot(dx,dy)||1;p[0]=q[0]+dx/d*13;p[1]=Math.max(6,q[1]+dy/d*13)}
  const back=c.map((p,i)=>[p[0]-f.face*i*4.5,p[1]-i*2.5]),front=c.map((p,i)=>[p[0]+f.face*i*1.5,Math.max(3,p[1]-i*5)]);
  shape(back.concat(front.reverse()),'rgba(226,240,255,.9)','#7fd6ff',1.5);
}
function glowLine(pts,w,col){for(const[k,c]of[[3,col],[1,'#fff']]){g.globalAlpha*=k>1?.5:1;g.strokeStyle=c;g.lineWidth=w*k*cam.s;g.lineJoin='round';g.lineCap='round';g.beginPath();pts.forEach((p,i)=>i?g.lineTo(SX(p[0]),SY(p[1])):g.moveTo(SX(p[0]),SY(p[1])));g.stroke();if(k>1)g.globalAlpha/=.5}}
function drawFx(e){
  const k=e.life/e.max,p=1-k;g.globalAlpha=Math.min(1,k*1.6);
  if(e.type==='ring'){g.strokeStyle=e.col;g.lineWidth=(2+9*k)*cam.s;g.beginPath();const r=e.r*(.35+.65*p)*cam.s;g.ellipse(SX(e.x),SY(e.y),r,r*(e.flat?.18:.7),0,0,7);g.stroke()}
  else if(e.type==='mark'){g.strokeStyle=e.col;g.lineWidth=2.5;g.beginPath();g.ellipse(SX(e.x),cam.gy,(20+40*k)*cam.s,(5+8*k)*cam.s,0,0,7);g.stroke()}
  else if(e.type==='lance'){const d=Math.sign(e.x2-e.x),h=e.w*k;shape([[e.x,e.y+h],[e.x2-d*45,e.y+h*.6],[e.x2,e.y],[e.x2-d*45,e.y-h*.6],[e.x,e.y-h]],e.col);W_([e.x,e.y],[e.x2-d*20,e.y],h*.5,'#fff')}
  else if(e.type==='chain'){const t=Math.min(1,p*2.4),x=lerp(e.x,e.x2,t),n=Math.floor(Math.abs(x-e.x)/16),d=Math.sign(e.x2-e.x);for(let i=0;i<=n;i++){g.strokeStyle=e.col;g.lineWidth=2.4*cam.s;g.beginPath();g.ellipse(SX(e.x+d*i*16),SY(e.y+Math.sin(i*.9+frame)*2),8*cam.s,(i%2?3:6)*cam.s,0,0,7);g.stroke()}shape([[x+d*22,e.y],[x,e.y+16],[x+d*6,e.y],[x,e.y-16]],e.col,'#fff')}
  else if(e.type==='pillar'){const h=380*Math.min(1,p*4);for(const[wd,c]of[[62,'rgba(255,80,20,.55)'],[38,'#ff9a2e'],[14,'#fff2b0']]){const pts=[];for(let i=0;i<=8;i++)pts.push([e.x-wd*k-Math.sin(i*1.7+frame*.6)*8,h*i/8]);for(let i=8;i>=0;i--)pts.push([e.x+wd*k+Math.sin(i*2.1+frame*.5)*8,h*i/8]);shape(pts,c)}}
  else if(e.type==='spike'){const h=e.h*Math.min(1,p*7);shape([[e.x-30,0],[e.x-18,h*.55],[e.x-9,h*.3],[e.x+2,h],[e.x+13,h*.4],[e.x+22,h*.65],[e.x+30,0]],'rgba(140,220,255,.75)','#eefcff')}
  else if(e.type==='drg'){g.globalAlpha=Math.min(1,k*2.5);dragonAlong(e.path,p*e.reach,e.len,e.R)}
  else if(e.type==='snow'){g.fillStyle=e.col;for(let i=0;i<90;i++){const x=e.x-220+((i*53+frame*13)%440),y=(((i*71-frame*(7+i%4))%340)+340)%340;g.beginPath();g.arc(SX(x),SY(y),(1+i%3)*cam.s*1.4,0,7);g.fill()}}
  g.globalAlpha=1;
}
function drawShot(s){
  const x=s.x,y=s.y,d=Math.sign(s.vx)||s.dir;
  if(s.type==='azure'){drawDragon(s.path,s.R||38);return}
  if(s.type==='gale'){const l=Math.hypot(s.vx,s.vy)||1,u=[s.vx/l,s.vy/l],n=[-u[1],u[0]],p=[x,y];
    shape([mv(p,u,18),mv(p,n,24,u,-10),mv(p,u,2),mv(p,n,-24,u,-10)],'rgba(200,255,106,.9)','#fff',1.6);W_(mv(p,u,-8),mv(p,u,-46),3,'rgba(200,255,106,.5)');return}
  if(s.type==='fire'||s.type==='meteor'){const r=s.type==='meteor'?42:s.r*.8,l=Math.hypot(s.vx,s.vy)||1;for(let i=6;i>0;i--)dot([x-s.vx/l*i*r*.5+(Math.random()-.5)*6,y-s.vy/l*i*r*.5+(Math.random()-.5)*6],r*(1-i/8),`rgba(255,${70+i*8},20,.45)`);dot([x,y],r,'#ff7a18');dot([x,y],r*.55,'#ffd24a');dot([x,y],r*.22,'#fff')}
  else if(s.type==='ice'){shape([[x+d*30,y],[x,y+10],[x-d*26,y+3],[x-d*44,y],[x-d*26,y-3],[x,y-10]],'#9fe8ff','#fff');for(let i=1;i<5;i++)dot([x-d*i*18,y+(Math.random()-.5)*18],3,'rgba(200,245,255,.8)')}
  else if(s.type==='wave'){shape([[x+d*26,2],[x-d*4,66],[x-d*10,30],[x-d*40,44],[x-d*34,2]],'rgba(255,225,74,.85)','#fff')}
  else if(s.type==='dragon'){const p=s.path||[];if(p.length>1){for(let i=1;i<p.length;i++)glowLine([p[i-1],[(p[i-1][0]+p[i][0])/2,(p[i-1][1]+p[i][1])/2+(i%2?14:-14)],p[i]],2+i*.55,'#ffd21f')}
    shape([[x+d*52,y+6],[x+d*14,y+28],[x-d*6,y+52],[x-d*8,y+22],[x-d*34,y+30],[x-d*18,y],[x-d*10,y-24],[x+d*20,y-12],[x+d*44,y-20],[x+d*28,y-2]],'#ffe14a','#fff',2.5);dot([x+d*16,y+8],5,'#fff')}
  else if(s.type==='shield'){g.save();g.translate(SX(x),SY(y));g.scale(Math.max(.25,Math.abs(Math.cos(s.age*.5))),1);g.translate(-SX(x),-SY(y));drawShield([x,y],s.o.w.accent);g.restore()}
  else if(s.type==='spear'||s.type==='rain'){const l=Math.hypot(s.vx,s.vy),u=[s.vx/l,s.vy/l],J={tip:mv([x,y],u,30),pommel:mv([x,y],u,-110),guard:mv([x,y],u,-10)};glowLine([J.pommel,J.tip],3,'#6ec8ff');drawSpear(J,'#6ec8ff')}
  else if(s.type==='crescent'){g.save();g.translate(SX(x),SY(y));g.scale(d*cam.s,cam.s);g.beginPath();g.arc(-10,0,66,-1.25,1.25);g.quadraticCurveTo(34,0,-10+66*Math.cos(1.25),-66*Math.sin(1.25));g.fillStyle='rgba(255,60,100,.85)';g.fill();g.strokeStyle='#fff';g.lineWidth=2.5;g.stroke();g.restore()}
}
function text(s,x,y,size,col,align,display){g.font=(display?'400 ':'600 ')+size+"px "+(display?"'Alfa Slab One','Be Vietnam Pro',serif":"'Be Vietnam Pro',system-ui,sans-serif");g.textAlign=align||'left';g.textBaseline='middle';g.lineWidth=Math.max(3,size/7);g.strokeStyle='rgba(7,4,12,.85)';g.lineJoin='round';g.strokeText(s,x,y);g.fillStyle=col;g.fillText(s,x,y)}
function hud(){
  const pad=16,bw=Math.min(360,W/2-pad-14),small=W<600;
  for(const f of[me,foe]){
    const r=f.foe,x=r?W-pad-bw:pad;
    g.fillStyle='rgba(7,4,12,.75)';g.fillRect(x,14,bw,14);
    const w=(bw-4)*f.hp/f.max;g.fillStyle=r?'#ff4358':'#ffc24a';g.fillRect(r?x+bw-2-w:x+2,16,w,10);
    text(f.name,r?x+bw:x,41,small?12:14,'#fff',r?'right':'left');
  }
  g.fillStyle='rgba(7,4,12,.75)';g.fillRect(pad,53,bw*.75,8);g.fillStyle=me.focus>=100?'#fff':me.w.accent;g.fillRect(pad+1,54,(bw*.75-2)*me.focus/100,6);
  // ô chiêu: số phím, mờ khi đang hồi
  me.w.skills.forEach((s,i)=>{const x=pad+i*25,y=67,ready=s.ult?me.focus>=100:me.cds[i]<=0;g.fillStyle=ready?me.w.accent:'rgba(7,4,12,.75)';g.fillRect(x,y,21,19);text(ready?String(i+1):s.ult?'★':String(Math.ceil(me.cds[i]/60)),x+10.5,y+10,11,ready?'#fff':'#9d8bb8','center')});
  if(me.formT>0){g.fillStyle='rgba(7,4,12,.75)';g.fillRect(pad,91,bw*.5,6);g.fillStyle=me.w.accent;g.fillRect(pad+1,92,(bw*.5-2)*me.formT/540,4)}
  const mid=Math.max(hudTop+42,Math.min(H*.34,220));
  if(labelT>0){g.globalAlpha=Math.min(1,labelT/20);text(label,W/2,mid,Math.min(32,W/(label.length*.62)),'#fff','center',true);g.globalAlpha=1}
  if(combo>1)text(combo+' liên kích',W-pad,62,small?16:20,'#ffc24a','right',true);
  if(overT>0&&overT<150)text(me.state==='dead'?'Thất bại':'Chiến thắng',W/2,H*.47,Math.min(54,W/9),'#ffc24a','center',true);
}
function render(){
  g.setTransform(dpr,0,0,dpr,0,0);
  const bar=$('bar');hudTop=bar.offsetTop+bar.offsetHeight;
  const dist=Math.abs(me.x-foe.x),view=Math.max(W<H?460:640,Math.min(960,dist+370));
  let ground=H*(!demo&&touch?(W<H?.66:.7):(W<H?.7:.84));
  if(demo)ground=Math.min(ground,H-$('skills').offsetHeight-6);
  const top=Math.max(me.y,foe.y)+215;
  const s=Math.max(.35,Math.min(W/view,H/420,(ground-hudTop+20)/top)),cx=Math.max(-ARENA+W/s/2-60,Math.min(ARENA-W/s/2+60,(me.x+foe.x)/2));
  cam.s=lerp(cam.s,s,.08);cam.x=lerp(cam.x,W/s>ARENA*2?0:cx,.1);cam.gy=ground;
  g.save();if(shake>.5)g.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
  background();
  if(dark>0){g.fillStyle=`rgba(6,0,18,${Math.min(.6,dark/40)})`;g.fillRect(-20,-20,W+40,H+40)}
  for(const q of ghosts){g.globalAlpha=q.life/36;body(q.j,q.col,q.col)}g.globalAlpha=1;
  for(const e of fx)if(!['pillar','spike','snow','drg'].includes(e.type))drawFx(e);
  drawFighter(foe);drawFighter(me);
  for(const e of fx)if(e.type==='pillar'||e.type==='spike'||e.type==='snow')drawFx(e);
  for(const s of shots)drawShot(s);
  for(const e of fx)if(e.type==='drg')drawFx(e);
  for(const b of bolts){g.globalAlpha=b.life/b.max;glowLine(b.p,b.w*.55,b.col||'#ffd21f');g.globalAlpha=1}
  for(const l of lines){const k=l.life/l.max,dx=Math.cos(l.a)*l.len/2,dy=Math.sin(l.a)*l.len/2,w=l.w*k;
    for(const[wd,c]of[[w*2.6,l.col||'rgba(160,100,255,.55)'],[w,'#fff']]){const nx=-Math.sin(l.a)*wd,ny=Math.cos(l.a)*wd;poly([[SX(l.x-dx),SY(l.y-dy)],[SX(l.x+nx),SY(l.y+ny)],[SX(l.x+dx),SY(l.y+dy)],[SX(l.x-nx),SY(l.y-ny)]],c)}}
  for(const p of sparks){g.strokeStyle=p.col;g.lineWidth=2.4*cam.s;g.beginPath();g.moveTo(SX(p.x),SY(p.y));g.lineTo(SX(p.x-p.vx*2),SY(p.y-p.vy*2-1));g.stroke()}
  g.restore();hud();
}
let last=0,acc=0;
function loop(t){acc+=Math.min(100,t-last)*speed;last=t;while(acc>=1000/60){step();acc-=1000/60}render();requestAnimationFrame(loop)}
resize();fillHelp();pick('all');cam.s=Math.min(W/640,H/420);
requestAnimationFrame(t=>{last=t;loop(t)});
// dùng cho kiểm thử
window.__demo={step,render,pick,setMode,demos,get me(){return me},get foe(){return foe},get timers(){return timers},get shots(){return shots},weapons:WEAPONS,use:id=>{wid=id;$('weapon').value=id;skill='all';fillHelp()},skill:i=>useSkill(me,i),hold:(k,v)=>{v?press(k):held[k]=false}};
})();