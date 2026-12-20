import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {VRMLoaderPlugin,VRMUtils} from '@pixiv/three-vrm';
import {VRMAnimationLoaderPlugin,createVRMAnimationClip} from '@pixiv/three-vrm-animation';

// ===== CONFIG: edit freely =====
const MODELS='https://raw.githubusercontent.com/pixiv/three-vrm/dev/packages/three-vrm/examples/models/';
const VRM_URLS=[MODELS+'VRM1_Constraint_Twist_Sample.vrm',MODELS+'AvatarSample_A.vrm'];let VRM_OK=VRM_URLS[0];
// fx = procedural fallback only [hipSway, armRaise, kneeBend, spin], used if a .vrma fails to load
const STYLEFX={breakdance:[.2,1.2,.5,1],hiphop:[.25,1,.4,0],groove:[.35,.6,.25,0],party:[.2,1.8,.3,0]};
let DANCE_LIBRARY=[];
async function loadManifest(){try{const r=await fetch('./dances/manifest.json');if(!r.ok)throw 0;DANCE_LIBRARY=(await r.json()).map(m=>({...m,style:m.style||'groove',fx:STYLEFX[m.style]||STYLEFX.groove}))}catch{}
 if(!DANCE_LIBRARY.length){say('dances/manifest.json not found - using procedural moves');DANCE_LIBRARY=Object.keys(STYLEFX).map(k=>({id:k,name:k,style:k,url:'',fx:STYLEFX[k]}))}}
const GENRES={afro:{bpm:104,k:'x..x..x...x..x..',sn:'....x.......x..x',h:'x.xxx.xxx.xxx.xx',b:['C2',,,'C2',,,'G1',,,'Bb1',,,'C2',,'D2',],sc:['C4','Eb4','F4','G4','Bb4']},
 cyber:{bpm:122,k:'x...x...x...x...',sn:'....x.......x...',h:'.x.x.x.x.x.x.x.x',b:['A1',,'A1','A1',,'A1',,'A1','F1',,'F1','F1',,'G1',,'G1'],sc:['A3','C4','E4','G4','B4']},
 house:{bpm:126,k:'x...x...x...x...',sn:'....x.......x...',h:'..x...x...x...x.',b:[,'G1',,'G1',,'G1',,'Bb1',,'C2',,'C2',,'D2',,'D2'],sc:['G3','Bb3','D4','F4','A4']},
 lofi:{bpm:84,k:'x.....x...x.....',sn:'........x.......',h:'x.x.x.x.x.x.x.xx',b:['D2',,,,,,'A1',,'Bb1',,,,'F1',,,],sc:['D4','F4','A4','C5','E5']}};
const SHOTS={wide:[[0,1.6,5.2],1],medium:[[0,1.3,3],1.15],close:[[.2,1.5,1.8],1.4],low_angle:[[0,.4,3.4],1.4],high_angle:[[0,3.6,4],1]};

// ===== helpers & state =====
const $=i=>document.getElementById(i),sin=Math.sin,cos=Math.cos,lerp=THREE.MathUtils.lerp,TAU=Math.PI*2;
const lib=id=>DANCE_LIBRARY.find(m=>m.id==id),say=t=>$('msg').textContent=t;
const S={scene:'club',combo:0,you:0,rival:0,recent:[],hold:0,tl:[],tlIdx:-1,shot:'wide',turn:0,lastBar:-1,slot:0};
let deck=[],mast={};try{mast=JSON.parse(localStorage.getItem('dd_mast'))||{}}catch{}
function initDeck(){let ids=[];try{ids=JSON.parse(localStorage.getItem('dd_deck'))||[]}catch{}
 deck=[0,1,2,3,4,5].map(i=>{const id=lib(ids[i])?ids[i]:DANCE_LIBRARY[i%DANCE_LIBRARY.length].id;return{id,m:mast[id]||0}})}
const saveDeck=()=>{deck.forEach(d=>mast[d.id]=d.m);try{localStorage.setItem('dd_mast',JSON.stringify(mast));localStorage.setItem('dd_deck',JSON.stringify(deck.map(d=>d.id)))}catch{}};
const locked=i=>i>0&&deck[i-1].m<30;

// ===== renderer / shared scene =====
const renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.toneMapping=THREE.ACESFilmicToneMapping;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(40,1,.1,80);camera.position.set(0,1.6,5.2);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.enabled=false;
scene.environment=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture;
const amb=new THREE.HemisphereLight(0x8070ff,0x201030,.6),key=new THREE.DirectionalLight(0xffffff,1.2);key.position.set(1,3,3);scene.add(amb,key);
const resize=()=>{renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()};addEventListener('resize',resize);resize();

// ===== 3 locations =====
const W={},beams=[],M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,...o}),mesh=(g,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);return o};
const add=(n,fn)=>{const g=new THREE.Group();g.visible=false;scene.add(g);fn(g);W[n]=g};
const beamMat=new THREE.MeshBasicMaterial({color:0x00e5ff,transparent:true,opacity:.08,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});let laser;
add('club',g=>{g.add(mesh(new THREE.CircleGeometry(8,64).rotateX(-Math.PI/2),M(0x0b0a16,{metalness:.9,roughness:.16})));
 for(let i=-1;i<2;i++){const l=new THREE.SpotLight(0x00e5ff,60,14,.5,.6,1.2);l.position.set(i*3,5,-1.5);l.target.position.set(0,1,0);g.add(l,l.target);
  const b=mesh(new THREE.ConeGeometry(.9,5,24,1,true),beamMat,i*3,2.5,-1.5);b.rotation.z=i*.35;g.add(b);beams.push(b)}
 laser=mesh(new THREE.TorusGeometry(3,.025,8,96).rotateX(Math.PI/2),new THREE.MeshBasicMaterial({color:0x00e5ff}),0,.05,0);g.add(laser)});
const sk=document.createElement('canvas');sk.width=4;sk.height=256;{const x=sk.getContext('2d'),gr=x.createLinearGradient(0,0,0,256);[['0','#1b1440'],['.45','#8a3a6b'],['.8','#ff9a4d'],['1','#ffd58a']].forEach(a=>gr.addColorStop(+a[0],a[1]));x.fillStyle=gr;x.fillRect(0,0,4,256)}
const skyTex=new THREE.CanvasTexture(sk);skyTex.colorSpace=THREE.SRGBColorSpace;
add('rooftop',g=>{g.add(mesh(new THREE.CylinderGeometry(6,6,.3,48),M(0x6b6b70,{roughness:.95}),0,-.15,0));
 for(let i=0;i<40;i++){const a=Math.random()*TAU,r=14+Math.random()*16,h=4+Math.random()*14;g.add(mesh(new THREE.BoxGeometry(2+Math.random()*3,h,2+Math.random()*3),M(0x120e1c,{roughness:1}),cos(a)*r,h/2-3,sin(a)*r-4))}
 const p=new THREE.PointLight(0xff9a4d,40,16);p.position.set(0,3,-3);g.add(p)});
const bc=document.createElement('canvas');bc.width=256;bc.height=96;const bx=bc.getContext('2d'),bt=new THREE.CanvasTexture(bc),boxes=[];
add('street',g=>{g.add(mesh(new THREE.CircleGeometry(8,64).rotateX(-Math.PI/2),M(0x1c1c20,{roughness:.95})));
 for(let i=-3;i<4;i++)g.add(mesh(new THREE.PlaneGeometry(.2,1.2).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xd8d8c0}),i*1.6,.01,3.5));
 for(const sx of[-1,1]){const b=new THREE.Group();b.position.set(sx*3.4,.3,-.5);b.add(mesh(new THREE.BoxGeometry(1,.55,.4),M(0x222226)));
  for(const o of[-.28,.28]){const s=mesh(new THREE.CylinderGeometry(.16,.16,.05,20).rotateX(Math.PI/2),M(0x555),o,0,.22);b.add(s);boxes.push(s)}g.add(b)}
 g.add(mesh(new THREE.PlaneGeometry(9,3.4),new THREE.MeshBasicMaterial({map:bt}),0,3.6,-5.5));
 for(let i=-3;i<4;i++)g.add(mesh(new THREE.BoxGeometry(3,5+Math.random()*7,3),M(0x15161f,{roughness:1}),i*4,2.5,-9));
 const p=new THREE.PointLight(0xffd8a0,30,14);p.position.set(0,4,2);g.add(p)});
const CFG={club:{bg:0x05040a,fog:[8,26],key:[0xffffff,1.2],env:.3,amb:.5},rooftop:{sky:1,fog:[14,45],key:[0xffb070,2.2],env:.12,amb:.9},street:{bg:0x0d0f1a,fog:[10,30],key:[0xfff0d0,1.5],env:.1,amb:.9}};
function setScene(n){S.scene=n;const c=CFG[n];for(const k in W)W[k].visible=k==n;scene.background=c.sky?skyTex:new THREE.Color(c.bg);
 scene.fog=new THREE.Fog(c.sky?0x8a3a6b:c.bg,...c.fog);key.color.set(c.key[0]);key.intensity=c.key[1];scene.environmentIntensity=c.env;amb.intensity=c.amb;
 document.querySelectorAll('#scenes button').forEach(b=>b.classList.toggle('on',b.dataset.s==n))}
document.querySelectorAll('#scenes button').forEach(b=>b.onclick=()=>{S.hold=performance.now()+4000;setScene(b.dataset.s)});setScene('club');

// ===== avatars + .vrma mixing =====
const loader=new GLTFLoader();loader.register(p=>new VRMLoaderPlugin(p));loader.register(p=>new VRMAnimationLoaderPlugin(p));
let player,rival;const anims={};
async function makeAvatar(url,x,yaw){const g=await loader.loadAsync(url),v=g.userData.vrm;if(!v)throw new Error('Not a VRM file');VRMUtils.rotateVRM0(v);scene.add(v.scene);
 return{vrm:v,mixer:new THREE.AnimationMixer(v.scene),acts:{},cur:null,id:null,x,tx:x,yaw,spin:0}}
const drop=a=>{if(a){scene.remove(a.vrm.scene);VRMUtils.deepDispose(a.vrm.scene)}};
async function getAct(a,m){if(m.id in a.acts)return a.acts[m.id];let act=null;
 try{if(m.url){const an=(anims[m.url]??=(await loader.loadAsync(m.url)).userData.vrmAnimations?.[0]);if(an)act=a.mixer.clipAction(createVRMAnimationClip(an,a.vrm))}}catch(e){console.warn('VRMA failed, using fallback:',m.id,e)}
 return a.acts[m.id]=act}
async function play(a,id){const m=lib(id);if(!a||!m)return;a.id=id;const next=await getAct(a,m);if(a.id!=id)return;
 if(!next){if(a.cur){a.cur.fadeOut(.35);a.cur=null}return}if(a.cur===next)return;
 next.reset().setLoop(THREE.LoopRepeat,Infinity).play();if(a.cur)a.cur.crossFadeTo(next,.35,true);else next.fadeIn(.35);a.cur=next}
const idle=a=>{if(a&&a.cur){a.cur.fadeOut(.35);a.cur=null}if(a)a.id=null};
function proc(a,beat,dt){const f=(lib(a.id)||DANCE_LIBRARY[0]).fx,p=beat*TAU,w=sin(p/2),H=a.vrm.humanoid,set=(k,x,y,z)=>H.getNormalizedBoneNode(k)?.rotation.set(x,y,z);
 const kb=f[2]*(.5+.5*sin(p)),L=Math.max(0,sin(p)),R=Math.max(0,-sin(p));a.spin+=dt*3*f[3];
 set('hips',0,w*f[0]*.5,w*f[0]*.3);set('spine',.05,-w*.1,-w*.05);set('chest',0,-w*.15,0);set('head',sin(p)*.06,w*.15,0);
 for(const[sd,m]of[['left',1],['right',-1]]){const r=f[1]*(.6+.4*sin(p+(m>0?0:Math.PI)));set(sd+'UpperArm',0,-m*.3,-m*(1.3-Math.min(r,2.6)));set(sd+'LowerArm',0,-m*.5,0)}
 set('leftUpperLeg',-kb-L*.15,0,0);set('leftLowerLeg',kb*2,0,0);set('rightUpperLeg',-kb-R*.15,0,0);set('rightLowerLeg',kb*2,0,0);
 a.vrm.scene.position.y=-.9*(1-cos(kb));a.vrm.scene.rotation.y=a.yaw+a.spin}

// ===== audio =====
let mode='synth',ctx,an,started=false,playing=false,bpm=104,g=GENRES.afro,built=false,kick,snare,hat,bass,lead,bar=0;const fq=new Uint8Array(512);
async function ensureAudio(){if(started)return;await Tone.start();ctx=Tone.getContext().rawContext;an=ctx.createAnalyser();an.fftSize=1024;an.smoothingTimeConstant=.6;Tone.getDestination().connect(an);started=true}
addEventListener('pointerdown',()=>ensureAudio().catch(()=>{}),{once:true});
function build(){if(built)return;built=true;kick=new Tone.MembraneSynth({pitchDecay:.04,octaves:6}).toDestination();
 snare=new Tone.NoiseSynth({envelope:{attack:.001,decay:.14,sustain:0}}).toDestination();snare.volume.value=-8;
 hat=new Tone.NoiseSynth({envelope:{attack:.001,decay:.04,sustain:0}}).connect(new Tone.Filter(7000,'highpass').toDestination());hat.volume.value=-14;
 bass=new Tone.MonoSynth({oscillator:{type:'sawtooth'},envelope:{decay:.2,sustain:.4}}).toDestination();bass.volume.value=-8;
 lead=new Tone.Synth({oscillator:{type:'triangle'}}).toDestination();lead.volume.value=-15;
 new Tone.Sequence((t,i)=>{if(!i)bar++;if(g.k[i]=='x')kick.triggerAttackRelease('C1','8n',t);if(g.sn[i]=='x')snare.triggerAttackRelease('16n',t);if(g.h[i]=='x')hat.triggerAttackRelease('32n',t);
  if(g.b[i])bass.triggerAttackRelease(g.b[i],'8n',t);if(i%2==0&&g.h[i]=='x')lead.triggerAttackRelease(g.sc[(i*3+bar)%g.sc.length],'16n',t)},[...Array(16).keys()],'16n').start(0)}
$('genre').onchange=e=>{g=GENRES[e.target.value];$('bpm').value=g.bpm;setBpm(g.bpm)};
const setBpm=v=>{bpm=+v;$('bpmOut').textContent=v;if(started)Tone.Transport.bpm.value=bpm};$('bpm').oninput=e=>setBpm(e.target.value);
$('play').onclick=async()=>{await ensureAudio();build();if(playing&&mode=='synth'){Tone.Transport.stop();playing=false;$('play').textContent='Play beat';return}
 aud.pause();mode='synth';Tone.Transport.bpm.value=bpm;Tone.Transport.start();playing=true;$('play').textContent='Stop beat';say('Hit 1-6 or tap pads on the beat')};
let sub=0,mid=0,hi=0,subAvg=0,energy=0,lastOn=0,quiet=0,isDrop=false,fileBpm=0;
const avg=(a,b)=>{let u=0;for(let i=a;i<=b;i++)u+=fq[i];return u/(b-a+1)/255};
const spectrum=(t,dt)=>{isDrop=false;if(!an||!playing){sub*=.9;mid*=.9;hi*=.9;fq.fill(0);return}an.getByteFrequencyData(fq);sub=avg(1,4);mid=avg(5,42);hi=avg(43,255);
 if(sub>subAvg*1.35&&sub>.4&&t-lastOn>.25){const d=t-lastOn;if(d>.25&&d<1){let b=60/d;while(b>160)b/=2;while(b<70)b*=2;fileBpm=lerp(fileBpm||b,b,.1)}if(sub>.8&&quiet>1.2)isDrop=true;lastOn=t}
 subAvg=lerp(subAvg,sub,dt*2);energy=lerp(energy,(sub+mid+hi)/3,dt*.8);quiet=energy<.25?quiet+dt:(isDrop?0:quiet)};

// ===== local audio file player =====
const aud=$('aud'),scrub=$('scrub');let fileSrc,scrubbing=false;
async function playFile(f){await ensureAudio();Tone.Transport.stop();$('play').textContent='Play beat';aud.src=URL.createObjectURL(f);
 if(!fileSrc){fileSrc=ctx.createMediaElementSource(aud);Tone.connect(fileSrc,Tone.getDestination())}
 mode='file';fileBpm=0;try{await aud.play();say('Playing '+f.name)}catch{say('Tap Play / pause track to start')}}
aud.onplay=()=>{if(mode=='file')playing=true};aud.onpause=()=>{if(mode=='file')playing=false};
$('fplay').onclick=async()=>{await ensureAudio();if(!aud.src){$('audFile').click();return}mode='file';Tone.Transport.stop();$('play').textContent='Play beat';aud.paused?aud.play():aud.pause()};
$('audBtn').onclick=()=>$('audFile').click();$('audFile').onchange=e=>e.target.files[0]&&playFile(e.target.files[0]);
scrub.onpointerdown=()=>scrubbing=true;scrub.onpointerup=()=>scrubbing=false;scrub.oninput=()=>{if(aud.duration)aud.currentTime=scrub.value/1000*aud.duration};
// ===== deck, practice, scoring =====
const pads=$('pads');
function renderPads(){pads.innerHTML='';deck.forEach((d,i)=>{const m=lib(d.id),b=document.createElement('button');b.className='pad'+(locked(i)?' lock':'');
 b.innerHTML=`<b>${i+1}</b> ${m.name}<small>${locked(i)?'Locked: 30% on previous':Math.round(d.m)+'% mastery'}</small><i style="width:${d.m}%"></i>`;b.onpointerdown=e=>{e.preventDefault();trigger(i)};pads.appendChild(b)})}
const curBpm=()=>mode=='file'?(fileBpm||bpm):bpm,songT=()=>mode=='file'?aud.currentTime:Tone.Transport.seconds;
const beatNow=()=>playing?(mode=='file'?aud.currentTime*curBpm()/60:Tone.Transport.ticks/Tone.Transport.PPQ):clk.elapsedTime*bpm/60;
function toast(t){say(t)}
function trigger(i){if(locked(i)){toast('Locked: reach 30% on move '+i);return}
 if(S.battle&&S.turn==1){toast("Rival's turn - wait for yours");return}
 const d=deck[i];S.hold=performance.now()+4000;play(player,d.id);
 if(!playing){toast('Press Play beat to practice');return}
 const e=Math.abs(((beatNow()+.5)%1)-.5),perfect=e<.12,good=e<.25;
 if(perfect||good){S.combo++;S.recent.push(d.id);if(S.recent.length>8)S.recent.shift();const var_=new Set(S.recent).size/8,pts=(perfect?10:5)*(1+S.combo/10)*(.5+var_);
  d.m=Math.min(100,d.m+(perfect?4:2));S.you+=pts;toast(perfect?'Perfect!':'Good');
 }else{S.combo=0;toast('Off beat')}
 saveDeck();renderPads();$('combo').textContent='Combo '+S.combo}
addEventListener('keydown',e=>{if(/^[1-6]$/.test(e.key)&&!/INPUT|TEXTAREA/.test(e.target.tagName))trigger(+e.key-1)});

// ===== battle =====
$('battle').onchange=async e=>{S.battle=e.target.checked;$('vs').hidden=!S.battle;S.you=S.rival=0;
 if(S.battle){player.tx=-1.3;player.yaw=.35;if(!rival){try{rival=await makeAvatar(VRM_OK,1.3,-.35);rival.x=3;rival.tx=1.3}catch(er){say('Rival failed: '+er.message)}}else rival.vrm.scene.visible=true}
 else{player.tx=0;player.yaw=0;if(rival)rival.vrm.scene.visible=false}};
function battleTick(beat){if(!S.battle||!playing||!rival)return;const barN=Math.floor(beat/4);if(barN==S.lastBar)return;S.lastBar=barN;
 S.turn=Math.floor(barN/8)%2;$('turn').textContent=S.turn?"Rival's turn":'Your turn';
 if(S.turn){if(barN%2==0){const m=DANCE_LIBRARY[Math.floor(Math.random()*DANCE_LIBRARY.length)];play(rival,m.id);rival.pick=m.id}idle(player);S.rival+=(8+Math.random()*10)*(1+.05*Math.random())}
 else{idle(rival);S.rival+=2}
 const t=S.you+S.rival||1;$('ys').textContent=Math.round(S.you);$('rs').textContent=Math.round(S.rival);$('hy').style.width=100*S.you/t+'%'}
setInterval(()=>{if(S.battle){const t=S.you+S.rival||1;$('ys').textContent=Math.round(S.you);$('hy').style.width=100*S.you/t+'%'}},250);

// ===== AI choreographer =====
const KEYS={gemini:'dd_gemini',openrouter:'dd_or'},DEFM={gemini:'gemini-2.5-flash',openrouter:'meta-llama/llama-3.3-70b-instruct:free'};
const loadProv=()=>{const p=$('prov').value;try{$('key').value=localStorage.getItem(KEYS[p])||''}catch{}$('model').value=DEFM[p]};$('prov').onchange=loadProv;loadProv();
$('clr').onclick=()=>{S.tl=[];S.tlIdx=-1;say('AI timeline cleared')};
$('gen').onclick=async()=>{const p=$('prov').value,k=$('key').value.trim();if(!k){say('Enter an API key first');return}try{localStorage.setItem(KEYS[p],k)}catch{}
 const dur=Math.round(mode=='file'&&aud.duration?aud.duration:64),prompt=`You are a street-dance director. Make a ${dur}-second choreography for a ${Math.round(curBpm())} BPM ${mode=='file'?'uploaded':$('genre').selectedOptions[0].text} track. Mood/lyrics: ${$('lyrics').value||'high energy'}.
Return ONLY a JSON array of segments in order: {"start":number,"end":number,"moveId":an id (the part before the colon) from: ${DANCE_LIBRARY.map(m=>m.id+':'+m.style).join(', ')},"scene":"club"|"rooftop"|"street","camera":"wide"|"medium"|"close"|"low_angle"|"high_angle"}. Segments 6-16s, cover 0-${dur}.`;
 say('Asking AI…');$('gen').disabled=true;
 try{let txt;if(p=='gemini'){const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${$('model').value}:generateContent?key=${encodeURIComponent(k)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json'}})});const j=await r.json();if(!r.ok)throw new Error(j.error?.message||r.status);txt=j.candidates[0].content.parts[0].text}
  else{const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+k},body:JSON.stringify({model:$('model').value,messages:[{role:'user',content:prompt}]})});const j=await r.json();if(!r.ok)throw new Error(j.error?.message||r.status);txt=j.choices[0].message.content}
  S.tl=JSON.parse(txt.slice(txt.indexOf('['),txt.lastIndexOf(']')+1)).filter(x=>lib(x.moveId)).sort((a,b)=>a.start-b.start);S.tlIdx=-1;say(`AI timeline: ${S.tl.length} segments. Press Play beat.`)}
 catch(e){say('AI error: '+e.message)}$('gen').disabled=false};
function aiTick(){if(!S.tl.length||!playing||performance.now()<S.hold)return;const end=S.tl[S.tl.length-1].end||64,t=songT()%end,i=S.tl.findIndex(x=>t>=x.start&&t<x.end);
 if(i<0||i==S.tlIdx)return;S.tlIdx=i;const x=S.tl[i];if(!(S.battle&&S.turn))play(player,x.moveId);if(CFG[x.scene])setScene(x.scene);if(SHOTS[x.camera])S.shot=x.camera}

let lastAuto;
function autoTick(beat){if(S.tl.length||!playing||performance.now()<S.hold||(S.battle&&S.turn))return;const b=Math.floor(beat/16);if(b==lastAuto&&!isDrop)return;lastAuto=b;
 const st=isDrop?['hiphop','breakdance'][Math.random()*2|0]:energy<.2?'groove':energy>.45?'hiphop':['groove','party'][b%2],c=DANCE_LIBRARY.filter(m=>m.style==st);
 if(c.length)play(player,c[Math.floor(Math.random()*c.length)].id)}
// ===== files: custom VRM + dropped VRMA =====
async function useVRM(url){say('Loading avatar…');try{const n=await makeAvatar(url,player?player.tx:0,player?player.yaw:0);drop(player);player=n;say('Ready. Press 1-6 on the beat');return true}catch(e){say('Avatar error: '+e.message);return false}}
function addVRMA(f){const id='u'+Date.now()+Math.floor(Math.random()*99),m={id,name:f.name.replace(/\.vrma$/i,'').slice(0,12),url:URL.createObjectURL(f),style:'groove',fx:STYLEFX.groove};DANCE_LIBRARY.push(m);
 deck[S.slot]={id,m:0};S.slot=(S.slot+1)%6;[player,rival].forEach(a=>{if(a)delete a.acts[id]});saveDeck();renderPads();renderDeckSel();say('Added '+m.name+' to your deck')}
$('vrmBtn').onclick=()=>$('vrmFile').click();$('vrmFile').onchange=e=>e.target.files[0]&&useVRM(URL.createObjectURL(e.target.files[0]));
$('vrmaBtn').onclick=()=>$('vrmaFile').click();$('vrmaFile').onchange=e=>[...e.target.files].forEach(addVRMA);
addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{e.preventDefault();for(const f of e.dataTransfer.files){if(/\.vrma$/i.test(f.name))addVRMA(f);else if(/\.vrm$/i.test(f.name))useVRM(URL.createObjectURL(f));else if(/\.(mp3|wav|ogg)$/i.test(f.name))playFile(f)}});

// ===== camera + loop =====
const look=new THREE.Vector3(0,1,0),cp=new THREE.Vector3(),clk=new THREE.Clock(),mk=$('mk');let shotAt=0;
$('dir').onchange=e=>{controls.enabled=!e.target.checked;if(!e.target.checked)controls.target.copy(look)};$('toggle').onclick=()=>$('dock').classList.toggle('hide');
$('enterBtn').onclick=async()=>{try{await ensureAudio()}catch{}$('enter').remove();$('play').click()};
function renderDeckSel(){const d=$('deckSel');d.innerHTML='';deck.forEach((x,i)=>{const e=document.createElement('select');e.innerHTML=DANCE_LIBRARY.map(m=>`<option value="${m.id}"${m.id==x.id?' selected':''}>${i+1}. ${m.name}</option>`).join('');e.onchange=()=>{deck[i]={id:e.value,m:mast[e.value]||0};saveDeck();renderPads()};d.appendChild(e)})}
renderer.setAnimationLoop(()=>{const dt=Math.min(clk.getDelta(),.05),t=clk.elapsedTime,beat=beatNow();spectrum(t,dt);aiTick();autoTick(beat);battleTick(beat);
 mk.style.left=`calc(${((beat+.5)%1)*100}% - 3px)`;if(mode=='file'&&!scrubbing&&aud.duration)scrub.value=aud.currentTime/aud.duration*1000;
 for(const a of[player,rival]){if(!a||!a.vrm.scene.visible)continue;a.x=lerp(a.x,a.tx,1-Math.exp(-dt*3));a.vrm.scene.position.x=a.x;
  if(a.cur){a.vrm.scene.position.y=0;a.vrm.scene.rotation.y=a.yaw}a.mixer.timeScale=curBpm()/120;a.mixer.update(dt);if(!a.cur)proc(a,beat,dt);a.vrm.update(dt)}
 if(!controls.enabled){if(isDrop){shotAt=t;S.shot=['close','low_angle'][Math.random()*2|0]}else if(!S.tl.length&&performance.now()>S.hold&&t-shotAt>(playing?6:14)){shotAt=t;const k=Object.keys(SHOTS);S.shot=k[Math.floor(Math.random()*k.length)]}
  const[p,ly]=SHOTS[S.shot],z=S.battle?1.4:1;cp.set(p[0],p[1],p[2]*z);camera.position.lerp(cp,1-Math.exp(-dt*2.5));look.y=lerp(look.y,ly,1-Math.exp(-dt*3));camera.lookAt(look)}else controls.update();
 if(laser){laser.scale.setScalar(1+sub*.5);laser.material.color.setHSL((t*.08)%1,1,.55);beamMat.color.copy(laser.material.color);beamMat.opacity=.05+mid*.3;beams.forEach((b,i)=>b.rotation.z=(i-1)*.35+sin(t*.8+i)*.15)}
 if(S.scene=='street'){bx.fillStyle='#0a0a14';bx.fillRect(0,0,256,96);for(let i=0;i<32;i++){const h=fq[i+1]/255*90+3;bx.fillStyle=`hsl(${i*8+t*40},90%,55%)`;bx.fillRect(i*8+1,96-h,6,h)}bt.needsUpdate=true;boxes.forEach(s=>s.scale.setScalar(1+sub*.25))}
 renderer.render(scene,camera)});
(async()=>{await loadManifest();initDeck();renderPads();renderDeckSel();for(const u of VRM_URLS){if(await useVRM(u)){VRM_OK=u;break}}})();
