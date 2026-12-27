const KEY="soma",blank=()=>({user:null,courses:[],log:[]});
let S=blank();try{S=JSON.parse(localStorage.getItem(KEY))||S}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const $=s=>document.querySelector(s),P=document.body.dataset.page;
const esc=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const day=(d=new Date())=>d.toLocaleDateString("en-CA");
function streak(){const days=new Set(S.log.map(l=>l.date)),d=new Date();let n=0;if(!days.has(day(d)))d.setDate(d.getDate()-1);while(days.has(day(d))){n++;d.setDate(d.getDate()-1)}return n}
function score(c){const q=S.log.filter(l=>l.course===c.name&&l.type==="quiz").pop();return q?q.score:null}
const status=s=>s===null?"Not tested":s>=70?"Strong":"Shaky";
const empty='<div class="card">No courses yet. <a href="courses.html">Add your first course</a>.</div>';
function cards(){return S.courses.map(c=>{const left=Math.ceil((new Date(c.exam+"T00:00")-new Date().setHours(0,0,0,0))/864e5),s=score(c);
return `<div class="card"><h3>${esc(c.name)}</h3><p>${left>=0?left+" days to exam":"Exam date passed"} · ${status(s)}</p><progress max="100" value="${s||0}" aria-label="Last quiz score"></progress></div>`}).join("")||empty}
function picker(fn){const p=$("#pick");p.innerHTML=S.courses.map((c,i)=>`<option value="${i}">${esc(c.name)}</option>`).join("");p.onchange=()=>fn(S.courses[p.value]);fn(S.courses[0])}
const on=(s,f)=>{const e=$(s);if(e)e.onsubmit=ev=>{ev.preventDefault();f(e)}};

on("#contact",f=>{f.reset();$("#msg").textContent="Demo only: your message was not sent."});
on("#start",f=>{S.user=Object.fromEntries(new FormData(f));save();location.href=S.courses.length?"dashboard.html":"courses.html"});
if(P==="dashboard"){const u=S.user;$("#view").innerHTML=u?`<h1>Hi ${esc(u.name)}</h1><div class="card"><h2>🔥 ${streak()}-day streak</h2><p>After <b>${esc(u.cue)}</b>, I will read for <b>${esc(u.mins)} minutes</b>.${u.reward?" Then: "+esc(u.reward)+".":""}</p><a class="btn" href="read.html">Start today's session</a></div>${cards()}`:'<div class="card">Set up your plan first. <a href="start.html">Get started</a></div>'}
if(P==="courses"){const draw=()=>$("#view").innerHTML=cards();draw();
on("#course",f=>{const c=Object.fromEntries(new FormData(f));if(S.courses.some(x=>x.name===c.name)){alert("You already have a course with that name.");return}S.courses.push(c);save();f.reset();draw()});
$("#sample").onclick=()=>{const f=$("#course");f.elements.name.value="Biology 101";f.elements.exam.value=day(new Date(Date.now()+21*864e5));f.elements.notes.value="Mitochondria release energy from food through respiration. Chloroplasts capture light energy during photosynthesis. The nucleus stores the genetic material of the cell. Ribosomes assemble proteins from amino acids."}}
if(P==="read"){let sec=0,t=null,cur;const mins=+(S.user?.mins||25);
const show=()=>$("#clock").textContent=String(sec/60|0).padStart(2,"0")+":"+String(sec%60).padStart(2,"0");
const stop=()=>{clearInterval(t);t=null;$("#go").textContent="Start"};
$("#go").onclick=()=>{if(!cur)return;if(t)return stop();$("#go").textContent="Pause";t=setInterval(()=>{sec++;show();if(sec===mins*60)$("#msg").textContent="Goal reached! Press Finish."},1000)};
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()});
$("#done").onclick=()=>{if(sec<60){$("#msg").textContent="Read for at least 1 minute to log it.";return}stop();S.log.push({type:"read",course:cur.name,mins:sec/60|0,date:day()});save();sec=0;show();$("#msg").innerHTML='Logged. <a href="quiz.html">Now test yourself</a>'};
picker(c=>{stop();sec=0;show();cur=c;$("#notes").innerHTML=c?esc(c.notes):'<a href="courses.html">Add a course first</a>'})}
if(P==="quiz"){picker(c=>{const v=$("#view");if(!c){v.innerHTML=empty;return}
const qs=c.notes.split(/(?<=[.!?])\s+|\n+/).map(s=>{const w=(s.match(/\p{L}{5,}/gu)||[]).sort((a,b)=>b.length-a.length)[0];return w&&{s,w}}).filter(Boolean).sort(()=>Math.random()-.5).slice(0,5);
if(!qs.length){v.innerHTML='<div class="card">Add longer notes to get questions.</div>';return}
v.innerHTML='<form id="q" class="card">'+qs.map((q,i)=>`<label>${i+1}. ${esc(q.s.replace(q.w,"_____"))}<input autocomplete="off"><span class="muted"></span></label>`).join("")+'<button class="btn">Check</button><h2 id="res" role="status"></h2></form>';
on("#q",f=>{let n=0;f.querySelectorAll("input").forEach((el,i)=>{const ok=el.value.trim().toLowerCase()===qs[i].w.toLowerCase();n+=ok;el.nextElementSibling.textContent=ok?"✅ Correct":"❌ Answer: "+qs[i].w});
const s=Math.round(n/qs.length*100);$("#res").textContent=`Score: ${s}%`;S.log.push({type:"quiz",course:c.name,score:s,date:day()});save();f.querySelector("button").disabled=true})})}
if(P==="progress"){const m=S.log.reduce((a,l)=>a+(l.mins||0),0);$("#view").innerHTML=`<div class="grid"><div class="card"><h2>${streak()}</h2>day streak</div><div class="card"><h2>${m}</h2>minutes read</div><div class="card"><h2>${S.log.filter(l=>l.type==="quiz").length}</h2>quizzes taken</div></div>${cards()}`}
if(P==="settings")$("#reset").onclick=()=>{if(confirm("Erase all your data?")){S=blank();save();location.href="index.html"}};
