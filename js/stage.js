// The 3D stage: three phones, a tablet, the TARIVA hologram and a real 3D heart.
// The page's scroll position moves them from one pose to the next.
import * as T from './three.min.js';

const stage=document.getElementById('stage'),cv=document.getElementById('scene');
const still=matchMedia('(prefers-reduced-motion:reduce)');
const {lerp,clamp}=T.MathUtils,smooth=t=>t*t*(3-2*t);
const raw=c=>new T.Color(c).convertLinearToSRGB();     // colours for the hand-written shaders, as seen on screen

let gl;try{gl=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'})}catch(e){stage.classList.add('flat');throw e}   // no 3D here: show the still picture
gl.outputColorSpace=T.SRGBColorSpace;gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.05;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1,.1,60);cam.position.z=8;

// ---- Studio: soft boxes that show up as long reflections on metal and glass
{
  const room=new T.Scene();room.add(new T.Mesh(new T.SphereGeometry(20,24,16),new T.MeshBasicMaterial({color:0x05080f,side:T.BackSide})));
  const box=(w,h,x,y,z,c,k)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);room.add(m)};
  box(3,14,-9,2,4,0xffffff,7);box(2,12,10,1,2,0x7fb4ff,9);box(14,2.5,0,10,3,0xffffff,5);box(10,2,2,-9,4,0x2f6bff,3);box(2.4,8,4,3,11,0xffffff,.45);
  const pm=new T.PMREMGenerator(gl);scene.environment=pm.fromScene(room,.02).texture;pm.dispose();
}
const key=new T.DirectionalLight(0xffffff,1.6);key.position.set(-3,4,6);scene.add(key);
const rim=new T.DirectionalLight(0x6fb0ff,2.4);rim.position.set(5,2,-3);scene.add(rim);

// ---- Backdrop with a glow that follows the mood
const back=new T.Mesh(new T.PlaneGeometry(40,24),new T.ShaderMaterial({depthWrite:false,toneMapped:false,
  uniforms:{c:{value:raw(0x1650e6)},p:{value:[.62,.5]},r:{value:1}},
  vertexShader:'varying vec4 s;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);s=gl_Position;}',
  fragmentShader:`uniform vec3 c;uniform vec2 p;uniform float r;varying vec4 s;
  float h(vec2 v){return fract(sin(dot(v,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec2 u=s.xy/s.w*.5+.5;vec2 d=(u-p)*vec2(r,1.);float g=exp(-dot(d,d)*3.2);
  vec3 k=vec3(.02,.043,.094)+c*g*.44+c*.05*(1.-u.y);k+=(h(gl_FragCoord.xy)-.5)/200.;gl_FragColor=vec4(k,1.);}`}));
back.position.z=-9;back.renderOrder=-10;scene.add(back);

// ---- Building blocks
const rounded=(w,h,r)=>{const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s};
const slab=(w,h,d,r,b)=>{const g=new T.ExtrudeGeometry(rounded(w-2*b,h-2*b,r-b),{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:6,curveSegments:20});g.translate(0,0,-(d-2*b)/2);return g};
const face=(w,h,r)=>{const g=new T.ShapeGeometry(rounded(w,h,r),20),p=g.attributes.position,u=[];for(let i=0;i<p.count;i++)u.push(p.getX(i)/w+.5,p.getY(i)/h+.5);g.setAttribute('uv',new T.Float32BufferAttribute(u,2));return g};
const metal=new T.MeshStandardMaterial({color:0x8fa3c4,metalness:1,roughness:.24}),shellMat=new T.MeshPhysicalMaterial({color:0x14284f,metalness:.35,roughness:.42,clearcoat:.7,clearcoatRoughness:.25});
const black=new T.MeshBasicMaterial({color:0x020306}),lens=new T.MeshPhysicalMaterial({color:0x050a16,roughness:.05,clearcoat:1});
const shine=new T.MeshStandardMaterial({color:0,roughness:.1,metalness:0,envMapIntensity:1.5,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
const load=new T.TextureLoader(),maxA=Math.min(8,gl.capabilities.getMaxAnisotropy());
const pic=u=>{const t=load.load(u,()=>draw(true));t.colorSpace=T.SRGBColorSpace;t.anisotropy=maxA;t.minFilter=innerWidth<innerHeight&&T.LinearMipmapNearestFilter||T.LinearMipmapLinearFilter;return t};
const logo=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.strokeStyle=g.fillStyle='#b9d6ff';g.translate(128,128);g.save();g.rotate(-.42);g.lineWidth=7;g.beginPath();g.ellipse(0,0,104,40,0,0,7);g.stroke();g.restore();g.fillRect(-60,-64,120,30);g.fillRect(-15,-50,30,118);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t})();

function device(w,h,d,r,rim,tex){                       // w,h: the lit screen
  const g=new T.Group(),W=w+rim*2,H=h+rim*2;
  g.add(new T.Mesh(slab(W+.022,H+.022,d,r+rim+.011,.024),metal));
  const rear=new T.Mesh(face(W-.02,H-.02,r+rim),shellMat);rear.rotation.y=Math.PI;rear.position.z=-d/2-.0015;g.add(rear);
  const f=new T.Mesh(face(W-.012,H-.012,r+rim-.004),black);f.position.z=d/2+.0012;g.add(f);
  const s=new T.Mesh(face(w,h,r),new T.MeshBasicMaterial({map:tex,toneMapped:false}));s.position.z=d/2+.003;g.add(s);
  const gls=new T.Mesh(face(W-.012,H-.012,r+rim-.004),shine);gls.position.z=d/2+.005;gls.renderOrder=3;g.add(gls);
  const m=new T.Mesh(new T.PlaneGeometry(.3,.3),new T.MeshStandardMaterial({map:logo,transparent:true,roughness:.3,metalness:.6}));m.rotation.y=Math.PI;m.position.z=-d/2-.003;g.add(m);
  const btn=(y,l)=>{const b=new T.Mesh(slab(.02,l,.034,.009,.006),metal);b.position.set(W/2+.013,y,0);g.add(b)};btn(H*.2,.2);btn(H*.06,.13);
  g.userData={screen:s,W,H,d};scene.add(g);return g;
}
const PW=.95,PH=PW*2314/1030;
function phone(tex){
  const g=device(PW,PH,.092,.115,.024,tex),{H,W,d}=g.userData;
  const hole=new T.Mesh(new T.CircleGeometry(.02,24),black);hole.position.set(0,PH/2-.043,d/2+.0045);g.add(hole);
  const isl=new T.Mesh(slab(.34,.56,.05,.1,.012),shellMat);isl.position.set(W/2-.24,H/2-.35,-d/2-.012);g.add(isl);
  for(const y of[.13,-.13]){const l=new T.Mesh(new T.CylinderGeometry(.095,.095,.05,32),metal),k=new T.Mesh(new T.CylinderGeometry(.075,.075,.054,32),lens);for(const c of[l,k]){c.rotation.x=Math.PI/2;c.position.set(W/2-.24,H/2-.35+y,-d/2-.032);g.add(c)}}
  return g;
}
const tex={};for(const k of['assistant','study','exam','story','anatomy','word','topic'])tex[k]=pic(`img/screen-${k}.webp?v=3`);
const A=phone(tex.assistant),B=phone(tex.exam),C=phone(tex.story);

// The tablet plays a silent loop of the liver video
const film=document.createElement('video');Object.assign(film,{muted:true,loop:true,playsInline:true,preload:'auto',src:'media/liver-tablet.mp4'});film.setAttribute('playsinline','');film.setAttribute('muted','');
const cover=pic('img/liver-tablet.webp'),reel=new T.VideoTexture(film);reel.colorSpace=T.SRGBColorSpace;
const tab=device(2.9,2.9*.625,.08,.07,.062,cover);
film.addEventListener('playing',()=>{const m=tab.userData.screen.material;m.map=reel;m.needsUpdate=true},{once:true});
const roll=()=>{if(!still.matches)film.play().catch(()=>{})};roll();addEventListener('pointerdown',roll,{once:true});

// ---- The hologram, coming out of the first phone
const holo=new T.Group();A.add(holo);
const ball=n=>{const a=[];for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,r=Math.sqrt(1-y*y),t=i*2.399963;a.push(Math.cos(t)*r,y,Math.sin(t)*r)}return a};
const dots=(n,c,size,R)=>{
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ball(n).map(v=>v*R),3));
  return new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{c:{value:raw(c)},a:{value:1},s:{value:size},k:{value:1}},
    vertexShader:'uniform float s,k;varying float f;void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec3 n=normalize(mat3(modelViewMatrix)*position);f=.14+.86*pow(max(0.,n.z*.5+.5),1.6);gl_Position=projectionMatrix*v;gl_PointSize=s*k*(.6+.7*f)*8./-v.z;}',
    fragmentShader:'uniform vec3 c;uniform float a;varying float f;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c,smoothstep(.5,.18,d)*f*a);}'}));
};
const flare=(c,R)=>new T.Mesh(new T.PlaneGeometry(R*2,R*2),new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,toneMapped:false,uniforms:{c:{value:raw(c)},a:{value:1}},
  vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);float s=length(modelMatrix[0].xyz);v.xy+=position.xy*s;gl_Position=projectionMatrix*v;}',
  fragmentShader:'uniform vec3 c;uniform float a;varying vec2 u;void main(){float d=dot(u,u);float g=exp(-d*5.)*.5+exp(-d*60.);gl_FragColor=vec4(mix(c,vec3(1.),exp(-d*90.)),g*a*smoothstep(1.,.6,d));}'}));
const outer=dots(820,0x9fd2ff,5,.56),inner=dots(260,0x4aa3ff,4,.3),glow=flare(0x3f9bff,.95);
const rings=[];const ring=(r,w,arc,o,tilt)=>{const m=new T.Mesh(new T.TorusGeometry(r,w,6,120,arc),new T.MeshBasicMaterial({color:0x7cc0ff,transparent:true,opacity:o,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));m.userData={o};m.rotation.set(...tilt);rings.push(m);holo.add(m);return m};
ring(.68,.0022,Math.PI*2,.5,[1.32,.1,0]);ring(.74,.006,1.5,.85,[1.32,.1,1]);ring(.74,.006,.8,.7,[1.32,.1,3.6]);ring(.83,.0026,2.6,.5,[1.32,.1,5]);
holo.add(glow,outer,inner);
const crew=[['#ffc14d',0],['#b79cff',2.1],['#5fe3a8',4.2]].map(([c,o])=>{const g=new T.Group();g.add(flare(c,.24),dots(60,c,3.6,.075));g.userData={o};holo.add(g);return g});
const beam=new T.Mesh(new T.CylinderGeometry(.6,.3,.8,48,1,true),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,uniforms:{a:{value:1}},
  vertexShader:'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float a;varying float h;void main(){gl_FragColor=vec4(.25,.6,1.,a*.2*pow(1.-h,1.6));}'}));
beam.rotation.x=Math.PI/2;A.add(beam);
// A dark pool on the phone's screen, so the flat picture of the core gives way to the real one
const pool=new T.Mesh(new T.PlaneGeometry(1.1,1.1),new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,uniforms:{a:{value:1}},vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float a;varying vec2 u;void main(){float d=length(u);if(abs(u.x)>.86)discard;gl_FragColor=vec4(.012,.05,.12,a*smoothstep(1.,.62,d));}'}));
pool.position.set(0,.02,.0505);pool.renderOrder=1;A.add(pool);
beam.renderOrder=4;holo.traverse(o=>{o.renderOrder=5});

// ---- The heart from the app's 3D anatomy. It arrives after the page has settled.
const heart=new T.Group(),beat=new T.Group(),halo=flare(0x1fb6a6,1.5);halo.material.depthTest=true;halo.position.z=-1.1;heart.add(halo,beat);heart.visible=false;scene.add(heart);
const fetchHeart=()=>fetch('media/heart.bin?v=2').then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>{
  const[n,m]=new Uint32Array(b,0,2),q=new Int16Array(b,8,n*3),ix=new Uint16Array(b,8+n*6,m),no=new Int8Array(b,8+n*6+m*2,n*3),c=new Uint8Array(b,8+n*6+m*2+n*3,n);
  const tint=[0xd4232e,0x2f62dc,0xa34a42,0x8a2622].map(x=>new T.Color(x)),col=new Float32Array(n*3);for(let i=0;i<n;i++)tint[c[i]].toArray(col,i*3);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(q,v=>v/32767),3));g.setAttribute('normal',new T.Float32BufferAttribute(Float32Array.from(no,v=>v/127),3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(Array.from(ix));
  beat.add(new T.Mesh(g,new T.MeshPhysicalMaterial({vertexColors:true,roughness:.5,metalness:0,clearcoat:.55,clearcoatRoughness:.3,envMapIntensity:.9,side:T.DoubleSide})));draw(true)}).catch(()=>{});
document.readyState==='complete'?setTimeout(fetchHeart,400):addEventListener('load',()=>setTimeout(fetchHeart,400));
const pulse=t=>{const p=t/1000%1.05,b=(a,w)=>Math.exp(-(((p-a)/w)**2));return b(.12,.07)*.045+b(.36,.08)*.028};

// ---- Poses: [x, y, z, turn x, turn y, turn z, size]. A phone that changes what it
// shows turns right round on the way. H is the heart: [x, y, z, size].
const off=(x,y=0)=>[x,y,-3,0,0,0,.8];
const wide=[
  {A:[.86,-.1,1.1,-.06,.4,.03,.94],B:off(6),C:off(7),T:[2.2,.24,-.9,.03,-.4,0,.98],H:[1,0,1,0],h:[1,.42,.76],tone:0x1b56d8},
  {A:[.5,.05,0,-.03,.4,.02,.86],B:[1.5,-.04,.5,-.03,.1,0,.86],C:[2.54,.05,0,-.03,-.2,-.02,.86],T:[8,.4,-2,0,-1.2,0,.9],H:[1,0,1,0],h:[0,.2,.5],tone:0x5a2fc0,a:'study'},
  {A:[.98,-.08,.1,-.04,.5,.03,1],B:off(6),C:off(7),T:[8,.4,-2,0,-1.2,0,.9],H:[2.06,.02,1,.72],h:[0,.2,.5],tone:0x0c7d78,a:'anatomy'},
  {A:[.94,-.04,.9,-.04,.3,.02,.96],B:[2.1,.04,-.1,-.03,-.3,-.02,.98],C:off(7),T:[8,.4,-2,0,-1.2,0,.9],H:[5.4,.4,0,.3],h:[0,.2,.5],tone:0x1b56d8,a:'word',b:'topic'},
  {A:[1.5,-.84,.5,-1.08,0,.34,1],B:off(6),C:off(7),T:[7,.4,-3,0,-1,0,.9],H:[6,.4,0,0],h:[1,.96,1.16],tone:0x1b56d8}];
const tall=[
  {A:[-.34,.66,.6,-.05,.32,.02,.66],B:off(4),C:off(5),T:[.66,.94,-1.7,.03,-.34,0,.78],H:[0,.6,1,0],h:[1,.42,.76],tone:0x1b56d8},
  {A:[-.56,.6,-.3,-.03,.34,.02,.6],B:[0,.52,.5,-.03,0,0,.64],C:[.56,.6,-.3,-.03,-.34,-.02,.6],T:[2.5,.6,-2,0,-1.2,0,.6],H:[0,.6,1,0],h:[0,.2,.5],tone:0x5a2fc0,a:'study'},
  {A:[-.42,.56,-.1,-.03,.42,.03,.72],B:off(4),C:off(5),T:[2.5,.6,-2,0,-1.2,0,.6],H:[.36,.58,.9,.4],h:[0,.2,.5],tone:0x0c7d78,a:'anatomy'},
  {A:[-.3,.54,.5,-.03,.2,.015,.72],B:[.52,.6,-.3,-.03,-.24,-.015,.7],C:off(5),T:[2.5,.6,-2,0,-1.2,0,.6],H:[2.6,.6,0,.2],h:[0,.2,.5],tone:0x1b56d8,a:'word',b:'topic'},
  {A:[0,-.04,.4,-1.08,0,.3,.78],B:off(4),C:off(5),T:[4,.6,-3,0,-1,0,.6],H:[3,.6,0,0],h:[1,.96,1.16],tone:0x1b56d8}];
for(const p of[...wide,...tall])p.tone=raw(p.tone);
let poses=wide,w=0,h=0,seen=true,first=true,px=0,py=0,mx=0,my=0,last=0,pos=0;
const put=(o,a,b,t,i,q,turn=0)=>{const v=a.map((n,k)=>lerp(n,b[k],t)),f=i*.012;o.position.set(v[0],v[1]+Math.sin(q*.0009+i*2)*.022,v[2]);o.rotation.set(v[3]+my*.1+Math.sin(q*.0006+i)*f,v[4]+mx*.16+Math.cos(q*.0005+i)*f+turn,v[5]);o.scale.setScalar(v[6]);o.visible=Math.abs(v[0])<(poses===tall?2.6:4.9)};

// On phones the captions share one spot and fade from one to the next
const caps=[...document.querySelectorAll('.step')];
const captions=p=>{const on=getComputedStyle(caps[0]).position==='sticky';caps.forEach((c,k)=>{const o=on?clamp((.5-Math.abs(p-k))/.13,0,1):1;c.style.opacity=on?o:'';c.style.visibility=on&&!o?'hidden':'';c.firstElementChild.style.transform=on?`translateY(${((k-p)*26).toFixed(1)}px)`:''})};
function size(){
  w=cv.clientWidth;h=cv.clientHeight;const d=Math.min(devicePixelRatio||1,w<700?3:1.75);gl.setPixelRatio(d);gl.setSize(w,h,false);
  cam.aspect=w/h;const narrow=w/h<1;poses=narrow?tall:wide;shine.envMapIntensity=narrow?.7:1.5;
  cam.position.z=narrow?8*Math.max(1,.47/(w/h)):8*Math.max(1,1.62/(w/h));cam.updateProjectionMatrix();
  back.material.uniforms.p.value=narrow?[.5,.66]:[.68,.5];back.material.uniforms.r.value=narrow?.8:w/h;
  for(const o of[outer,inner,...crew.map(c=>c.children[1])])o.material.uniforms.k.value=d*h/800*(narrow?.8:1);
}
function draw(force,t=last){
  if(!w||(!seen&&!force))return;
  const box=stage.getBoundingClientRect(),max=poses.length-1,want=clamp(-box.top/(box.height-innerHeight),0,1)*max;
  captions(want);
  pos=still.matches||first?want:lerp(pos,want,.14);first=false;px+=(mx-px)*.06;
  const i=Math.min(max-1,Math.floor(pos)),e=smooth(clamp((pos-i-.18)/.64,0,1)),a=poses[i],b=poses[i+1],q=still.matches?0:t;
  const swap=(a.a||'')!==(b.a||'')&&!still.matches?e*Math.PI*2:0;   // the screen changes while its back is to you
  put(A,a.A,b.A,e,1,q,swap);put(B,a.B,b.B,e,2,q);put(C,a.C,b.C,e,4,q);put(tab,a.T,b.T,e,3,q);
  A.userData.screen.material.map=tex[(e<.5?a.a:b.a)||'assistant'];
  B.userData.screen.material.map=tex[(e<.5?a.b||b.b:b.b||a.b)||'exam'];
  const H=a.H.map((n,k)=>lerp(n,b.H[k],e)),there=H[3]>.02&&beat.children.length>0&&Math.abs(H[0])<4.6;heart.visible=there;
  if(there){heart.position.set(H[0],H[1]+Math.sin(q*.0008)*.03,H[2]);heart.scale.setScalar(H[3]*(1+(still.matches?0:pulse(q))));beat.rotation.set(.08+my*.2,(still.matches?-.25:Math.sin(q*.00036)*.6+.05)+mx*.5+(1-clamp(H[3]/.4,0,1))*2,0);halo.material.uniforms.a.value=.34}
  const o=lerp(a.h[0],b.h[0],smooth(clamp(a.h[0]>b.h[0]?e*2.2:e*2.2-1.2,0,1)));
  holo.visible=beam.visible=pool.visible=o>.01;holo.position.set(0,.03,lerp(a.h[1],b.h[1],e));holo.scale.setScalar(lerp(a.h[2],b.h[2],e)*(.55+.45*o));
  const s=q*.00022;outer.rotation.set(.4,s,0);inner.rotation.set(-.3,-s*1.7,0);
  outer.material.uniforms.a.value=o;inner.material.uniforms.a.value=o*.9;glow.material.uniforms.a.value=o*.95;beam.material.uniforms.a.value=o;pool.material.uniforms.a.value=o;
  beam.position.z=.05+holo.position.z*.42;beam.scale.set(1,holo.position.z*1.05,1);
  rings.forEach((r,k)=>{r.rotation.z+=still.matches?0:(k%2?-.004:.003);r.material.opacity=r.userData.o*o});
  crew.forEach(g=>{const n=s*2.2+g.userData.o;g.position.set(Math.cos(n)*.82,Math.sin(n)*.2,Math.sin(n)*.78);g.children[1].rotation.y=s*8;for(const c of g.children)c.material.uniforms.a.value=o});
  back.material.uniforms.c.value.copy(a.tone).lerp(b.tone,e);
  gl.render(scene,cam);stage.classList.add('lit');
}
const loop=t=>{if(!seen)return;last=t;draw(false,t);requestAnimationFrame(loop)};
new ResizeObserver(()=>{size();draw(true)}).observe(cv);
new IntersectionObserver(([e])=>{const on=e.isIntersecting;if(on&&!seen){seen=true;roll();requestAnimationFrame(loop)}else if(!on){seen=false;film.pause()}}).observe(stage);
if(matchMedia('(hover:hover)').matches)addEventListener('pointermove',e=>{mx+=((e.clientX/innerWidth*2-1)-mx)*.12;my+=((e.clientY/innerHeight*2-1)-my)*.12},{passive:true});
size();
if(still.matches){draw(true);addEventListener('scroll',()=>draw(true),{passive:true})}else requestAnimationFrame(loop);
