import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {createClient} from '@supabase/supabase-js'
import './style.css'
const sb=createClient(__URL__,__KEY__)
const iso=(d=new Date())=>d.toLocaleDateString('en-CA')
async function call(path,method='GET',body){
  const {data}=await sb.auth.getSession()
  const r=await fetch('/api/'+path,{method,headers:{Authorization:'Bearer '+data.session?.access_token,'X-Today':iso()},body:body&&JSON.stringify(body)})
  const j=await r.json().catch(()=>({}))
  if(!r.ok) throw Error(j.error||'Something went wrong. Try again.')
  return j
}
const values=e=>{e.preventDefault();return Object.fromEntries(new FormData(e.target))}

const Privacy=()=><details className="card"><summary>Privacy</summary><p>We store your email, habit plan, courses, notes and study activity to run the app. Notes may be sent to an AI service to make review cards. If you join a group, members see your first name and weekly XP. You can download or delete your data in Settings.</p></details>

function NewPassword({done}){const [msg,setMsg]=useState('')
  return <main><form className="card" onSubmit={async e=>{const {error}=await sb.auth.updateUser(values(e));error?setMsg(error.message):done()}}><h1>Choose a new password</h1><label>New password<input name="password" type="password" minLength="8" required/></label><button>Save password</button><p role="status">{msg}</p></form></main>}

function Auth(){
  const [join,setJoin]=useState(true),[msg,setMsg]=useState('')
  async function go(e){const v=values(e)
    const {data,error}=await sb.auth[join?'signUp':'signInWithPassword'](v)
    setMsg(error?error.message:join&&!data.session?'Check your email to confirm your account.':'')}
  return <main className="auth"><h1>Small study sessions. Big exam days.</h1><p>Start with two minutes, recall what you read, and build a chain you won’t want to break.</p>
    <form className="card" onSubmit={go}><label>Email<input name="email" type="email" required/></label><label>Password<input name="password" type="password" minLength="8" required/></label>
    <button>{join?'Create account':'Sign in'}</button><p role="status">{msg}</p><button type="button" className="link" onClick={()=>setJoin(!join)}>{join?'I already have an account':'Create a new account'}</button>
    {!join&&<button type="button" className="link" onClick={async e=>{const email=e.target.form.email.value;if(!email)return setMsg('Enter your email first.');const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin});setMsg(error?error.message:'Check your email for a reset link.')}}>Forgot password?</button>}</form><Privacy/></main>
}
function PlanForm({plan,save}){return <form className="card" onSubmit={e=>save('plan','POST',values(e))}>
  <h2>Your habit plan</h2>
  <label>First name<input name="name" defaultValue={plan?.name} required/></label>
  <label>After I…<input name="cue" defaultValue={plan?.cue} placeholder="finish supper" required/></label>
  <label>I will study for<select name="mins" defaultValue={plan?.mins||10}>{[2,10,25,45].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label>
  <label>Then I get<input name="reward" defaultValue={plan?.reward} placeholder="one episode"/></label>
  <button>Save plan</button></form>}
function Chain({days}){return <div className="chain" role="img" aria-label="Study days in the last 28 days">{[...Array(28)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-27+i);const k=iso(d);return <i key={k} title={k} className={k in days?'on':''}/>})}</div>}

function Today({s,go}){const goal=s.plan.mins,pct=Math.min(100,s.today/goal*100)
  return <><section className="hero"><h1>{s.streak?`${s.streak}-day chain, ${s.plan.name}`:`Start your chain, ${s.plan.name}`}</h1><p>After {s.plan.cue}, study for {goal} minutes.</p><Chain days={s.days}/></section>
  <div className="card"><h2>{pct>=100?'Goal done for today':`${s.today} of ${goal} minutes`}</h2><progress max="100" value={pct}/>{pct>=100&&s.plan.reward&&<p>Enjoy your reward: {s.plan.reward}.</p>}
  <button onClick={()=>go('Focus')}>Start focus session</button></div>
  <div className="card"><h2>{s.due.length?`${s.due.length} cards ready to review`:'No cards due'}</h2><button onClick={()=>go(s.courses.length?'Review':'Courses')}>{s.courses.length?'Review now':'Add a course'}</button></div></>}

function Courses({s,save}){return <><h1>Courses</h1>{s.courses.map(c=>{const n=Math.ceil((new Date(c.exam+'T00:00')-new Date())/864e5);return <div className="card" key={c.id}><h2>{c.name}</h2><p>{n>=0?`${n} days to exam`:'Exam has passed'}. {c.strong} of {c.total} cards strong.{n>0&&c.total>c.strong&&` Plan: practise ${Math.ceil((c.total-c.strong)/n)} weak cards a day.`}</p><progress max={c.total||1} value={c.strong}/><button className="link" onClick={()=>confirm(`Delete ${c.name}?`)&&save('courses/'+c.id,'DELETE')}>Delete course</button></div>})}
  <form className="card" onSubmit={async e=>{const f=e.target;if(await save('courses','POST',values(e)))f.reset()}}><h2>Add a course</h2><label>Name<input name="name" required/></label><label>Exam date<input name="exam" type="date" required/></label><label>Notes<textarea name="notes" rows="6" placeholder="Paste full sentences" required/></label><button>Add course</button></form></>}

function Focus({s,save}){const [start,setStart]=useState(null),[sec,setSec]=useState(0),[id,setId]=useState(s.courses[0]?.id)
  useEffect(()=>{if(!start)return;const t=setInterval(()=>setSec(Math.floor((Date.now()-start)/1000)),500);return()=>clearInterval(t)},[start])
  const c=s.courses.find(c=>c.id==id)
  return <><h1>Focus</h1><div className="card center"><div className="clock">{String(sec/60|0).padStart(2,'0')}:{String(sec%60).padStart(2,'0')}</div><progress max={s.plan.mins*60} value={sec}/>
  {!start?<button onClick={()=>setStart(Date.now()-sec*1000)}>{sec?'Resume':'Start'}</button>:<button onClick={()=>setStart(null)}>Pause</button>}
  <button disabled={sec<60} onClick={async()=>{if(await save('sessions','POST',{mins:sec/60|0})){setStart(null);setSec(0)}}}>Finish and log</button></div>
  {c&&<div className="card"><select aria-label="Course" value={id} onChange={e=>setId(e.target.value)}>{s.courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><p className="notes">{c.notes}</p></div>}</>}

function Review({s,save}){const [show,setShow]=useState(false),c=s.due[0]
  const rate=async good=>{if(await save('review','POST',{id:c.id,good}))setShow(false)}
  return <><h1>Review</h1>{!c?<div className="card">All caught up. Come back tomorrow for your next cards.</div>:<div className="card center"><p className="prompt">{c.prompt}</p>{show?<><h2>{c.answer}</h2><button onClick={()=>rate(true)}>I remembered</button><button className="alt" onClick={()=>rate(false)}>Not yet</button></>:<button onClick={()=>setShow(true)}>Show answer</button>}</div>}</>}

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

function Group(){const [g,setG]=useState(),[err,setErr]=useState('')
  const run=async(...a)=>{try{if(a.length)await call('group',...a);setG(await call('group'));setErr('')}catch(e){setErr(e.message)}}
  useEffect(()=>{run()},[])
  return <><h1>Class group</h1><p role="alert">{err}</p>{!g?<p>Loading…</p>:g.group?<div className="card"><h2>{g.group.name}</h2><p>Invite code: <b>{g.group.code}</b>. XP from the last 7 days.</p><ol>{g.board.map((r,i)=><li key={i}>{r.me?<b>{r.name} (you)</b>:r.name}: {r.xp} XP</li>)}</ol><button className="link" onClick={()=>run('DELETE')}>Leave group</button></div>
  :<><p>Members see your first name and weekly XP.</p>{[['code','Invite code','Join group'],['name','Group name','Create group']].map(([k,l,b])=><form className="card" key={k} onSubmit={e=>run('POST',values(e))}><label>{l}<input name={k} required/></label><button>{b}</button></form>)}</>}</>}


function VoiceNotes({s}) {
  const [course,setCourse]=useState(s.courses[0]?.id||'')
  const [title,setTitle]=useState('Lecture notes')
  const [text,setText]=useState('')
  const [list,setList]=useState(()=>{try{return JSON.parse(localStorage.getItem('soma-voice-notes')||'[]')}catch{return []}})
  const [listening,setListening]=useState(false),[message,setMessage]=useState('')
  const [recognizer,setRecognizer]=useState(null)
  function start(){
    const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
    if(!Speech){setMessage('Live speech typing is not supported in this browser. You can still type notes below.');return}
    const r=new Speech();r.lang='en-US';r.continuous=true;r.interimResults=true
    r.onresult=e=>{let final='',interim='';for(let i=e.resultIndex;i<e.results.length;i++){const part=e.results[i][0].transcript;e.results[i].isFinal?final+=part+' ':interim+=part}
      if(final)setText(prev=>prev+final);if(interim)setMessage('Hearing: '+interim)}
    r.onerror=e=>setMessage('Microphone: '+e.error+'. Check permission and try again.')
    r.onend=()=>{setListening(false);setRecognizer(null)}
    try{r.start();setRecognizer(r);setListening(true);setMessage('Listening… speak naturally.')}catch{setMessage('Could not start microphone. Try again.')}
  }
  function stop(){recognizer?.stop();setListening(false);setMessage('Recording paused. Your transcript remains editable.')}
  function saveNote(){
    if(!text.trim()){setMessage('Add or dictate some notes first.');return}
    const c=s.courses.find(x=>String(x.id)===String(course))
    const item={id:Date.now(),title:title.trim()||'Lecture notes',course:c?.name||'Personal notes',date:new Date().toLocaleDateString(),text}
    const next=[item,...list];setList(next);localStorage.setItem('soma-voice-notes',JSON.stringify(next));setText('');setTitle('Lecture notes');setMessage('Saved on this device. Keep building your learning library!')
  }
  function downloadNote(n){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([`${n.title}\n${n.course} • ${n.date}\n\n${n.text}`],{type:'text/plain'}));a.download=(n.title||'soma-notes').replace(/[^a-z0-9-_]/gi,'_')+'.txt';a.click()}
  return <section className="voice-page">
    <div className="voice-hero"><div className="voice-orb">🎙️</div><div><p className="eyebrow">CAPTURE THE MOMENT</p><h1>Speak your notes into existence.</h1><p>Keep your eyes on the lecture. Soma helps turn your words into notes you can revisit.</p></div></div>
    <div className="card voice-card"><div className="section-head"><div><p className="eyebrow">NEW LECTURE</p><h2>Lecture notebook</h2></div><span className={listening?'live-pill':'soft-pill'}>{listening?'● LIVE':'✦ READY'}</span></div>
      <label>Course unit<select value={course} onChange={e=>setCourse(e.target.value)}>{s.courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}{!s.courses.length&&<option value="">Personal notes</option>}</select></label>
      <label>Lecture title<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Introduction to stacks"/></label>
      <div className="mic-stage"><button className={listening?'mic-button recording':'mic-button'} onClick={listening?stop:start}>{listening?'■ Stop listening':'🎙 Start voice typing'}</button><p>{listening?'Soma is listening. Speak clearly and naturally.':'Tap to dictate. You can also type or edit below.'}</p></div>
      <textarea className="transcript" value={text} onChange={e=>setText(e.target.value)} rows="9" placeholder="Your lecture transcript will appear here… or type your notes ✍️"/>
      <div className="note-actions"><span>{text.trim()?text.trim().split(/\s+/).length:0} words</span><button onClick={saveNote}>Save notes ✨</button></div><p className="status-note" role="status">{message}</p>
      <p className="privacy-hint">🔒 Voice typing uses your browser's speech service. Saved notes stay in this browser on this device.</p>
    </div>
    <div className="saved-notes"><div className="section-head"><div><p className="eyebrow">YOUR KNOWLEDGE BANK</p><h2>Saved lecture notes <span className="count">{list.length}</span></h2></div></div>
    {!list.length?<div className="empty-state"><div>🌱</div><h3>Your first note starts here</h3><p>Capture one useful idea from your next lecture. Small notes become big understanding.</p></div>:list.map(n=><article className="saved-note card" key={n.id}><div><p className="eyebrow">{n.course} · {n.date}</p><h3>{n.title}</h3><p>{n.text.slice(0,180)}{n.text.length>180?'…':''}</p></div><div className="note-actions"><button className="secondary" onClick={()=>downloadNote(n)}>Export .txt</button><button className="ghost" onClick={()=>{const next=list.filter(x=>x.id!==n.id);setList(next);localStorage.setItem('soma-voice-notes',JSON.stringify(next))}}>Remove</button></div></article>)}
    </div>
  </section>
}

function App(){const [reset,setReset]=useState(false)
  const [user,setUser]=useState(),[s,setS]=useState(),[tab,setTab]=useState('Today'),[err,setErr]=useState(''),[busy,setBusy]=useState(false)
  useEffect(()=>{const {data}=sb.auth.onAuthStateChange((ev,x)=>(ev==='PASSWORD_RECOVERY'&&setReset(true),setUser(x?.user.id||null)));return()=>data.subscription.unsubscribe()},[])
  const load=()=>call('state').then(x=>{setS(x);setErr('')}).catch(e=>setErr(e.message))
  useEffect(()=>{setS();if(user)load()},[user])
  async function save(...a){if(busy)return false;setBusy(true);try{await call(...a);await load();return true}catch(e){setErr(e.message);return false}finally{setBusy(false)}}
  if(user===null)return <Auth/>
  if(reset&&user)return <NewPassword done={()=>setReset(false)}/>
  if(!s)return <main>{err?<><p>{err}</p><button onClick={load}>Try again</button></>:'Loading…'}</main>
  const Page={Today,Courses,Focus,Review,Progress,Group,Settings,'Voice Notes':VoiceNotes}[tab]
  return <><main className="app-shell"><header className="app-top"><div className="brand-mark"><span className="brand-icon">🌱</span><div><strong>Soma</strong><small>MAKERERE STUDY COMPANION</small></div></div><div className="top-message"><span>Study a little. Grow a lot.</span><small>One small win at a time ✨</small></div><div className="student-chip"><span>🎓</span><b>{s.plan?.name||'Scholar'}</b><small>Makerere University</small></div></header>{err&&<p role="alert" className="error-banner">{err}</p>}{!s.plan?<div className="welcome-card"><p className="eyebrow">YOUR JOURNEY STARTS HERE</p><h1>Build a study habit that sticks.</h1><p>Set your daily cue and make the first two minutes count.</p><PlanForm save={save}/></div>:<><div className="welcome-strip"><div><p className="eyebrow">YOUR CAMPUS. YOUR GOALS. YOUR GROWTH.</p><h1>Hey {s.plan.name}, ready for a little progress?</h1><p>Future you will be glad you showed up today.</p></div><div className="welcome-art">📚<span>🌳</span></div></div><div className="quick-stats"><div><span>🔥</span><strong>{s.streak}</strong><small>day streak</small></div><div><span>⭐</span><strong>{s.xp}</strong><small>total XP</small></div><div><span>📘</span><strong>{s.courses.length}</strong><small>course units</small></div><div><span>⏱</span><strong>{s.today}</strong><small>minutes today</small></div></div><div className="page-content"><div className="page-kicker"><span className="kicker-dot"></span> YOUR STUDY SPACE <span className="kicker-campus">Makerere University</span></div>{tab==='Today'?<Today s={s} go={setTab}/>:<Page s={s} save={save} go={setTab}/>}</div></>}</main>
  {s.plan&&<nav className="bottom-nav">{[['Today','🏠'],['Courses','📚'],['Voice Notes','🎙️'],['Focus','⏱️'],['Review','🧠'],['Progress','🌱'],['Group','👥'],['Settings','⚙️']].map(([t,ico])=><button key={t} aria-current={t===tab?'page':undefined} onClick={()=>setTab(t)}><span>{ico}</span><small>{t}</small></button>)}</nav>}</>}
createRoot(document.getElementById('root')).render(<App/>)
