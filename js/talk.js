// A short two-voice talk. It starts when the page opens. If the browser refuses sound, it starts at the first touch, click or key the browser accepts.
{
const a=new Audio('audio/talk.mp3?v=1');a.preload='auto';
const b=document.createElement('button');b.type='button';b.className='hush';b.setAttribute('aria-label','Stop the sound');
b.innerHTML='<svg viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M80,168H32a8,8,0,0,1-8-8V96a8,8,0,0,1,8-8H80l72-56V224Z"/><path d="M192,106.9a32,32,0,0,1,0,42.2"/><path d="M221.7,80a72,72,0,0,1,0,96"/></svg>';
document.querySelector('.top .wrap').append(b);
const EV=['pointerdown','mousedown','pointerup','touchend','click','keydown'],ua=navigator.userActivation,opt={capture:true,passive:true};
let done=false,busy=false,timer=0;
const stop=()=>{done=true;clearInterval(timer);EV.forEach(n=>removeEventListener(n,go,opt))};
const go=()=>{if(done||busy||document.hidden)return;busy=true;a.play().then(stop,()=>{}).finally(()=>{busy=false})};
a.addEventListener('play',()=>b.classList.add('on'));for(const n of ['pause','ended'])a.addEventListener(n,()=>b.classList.remove('on'));a.addEventListener('error',stop);
b.addEventListener('click',()=>{a.pause();stop()});   // quiet until the page is opened or refreshed again
EV.forEach(n=>addEventListener(n,go,opt));document.addEventListener('visibilitychange',go);
if(ua)timer=setInterval(()=>{if(ua.hasBeenActive)go()},200);   // catches a touch that landed before this script was ready
go();
}
