{
const root=document.documentElement, still=matchMedia('(prefers-reduced-motion:reduce)');
const isExam=()=>root.dataset.mode==='exam';
let kick=0;                       // the core spins up for a moment when the mode changes

// ---- Study / exam switch
const buttons=document.querySelectorAll('[data-set]');
const mark=()=>buttons.forEach(b=>{if(b.hasAttribute('aria-pressed'))b.setAttribute('aria-pressed',(b.dataset.set==='exam')===isExam())});
buttons.forEach(b=>b.addEventListener('click',()=>{
  const inSwitch=b.hasAttribute('aria-pressed');
  if(b.dataset.set==='exam')root.dataset.mode='exam';else delete root.dataset.mode;
  try{localStorage.setItem('mode',b.dataset.set)}catch(e){}
  kick=1;mark();strip();if(still.matches)frame(0);
  if(!inSwitch)document.querySelector('.act .btn:not([data-set="'+b.dataset.set+'"])')?.focus({preventScroll:true});
}));

// ---- The core: the app's hologram, drawn live
const cv=document.getElementById('core'),g=cv.getContext('2d');
const ball=n=>Array.from({length:n},(_,i)=>{const y=1-2*(i+.5)/n,r=Math.sqrt(1-y*y),a=i*2.399963;return[Math.cos(a)*r,y,Math.sin(a)*r]});
const shell=ball(860),inner=ball(220),small=ball(46);
const crew=[['Lumen',[255,193,77],0],['Pilot',[183,156,255],2.1],['Quill',[95,227,168],4.2]];
const blue=[92,180,255],ember=[255,150,76];
let W=0,H=0,m=isExam()?1:0,spin=0,last=0,seen=true;
const size=()=>{const d=Math.min(devicePixelRatio||1,2);W=cv.clientWidth;H=cv.clientHeight;cv.width=W*d;cv.height=H*d;g.setTransform(d,0,0,d,0,0)};
const rgba=(c,a)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
const cloud=(pts,x,y,R,ry,rx,c,s)=>{
  const cy=Math.cos(ry),sy=Math.sin(ry),cx=Math.cos(rx),sx=Math.sin(rx);
  for(const p of pts){
    const X=p[0]*cy+p[2]*sy,z=p[2]*cy-p[0]*sy,Y=p[1]*cx-z*sx,Z=p[1]*sx+z*cx,f=(Z+1)/2;
    g.fillStyle=rgba(c,.12+f*f*.88);const q=s*(.45+f*.75);g.fillRect(x+X*R-q/2,y+Y*R-q/2,q,q);
  }};
const glow=(x,y,r,c,a)=>{const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,rgba(c,a));q.addColorStop(1,rgba(c,0));g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)};
function frame(t){
  const dt=Math.min(60,t-last||16);last=t;
  m+=((isExam()?1:0)-m)*(still.matches?1:Math.min(1,dt/260));
  kick*=Math.pow(.997,dt);spin+=dt*(.00016+kick*.0032);
  const c=blue.map((v,i)=>v+(ember[i]-v)*m),lit=c.map(v=>v+(255-v)*.45);
  g.clearRect(0,0,W,H);
  const wide=W>560,x=W*(wide?.57:.5),y=H*.5,R=Math.min(W*(wide?.28:.29),H*.31);
  g.globalCompositeOperation='lighter';
  glow(x,y,R*2.1,c,.26);
  // instrument rings
  g.lineCap='round';
  for(let i=0;i<120;i++){const a=i/120*6.2832+spin*.25,l=i%10?R*.03:R*.075,r=R*1.82;g.strokeStyle=rgba(c,i%10?.28:.6);g.lineWidth=1;g.beginPath();g.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r);g.lineTo(x+Math.cos(a)*(r+l),y+Math.sin(a)*(r+l));g.stroke()}
  [[1.2,0,6.2832,1,.2,.4],[1.34,.4,1.5,2.4,.75,-.7],[1.34,2.9,.9,2.4,.5,-.7],[1.48,1.2,2.2,1.2,.6,.5],[1.48,4.4,1,1.2,.4,.5],[1.63,.2,.7,4,.42,-.35],[1.63,2.3,.5,4,.42,-.35],[1.63,4.3,.9,4,.42,-.35]]
    .forEach(([r,a,l,w,o,s])=>{g.strokeStyle=rgba(c,o);g.lineWidth=w;g.beginPath();g.arc(x,y,R*r,a+spin*s,a+l+spin*s);g.stroke()});
  cloud(shell,x,y,R,spin,.42,lit,Math.max(1.7,R/68));
  cloud(inner,x,y,R*.56,-spin*1.6,-.3,c,Math.max(1.3,R/88));
  glow(x,y,R*.5,c,.85);glow(x,y,R*.2,[255,255,255],1);
  // the crew, each on the same tilted orbit
  for(const[n,k,o]of crew){
    const a=spin*1.5+o,far=Math.sin(a)<0,px=x+Math.cos(a)*R*1.42,py=y+Math.sin(a)*R*.5+Math.cos(a)*R*.16,s=R*(.17+.05*Math.sin(a));
    glow(px,py,s*2.3,k,far?.3:.5);cloud(small,px,py,s,spin*4+o,.5,k,1.7);glow(px,py,s*.55,[255,255,255],.9);
    g.globalCompositeOperation='source-over';g.fillStyle=rgba(k,far?.65:1);g.font='700 16px Tinos,"Times New Roman",serif';g.textAlign='center';g.fillText(n,px,py+s+20);g.globalCompositeOperation='lighter';
  }
  g.globalCompositeOperation='source-over';
}
const loop=t=>{if(seen&&!still.matches){frame(t);requestAnimationFrame(loop)}};
const watch=new IntersectionObserver(e=>{const on=e[0].isIntersecting;if(on&&!seen){seen=true;requestAnimationFrame(loop)}else if(!on)seen=false});

// ---- ECG with the heart sounds under it. Times are in milliseconds from the QRS.
const sv=document.getElementById('strip');
const bump=(t,at,w,h)=>h*Math.exp(-(((t-at)/w)**2));
const ecg=t=>bump(t,-130,28,11)-bump(t,-22,7,8)+bump(t,0,9,62)-bump(t,22,8,15)+bump(t,275,46,17);
const sounds=[[-75,20,8],[50,26,30],[355,19,26],[505,24,10]];
const split=[[-75,20,8],[50,26,30],[345,12,24],[400,12,18],[505,24,10]];
function strip(){
  const w=sv.clientWidth,h=230,edge=w<700?16:48,x=isExam();
  const from=-210,to=w<700?610:1500,sx=t=>edge+(t-from)/(to-from)*(w-edge*2),e0=84,s0=156;
  let a='',b='';
  for(let i=0;i<=1400;i++){
    const t=from+(to-from)*i/1400,beat=t>640?1:0,u=t-beat*850,list=beat?split:sounds;
    a+=(i?'L':'M')+sx(t).toFixed(1)+' '+(e0-ecg(u)).toFixed(1);
    let v=0;for(const[at,wd,am]of list)v+=bump(u,at,wd,am)*Math.sin((u-at)*.34+1);
    b+=(i?'L':'M')+sx(t).toFixed(1)+' '+(s0-v).toFixed(1);
  }
  const lab=(t,n,s)=>`<text x="${sx(t)}" y="206" text-anchor="middle">${n}</text>`+(s&&w>=700&&!x?`<text class="sub" x="${sx(t)}" y="224" text-anchor="middle">${s}</text>`:'');
  let L=lab(-82,'S4')+lab(50,'S1')+lab(355,'S2')+lab(505,'S3');
  if(w>=700)L+=lab(768,'S4')+lab(900,'S1')+lab(1222,'S2',"splits on inspiration")+lab(1355,'S3');
  sv.setAttribute('viewBox',`0 0 ${w} ${h}`);
  sv.innerHTML=`<path class="ecg" d="${a}"/><path class="snd" d="${b}"/>${L}`;
}

// ---- Ask TARIVA examples
const tabs=[...document.querySelectorAll('[role=tab]')];
const pick=t=>{tabs.forEach(b=>{const on=b===t;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;document.getElementById(b.getAttribute('aria-controls')).hidden=!on})};
tabs.forEach((t,i)=>{
  t.addEventListener('click',()=>pick(t));
  t.addEventListener('keydown',e=>{const d={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];if(!d)return;e.preventDefault();const n=tabs[(i+d+tabs.length)%tabs.length];pick(n);n.focus()});
});

const fit=new ResizeObserver(()=>{size();strip();if(still.matches||!seen)frame(last)});
mark();size();strip();fit.observe(cv);fit.observe(sv);watch.observe(cv);
document.fonts?.ready.then(()=>{if(still.matches)frame(0)});
if(still.matches)frame(0);else requestAnimationFrame(loop);
}
