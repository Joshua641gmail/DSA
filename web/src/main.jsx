import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {createClient} from '@supabase/supabase-js'
import './style.css'
import {TERMS,units,studySet} from './curriculum'
import {Menu as MenuIcon,Home,BookOpen,RotateCcw,Timer,Users,NotebookPen,BarChart3,User,Flame,Sparkles,Plus,Frown,Meh,Smile} from 'lucide-react'
const sb=createClient(__URL__,__KEY__)
const iso=(d=new Date())=>d.toLocaleDateString('en-CA')
const notify=d=>window.dispatchEvent(new CustomEvent('work',{detail:d}))
async function call(path,method='GET',body){
  if(method==='GET')return send(path,method,body)
  notify({busy:body?.do==='lesson'?'Ember is reading and summarising…':path.endsWith('material')?'Building your reading plan…':path==='courses'?'Creating your study set…':body?.do==='idea'?'Thinking up a challenge…':'Saving…'})
  try{const r=await send(path,method,body);notify({done:body?.do==='lesson'?'Study notes ready':path==='reading'?'Passage done. XP earned!':'Saved'});return r}
  catch(e){notify({done:e.message,bad:true});throw e}}
async function send(path,method,body){
  const {data}=await sb.auth.getSession()
  const r=await fetch('/api/'+path,{method,headers:{Authorization:'Bearer '+data.session?.access_token,'X-Today':iso()},body:body&&JSON.stringify(body)})
  const j=await r.json().catch(()=>({}))
  if(!r.ok) throw Error(j.error||'Something went wrong. Try again.')
  return j
}
const values=e=>{e.preventDefault();return Object.fromEntries(new FormData(e.target))}

const Privacy=()=><details className="card"><summary>Privacy</summary><p>We store your email, habit plan, courses, notes and study activity to run the app. Notes may be sent to an AI service to make review cards. Group members see your first name, college, interests, posts and, if the leaderboard is on, weekly XP. Anyone signed in can find and join public groups. You can download or delete your data in Settings.</p></details>

function NewPassword({done}){const [msg,setMsg]=useState('')
  return <main><form className="card" onSubmit={async e=>{const {error}=await sb.auth.updateUser(values(e));error?setMsg(error.message):done()}}><h1>Choose a new password</h1><label>New password<input name="password" type="password" minLength="8" required/></label><button>Save password</button><p role="status">{msg}</p></form></main>}

function Auth(){
  const [join,setJoin]=useState(true),[msg,setMsg]=useState(''),[start,setStart]=useState(false)
  if(!start)return <main className="flow center"><div className="logo">📚</div><h1>Study a little. Remember a lot.</h1><p>Study sets, flashcards, a daily streak and study groups. All free.</p><button className="choice go" onClick={()=>setStart(true)}>Sign up for free</button><button className="choice" onClick={()=>{setJoin(false);setStart(true)}}>I have an account</button></main>
  async function go(e){const v=values(e)
    const {data,error}=await sb.auth[join?'signUp':'signInWithPassword'](v)
    setMsg(error?error.message:join&&!data.session?'Check your email to confirm your account.':'')}
  return <main className="auth"><button className="link" onClick={()=>setStart(false)}>← Back</button><h1>{join?'Create your free account':'Welcome back'}</h1>
    <form className="card" onSubmit={go}><label>Email<input name="email" type="email" required/></label><label>Password<input name="password" type="password" minLength="8" required/></label>
    <button>{join?'Create account':'Sign in'}</button><p role="status">{msg}</p><button type="button" className="link" onClick={()=>setJoin(!join)}>{join?'I already have an account':'Create a new account'}</button>
    {!join&&<button type="button" className="link" onClick={async e=>{const email=e.target.form.email.value;if(!email)return setMsg('Enter your email first.');const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin});setMsg(error?error.message:'Check your email for a reset link.')}}>Forgot password?</button>}</form><Privacy/></main>
}
function Buddy({say}){return <div className="buddy"><svg viewBox="0 0 64 64" width="76" aria-hidden="true"><path d="M32 3C38 18 55 22 55 40a23 21 0 0 1-46 0C9 28 18 24 20 15c5 3 7 7 7 11C33 21 34 12 32 3Z" fill="#ffc043"/><circle cx="24" cy="40" r="3.5" fill="#160f29"/><circle cx="40" cy="40" r="3.5" fill="#160f29"/><path d="M25 49q7 6 14 0" stroke="#160f29" strokeWidth="3" fill="none" strokeLinecap="round"/></svg><p>{say}</p></div>}
function UnitPicker({term,setTerm}){return <label>Year and semester<select value={term} onChange={e=>setTerm(e.target.value)}>{Object.keys(TERMS).map(t=><option key={t}>{t}</option>)}</select></label>}
function Onboarding({save,go}){const [i,setI]=useState(0),[a,setA]=useState({mins:10}),[term,setTerm]=useState('Year 1, Semester 1'),[pick,setPick]=useState([]),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
  const set=k=>e=>setA({...a,[k]:e.target.value})
  const say=['Hi, I’m Ember! What should I call you?','Let’s find your programme.','Pick the course units you’re taking.','When do your exams start? Leave it empty if you don’t know yet.','Last step: tie studying to something you already do.'][i]
  async function next(e){e.preventDefault()
    if(i===2&&!pick.length)return setMsg('Choose at least one course unit.')
    setMsg('');if(i<4)return setI(i+1)
    setBusy(true)
    try{const have=(await call('state')).courses.map(c=>c.name)
      for(const u of units(term).filter(u=>pick.includes(u.code)&&!have.includes(u.name)))await call('courses','POST',studySet(u,a.exam))
      if(await save('plan','POST',{name:a.name,cue:a.cue,mins:a.mins,college:'CoCIS, Computer Science, Makerere'}))go('Today')}
    catch(x){setMsg(x.message)}setBusy(false)}
  return <form className="flow" onSubmit={next}><progress max="5" value={i+1}/><Buddy say={say}/>
  {i===0&&<label>First name<input value={a.name||''} onChange={set('name')} required/></label>}
  {i===1&&[['University','Makerere University'],['College','College of Computing and Information Sciences (CoCIS)'],['Programme','BSc Computer Science']].map(([l,v])=><label key={l}>{l}<select><option>{v}</option></select></label>)}
  {i===2&&<><UnitPicker term={term} setTerm={t=>{setTerm(t);setPick([])}}/>{units(term).map(u=><label className="pick" key={u.code}><input type="checkbox" checked={pick.includes(u.code)} onChange={e=>setPick(e.target.checked?[...pick,u.code]:pick.filter(c=>c!==u.code))}/> {u.label}</label>)}</>}
  {i===3&&<label>Exam date<input type="date" min={iso()} value={a.exam||''} onChange={set('exam')}/></label>}
  {i===4&&<><label>After I…<input value={a.cue||''} onChange={set('cue')} placeholder="finish supper" required/></label><label>I will study for<select value={a.mins} onChange={set('mins')}>{[2,10,25,45,60,90,120].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label></>}
  <p role="alert">{msg}</p><button className="choice go" disabled={busy}>{busy?'Setting up…':'Continue'}</button>{i>0&&<button type="button" className="link" onClick={()=>setI(i-1)}>Back</button>}</form>}
function PlanForm({plan,save}){return <form className="card" onSubmit={e=>save('plan','POST',values(e))}>
  <h2>Your habit plan</h2>
  <label>First name<input name="name" defaultValue={plan?.name} required/></label>
  <label>After I…<input name="cue" defaultValue={plan?.cue} placeholder="finish supper" required/></label>
  <label>I will study for<select name="mins" defaultValue={plan?.mins||10}>{[2,10,25,45,60,90,120].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label>
  <label>College or campus<input name="college" defaultValue={plan?.college}/></label>
  <label>Interests, seen by group members<input name="interests" defaultValue={plan?.interests} placeholder="health, coding, design"/></label>
  <label>Then I get<input name="reward" defaultValue={plan?.reward} placeholder="one episode"/></label>
  <button>Save plan</button></form>}
function Chain({days}){return <div className="chain" role="img" aria-label="Study days in the last 28 days">{[...Array(28)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-27+i);const k=iso(d);return <i key={k} title={k} className={k in days?'on':''}/>})}</div>}

function Today({s,go}){const goal=s.plan.mins,h=new Date().getHours()
  return <><p className="hello">Good {h<12?'morning':h<17?'afternoon':'evening'}</p><h1>{s.plan.name}</h1><span className="pill gold"><Flame size={14}/> {s.streak} day streak</span>
  <button className="hero-card" onClick={()=>go('Read')}><Sparkles/><span><b>Turn notes into study material</b><small>Upload a PDF and get a daily reading plan</small></span>›</button>
  <div className="tiles">{[['Read','Reading',BookOpen,'violet'],['Review',`Cards (${s.due.length})`,RotateCcw,'mint'],['Focus','Focus',Timer,'gold'],['Groups','Groups',Users,'coral']].map(([t,l,Icon,c])=><button key={t} onClick={()=>go(t)}><i className={c}><Icon size={22}/></i>{l}</button>)}</div>
  <div className="card"><b>{Math.min(s.today,goal)} of {goal} minutes today</b><progress max={goal} value={s.today}/><small>After {s.plan.cue}.</small><Chain days={s.days}/></div>
  <h2>Your exams</h2>{s.courses.map(c=><div className="card" key={c.id}><b>{c.name}</b><p>{c.exam?`${Math.max(0,Math.ceil((new Date(c.exam+'T00:00')-new Date())/864e5))} days to go`:'Date not set'}</p><progress max={c.total||1} value={c.strong}/></div>)}</>}

function Courses({s,save,go}){const [add,setAdd]=useState(!s.courses.length),[term,setTerm]=useState('Year 1, Semester 1')
  async function create(e){const f=e.target,v=values(e);const u=units(term).find(u=>u.code===v.unit);if(await save('courses','POST',studySet(u,v.exam,v.own.trim()))){f.reset();setAdd(false)}}
  return <><h1>Library</h1><button className="soft" onClick={()=>go('Notes')}>Notes ({s.notes.length})</button>
  <div className="sets">{s.courses.map((c,i)=><div className="card set" style={{borderTopColor:['#8b5cf6','#ff6b6b','#2dd4a7','#ffc043'][i%4]}} key={c.id}><h2>{c.name}</h2><p>{c.total} cards, {c.strong} strong</p><progress max={c.total||1} value={c.strong}/><details><summary>Topics and reference</summary><p className="notes">{c.notes}</p></details><button onClick={()=>go('Review')}>Study</button><button className="link" onClick={()=>confirm(`Delete ${c.name}? Its cards and saved summaries go too.`)&&save('courses/'+c.id,'DELETE')}>Delete</button></div>)}</div>
  {add?<form className="card" onSubmit={create}><h2>Add a course unit</h2><UnitPicker term={term} setTerm={setTerm}/><label>Course unit<select name="unit">{units(term).map(u=><option key={u.code} value={u.code}>{u.label}</option>)}</select></label><label>Exam date (optional)<input name="exam" type="date" min={iso()}/></label><label>Your own notes (optional)<textarea name="own" rows="4"/></label><button>Add</button></form>:<button className="choice go" onClick={()=>setAdd(true)}><Plus size={18}/> Add course unit</button>}</>}

const readFocus=()=>{try{return JSON.parse(localStorage.getItem('focus'))||{acc:0}}catch{return {acc:0}}}
const elapsed=f=>Math.min(10800,f.acc+(f.start?Math.floor((Date.now()-f.start)/1000):0))
const clock=n=>String(n/60|0).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
function useFocus(){const [f,setF]=useState(readFocus),[,tick]=useState(0)
  useEffect(()=>{const t=setInterval(()=>{setF(readFocus());tick(n=>n+1)},500);return()=>clearInterval(t)},[])
  return [f,elapsed(f),v=>{try{localStorage.setItem('focus',JSON.stringify(v))}catch{}setF(v)}]}
function Focus({s,save}){const [f,sec,set]=useFocus()
  return <><h1>Focus session</h1><div className="card center"><div className="ring" style={{'--p':Math.min(100,sec/(s.plan.mins*60)*100)}}><span>{clock(sec)}</span></div>
  <p>{f.start?'Running. You can leave this screen.':sec?'Paused':`Goal: ${s.plan.mins} minutes`}</p>
  <button onClick={()=>set(f.start?{acc:sec}:{acc:sec,start:Date.now()})}>{f.start?'Pause':sec?'Resume':'Start'}</button>
  <button className="soft" disabled={sec<60} onClick={async()=>{if(await save('sessions','POST',{mins:sec/60|0}))set({acc:0})}}>Finish and log</button></div></>}
function Mini({open}){const [f,sec]=useFocus();return f.start?<button className="mini" onClick={open}><Timer size={16}/> {clock(sec)}</button>:null}

function Review({s,save}){const [show,setShow]=useState(false),c=s.due[0]
  const rate=async good=>{if(await save('review','POST',{id:c.id,good}))setShow(false)}
  return <><h1>Flashcards</h1>{!c?<Buddy say="All caught up. See you tomorrow!"/>:<><p className="pill">{s.due.length} to go</p><button className={'flip'+(show?' back':'')} onClick={()=>setShow(!show)}><span>{show?c.answer:c.prompt}</span><small>Tap to flip</small></button>
  {show&&<div className="rate">{[[false,'Bad',Frown,'coral'],['ok','Ok',Meh,'gold'],[true,'Good',Smile,'mint']].map(([v,l,Icon,k])=><button key={l} className={k} onClick={()=>rate(v)}><Icon/>{l}</button>)}</div>}</>}</>}

function Progress({s}){const level=Math.floor(Math.sqrt(s.xp/50))+1,total=Object.values(s.days).reduce((a,b)=>a+b,0)
  return <><h1>Progress</h1><div className="card"><h2>Level {level}</h2><progress max={50*(2*level-1)} value={s.xp-50*(level-1)**2}/><p>{s.xp} XP. {total} minutes studied. {s.streak}-day chain.</p><Chain days={s.days}/></div>
  <div className="card"><h2>Badges</h2>{[['First session',total>0],['7-day chain',s.streak>=7],['100 minutes',total>=100],['500 XP',s.xp>=500]].map(([n,ok])=><p key={n}>{ok?'🏅':'🔒'} {n}</p>)}</div></>}

function download(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download=name;a.click()}
function remind(e,cue){const t=values(e).time.replace(':','')+'00',d=iso().replaceAll('-','')
  download('soma-reminder.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Soma//EN','BEGIN:VEVENT','UID:soma-daily@soma','DTSTAMP:'+d+'T000000Z','DTSTART:'+d+'T'+t,'DURATION:PT15M','RRULE:FREQ=DAILY','SUMMARY:Study with Soma','DESCRIPTION:After '+cue.replace(/[\\,;]/g,' '),'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:Study time','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n'))}
function Settings({s,save}){const [err,setErr]=useState('')
  const run=f=>f().catch(e=>setErr(e.message))
  return <><h1>Settings</h1><PlanForm plan={s.plan} save={save}/>
  <form className="card" onSubmit={e=>remind(e,s.plan.cue)}><h2>Daily reminder</h2><label>Time<input name="time" type="time" defaultValue="19:00" required/></label><button>Add to my calendar</button><p>Open the downloaded file to add it.</p></form>
  <div className="card"><h2>Your account</h2><p role="alert">{err}</p><button onClick={()=>run(async()=>download('soma-data.json',JSON.stringify(await call('export'),null,2)))}>Download my data</button><button className="alt" onClick={()=>sb.auth.signOut()}>Sign out</button>
  <button className="link" onClick={()=>confirm('Permanently delete your account and data?')&&run(async()=>{await call('account','DELETE');await sb.auth.signOut({scope:'local'})})}>Delete account</button></div><Privacy/></>}

function Groups(){const [list,setList]=useState(),[id,setId]=useState(),[g,setG]=useState(),[err,setErr]=useState('')
  const run=async fn=>{try{await fn();setErr('');return true}catch(e){setErr(e.message);return false}}
  const load=(x=id)=>run(async()=>x?setG(await call('groups/'+x)):setList(await call('groups')))
  useEffect(()=>{setG();load()},[id])
  const join=(body,f)=>run(async()=>{await call('groups','POST',body);f?.reset();await load()})
  const act=(body)=>run(async()=>{await call('groups/'+id,'POST',body);if(body.do==='leave')setId();else await load()})
  const alert=err&&<p role="alert">{err}</p>
  if(id)return <><button className="soft" onClick={()=>setId()}>← All groups</button>{alert}{g&&<><h1>{g.name}</h1><p className="muted">{g.topic} · Invite code {g.code}</p>
    <div className="card"><h2>Weekly challenge</h2><p>{g.challenge||'No challenge yet.'}</p>{(g.owner||!g.challenge)&&<button onClick={()=>act({do:'idea'})}>Suggest a challenge</button>}
    <form onSubmit={async e=>{const f=e.target;if(await act({do:'post',...values(e)}))f.reset()}}><label>Your reply<textarea name="text" maxLength="600" required/></label><button>Post reply</button></form></div>
    {g.posts.map(p=><div className="card" key={p.id}><b>{p.name}</b><p className="notes">{p.text}</p>{(p.me||g.owner)&&<button className="link" onClick={()=>act({do:'delete',post:p.id})}>Delete</button>}{!p.me&&<><button className="link" onClick={()=>act({do:'report',post:p.id})}>Report</button><button className="link" onClick={()=>act({do:'block',post:p.id})}>Block</button></>}</div>)}
    <div className="card"><h2>{g.total} XP together this week</h2>{g.members.map(m=><p key={m.id}><b>{m.name}{m.me&&' (you)'}</b> {[m.college,m.interests].filter(Boolean).join(' · ')}{g.board&&` · ${m.xp} XP`}{g.owner&&!m.me&&<button className="link" onClick={()=>confirm(`Remove ${m.name}?`)&&act({do:'remove',member:m.id})}>Remove</button>}</p>)}<button className="link" onClick={()=>act({do:'leave'})}>Leave group</button></div></>}</>
  return <><h1>Groups</h1>{alert}{list&&<>{list.mine.map(x=><button className="card wide" key={x.id} onClick={()=>setId(x.id)}>{x.name}</button>)}
    <h2>Discover</h2>{!list.discover.length&&<p className="muted">No public groups yet. Start the first one.</p>}{list.discover.map(x=><div className="card" key={x.id}><b>{x.name}</b><p>{x.topic}</p><button onClick={()=>join({id:x.id})}>Join</button></div>)}
    <form className="card" onSubmit={e=>{const f=e.target;join(values(e),f)}}><h2>Create a group</h2><label>Name<input name="name" required/></label><label>Topic<input name="topic" placeholder="Course, interest or project"/></label><label><input type="checkbox" name="public"/> Public, anyone can join</label><label><input type="checkbox" name="board" defaultChecked/> Show leaderboard</label><button>Create</button></form>
    <form className="card" onSubmit={e=>{const f=e.target;join(values(e),f)}}><label>Invite code<input name="code" required/></label><button>Join with code</button></form></>}</>}

function Notes({s,save}){const [text,setText]=useState('')
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
  const speak=()=>{const r=new Speech();r.onresult=e=>setText(t=>t+' '+e.results[0][0].transcript);r.start()}
  return <><h1>Notes</h1><form className="card" onSubmit={async e=>{const f=e.target;if(await save('notes','POST',values(e))){f.reset();setText('')}}}><label>Title<input name="title" required/></label><label>Note<textarea name="text" rows="6" value={text} onChange={e=>setText(e.target.value)} required/></label>{Speech&&<button type="button" className="soft" onClick={speak}>🎙️ Dictate</button>}<button>Save note</button></form>
  {s.notes.map(n=><div className="card" key={n.id}><h2>{n.title}</h2><p className="notes">{n.text}</p><button className="link" onClick={()=>confirm('Delete this note?')&&save('notes','DELETE',{id:n.id})}>Delete</button></div>)}</>}

const rich=t=>String(t).split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((x,i)=>x.startsWith('**')&&x.length>4?<strong key={i}>{x.slice(2,-2)}</strong>:x.startsWith('*')&&x.length>2&&x.endsWith('*')?<em key={i}>{x.slice(1,-1)}</em>:x)
function Pretty({text}){const out=[];let para=[]
  const flush=()=>{if(para.length)out.push(<p key={out.length}>{para.join(' ')}</p>);para=[]}
  for(const part of text.replace(/\s*[•▪●◦]\s*/g,'\n• ').split('\n'))for(const [n,x] of part.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).entries()){
    if(n===0&&x.startsWith('• ')){flush();out.push(<li key={out.length}>{x.slice(2)}</li>)}
    else if(/^\d+(\.\d+)+\s+\S/.test(x)&&x.length<80){flush();out.push(<h3 key={out.length}>{x}</h3>)}
    else{para.push(x);if(para.length===3)flush()}}
  flush();return <>{out}</>}
function Passage({p,ai,save,load}){const [view,setView]=useState(p.lesson?'notes':'text'),[size,setSize]=useState(17)
  return <article className="card reader" style={{fontSize:size}}><span className="pill">{p.core?'Must know':'Go further'}</span><h2>{p.topic||p.course}</h2><small>{p.course}</small>
  <div className="tabs">{[['notes','Study notes'],['text','Original']].map(([k,l])=><button key={k} className={view===k?'on':''} onClick={()=>setView(k)}>{l}</button>)}<button aria-label="Smaller text" onClick={()=>setSize(Math.max(14,size-2))}>A−</button><button aria-label="Larger text" onClick={()=>setSize(Math.min(25,size+2))}>A+</button></div>
  {view==='text'?<Pretty text={p.text}/>:p.lesson?<><h3>In short</h3><p>{rich(p.lesson.summary)}</p><h3>Must remember</h3><ul>{p.lesson.points.map(x=><li key={x}>{rich(x)}</li>)}</ul><h3>Check yourself</h3>{p.lesson.questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</>
  :ai?<button onClick={async()=>{if(await save('reading','POST',{id:p.id,do:'lesson'}))await load()}}><Sparkles size={16}/> Summarise for me</button>:<p>AI notes are not set up.</p>}
  <button className="choice go" onClick={async()=>{if(await save('reading','POST',{id:p.id}))await load()}}>I’ve read this</button></article>}
function Saved(){const [items,setItems]=useState(),[pick,setPick]=useState(''),[err,setErr]=useState('')
  useEffect(()=>{call('summaries').then(x=>setItems(x.items)).catch(e=>setErr(e.message))},[])
  const shown=(items||[]).filter(x=>!pick||x.course===pick)
  return <><div className="noprint"><h1>Saved summaries</h1><p role="alert">{err}</p>{items&&<label>Course unit<select value={pick} onChange={e=>setPick(e.target.value)}><option value="">All courses</option>{[...new Set(items.map(x=>x.course))].map(c=><option key={c}>{c}</option>)}</select></label>}
  {shown.length>0&&<button className="choice go" onClick={()=>window.print()}>Download as PDF</button>}{items&&!items.length&&<p>No summaries yet. Open Daily reading and tap “Summarise for me”.</p>}</div>
  {shown.map((x,i)=><article className="card reader" key={x.id}>{x.course!==shown[i-1]?.course&&<h2>{x.course}</h2>}<h3>{x.topic||'Summary'}</h3><p>{rich(x.lesson.summary)}</p><ul>{x.lesson.points.map(p=><li key={p}>{rich(p)}</li>)}</ul><b>Check yourself</b><ol>{x.lesson.questions.map(([q,a])=><li key={q}>{q}<br/><em>Answer: {a}</em></li>)}</ol></article>)}</>}
function theme(){const d=document.documentElement.classList.toggle('dark');try{localStorage.setItem('theme',d?'dark':'light')}catch{}}
try{if(localStorage.getItem('theme')==='dark')document.documentElement.classList.add('dark')}catch{}
async function readFile(file){
  if(!file.name.toLowerCase().endsWith('.pdf'))return file.text()
  const pdfjs=await import('pdfjs-dist'),worker=await import('pdfjs-dist/build/pdf.worker.min.js?url')
  pdfjs.GlobalWorkerOptions.workerSrc=worker.default
  const doc=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise,pages=[]
  for(let n=1;n<=Math.min(doc.numPages,1200);n++)pages.push((await(await doc.getPage(n)).getTextContent()).items.map(i=>i.str+(i.hasEOL?'\n':'')).join(''))
  const count={},key=l=>l.replace(/\d+/g,'').trim()
  pages.forEach(p=>new Set(p.split('\n').map(key)).forEach(k=>count[k]=(count[k]||0)+1))
  return pages.map(p=>p.split('\n').filter(l=>key(l)&&!(pages.length>4&&count[key(l)]>pages.length*.4)).join(' ')).join(' ')}
function Read({s,save,go}){const [r,setR]=useState(),[msg,setMsg]=useState(''),[busy,setBusy]=useState(false)
  const [course,setCourse]=useState('')
  const load=()=>call('reading?course='+course).then(setR).catch(e=>setMsg(e.message))
  useEffect(()=>{setR();load()},[course])
  async function upload(e){e.preventDefault();const f=e.target,file=f.file.files[0];setBusy(true);setMsg('Reading your file…')
    try{if(!await save('courses/'+f.unit.value+'/material','POST',{text:await readFile(file)}))throw Error('Upload failed. The file needs selectable text, under 1,200 pages.')
      f.reset();setMsg('Added to your plan.');await load()}catch(x){setMsg(x.message)}setBusy(false)}
  return <><h1>Today’s reading</h1><label>Course unit<select value={course} onChange={e=>setCourse(e.target.value)}><option value="">All my courses</option>{s.courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><button className="soft" onClick={()=>go('Saved')}>My saved summaries</button>{r&&<><p>{r.done} of {r.total} passages read. Sized for {r.mins} minutes a day.</p><progress max={r.total||1} value={r.done}/>
  {r.picks[0]&&<><p>{r.picks.length} left today</p><Passage key={r.picks[0].id+String(!!r.picks[0].lesson)} p={r.picks[0]} ai={r.ai} save={save} load={load}/></>}
  {!r.picks.length&&<Buddy say={r.total?'Today’s reading is done. Try your flashcards!':'Upload your notes and I’ll plan your reading.'}/>}{r.done>0&&<button onClick={()=>go('Review')}>Test what I read</button>}</>}
  {s.courses.length?<form className="card" onSubmit={upload}><h2>Upload material</h2><label>Course unit<select name="unit" key={course} defaultValue={course||undefined}>{s.courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>PDF or text file<input name="file" type="file" accept=".pdf,.txt,.md" required/></label><button disabled={busy}>Upload</button><button type="button" className="link" onClick={async e=>{const id=e.target.form.unit.value;if(confirm('Remove this unit’s uploaded reading? Saved summaries are kept.')&&await save('courses/'+id+'/material','DELETE'))await load()}}>Remove this unit’s reading</button></form>:<button onClick={()=>go('Courses')}>Add a course unit first</button>}<p role="status">{msg}</p></>}
function Menu({tab,setTab}){const [open,setOpen]=useState(false)
  return <><button className="burger" aria-label="Menu" onClick={()=>setOpen(true)}><MenuIcon/></button>{open&&<div className="shade" onClick={()=>setOpen(false)}><nav className="drawer">{[['Today','Home',Home],['Courses','Library',BookOpen],['Read','Daily reading',NotebookPen],['Saved','Saved summaries',BookOpen],['Review','Flashcards',RotateCcw],['Focus','Focus timer',Timer],['Groups','Groups',Users],['Notes','Notes',NotebookPen],['Progress','Progress',BarChart3],['Settings','Profile',User]].map(([t,l,Icon])=><button key={t} className={t===tab?'on':''} onClick={()=>setTab(t)}><Icon size={20}/>{l}</button>)}<button onClick={theme}>◐ White / black</button></nav></div>}</>}
const TIPS={Courses:'Your course units live here.',Review:'Flip the card, then tell me honestly how it went.',Focus:'Start small. Two minutes counts.',Groups:'Join classmates and take on a challenge.',Progress:'Every study day adds to your chain.'}
function Guide({tab}){const [,redraw]=useState(0);let seen;try{seen=localStorage.getItem('tip'+tab)}catch{}
  return TIPS[tab]&&!seen?<div onClick={()=>{try{localStorage.setItem('tip'+tab,1)}catch{}redraw(n=>n+1)}}><Buddy say={TIPS[tab]+' (Tap to close.)'}/></div>:null}
function Working(){const [w,setW]=useState()
  useEffect(()=>{let t;const on=e=>{clearTimeout(t);setW(e.detail);if(e.detail.done)t=setTimeout(()=>setW(),2500)};window.addEventListener('work',on);return()=>{window.removeEventListener('work',on);clearTimeout(t)}},[])
  if(!w)return null
  if(!w.busy)return <div className={'toast'+(w.bad?' bad':'')} role="status">{w.done}</div>
  return w.busy==='Saving…'?<div className="topbar"/>:<div className="working" role="status"><Buddy say={w.busy}/><div className="dots"><i/><i/><i/></div></div>}
function Dock({tab,setTab}){return <nav className="dock">{[['Today','Home',Home],['Courses','Library',BookOpen],['Ember','Ember',Sparkles],['Review','Cards',RotateCcw],['Progress','Progress',BarChart3]].map(([t,l,Icon])=><button key={t} className={(t===tab?'on ':'')+(t==='Ember'?'orb':'')} onClick={()=>setTab(t)}><Icon size={22}/><small>{l}</small></button>)}</nav>}
function Ember({go}){return <><Buddy say="Hi, I’m Ember. What shall we do?"/><div className="tiles two">{[['Read','Summarise my notes'],['Review','Quiz me'],['Focus','Help me focus'],['Courses','Add a course unit']].map(([t,l])=><button key={t} onClick={()=>go(t)}>{l}</button>)}</div></>}
function App(){const [reset,setReset]=useState(false)
  const [user,setUser]=useState(),[s,setS]=useState(),[tab,setTab]=useState('Today'),[err,setErr]=useState(''),[busy,setBusy]=useState(false)
  useEffect(()=>{const {data}=sb.auth.onAuthStateChange((ev,x)=>(ev==='PASSWORD_RECOVERY'&&setReset(true),setUser(x?.user.id||null)));return()=>data.subscription.unsubscribe()},[])
  const load=()=>call('state').then(x=>{setS(x);setErr('')}).catch(e=>setErr(e.message))
  useEffect(()=>{setS();if(user)load()},[user])
  async function save(...a){if(busy)return false;setBusy(true);try{await call(...a);await load();return true}catch(e){setErr(e.message);return false}finally{setBusy(false)}}
  if(user===null)return <Auth/>
  if(reset&&user)return <NewPassword done={()=>setReset(false)}/>
  if(!s)return <main>{err?<><p>{err}</p><button onClick={load}>Try again</button></>:'Loading…'}</main>
  const Page={Today,Courses,Focus,Review,Progress,Read,Saved,Ember,Notes,Groups,Settings}[tab]
  return <><main>{err&&<p role="alert">{err}</p>}{!s.plan?<Onboarding save={save} go={setTab}/>:<><Guide key={tab} tab={tab}/><Page s={s} save={save} go={setTab}/></>}</main>
  {s.plan&&<><Menu tab={tab} setTab={setTab}/><Dock tab={tab} setTab={setTab}/>{tab!=='Focus'&&<Mini open={()=>setTab('Focus')}/>}</>}<Working/></>}
createRoot(document.getElementById('root')).render(<App/>)
