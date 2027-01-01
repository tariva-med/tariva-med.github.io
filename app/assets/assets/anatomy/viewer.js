// TARIVA MED 3D anatomy. The app draws the buttons; this draws the model and answers touches.
var Anatomy=(function(){
var stage=document.getElementById('stage'),over=document.getElementById('line'),tag=document.getElementById('tag'),pen=over.getContext('2d');
var gl,scene,camera,parts=[],byName={},head,ready=false,dirty=true,W=1,H=1,ratio=1,accent='#5eead4';
var focus='all',base=2,extra={},hidden={},only=null,chosen=null,gone=[],groups={},members={},divided={},splitWhole={},pins=[];
var eye={yaw:0,pitch:.1,dist:3,x:0,y:0,z:0},goal=null,spin={yaw:0,pitch:0},home=null;
function tell(m){var s=JSON.stringify(m);if(window.Host)Host.postMessage(s);else (window.said=window.said||[]).push(m)}
window.onerror=function(m){tell({t:'error',m:String(m)})};

function start(){try{gl=new THREE.WebGLRenderer({canvas:stage,antialias:true,alpha:true,powerPreference:'high-performance'})}catch(e){tell({t:'unsupported'});return false}
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(32,1,.01,40);scene.add(camera);
 scene.add(new THREE.HemisphereLight(0xfff6ea,0x24393c,.52));var key=new THREE.DirectionalLight(0xfff4e6,.6);key.position.set(.55,.75,.9);camera.add(key);var side=new THREE.DirectionalLight(0xbfe6ff,.2);side.position.set(-1,.1,.5);camera.add(side);var rim=new THREE.DirectionalLight(0x8fe0ff,.3);rim.position.set(-.6,.5,-1);camera.add(rim);scene.fog=new THREE.Fog(0x07191c,1,9);
 stage.addEventListener('webglcontextlost',function(e){e.preventDefault();tell({t:'lost'})});size();window.addEventListener('resize',size);requestAnimationFrame(tick);return true}
function size(){W=window.innerWidth||1;H=window.innerHeight||1;ratio=Math.min(window.devicePixelRatio||1,2);gl.setPixelRatio(ratio);gl.setSize(W,H,false);camera.aspect=W/H;camera.updateProjectionMatrix();over.width=W*2;over.height=H*2;dirty=true;}

// Glass shows its edges more than its middle, so what runs inside it stays easy to see.
var Glass={value:1};
function material(colour,lift){var m=new THREE.MeshPhongMaterial({color:colour,shininess:22,specular:0x1c1c1c,side:THREE.DoubleSide,vertexColors:!lift});if(lift){m.polygonOffset=true;m.polygonOffsetFactor=-3;m.polygonOffsetUnits=-3}
 // edges turn darker, so one rib or vessel stands clear of the next
 else{m.onBeforeCompile=function(s){s.fragmentShader=s.fragmentShader.replace('#include <output_fragment>','outgoingLight*=mix(.42,1.0,smoothstep(0.0,.62,abs(dot(normalize(vViewPosition),normal))));\n#include <output_fragment>')};m.customProgramCacheKey=function(){return'edge'}}return m}
function glass(colour){var m=new THREE.MeshPhongMaterial({color:colour,transparent:true,opacity:.34,depthWrite:false,shininess:8,specular:0x111111,vertexColors:true});
 m.onBeforeCompile=function(s){s.fragmentShader=s.fragmentShader.replace('#include <output_fragment>','float rimK=pow(1.0-abs(dot(normalize(vViewPosition),normal)),2.0);diffuseColor.a*=.42+1.5*rimK;\n#include <output_fragment>')};m.customProgramCacheKey=function(){return'glass'};return m}
var QUIET=new THREE.Color(0x456164);

// Hollows and seams are drawn darker and warmer than what stands proud: the shading is measured when the model is made.
var DEEP={bones:[.30,.19,.11],muscles:[.52,.27,.26],organs:[.34,.20,.20],ligaments:[.44,.42,.38]};
// Softer than a paint box: the parts of one bone or organ, told apart.
var PARTS=['e0b872','7fb0cc','cd8478','9dbb78','b39bcb','dba76c','7dbba9','cf98b8','bcb06c','8f9cd2','cc7f97','8cc28c','c9c0ae'];
function load(info,data){head=info;var i,B=data;if(typeof data==='string'){var raw=atob(data),n=raw.length;B=new Uint8Array(n);for(i=0;i<n;i++)B[i]=raw.charCodeAt(i)}
 if(!gl&&!start())return;var nv=info.nv,ni=info.ni,pos=new Float32Array(nv*3),k=info.scale/32767,at=0,a,starts=new Uint8Array(nv);info.parts.forEach(function(p){starts[p[3]]=1});
 for(a=0;a<3;a++){var lo=at,hi=at+nv,run=0;for(i=0;i<nv;i++){if(starts[i])run=0;run=(run+(B[lo+i]|B[hi+i]<<8))&65535;pos[i*3+a]=(run<<16>>16)*k}at+=nv*2}
 var nor=new Int8Array(nv*3);for(i=0;i<nv;i++){var x=(B[at+i]<<24>>24)/127,y=(B[at+nv+i]<<24>>24)/127,z=1-Math.abs(x)-Math.abs(y);if(z<0){var ox=x;x=(1-Math.abs(y))*(x<0?-1:1);y=(1-Math.abs(ox))*(y<0?-1:1)}var l=Math.sqrt(x*x+y*y+z*z)||1;nor[i*3]=x/l*127;nor[i*3+1]=y/l*127;nor[i*3+2]=z/l*127}at+=nv*2;
 var ao=B.subarray(at,at+nv);at+=nv;var ilo=at,ihi=at+ni,list=info.parts,store={},c=0,nth={};
 function solid(p){var id=p[3];if(store[id])return store[id];var m=p[4],d=DEEP[p[1]]||[.45,.3,.3],col=new Uint8Array(m*3);for(var q=0;q<m;q++){var t=Math.min(1,ao[id+q]/255*1.06);t=t*t*(1.6-.6*t);for(var e=0;e<3;e++)col[q*3+e]=255*(d[e]+(1-d[e])*t)}
  return store[id]={p:new THREE.BufferAttribute(pos.subarray(id*3,(id+m)*3),3),n:new THREE.BufferAttribute(nor.subarray(id*3,(id+m)*3),3,true),c:new THREE.BufferAttribute(col,3,true),i:null}}
 // the corner lists are stored as steps back from the highest point used so far, afresh for each solid
 function corners(p){var S=solid(p);if(S.i)return S.i;var from=1e9,to=0;list.forEach(function(q){if(q[3]===p[3]&&q[6]==='b')q[5].forEach(function(r){from=Math.min(from,r[0]);to=Math.max(to,r[0]+r[1])})});var out=new Uint16Array(to-from),top=0;for(var q=from;q<to;q++){var v=top-(B[ilo+q]|B[ihi+q]<<8);out[q-from]=v;if(v===top)top++}S.i={from:from,a:out};return S.i}
 (function some(){var stop=performance.now()+24;while(c<list.length&&performance.now()<stop){var p=list[c],S=solid(p),I=corners(p),len=0;p[5].forEach(function(r){len+=r[1]});var ix=new Uint16Array(len),w=0;p[5].forEach(function(r){ix.set(I.a.subarray(r[0]-I.from,r[0]-I.from+r[1]),w);w+=r[1]});
   var g=new THREE.BufferGeometry();g.setAttribute('position',S.p);g.setAttribute('normal',S.n);g.setAttribute('color',S.c);g.setIndex(new THREE.BufferAttribute(ix,1));measure(g,ix);
   var part=p[6]==='p',tint=part?PARTS[(nth[p[7]]=(nth[p[7]]===undefined?-1:nth[p[7]])+1)%PARTS.length]:p[2],C=new THREE.Color('#'+tint);if(part)C.lerp(new THREE.Color('#'+(p[2]||'cdb183')),.28);var m=new THREE.Mesh(g,material(C,false));m.userData={name:p[0],layer:p[1],colour:C,solid:m.material,glass:null,quiet:null,mark:false,part:part,of:p[7]||null};if(p[8])divided[p[0]]=1;scene.add(m);parts.push(m);byName[p[0]]=m;if(p[7]&&!part)(members[p[7]]=members[p[7]]||[]).push(p[0]);if(part&&p[8])splitWhole[p[7]]=1;c++}
  tell({t:'progress',p:c/list.length});if(c<list.length)setTimeout(some,0);else{(info.pins||[]).forEach(function(q){var m=new THREE.Mesh(BEAD,material(new THREE.Color('#ffc861'),true)),v=q[1];m.position.set(v[0]*info.scale,v[1]*info.scale,v[2]*info.scale);m.userData={name:q[0],layer:'landmarks',colour:new THREE.Color('#ffc861'),solid:m.material,glass:null,quiet:null,mark:true,part:false,of:q[2],pin:true};scene.add(m);parts.push(m);pins.push(m);byName[q[0]]=m});done()}})()}
var BEAD=new THREE.SphereGeometry(1,14,10);
// The box and ball around the corners a structure really uses, since parts share their points.
function measure(g,ix){var a=g.attributes.position.array,b=new THREE.Box3(),v=new THREE.Vector3(),st=Math.max(1,Math.floor(ix.length/4000));for(var i=0;i<ix.length;i+=st){v.set(a[ix[i]*3],a[ix[i]*3+1],a[ix[i]*3+2]);b.expandByPoint(v)}b.expandByScalar(.0003);g.boundingBox=b;g.boundingSphere=b.getBoundingSphere(new THREE.Sphere())}
function done(){eye.yaw=head.view[0]*Math.PI/180;eye.pitch=head.view[1]*Math.PI/180;var core=parts.filter(function(m){return/bones|muscles|organs|ligaments/.test(m.userData.layer)&&!m.userData.pin});home=frameFor(core.length&&head.id!='heart'?core:parts);copy(eye,home);eye.dist*=1.35;eye.yaw-=.5;ready=true;show();draw();var px=new Uint8Array(4),c3=gl.getContext();c3.readPixels(0,0,1,1,c3.RGBA,c3.UNSIGNED_BYTE,px);fly(home,900);var has={};parts.forEach(function(m){var u=m.userData,q=u.pin?'points':u.part?'parts':u.layer;has[q]=(has[q]||0)+1});tell({t:'ready',layers:has,parts:parts.length})}
// Fill the screen from where the student is looking.
function frameFor(list){var b=new THREE.Box3();list.forEach(function(m){if(m.userData.pin){var q=home?home.r*.12:.01;b.expandByPoint(m.position.clone().addScalar(q));b.expandByPoint(m.position.clone().addScalar(-q))}else b.union(m.geometry.boundingBox)});var c=b.getCenter(new THREE.Vector3()),r=b.getSize(new THREE.Vector3()).length()/2,a=eye.yaw,e=eye.pitch,R=new THREE.Vector3(Math.cos(a),0,-Math.sin(a)),U=new THREE.Vector3(-Math.sin(e)*Math.sin(a),Math.cos(e),-Math.sin(e)*Math.cos(a)),D=new THREE.Vector3(Math.cos(e)*Math.sin(a),Math.sin(e),Math.cos(e)*Math.cos(a)),tv=Math.tan(16*Math.PI/180),th=tv*W/H,far=0,v=new THREE.Vector3();
 for(var i=0;i<8;i++){v.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).sub(c);var d=v.dot(D);far=Math.max(far,Math.abs(v.dot(R))*.94/th+d*.8,Math.abs(v.dot(U))*1.08/tv+d*.8)}return{x:c.x,y:c.y,z:c.z,r:r,dist:Math.max(far,.02),yaw:a,pitch:e}}
function copy(a,b){['yaw','pitch','dist','x','y','z'].forEach(function(k){a[k]=b[k]})}
function fly(to,ms){var from={};copy(from,eye);var turn=((to.yaw-from.yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;goal={from:from,to:to,turn:turn,t0:performance.now(),ms:ms||650};spin.yaw=spin.pitch=0}

// What each view lights up, and what it is shown on. A name can also be a whole made of several structures.
function isIn(name,u){return!!name&&(u.name===name||(members[name]?members[name].indexOf(u.name)>=0:false))}
function whole(name){return byName[name]?byName[name].userData:null}
// what a part or point belongs to; a liver segment belongs to the liver, which is itself four lobes
function host(u){return whole(u.of)||(members[u.of]?whole(members[u.of][0]):null)}
function halved(u){return divided[u.name]||splitWhole[u.of]&&!u.part}
function role(m){var u=m.userData,l=u.layer;if(hidden[u.name]||u.of&&(u.part||u.pin)&&hidden[u.of])return'gone';
 if(u.pin){if(u.name===chosen||u.name===only)return'solid';if(!extra.parts||only&&!isIn(only,{name:u.of}))return'gone';var o=host(u);return o&&plain(o)==='solid'?'solid':'gone'}
 var split=extra.parts,now=chosen&&whole(chosen);if(now&&now.part&&!split)split=now.of===(u.part?u.of:u.name)||now.of===u.of;
 if(only){var t=whole(only);if(t&&t.part){if(u.part&&u.of===t.of)return u.name===only?'solid':'ghost';if(u.name===t.of||splitWhole[t.of]&&u.of===t.of)return'gone';return u.part||extra.alone||l==='cover'?'gone':'ghost'}
  if(t&&t.pin)return u.part?'gone':u.name===t.of?'solid':l==='cover'?'gone':'ghost';
  if(u.part)return split&&isIn(only,{name:u.of})?'solid':'gone';if(isIn(only,u))return split&&halved(u)&&!(splitWhole[u.of]&&only===u.name)?'gone':'solid';return l==='cover'||extra.alone?'gone':'ghost'}
 if(u.part){if(!split&&!(now&&now.part&&now.of===u.of))return'gone';var h=host(u);return h&&plain(h)==='solid'?'solid':'gone'}
 var q=plain(u);return q==='solid'&&halved(u)&&(extra.parts||now&&now.part&&(now.of===u.name||now.of===u.of))?'gone':q}
function plain(u){var l=u.layer;if(hidden[u.name])return'gone';if(isIn(chosen,u)||chosen&&whole(chosen)&&(whole(chosen).of===u.name||whole(chosen).part&&whole(chosen).of===u.of))return'solid';
 if(focus==='all')return l==='cover'?((extra.cover===undefined?head.cover:extra.cover)?'glass':'gone'):extra['no-'+l]?'gone':'solid';
 if(l===focus)return l==='cover'?'glass':'solid';if(l==='cover'&&focus==='organs'&&head.cover)return'glass';
 if(l==='cover'||base===0)return'gone';
 if(l==='bones')return'quiet';if(base===1)return l==='ligaments'&&focus==='muscles'?'quiet':'gone';
 var thin=/arteries|veins|nerves|lymph/.test(focus);if(l==='muscles'||l==='organs')return thin?'glass':focus==='organs'&&l==='muscles'?'gone':'glass';return'gone'}
function show(){parts.forEach(function(m){var u=m.userData,r=role(m);u.role=r;m.visible=r!=='gone';if(!m.visible)return;
  if(r==='solid')m.material=u.solid;else if(r==='quiet')m.material=u.quiet||(u.quiet=material(u.colour.clone().lerp(QUIET,.55),false));else{m.material=u.glass||(u.glass=glass(u.colour.clone().lerp(new THREE.Color(0xffffff),.12)));m.material.opacity=r==='ghost'?.1:u.layer==='cover'?.42:u.layer==='organs'?.24:.42}
  m.renderOrder=r==='glass'||r==='ghost'?2:u.mark?1:0;var on=isIn(chosen,u);u.solid.color.copy(u.colour);if(on)u.solid.color.lerp(new THREE.Color(accent),u.pin?.9:.5);u.solid.emissive.set(on?accent:0).multiplyScalar(on?.1:0)});dirty=true;pin()}

// ---- label ----
var anchor=null;
// The label points at the side of the structure that faces the student.
function pin(){anchor=null;var L=chosen?those(chosen).filter(function(m){return m&&m.visible}):[];if(!L.length){tag.style.opacity=0;return}tag.textContent=chosen;tag.style.opacity=1;if(L[0].userData.pin){anchor=L[0].position.clone();return}
 var b=new THREE.Box3(),c=new THREE.Vector3(),dir=new THREE.Vector3(),v=new THREE.Vector3(),best=1e9;L.forEach(function(m){b.union(m.geometry.boundingBox)});b.getCenter(c);var rad=b.getSize(v).length()/2;camera.getWorldDirection(dir);
 L.forEach(function(m){var p=m.geometry.attributes.position,ix=m.geometry.index,step=Math.max(1,Math.floor(ix.count*L.length/2400));for(var i=0;i<ix.count;i+=step){v.fromBufferAttribute(p,ix.getX(i));var deep=v.clone().sub(c).dot(dir),off=Math.sqrt(Math.max(0,v.distanceToSquared(c)-deep*deep)),d=off+deep*.55;if(d<best){best=d;anchor=v.clone()}}})}
function label(){pen.clearRect(0,0,over.width,over.height);if(!anchor)return;var q=anchor.clone().project(camera);if(q.z>1){tag.style.opacity=0;return}tag.style.opacity=1;var x=(q.x+1)/2*W,y=(1-q.y)/2*H,w=tag.offsetWidth,h=tag.offsetHeight,left=x>W/2,tx=Math.max(10,Math.min(W-w-10,left?x-w-34:x+34)),ty=Math.max(10,Math.min(H-h-10,y-58));
 tag.style.transform='translate('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px)';pen.setTransform(2,0,0,2,0,0);pen.strokeStyle=accent;pen.lineWidth=1.5;pen.beginPath();pen.moveTo(Math.max(tx,Math.min(tx+w,x)),ty+h);pen.lineTo(x,y);pen.stroke();pen.fillStyle=accent;pen.beginPath();pen.arc(x,y,4,0,7);pen.fill();pen.setTransform(1,0,0,1,0,0)}

// ---- drawing: only when something changed ----
var slow=0,before=0;
function tick(now){requestAnimationFrame(tick);if(goal){var k=Math.min(1,(now-goal.t0)/goal.ms),e=k<0?0:1-Math.pow(1-k,3);eye.yaw=goal.from.yaw+goal.turn*e;['pitch','dist','x','y','z'].forEach(function(q){eye[q]=goal.from[q]+(goal.to[q]-goal.from[q])*e});if(k>=1)goal=null;dirty=true}
 else if(!down&&(Math.abs(spin.yaw)>.0004||Math.abs(spin.pitch)>.0004)){eye.yaw+=spin.yaw;eye.pitch=lim(eye.pitch+spin.pitch);spin.yaw*=.94;spin.pitch*=.9;dirty=true}
 if(!ready)return;if(!dirty){before=0;return}dirty=false;pace(now);draw()}
function draw(){if(!home)return;var a=eye.yaw,b=eye.pitch;camera.position.set(eye.x+eye.dist*Math.cos(b)*Math.sin(a),eye.y+eye.dist*Math.sin(b),eye.z+eye.dist*Math.cos(b)*Math.cos(a));camera.lookAt(eye.x,eye.y,eye.z);camera.near=Math.max(.002,eye.dist*.02);camera.far=eye.dist*4+4;var R=home.r;scene.fog.near=Math.max(.001,eye.dist-R*.25);scene.fog.far=eye.dist+R*3.2;var bead=Math.min(eye.dist*.0058,R*.02,.0028);pins.forEach(function(m){if(m.visible)m.scale.setScalar(chosen===m.userData.name?bead*1.5:bead)});camera.updateProjectionMatrix();camera.updateMatrixWorld();
 gl.render(scene,camera);label()}
// On a slower phone, draw a little softer rather than stutter while it turns.
function pace(now){if(before){slow=slow*.8+Math.min(400,now-before)*.2;if(slow>42&&ratio>.8){ratio=Math.max(.8,ratio-(slow>120?.6:.25));gl.setPixelRatio(ratio);gl.setSize(W,H,false);slow=16}}before=now}
// The side a structure shows: a surface is looked at from in front of it, a rounded thing from outside the body.
function facing(L){var n=new THREE.Vector3(),c=0;L.forEach(function(m){if(m.userData.pin)return;var N=m.geometry.attributes.normal,ix=m.geometry.index,st=Math.max(1,Math.floor(ix.count/1500));for(var i=0;i<ix.count;i+=st){var j=ix.getX(i);n.x+=N.getX(j);n.y+=N.getY(j);n.z+=N.getZ(j);c++}});if(!c)return null;n.divideScalar(c);if(Math.max(Math.abs(n.x),Math.abs(n.y),Math.abs(n.z))>1.5)n.divideScalar(127);return n.length()>.3?n.normalize():null}
// Whether enough of a structure can be seen from where the region opens.
function seen(L){var here={};copy(here,eye);copy(eye,home);draw();camera.updateMatrixWorld();var solid=parts.filter(function(m){return m.visible&&m.userData.role==='solid'&&!m.userData.pin}),mine=L.filter(function(m){return!m.userData.pin}),v=new THREE.Vector3(),o=camera.position.clone(),hit=0,all=0,total=0;
 mine.forEach(function(m){var p=m.geometry.attributes.position,ix=m.geometry.index,N=m.geometry.attributes.normal,w=new THREE.Vector3(),n=Math.max(3,Math.round(26/mine.length));for(var i=0;i<n;i++){var j=ix.getX(Math.floor((i+.5)/n*ix.count));v.fromBufferAttribute(p,j);w.fromBufferAttribute(N,j);var d=v.clone().sub(o),far=d.length();total++;if(d.dot(w)>=0)continue;ray.set(o,d.normalize());ray.far=far*.985;all++;if(!ray.intersectObjects(solid,false).length)hit++}});ray.far=Infinity;copy(eye,here);dirty=true;return all/total>.2&&hit/all>=.5}
function frameFrom(L,yaw,pitch){var a=eye.yaw,b=eye.pitch;eye.yaw=yaw;eye.pitch=pitch;var f=frameFor(L);eye.yaw=a;eye.pitch=b;return f}
function lim(p){return Math.max(-1.45,Math.min(1.45,p))}

// ---- fingers ----
var down=0,pts={},moved=0,last=null,t1=0,lastTap=0;
function middle(){var k=Object.keys(pts),x=0,y=0;k.forEach(function(i){x+=pts[i].x;y+=pts[i].y});x/=k.length;y/=k.length;return{x:x,y:y,d:k.length>1?Math.hypot(pts[k[0]].x-pts[k[1]].x,pts[k[0]].y-pts[k[1]].y):0}}
function press(e){try{stage.setPointerCapture(e.pointerId)}catch(x){}pts[e.pointerId]={x:e.clientX,y:e.clientY};down=Object.keys(pts).length;if(down===1){moved=0;t1=e.timeStamp}else moved=99;last=middle();goal=null;spin.yaw=spin.pitch=0}
function drag(e){if(!pts[e.pointerId])return;pts[e.pointerId]={x:e.clientX,y:e.clientY};var m=middle(),dx=m.x-last.x,dy=m.y-last.y;moved+=Math.abs(dx)+Math.abs(dy);
 if(down===1&&!(e.buttons&2)&&!e.shiftKey){if(moved>4){var s=3.4/Math.min(W,H);spin.yaw=-dx*s;spin.pitch=dy*s;eye.yaw+=spin.yaw;eye.pitch=lim(eye.pitch+spin.pitch)}}
 else{var u=eye.dist*.58/H*2*.5,right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1);eye.x-=(right.x*dx-up.x*dy)*u;eye.y-=(right.y*dx-up.y*dy)*u;eye.z-=(right.z*dx-up.z*dy)*u;if(m.d&&last.d)zoom(last.d/m.d);spin.yaw=spin.pitch=0}
 last=m;dirty=true}
function up(e){var tap=down===1&&moved<9&&e.timeStamp-t1<1500&&e.type==='pointerup';delete pts[e.pointerId];down=Object.keys(pts).length;if(down)last=middle();if(!tap)return;var now=e.timeStamp;if(now-lastTap<290){lastTap=0;var hit=find(e.clientX,e.clientY);if(hit){var f=frameFor([hit]);f.dist=Math.max(home.dist*.16,Math.min(f.dist*1.5,eye.dist*.62));fly(f)}else fly(home);return}lastTap=now;var m=find(e.clientX,e.clientY);choose(m?m.userData.name:null,true)}
stage.addEventListener('pointerdown',press);stage.addEventListener('pointermove',drag);stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);
function wheel(by){goal=null;zoom(by>0?1.1:.91);dirty=true}
stage.addEventListener('wheel',function(e){e.preventDefault();wheel(e.deltaY)},{passive:false});
// In the web app the touches come from the app, whose own buttons lie over the model.
function finger(type,id,x,y,time,second){if(!home)return;var e={type:type,pointerId:id,clientX:x,clientY:y,timeStamp:time,buttons:second?2:1};if(type==='pointerdown')press(e);else if(type==='pointermove')drag(e);else up(e)}
function zoom(k){eye.dist=Math.max(home?home.dist*.06:.05,Math.min(home?home.dist*2.2:9,eye.dist*k))}
// A fingertip is wider than a nerve: look around the touch, and prefer what the view is about.
var ray=new THREE.Raycaster();
function find(x,y){var best=null,score=1e9,seen=parts.filter(function(m){return m.visible&&m.userData.role!=='ghost'}),rings=[[0,0]];[7,14].forEach(function(r){for(var i=0;i<8;i++)rings.push([Math.cos(i*.785)*r,Math.sin(i*.785)*r])});
 rings.forEach(function(o,i){if(i&&best&&score<1)return;ray.setFromCamera({x:(x+o[0])/W*2-1,y:1-(y+o[1])/H*2},camera);var hits=ray.intersectObjects(seen,false),first=null;for(var j=0;j<hits.length;j++){var r=hits[j].object.userData;if(r.role==='glass'){if(!first)first=hits[j];continue}if(hits[j+1]&&r.mark===false&&hits[j+1].object.userData.mark&&hits[j+1].distance-hits[j].distance<.002)continue;first=hits[j];break}
  if(!first)return;var u=first.object.userData,s=(u.role==='solid'?0:u.role==='quiet'?4:8)+(i?i<9?.5:1.5:0);if(u.pin)s-=2;else if(focus==='all'&&i)s+=9;if(s<score){score=s;best=first.object}});return best}
function told(name,touched){var u=name&&whole(name),m=!u&&members[name]?whole(members[name][0]):u;tell({t:'pick',name:name,layer:m?m.layer:null,of:u?u.of:null,touched:!!touched})}
function choose(name,touched){if(name&&!byName[name]&&!members[name])name=null;chosen=name;if(only&&name!==only)only=null;show();told(name,touched)}
function those(n){return byName[n]?[byName[n]]:(members[n]||[]).map(function(q){return byName[q]})}
function open(id){var s=document.createElement('script');s.src=id+'.js?'+Date.now();s.onerror=function(){tell({t:'missing'})};document.body.appendChild(s)}
return{load:load,open:open,finger:finger,wheel:wheel,
 view:function(f,b,e){focus=f;base=b;extra=e||{};only=null;if(chosen){var c=chosen,seen;chosen=null;seen=those(c).some(function(m){return role(m)!=='gone'});chosen=seen?c:null}show();told(chosen)},
 select:function(n){var L=those(n);if(!L.length)return;L.forEach(function(m){delete hidden[m.userData.name]});if(byName[n]&&byName[n].userData.of)delete hidden[byName[n].userData.of];chosen=n;show();var f=frameFor(L);f.dist=Math.max(home.dist*.2,Math.min(home.dist,f.dist*2.1));var way=facing(L);if(seen(L)){f.yaw=home.yaw;f.pitch=home.pitch}else if(way){f.yaw=Math.atan2(way.x,way.z);f.pitch=lim(Math.max(-1.1,Math.min(1.1,Math.asin(way.y))))}else{var out=new THREE.Vector3(f.x-home.x,f.y-home.y,f.z-home.z);if(out.length()>home.r*.18)f.yaw=Math.atan2(out.x,out.z)}f=Object.assign(frameFrom(L,f.yaw,f.pitch),{dist:0});f.dist=Math.max(home.dist*.2,Math.min(home.dist,frameFrom(L,f.yaw,f.pitch).dist*2.1));fly(f,800);told(n)},
 choose:function(n){choose(n)},
 isolate:function(n){only=n;chosen=n;show();if(n)fly(frameFor(those(n)),700)},
 hide:function(n){var u=whole(n);if(u&&(u.part||u.pin))n=u.of;those(n).forEach(function(m){hidden[m.userData.name]=1;gone.push(m.userData.name)});if(chosen===n)chosen=null;if(only===n)only=null;show();tell({t:'pick',name:null});tell({t:'hidden',n:Object.keys(hidden).length})},
 undo:function(){var n=gone.pop();while(n&&!hidden[n])n=gone.pop();if(n)delete hidden[n];show();tell({t:'hidden',n:Object.keys(hidden).length})},
 reset:function(){hidden={};gone=[];only=null;chosen=null;show();fly(home,700);tell({t:'pick',name:null});tell({t:'hidden',n:0})},
 look:function(yaw,pitch){fly({x:home.x,y:home.y,z:home.z,dist:home.dist,yaw:yaw*Math.PI/180,pitch:pitch*Math.PI/180},700)},
 colours:function(a){accent=a;show()},still:function(){goal&&copy(eye,goal.to);goal=null;dirty=true}}})();
(function(){var p=/[#&]pack=([a-z0-9-]+)/.exec(location.hash);if(p)Anatomy.open(p[1])})();
