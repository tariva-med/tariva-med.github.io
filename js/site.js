{
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const notes=document.getElementById('notes'),modes=notes.querySelectorAll('[data-set]'),isExam=()=>notes.classList.contains('exam');
modes.forEach(b=>b.addEventListener('click',()=>{notes.classList.toggle('exam',b.dataset.set==='exam');modes.forEach(m=>m.setAttribute('aria-pressed',m===b));strip()}));

// ---- ECG with the heart sounds under it. Times are in milliseconds from the QRS.
const sv=document.getElementById('strip');
const bump=(t,at,w,h)=>h*Math.exp(-(((t-at)/w)**2));
const ecg=t=>bump(t,-130,28,10)-bump(t,-22,7,7)+bump(t,0,9,56)-bump(t,22,8,14)+bump(t,275,46,16);
const sounds=[[-75,20,8],[50,26,28],[355,19,24],[505,24,10]],split=[[-75,20,8],[50,26,28],[345,12,22],[400,12,17],[505,24,10]];
function strip(){
  const w=sv.clientWidth,h=210,edge=w<700?6:20,from=-210,to=w<700?610:1500,sx=t=>edge+(t-from)/(to-from)*(w-edge*2),e0=78,s0=142;
  let a='',b='';
  for(let i=0;i<=1400;i++){
    const t=from+(to-from)*i/1400,beat=t>640?1:0,u=t-beat*850,list=beat?split:sounds;
    a+=(i?'L':'M')+sx(t).toFixed(1)+' '+(e0-ecg(u)).toFixed(1);
    let v=0;for(const[at,wd,am]of list)v+=bump(u,at,wd,am)*Math.sin((u-at)*.34+1);
    b+=(i?'L':'M')+sx(t).toFixed(1)+' '+(s0-v).toFixed(1);
  }
  const lab=(t,n,s)=>`<text x="${sx(t)}" y="188" text-anchor="middle">${n}</text>`+(s&&!isExam()?`<text class="sub" x="${sx(t)}" y="206" text-anchor="middle">${s}</text>`:'');
  let L=lab(-82,'S4')+lab(50,'S1')+lab(355,'S2')+lab(505,'S3');
  if(w>=700)L+=lab(768,'S4')+lab(900,'S1')+lab(1222,'S2','splits on inspiration')+lab(1355,'S3');
  sv.setAttribute('viewBox',`0 0 ${w} ${h}`);sv.innerHTML=`<path class="ecg" d="${a}"/><path class="snd" d="${b}"/>${L}`;
}
const fit=new ResizeObserver(strip);fit.observe(sv);

// ---- Ask TARIVA examples
const tabs=[...document.querySelectorAll('[role=tab]')],clip=document.querySelector('#o2 video');
const pick=t=>{tabs.forEach(b=>{const on=b===t;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;document.getElementById(b.getAttribute('aria-controls')).hidden=!on});if(t.id==='t2'&&!still)clip.play().catch(()=>{});else clip.pause()};
tabs.forEach((t,i)=>{
  t.addEventListener('click',()=>pick(t));
  t.addEventListener('keydown',e=>{const d={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];if(!d)return;e.preventDefault();const n=tabs[(i+d+tabs.length)%tabs.length];pick(n);n.focus()});
});

// ---- The liver clip plays while it's on screen, unless paused by hand
const reel=document.getElementById('reel'),hold=document.getElementById('hold');let held=still;
const say=()=>hold.textContent=reel.paused?'Play':'Pause';
hold.addEventListener('click',()=>{held=!reel.paused;held?reel.pause():reel.play().catch(()=>{})});
reel.addEventListener('play',say);reel.addEventListener('pause',say);say();
const watch=new IntersectionObserver(([e])=>{if(e.isIntersecting&&!held)reel.play().catch(()=>{});else reel.pause()},{threshold:.35});watch.observe(reel);

// ---- The goal chooser reorders what comes first, as the app does (StudyFormat.hubs)
const next=document.getElementById('next'),why=document.getElementById('why'),goals=document.querySelectorAll('[data-goal]');
const order={school:['cards','bank','osce','sounds','three','vr','audio'],usmle:['bank','cards','sounds','three','vr','osce','audio']};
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
const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'';let cur=zone==='Europe/London'?'gbp':zone.startsWith('Africa/')||!zone?'ngn':'usd',len=3;
const cash=n=>sign[cur]+(cur==='ngn'?Math.round(n).toLocaleString('en'):n.toFixed(2));
const bill=()=>{
  document.querySelector('[data-t=free]').textContent=sign[cur]+'0';
  for(const t of['plus','pro']){const n=cost[cur][t][len];document.querySelector(`[data-t=${t}]`).textContent=cash(n);document.querySelector(`[data-n=${t}]`).textContent=(len===1?'For a month, ':cash(n/len)+' a month, ')+use[t]}
  document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.m===len));document.querySelectorAll('[data-c]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===cur));
};
document.querySelectorAll('[data-m]').forEach(b=>b.addEventListener('click',()=>{len=+b.dataset.m;bill()}));
document.querySelectorAll('[data-c]').forEach(b=>b.addEventListener('click',()=>{cur=b.dataset.c;bill()}));bill();
}
