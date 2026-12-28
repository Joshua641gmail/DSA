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
const STEPS=[['name','What should we call you?'],['level','Where are you studying?',['University','School','Other']],['place','Which institution?'],['field','What are you studying?'],['mins','Pick a daily goal',[[2,'Gentle: 2 minutes'],[10,'Regular: 10 minutes'],[25,'Serious: 25 minutes'],[45,'Intense: 45 minutes']]],['cue','Finish this: “After I…, I will study.”'],['interests','What else interests you?']]
function Onboarding({save,go}){const [i,setI]=useState(0),[a,setA]=useState({})
  const [key,title,opts]=STEPS[i]
  async function next(v){const all={...a,[key]:v};setA(all)
    if(i<STEPS.length-1)return setI(i+1)
    if(await save('plan','POST',{...all,college:[all.place,all.field,all.level].filter(Boolean).join(', ')}))go('Courses')}
  return <div className="flow"><progress max={STEPS.length} value={i+1}/>{i>0&&<button className="link" onClick={()=>setI(i-1)}>← Back</button>}<h1>{title}</h1>
  {opts?opts.map(o=>{const [v,l]=Array.isArray(o)?o:[o,o];return <button className="choice" key={v} onClick={()=>next(v)}>{l}</button>}):<form key={key} onSubmit={e=>next(values(e).v)}><input name="v" aria-label={title} defaultValue={a[key]} required={key!=='interests'} autoFocus/><button className="choice go">{i<STEPS.length-1?'Continue':'Create my first study set'}</button></form>}</div>}
function PlanForm({plan,save}){return <form className="card" onSubmit={e=>save('plan','POST',values(e))}>
  <h2>Your habit plan</h2>
  <label>First name<input name="name" defaultValue={plan?.name} required/></label>
  <label>After I…<input name="cue" defaultValue={plan?.cue} placeholder="finish supper" required/></label>
  <label>I will study for<select name="mins" defaultValue={plan?.mins||10}>{[2,10,25,45].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label>
  <label>College or campus<input name="college" defaultValue={plan?.college}/></label>
  <label>Interests, seen by group members<input name="interests" defaultValue={plan?.interests} placeholder="health, coding, design"/></label>
  <label>Then I get<input name="reward" defaultValue={plan?.reward} placeholder="one episode"/></label>
  <button>Save plan</button></form>}
function Chain({days}){return <div className="chain" role="img" aria-label="Study days in the last 28 days">{[...Array(28)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-27+i);const k=iso(d);return <i key={k} title={k} className={k in days?'on':''}/>})}</div>}

function Today({s,go}){const goal=s.plan.mins,pct=Math.min(100,Math.round(s.today/goal*100))
  return <><h1>Hi, {s.plan.name} 👋</h1><div className="stats"><span>🔥 {s.streak} day streak</span><span>⭐ {s.xp} XP</span></div>
  <section className="card"><h2>{pct>=100?'Daily goal reached':`Today’s goal: ${s.today} of ${goal} min`}</h2><progress max="100" value={pct}/>{pct>=100&&s.plan.reward&&<p>Enjoy your reward: {s.plan.reward}.</p>}<Chain days={s.days}/></section>
  <h2>To do today</h2>{[[`Study for ${goal} minutes`,`After ${s.plan.cue}`,'Focus','⏱️'],[s.due.length?`Review ${s.due.length} flashcards`:'No cards due',s.due.length?'Spaced repetition':'Come back tomorrow','Review','🃏'],[s.courses.length?'Your study sets':'Create your first study set',`${s.courses.length} sets`,'Courses','📚']].map(([t,d,to,ic])=><button className="row" key={to} onClick={()=>go(to)}><i>{ic}</i><span><b>{t}</b><small>{d}</small></span>›</button>)}</>}

function Courses({s,save,go}){const [add,setAdd]=useState(!s.courses.length)
  return <><h1>Library</h1><div className="stats"><button className="soft">Study sets</button><button className="link" onClick={()=>go('Notes')}>Notes ({s.notes.length})</button></div>
  <div className="sets">{s.courses.map((c,i)=>{const n=Math.ceil((new Date(c.exam+'T00:00')-new Date())/864e5);return <div className="card set" style={{borderTopColor:`hsl(${i*67+250} 65% 58%)`}} key={c.id}><h2>{c.name}</h2><p>{c.total} flashcards. {n>=0?`Exam in ${n} days.`:'Exam passed.'}{n>0&&c.total>c.strong&&` Practise ${Math.ceil((c.total-c.strong)/n)} a day.`}</p><progress max={c.total||1} value={c.strong}/><button onClick={()=>go('Review')}>Study</button><button className="link" onClick={()=>confirm(`Delete ${c.name}?`)&&save('courses/'+c.id,'DELETE')}>Delete</button></div>})}</div>
  {add?<form className="card" onSubmit={async e=>{const f=e.target;if(await save('courses','POST',values(e))){f.reset();setAdd(false)}}}><h2>New study set</h2><label>Course name<input name="name" required/></label><label>Exam date<input name="exam" type="date" required/></label><label>Notes, turned into flashcards<textarea name="notes" rows="6" required/></label><button>Create set</button></form>:<button className="choice go" onClick={()=>setAdd(true)}>+ New study set</button>}</>}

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

function App(){const [reset,setReset]=useState(false)
  const [user,setUser]=useState(),[s,setS]=useState(),[tab,setTab]=useState('Today'),[err,setErr]=useState(''),[busy,setBusy]=useState(false)
  useEffect(()=>{const {data}=sb.auth.onAuthStateChange((ev,x)=>(ev==='PASSWORD_RECOVERY'&&setReset(true),setUser(x?.user.id||null)));return()=>data.subscription.unsubscribe()},[])
  const load=()=>call('state').then(x=>{setS(x);setErr('')}).catch(e=>setErr(e.message))
  useEffect(()=>{setS();if(user)load()},[user])
  async function save(...a){if(busy)return false;setBusy(true);try{await call(...a);await load();return true}catch(e){setErr(e.message);return false}finally{setBusy(false)}}
  if(user===null)return <Auth/>
  if(reset&&user)return <NewPassword done={()=>setReset(false)}/>
  if(!s)return <main>{err?<><p>{err}</p><button onClick={load}>Try again</button></>:'Loading…'}</main>
  const Page={Today,Courses,Focus,Review,Progress,Notes,Groups,Settings}[tab]
  return <><main>{err&&<p role="alert">{err}</p>}{!s.plan?<Onboarding save={save} go={setTab}/>:<Page s={s} save={save} go={setTab}/>}</main>
  {s.plan&&<nav className="bottomnav">{[['Today','🏠','Home'],['Courses','📚','Library'],['Focus','➕','Study'],['Groups','👥','Groups'],['Progress','📊','Stats'],['Settings','👤','Profile']].map(([t,ic,l])=><button className={t===tab?'selected':''} key={t} aria-current={t===tab?'page':undefined} onClick={()=>setTab(t)}><span>{ic}</span><small>{l}</small></button>)}</nav>}</>}
createRoot(document.getElementById('root')).render(<App/>)
