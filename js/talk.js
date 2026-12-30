// A short two-voice talk. It starts when the page opens; if the browser refuses sound, the first tap or key starts it.
const a=new Audio('audio/talk.mp3?v=1');a.preload='auto';
const keep={get:()=>{try{return sessionStorage.talk}catch(e){}},set:v=>{try{sessionStorage.talk=v}catch(e){}}};
const b=document.createElement('button');b.type='button';b.className='hush';b.setAttribute('aria-label','Stop the sound');
b.innerHTML='<svg viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M80,168H32a8,8,0,0,1-8-8V96a8,8,0,0,1,8-8H80l72-56V224Z"/><path d="M192,106.9a32,32,0,0,1,0,42.2"/><path d="M221.7,80a72,72,0,0,1,0,96"/></svg>';
document.querySelector('.top .btn').before(b);
const EV=['pointerup','touchend','click','keydown'],first=e=>{if(e.key==='Tab'||e.key==='Escape')return;start()};
let waiting=false;const wait=v=>{if(v===waiting)return;waiting=v;EV.forEach(n=>(v?addEventListener:removeEventListener)(n,first,{capture:true,passive:true}))};
const start=()=>a.play().then(()=>wait(false)).catch(e=>{if(e.name==='NotAllowedError')wait(true)});
a.addEventListener('play',()=>b.classList.add('on'));for(const n of ['pause','ended'])a.addEventListener(n,()=>b.classList.remove('on'));a.addEventListener('error',()=>wait(false));
b.addEventListener('click',()=>{a.pause();keep.set('shut')});   // they stopped it, so it stays quiet for this visit
if(keep.get()!=='shut'){if(document.hidden)document.addEventListener('visibilitychange',function f(){if(!document.hidden){document.removeEventListener('visibilitychange',f);start()}});else start()}
