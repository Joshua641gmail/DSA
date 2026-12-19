import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {VRMLoaderPlugin,VRMUtils} from '@pixiv/three-vrm';
const $=i=>document.getElementById(i),s=Math.sin,c=Math.cos,mx=Math.max,lerp=THREE.MathUtils.lerp,TAU=Math.PI*2;
const DEFAULT_VRM='https://raw.githubusercontent.com/pixiv/three-vrm/dev/packages/three-vrm/examples/models/VRM1_Constraint_Twist_Sample.vrm';
const status=t=>$('status').textContent=t;

// ---------- scene ----------
const renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.toneMapping=THREE.ACESFilmicToneMapping;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x05040a);scene.fog=new THREE.Fog(0x05040a,8,22);
scene.environment=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.3;
const camera=new THREE.PerspectiveCamera(40,1,.1,60);camera.position.set(0,1.5,4.6);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1,0);controls.enableDamping=true;controls.enabled=false;
const floor=new THREE.Mesh(new THREE.CircleGeometry(6,64).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:0x0b0a16,metalness:.9,roughness:.16}));scene.add(floor);
scene.add(new THREE.AmbientLight(0x5040a0,.5));
const key=new THREE.DirectionalLight(0xffffff,1.4);key.position.set(1,3,3);scene.add(key);
const lightColor=new THREE.Color(0x00e5ff),targetColor=new THREE.Color(0x00e5ff);
const spots=[-1,0,1].map(i=>{const l=new THREE.SpotLight(0x00e5ff,60,14,.5,.6,1.2);l.position.set(i*3,5,-1.5);l.target.position.set(0,1,0);scene.add(l,l.target);return l});
const beamMat=new THREE.MeshBasicMaterial({color:0x00e5ff,transparent:true,opacity:.07,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
const beams=[-1,0,1].map(i=>{const m=new THREE.Mesh(new THREE.ConeGeometry(.9,5,24,1,true),beamMat);m.position.set(i*3,2.5,-1.5);m.rotation.z=i*.35;scene.add(m);return m});
const N=64,ringMat=new THREE.MeshBasicMaterial({color:0x00e5ff}),ring=new THREE.InstancedMesh(new THREE.BoxGeometry(.08,1,.14),ringMat,N),dum=new THREE.Object3D();scene.add(ring);
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}addEventListener('resize',resize);resize();

// ---------- avatar ----------
let vrm=null,restY=0;const loader=new GLTFLoader();loader.register(p=>new VRMLoaderPlugin(p));
const tmp=new THREE.Vector3(),footY=n=>vrm.humanoid.getNormalizedBoneNode(n).getWorldPosition(tmp).y;
async function loadAvatar(url){
  status('Loading avatar…');
  try{const g=await loader.loadAsync(url),v=g.userData.vrm;
    if(vrm){scene.remove(vrm.scene);VRMUtils.deepDispose(vrm.scene);vrm=null}
    if(!v){g.scene.rotation.y=0;scene.add(g.scene);status('Loaded model (no VRM humanoid – static)');return}
    VRMUtils.removeUnnecessaryVertices(g.scene);VRMUtils.rotateVRM0(v);scene.add(v.scene);vrm=v;
    for(const k in cur)delete cur[k];
    v.scene.updateMatrixWorld(true);restY=Math.min(footY('leftFoot'),footY('rightFoot'));status('Ready – tap Play beat');
  }catch(e){console.error(e);status('Avatar failed to load: '+(e.message||e))}
}
loadAvatar(DEFAULT_VRM);

// ---------- audio ----------
let ctx,an,started=false,mode='idle',fileSrc;const player=$('player'),fq=new Uint8Array(512);
async function ensureAudio(){if(started)return;await Tone.start();ctx=Tone.getContext().rawContext;an=ctx.createAnalyser();an.fftSize=1024;an.smoothingTimeConstant=.55;Tone.getDestination().connect(an);started=true}
addEventListener('pointerdown',()=>ensureAudio().catch(()=>{}),{once:true});
const GEN={
 afro:{bpm:104,k:'x..x..x...x..x..',sn:'....x.......x..x',h:'x.xxx.xxx.xxx.xx',b:['C2',,,'C2',,,'G1',,,'Bb1',,,'C2',,'D2',],sc:['C4','Eb4','F4','G4','Bb4']},
 cyber:{bpm:122,k:'x...x...x...x...',sn:'....x.......x...',h:'.x.x.x.x.x.x.x.x',b:['A1',,'A1','A1',,'A1',,'A1','F1',,'F1','F1',,'G1',,'G1'],sc:['A3','C4','E4','G4','B4']},
 lofi:{bpm:84,k:'x.....x...x.....',sn:'........x.......',h:'x.x.x.x.x.x.x.xx',b:['D2',,,,,,'A1',,'Bb1',,,,'F1',,,],sc:['D4','F4','A4','C5','E5']},
 house:{bpm:126,k:'x...x...x...x...',sn:'....x.......x...',h:'..x...x...x...x.',b:[,'G1',,'G1',,'G1',,'Bb1',,'C2',,'C2',,'D2',,'D2'],sc:['G3','Bb3','D4','F4','A4']}};
let g=GEN.afro,bar=0,synthsBuilt=false,kick,snare,hat,bass,lead;
function buildSynths(){if(synthsBuilt)return;synthsBuilt=true;
 kick=new Tone.MembraneSynth({pitchDecay:.04,octaves:6}).toDestination();
 snare=new Tone.NoiseSynth({envelope:{attack:.001,decay:.14,sustain:0}}).toDestination();snare.volume.value=-8;
 hat=new Tone.NoiseSynth({envelope:{attack:.001,decay:.04,sustain:0}}).connect(new Tone.Filter(7000,'highpass').toDestination());hat.volume.value=-14;
 bass=new Tone.MonoSynth({oscillator:{type:'sawtooth'},filter:{Q:2,rolloff:-24},envelope:{decay:.2,sustain:.4}}).toDestination();bass.volume.value=-8;
 lead=new Tone.Synth({oscillator:{type:'triangle'},envelope:{attack:.01,decay:.2,sustain:.1,release:.3}}).toDestination();lead.volume.value=-15;
 new Tone.Sequence((t,i)=>{if(i==0)bar++;
  if(g.k[i]=='x')kick.triggerAttackRelease('C1','8n',t);if(g.sn[i]=='x')snare.triggerAttackRelease('16n',t);if(g.h[i]=='x')hat.triggerAttackRelease('32n',t);
  if(g.b[i])bass.triggerAttackRelease(g.b[i],'8n',t);if(i%2==0&&g.h[i]=='x')lead.triggerAttackRelease(g.sc[(i*3+bar)%g.sc.length],'16n',t)},[...Array(16).keys()],'16n').start(0);
 Tone.Transport.swing=.1}
$('genre').onchange=e=>{g=GEN[e.target.value];$('bpm').value=g.bpm;setBpm(g.bpm)};
const setBpm=v=>{$('bpmOut').textContent=v;if(started)Tone.Transport.bpm.value=+v;bpm=+v};let bpm=104;
$('bpm').oninput=e=>setBpm(e.target.value);
$('play').onclick=async()=>{await ensureAudio();buildSynths();
 if(mode=='synth'){Tone.Transport.stop();mode='idle';$('play').textContent='Play beat';return}
 player.pause();mode='synth';Tone.Transport.bpm.value=bpm;Tone.Transport.start();$('play').textContent='Stop beat';status('Playing '+$('genre').selectedOptions[0].text)};
async function playFile(f){await ensureAudio();if(mode=='synth'){Tone.Transport.stop();$('play').textContent='Play beat'}
 player.src=URL.createObjectURL(f);if(!fileSrc){fileSrc=ctx.createMediaElementSource(player);Tone.connect(fileSrc,Tone.getDestination())}
 await player.play();mode='file';status('Playing '+f.name)}
$('audioBtn').onclick=()=>$('audioFile').click();$('audioFile').onchange=e=>e.target.files[0]&&playFile(e.target.files[0]);
$('vrmBtn').onclick=()=>$('vrmFile').click();$('vrmFile').onchange=e=>e.target.files[0]&&loadAvatar(URL.createObjectURL(e.target.files[0]));
addEventListener('dragover',e=>e.preventDefault());
addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(!f)return;/\.(vrm|glb|gltf)$/i.test(f.name)?loadAvatar(URL.createObjectURL(f)):playFile(f)});

// analysis
const A={sub:0,mid:0,hi:0,subAvg:0,hiAvg:0,energy:0,kick:0,snare:0,drop:false};let lastOn=0,lastSn=0,onsetBpm=0,quiet=0;
function analyse(t,dt){if(!an||mode=='idle'){A.sub*=.9;A.mid*=.9;A.hi*=.9;A.kick*=.9;A.snare*=.9;for(let i=0;i<N;i++)fq[i]=fq[i]*.9;return}
 an.getByteFrequencyData(fq);const hz=ctx.sampleRate/an.fftSize,avg=(a,b)=>{let u=0,n=0;for(let i=Math.floor(a/hz);i<=b/hz;i++){u+=fq[i];n++}return n?u/n/255:0};
 A.sub=avg(20,150);A.mid=avg(150,2000);A.hi=avg(2000,12000);A.drop=false;
 if(A.sub>A.subAvg*1.35&&A.sub>.4&&t-lastOn>.2){A.kick=1;const d=t-lastOn;if(d>.3&&d<.8)onsetBpm=lerp(onsetBpm||60/d,60/d,.15);if(A.sub>.8&&quiet>1.5)A.drop=true;lastOn=t}
 if(A.hi>A.hiAvg*1.4&&A.hi>.25&&t-lastSn>.15){A.snare=1;lastSn=t}
 A.subAvg=lerp(A.subAvg,A.sub,dt*2);A.hiAvg=lerp(A.hiAvg,A.hi,dt*2);const e=(A.sub+A.mid+A.hi)/3;A.energy=lerp(A.energy,e,dt*.8);
 quiet=A.energy<.25?quiet+dt:(A.drop?0:quiet);A.kick*=Math.exp(-dt*6);A.snare*=Math.exp(-dt*8)}

// ---------- dance engine ----------
const cur={},tgt={};const T=(n,x=0,y=0,z=0)=>tgt[n]=[x,y,z];
const arm=(sd,raise,fwd,bend)=>{const m=sd=='left'?1:-1;T(sd+'UpperArm',0,-m*fwd,-m*(1.3-raise));T(sd+'LowerArm',0,-m*bend,0)};
const leg=(sd,up,knee)=>{T(sd+'UpperLeg',-up,0,0);T(sd+'LowerLeg',knee,0,0)};
const ROUT={
 afro_groove:(p,e)=>{const w=s(p),h=s(p/2),L=mx(0,w),Rr=mx(0,-w);T('hips',0,h*.25*e,w*.1*e);T('spine',0,-h*.15,-w*.08);T('chest',0,-h*.2,0);
  T('leftShoulder',0,0,L*.25*e);T('rightShoulder',0,0,-Rr*.25*e);leg('left',L*.5*e,L*.8*e);leg('right',Rr*.5*e,Rr*.8*e);
  arm('left',.2+L*.5,.3,.9);arm('right',.2+Rr*.5,.3,.9);T('head',s(p)*.08,h*.2,0)},
 arm_wave_flow:(p,e)=>{for(const[sd,o]of[['left',0],['right',Math.PI]]){const q=p+o;arm(sd,1.1+.5*s(q)*e,.1,.4+.5*s(q-1)*e)}
  T('chest',s(p-1)*.15*e,0,s(p)*.15*e);T('spine',s(p-2)*.1,c(p/2)*.2,0);T('hips',0,s(p/2)*.1,s(p)*.06);T('head',0,s(p/2)*.2,s(p)*.08);leg('left',.08,.15);leg('right',.08,.15)},
 cyber_pop_lock:(p,e,sn)=>{const n=Math.floor(p/Math.PI)&3,A1=[1.6,.4,1,.2][n],A2=[.2,1.4,1,.6][n],h=[.4,-.4,.3,-.3][n];
  arm('left',A1,.2,[1.2,.3,1.4,.8][n]);arm('right',A2,.2,[.3,1.2,.8,1.4][n]);T('head',.05+sn*.15,h,h*.2);T('chest',sn*.1,h*.6,0);T('hips',0,-h*.3,h*.1);leg('left',n%2*.3,n%2*.5);leg('right',(1-n%2)*.3,(1-n%2)*.5)},
 hype_bounce:(p,e,sn,k)=>{const d=(.35+.35*mx(0,s(p)))*e;leg('left',d,d*2);leg('right',d,d*2);T('spine',.15+.2*k,0,0);T('chest',-.1-.15*k,s(p/2)*.15,0);
  const r=2.1+.3*s(p*2);arm('left',r,.1,.5+k*.4);arm('right',r+s(p)*.2,.1,.5);T('head',-.1+s(p)*.1,0,0)},
 smooth_sway:(p,e)=>{const h=s(p/2);T('hips',0,h*.12,h*.1);T('spine',0,0,-h*.06);T('head',s(p)*.08,-h*.15,h*.12);arm('left',.05,.2*h,.3);arm('right',.05,-.2*h,.3);leg('left',mx(0,h)*.1,mx(0,h)*.2);leg('right',mx(0,-h)*.1,mx(0,-h)*.2)},
 spin_showcase:(p,e)=>{arm('left',1.2,0,.1);arm('right',1.2,0,.1);T('chest',0,0,s(p)*.1);T('head',-.1,0,s(p)*.1);leg('left',.1,.2);leg('right',.25,.5)}};
const NAMES=Object.keys(ROUT);
const STYLE={afro_groove:['#ff9d00','happy'],arm_wave_flow:['#00e5ff','relaxed'],cyber_pop_lock:['#ff3d9a','happy'],hype_bounce:['#ff2e2e','happy'],smooth_sway:['#7c5cff','relaxed'],spin_showcase:['#00ffa3','surprised']};
let routine='smooth_sway',exprT='relaxed',shotT='wide',phase=0,yaw=0,blinkT=2,beatN=0,pick=0,lastBeat=0,timeline=[];const ex={happy:0,relaxed:0,surprised:0};
const songTime=()=>mode=='synth'?Tone.Transport.seconds:mode=='file'?player.currentTime:performance.now()/1000;
function choreograph(t){
 let en=timeline.length&&timeline.find(x=>t%(timeline[timeline.length-1].end||1e9)>=x.start&&t%(timeline[timeline.length-1].end||1e9)<x.end);
 const sel=$('routine').value;
 if(sel!='auto'){routine=sel;targetColor.set(STYLE[sel][0]);exprT=STYLE[sel][1];return}
 if(en&&ROUT[en.routine]){routine=en.routine;targetColor.set(en.lightColor||STYLE[routine][0]);exprT=en.expression||STYLE[routine][1];if(en.camera)shotT=en.camera;return}
 if(mode=='idle'){routine='smooth_sway';return}
 const b=Math.floor(phase/TAU);if(b!=lastBeat){lastBeat=b;if(b%8==0){pick++;
  routine=A.energy<.22?'smooth_sway':pick%6==0?'spin_showcase':A.hiAvg>.3?'cyber_pop_lock':A.subAvg>.5?'hype_bounce':['afro_groove','arm_wave_flow'][pick%2];
  targetColor.set(STYLE[routine][0]);exprT=STYLE[routine][1]}}}
function dance(t,dt){
 if(!vrm)return;const e=.7+A.energy*.9,idle=mode=='idle';
 const bp=mode=='file'&&onsetBpm?onsetBpm:bpm;
 phase=mode=='synth'?Tone.Transport.seconds*bpm/60*TAU:phase+dt*(idle?70:bp)/60*TAU;
 choreograph(songTime());
 for(const k in tgt)delete tgt[k];
 arm('left',0,0,.15);arm('right',0,0,.15); // arms-down default
 ROUT[routine](phase,idle?.4:e,A.snare,A.kick);
 const k=1-Math.exp(-dt*(routine=='cyber_pop_lock'?22:9));
 for(const n in tgt){const node=vrm.humanoid.getNormalizedBoneNode(n);if(!node)continue;const a=cur[n]||(cur[n]=[0,0,0]);for(let i=0;i<3;i++)a[i]=lerp(a[i],tgt[n][i],k);node.rotation.set(a[0],a[1],a[2])}
 // stage turn
 if(routine=='spin_showcase')yaw+=dt*2.4;else yaw=lerp(yaw,Math.round(yaw/TAU)*TAU,1-Math.exp(-dt*3));
 vrm.scene.rotation.y=yaw;
 // faces
 blinkT-=dt;const bl=blinkT<0&&blinkT>-.12?1:0;if(blinkT<-.12)blinkT=2+Math.random()*3;
 for(const n in ex){const v=(n==exprT?.55+(n=='happy'?A.kick*.4:0):0);ex[n]=lerp(ex[n],v,1-Math.exp(-dt*6));vrm.expressionManager?.setValue(n,ex[n])}
 vrm.expressionManager?.setValue('blink',bl);
 // foot grounding
 vrm.scene.position.y=0;vrm.scene.updateMatrixWorld(true);vrm.scene.position.y=restY-Math.min(footY('leftFoot'),footY('rightFoot'));
 vrm.update(dt)}

// ---------- camera director ----------
const SHOTS={wide:[[0,1.5,4.6],1],medium:[[0,1.3,2.5],1.15],close:[[.15,1.5,1.35],1.4]};let shotAt=0;const look=new THREE.Vector3(0,1,0),camP=new THREE.Vector3(0,1.5,4.6);
function director(t,dt){
 const on=$('director').checked;controls.enabled=!on;
 if(!on){controls.update();return}
 if(A.drop||t-shotAt>(mode=='idle'?12:7)){shotAt=t;shotT=A.drop?'close':Object.keys(SHOTS).filter(k=>k!=shotT)[Math.floor(Math.random()*2)]}
 const[p,ly]=SHOTS[shotT]||SHOTS.wide;camP.set(...p);camera.position.lerp(camP,1-Math.exp(-dt*2.5));look.y=lerp(look.y,ly,1-Math.exp(-dt*3));controls.target.copy(look);camera.lookAt(look)}

// ---------- AI choreographer ----------
const KEYS={gemini:'bk_gemini',openrouter:'bk_or'},DEFM={gemini:'gemini-2.0-flash',openrouter:'meta-llama/llama-3.3-70b-instruct:free'};
function loadProv(){const p=$('prov').value;try{$('key').value=localStorage.getItem(KEYS[p])||''}catch{}$('model').value=DEFM[p]}
$('prov').onchange=loadProv;loadProv();
$('gen').onclick=async()=>{const p=$('prov').value,k=$('key').value.trim();if(!k){status('Enter an API key – auto-choreographer is active meanwhile');return}
 try{localStorage.setItem(KEYS[p],k)}catch{}
 const dur=Math.round(mode=='file'&&player.duration?player.duration:60),prompt=`You are a dance choreographer. Create a choreography timeline for a ${dur}s track at ${Math.round(bpm)} BPM, genre "${$('genre').selectedOptions[0].text}". Vibe/lyrics: ${$('lyrics').value||'energetic'}.
Return ONLY a JSON array covering 0..${dur}s in order, each item: {"start":number,"end":number,"routine":one of ${JSON.stringify(NAMES)},"expression":"happy"|"relaxed"|"surprised","lightColor":"#rrggbb","camera":"wide"|"medium"|"close"}. Use 8-20s segments, build energy, vary routines.`;
 status('Asking AI…');$('gen').disabled=true;
 try{let txt;
  if(p=='gemini'){const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${$('model').value}:generateContent?key=${encodeURIComponent(k)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json'}})});
   const j=await r.json();if(!r.ok)throw new Error(j.error?.message||r.status);txt=j.candidates[0].content.parts[0].text}
  else{const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+k},body:JSON.stringify({model:$('model').value,messages:[{role:'user',content:prompt}]})});
   const j=await r.json();if(!r.ok)throw new Error(j.error?.message||r.status);txt=j.choices[0].message.content}
  const arr=JSON.parse(txt.slice(txt.indexOf('['),txt.lastIndexOf(']')+1));
  timeline=arr.filter(x=>ROUT[x.routine]).sort((a,b)=>a.start-b.start);status(`AI timeline loaded (${timeline.length} segments)`);$('routine').value='auto';
 }catch(e){status('AI error: '+e.message+' – using auto-choreographer')}
 $('gen').disabled=false};

// ---------- loop ----------
const clock=new THREE.Clock(),amp=new Float32Array(N);
renderer.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime;
 analyse(t,dt);dance(t,dt);director(t,dt);
 lightColor.lerp(targetColor,1-Math.exp(-dt*3));ringMat.color.copy(lightColor);beamMat.color.copy(lightColor);
 spots.forEach((l,i)=>{l.color.copy(lightColor);l.intensity=40+A.sub*80;});beams.forEach((b,i)=>b.rotation.z=(i-1)*.35+s(t*.7+i)*.12*(.5+A.mid*2));beamMat.opacity=.05+A.mid*.12;
 for(let i=0;i<N;i++){const v=fq[Math.floor(i*i/N*.9)+1]/255||0;amp[i]=lerp(amp[i],v,.4);const a=i/N*TAU;dum.position.set(c(a)*2.3,.02+amp[i]*.45,s(a)*2.3);dum.rotation.y=-a;dum.scale.set(1,.05+amp[i]*.9,1);dum.updateMatrix();ring.setMatrixAt(i,dum.matrix)}
 ring.instanceMatrix.needsUpdate=true;renderer.render(scene,camera)});
