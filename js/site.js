{
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const notes=document.getElementById('notes'),modes=notes.querySelectorAll('[data-set]');let mode='study';
modes.forEach(b=>b.addEventListener('click',()=>{notes.classList.remove(mode);mode=b.dataset.set;notes.classList.add(mode);modes.forEach(m=>m.setAttribute('aria-pressed',m===b));strip()}));

// ---- The action potential, drawn to scale: milliseconds across, millivolts up
const sv=document.getElementById('strip');
const P=[[0,-70],[1.15,-70],[1.55,-55],[1.8,0],[1.98,30],[2.2,4],[2.5,-52],[2.85,-78],[3.15,-80],[3.8,-74],[4.5,-70.5],[5.4,-70]];
const slope=P.map((p,i)=>{if(!i||i===P.length-1)return 0;const l=(p[1]-P[i-1][1])/(p[0]-P[i-1][0]),r=(P[i+1][1]-p[1])/(P[i+1][0]-p[0]);return l*r<=0?0:2*l*r/(l+r)});
const volt=t=>{let i=P.findIndex(p=>p[0]>t)-1;if(i<0)return -70;const[a,b]=[P[i],P[i+1]],h=b[0]-a[0],u=(t-a[0])/h,v=u*u,w=v*u;return(2*w-3*v+1)*a[1]+(w-2*v+u)*h*slope[i]+(3*v-2*w)*b[1]+(w-v)*h*slope[i+1]};
const words={study:['Rest','Depolarization','Repolarization','After-hyperpolarization'],exam:['-70 mV','Sodium in','Potassium out','Slow potassium channels'],story:['All is quiet','Sodium rushes in','Potassium leaves','It overshoots, then settles']};
let sx,sy,dot,tail,t0=0,t1=5.4;
function strip(){
  const w=sv.clientWidth,h=230,e=w<700?2:20;[t0,t1]=w<700?[-1,4.5]:[0,5.4];sx=t=>e+(t-t0)/(t1-t0)*(w-e*2);sy=v=>24+(40-v)/125*(h-52);
  let d='';for(let i=0;i<=500;i++){const t=t0+(t1-t0)*i/500;d+=(i?'L':'M')+sx(t).toFixed(1)+' '+sy(volt(t)).toFixed(1)}
  const k=words[mode],tx=(x,y,s,a,c='')=>`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}"${c?` class="${c}"`:''}>${s}</text>`;
  sv.setAttribute('viewBox',`0 0 ${w} ${h}`);
  sv.innerHTML=`<path class="lvl" d="M${sx(t0)} ${sy(-55)}H${sx(t1)}"/><path class="ecg" d="${d}"/><path class="snd" d="${d}"/><circle class="dot" r="5"/>`
   +tx(sx(t0),sy(-70)+22,k[0],'start')+tx(sx(1.7)-12,sy(-8),k[1],'end')+tx(sx(2.24)+14,sy(-8),k[2],'start')+tx(sx(2.9),sy(-80)+22,k[3],w<700?'middle':'start')
   +tx(sx(1.98)+12,sy(30)-4,'+30 mV','start','sub')+tx(sx(t1),sy(-55)-7,'Threshold, -55 mV','end','sub');
  dot=sv.querySelector('.dot');tail=sv.querySelector('.snd');run(still?t1:now);
}
let now=0,on=false,was=0;
const run=t=>{now=t;const u=Math.min(t,t1);dot.setAttribute('cx',sx(u));dot.setAttribute('cy',sy(volt(u)));dot.style.opacity=still||t>t1?0:1;
  const L=tail.getTotalLength();let a=0,b=L;for(let i=0;i<14;i++){const m=(a+b)/2;tail.getPointAtLength(m).x<sx(u)?a=m:b=m}tail.style.strokeDasharray=`${a} ${L+9}`};
const tick=q=>{if(!on)return;run(t0+(now-t0+Math.min(60,q-was)/1000*(now>1.1&&now<3.2?.62:1.3))%(t1+2-t0));was=q;requestAnimationFrame(tick)};
new ResizeObserver(strip).observe(sv);
if(!still)new IntersectionObserver(([e])=>{const go=e.isIntersecting&&!on;on=e.isIntersecting;if(go){was=performance.now();requestAnimationFrame(tick)}}).observe(sv);

// ---- Ask TARIVA examples
const tabs=[...document.querySelectorAll('[role=tab]')],clip=document.querySelector('#o2 video');
const pick=t=>{tabs.forEach(b=>{const on=b===t;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;document.getElementById(b.getAttribute('aria-controls')).hidden=!on});if(t.id==='t2'&&!still)clip.play().catch(()=>{});else clip.pause()};
tabs.forEach((t,i)=>{
  t.addEventListener('click',()=>pick(t));
  t.addEventListener('keydown',e=>{const d={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];if(!d)return;e.preventDefault();const n=tabs[(i+d+tabs.length)%tabs.length];pick(n);n.focus()});
});

const tones=document.querySelectorAll('[data-say]');
tones.forEach(b=>b.addEventListener('click',()=>{tones.forEach(t=>t.setAttribute('aria-pressed',t===b));document.querySelectorAll('[data-said]').forEach(p=>p.hidden=p.dataset.said!==b.dataset.say)}));

// ---- The liver clip plays while it's on screen, unless paused by hand
const reel=document.getElementById('reel'),hold=document.getElementById('hold');let held=still;
const say=()=>hold.textContent=reel.paused?'Play':'Pause';
hold.addEventListener('click',()=>{held=!reel.paused;held?reel.pause():reel.play().catch(()=>{})});
reel.addEventListener('play',say);reel.addEventListener('pause',say);say();
const watch=new IntersectionObserver(([e])=>{if(e.isIntersecting&&!held)reel.play().catch(()=>{});else reel.pause()},{threshold:.35});watch.observe(reel);

// ---- The goal chooser reorders what comes first, as the app does (StudyFormat.hubs)
const next=document.getElementById('next'),why=document.getElementById('why'),goals=document.querySelectorAll('[data-goal]');
const order={school:['cards','bank','osce','sounds','vr','audio'],usmle:['bank','cards','sounds','vr','osce','audio']};
const reason={school:'The app opens on subjects and puts flashcards first. You can still open everything else.',usmle:'The app opens on body systems and puts the question bank first. You can still open everything else.',both:'The app opens on subjects, with everything for both exams.'};
goals.forEach(b=>b.addEventListener('click',()=>{
  const g=b.dataset.goal,items=[...next.children],was=new Map(items.map(e=>[e,e.getBoundingClientRect()]));
  goals.forEach(x=>x.setAttribute('aria-pressed',x===b));why.textContent=reason[g];
  (order[g]||order.school).forEach(w=>next.append(next.querySelector(`[data-w=${w}]`)));
  if(!still)items.forEach(e=>{const a=was.get(e),z=e.getBoundingClientRect(),x=a.left-z.left,y=a.top-z.top;if(x||y)e.animate([{transform:`translate(${x}px,${y}px)`},{transform:'none'}],{duration:420,easing:'cubic-bezier(.2,.7,.2,1)'})});
}));

// ---- Prices, the same as public.plans in the app
const cost={ngn:{plus:{1:1500,3:3600,12:10000},pro:{1:3000,3:7500,12:21000}},gbp:{plus:{1:3.99,3:9.99,12:22.99},pro:{1:7.99,3:19.99,12:42.99}},usd:{plus:{1:4.99,3:12.99,12:29.99},pro:{1:9.99,3:24.99,12:59.99}}};
const sign={ngn:'₦',gbp:'£',usd:'$'},use={plus:'for written exams',pro:'for the wards and the OSCE'};
const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'';const cur=zone==='Europe/London'?'gbp':zone==='Africa/Lagos'||!zone?'ngn':'usd';let len=3;
const cash=n=>sign[cur]+(cur==='ngn'?Math.round(n).toLocaleString('en'):n.toFixed(2));
const bill=()=>{
  document.querySelector('[data-t=free]').textContent=sign[cur]+'0';
  for(const t of['plus','pro']){const n=cost[cur][t][len];document.querySelector(`[data-t=${t}]`).textContent=cash(n);document.querySelector(`[data-n=${t}]`).textContent=(len===1?'For a month, ':cash(n/len)+' a month, ')+use[t]}
  document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.m===len));
};
document.querySelectorAll('[data-m]').forEach(b=>b.addEventListener('click',()=>{len=+b.dataset.m;bill()}));
bill();
}
