import { useEffect, useState } from 'react'
import { LayoutDashboard, Users, Sparkles, CalendarDays, Megaphone, LogOut, Plus, RefreshCw, Menu } from 'lucide-react'

const API = import.meta.env.VITE_API_URL || ''
type Client = {id:number;name:string;industry:string;audience:string;tone:string;platforms:string[];products:string;restrictions:string}
type Content = {id:number;client_id:number;client_name:string;title:string;platform:string;format:string;publish_date:string|null;status:string;hook:string;caption:string;script:string}
type User = {id:number;email:string;full_name:string;agency:string;role:string}
async function request(path:string, options:RequestInit={}) {
  const res = await fetch(`${API}/api${path}`, { ...options, credentials:'include', headers:{'Content-Type':'application/json', ...(options.headers||{})} })
  const data = await res.json().catch(()=>({detail:'Unexpected server response'}))
  if (!res.ok) throw new Error(data.detail || 'Request failed')
  return data
}
function App(){
  const [user,setUser]=useState<User|null>(null), [tab,setTab]=useState('Dashboard'), [clients,setClients]=useState<Client[]>([])
  const [content,setContent]=useState<Content[]>([]), [campaigns,setCampaigns]=useState<any[]>([]), [stats,setStats]=useState<any>({})
  const [busy,setBusy]=useState(false), [error,setError]=useState(''), [notice,setNotice]=useState('')
  const [authMode,setAuthMode]=useState<'login'|'register'>('register')
  const [auth,setAuth]=useState({full_name:'',email:'',password:'',agency_name:''})
  const [clientForm,setClientForm]=useState({name:'',industry:'',audience:'',tone:'',platforms:'Instagram',products:'',restrictions:''})
  const [contentForm,setContentForm]=useState({client_id:'',title:'',platform:'Instagram',format:'Reel',publish_date:'',hook:'',caption:'',script:'',status:'Idea'})
  const [aiForm,setAiForm]=useState({client_id:'',kind:'Reel Script',topic:'',platform:'Instagram',language:'Hinglish',objective:'Awareness',duration:'30 seconds'})
  const [draft,setDraft]=useState('')
  const [campaignForm,setCampaignForm]=useState({client_id:'',name:'',objective:'',start_date:'',end_date:'',status:'Planning'})
  const [team,setTeam]=useState<any[]>([]), [inviteEmail,setInviteEmail]=useState('')
  const [mobileOpen,setMobileOpen]=useState(false)

  async function refresh(){
    const [c,co,ca,s,t]=await Promise.all([request('/clients'),request('/content'),request('/campaigns'),request('/dashboard'),request('/team')])
    setClients(c);setContent(co);setCampaigns(ca);setStats(s);setTeam(t)
  }
  useEffect(()=>{request('/auth/me').then(async u=>{setUser(u);await refresh()}).catch(()=>{})},[])
  async function submitAuth(e:React.FormEvent){
    e.preventDefault();setError('');setBusy(true)
    try{
      const u=await request(authMode==='register'?'/auth/register':'/auth/login',{method:'POST',body:JSON.stringify(auth)})
      setUser({...u,agency:u.agency||'',role:u.role||'member'});await refresh()
    }catch(err:any){setError(err.message)}finally{setBusy(false)}
  }
  async function logout(){await request('/auth/logout',{method:'POST'});setUser(null);setClients([]);setContent([])}
  async function addClient(e:React.FormEvent){
    e.preventDefault();setError('')
    try{await request('/clients',{method:'POST',body:JSON.stringify({...clientForm,platforms:clientForm.platforms.split(',').map(x=>x.trim()).filter(Boolean)})});setClientForm({name:'',industry:'',audience:'',tone:'',platforms:'Instagram',products:'',restrictions:''});await refresh();setNotice('Client saved.')}
    catch(err:any){setError(err.message)}
  }
  async function addContent(e:React.FormEvent){
    e.preventDefault();setError('')
    try{await request('/content',{method:'POST',body:JSON.stringify({...contentForm,client_id:Number(contentForm.client_id),publish_date:contentForm.publish_date||null})});await refresh();setNotice('Content added to planner.')}
    catch(err:any){setError(err.message)}
  }
  async function generate(e:React.FormEvent){
    e.preventDefault();setBusy(true);setError('');setDraft('')
    try{const r=await request('/ai/generate',{method:'POST',body:JSON.stringify({...aiForm,client_id:Number(aiForm.client_id)})});setDraft(r.draft)}
    catch(err:any){setError(err.message)}finally{setBusy(false)}
  }
  async function addCampaign(e:React.FormEvent){
    e.preventDefault()
    try{await request('/campaigns',{method:'POST',body:JSON.stringify({...campaignForm,client_id:Number(campaignForm.client_id),start_date:campaignForm.start_date||null,end_date:campaignForm.end_date||null})});await refresh();setNotice('Campaign created.')}
    catch(err:any){setError(err.message)}
  }
  async function changeStatus(item:Content,status:string){
    try{await request(`/content/${item.id}`,{method:'PATCH',body:JSON.stringify({status})});await refresh()}
    catch(err:any){setError(err.message)}
  }
  async function invite(e:React.FormEvent){
    e.preventDefault()
    try{await request('/team/invite',{method:'POST',body:JSON.stringify({email:inviteEmail,role:'member'})});setInviteEmail('');await refresh();setNotice('Team member added.')}
    catch(err:any){setError(err.message)}
  }
  const nav=[['Dashboard',LayoutDashboard],['Clients',Users],['AI Studio',Sparkles],['Content Planner',CalendarDays],['Campaigns',Megaphone],['Team',Users]]
  if(!user) return <main className="authShell"><div className="authCard"><div className="brandMark">✳</div><p className="eyebrow">SOCIAL MEDIA OPERATIONS</p><h1>Agency AI Studio</h1><p className="muted">Your agency workspace, in one place.</p>
    <div className="switch"><button className={authMode==='register'?'selected':''} onClick={()=>setAuthMode('register')}>Create agency</button><button className={authMode==='login'?'selected':''} onClick={()=>setAuthMode('login')}>Sign in</button></div>
    <form onSubmit={submitAuth} className="stack">
      {authMode==='register'&&<><label>Your name<input required value={auth.full_name} onChange={e=>setAuth({...auth,full_name:e.target.value})}/></label><label>Agency name<input required value={auth.agency_name} onChange={e=>setAuth({...auth,agency_name:e.target.value})}/></label></>}
      <label>Email<input type="email" required value={auth.email} onChange={e=>setAuth({...auth,email:e.target.value})}/></label>
      <label>Password<input type="password" minLength={10} required value={auth.password} onChange={e=>setAuth({...auth,password:e.target.value})}/></label>
      {error&&<p className="error">{error}</p>}<button className="primary" disabled={busy}>{busy?'Please wait…':authMode==='register'?'Create workspace':'Sign in'}</button>
    </form><p className="tiny">For a real team deployment, use HTTPS and configure strong production secrets before inviting colleagues.</p>
  </div></main>
  return <div className="appShell">
    <aside className={`sidebar ${mobileOpen?'open':''}`}><div className="brand"><span>✳</span><div><b>Agency AI</b><small>STUDIO</small></div></div>
      <div className="workspace"><small>WORKSPACE</small><b>{user.agency||'My Agency'}</b></div>
      <nav>{nav.map(([label,Icon]:any)=><button key={label} className={tab===label?'active':''} onClick={()=>{setTab(label);setMobileOpen(false)}}><Icon size={18}/>{label}</button>)}</nav>
      <div className="sidebarBottom"><div className="userBadge">{user.full_name?.slice(0,1).toUpperCase()}<div><b>{user.full_name}</b><small>{user.role}</small></div></div><button className="logout" onClick={logout}><LogOut size={16}/> Sign out</button></div>
    </aside>
    <main className="main"><header><button className="mobileMenu" onClick={()=>setMobileOpen(!mobileOpen)}><Menu/></button><div><p className="eyebrow">AGENCY WORKSPACE</p><h2>{tab}</h2></div><button className="iconBtn" onClick={()=>refresh()} title="Refresh"><RefreshCw size={18}/></button></header>
      {error&&<div className="alert error">{error}<button onClick={()=>setError('')}>×</button></div>}{notice&&<div className="alert success">{notice}<button onClick={()=>setNotice('')}>×</button></div>}
      {tab==='Dashboard'&&<><section className="welcome"><div><p className="eyebrow">OVERVIEW</p><h1>Make every post count.</h1><p className="muted">Plan, create and coordinate your agency's work.</p></div><div className="welcomeIcon">✳</div></section>
        <section className="stats">{[['Clients',stats.clients||0],['Content items',stats.content_items||0],['Needs review',stats.needs_review||0],['Campaigns',stats.campaigns||0]].map(([l,v])=><div className="stat" key={l}><span>{l}</span><b>{v}</b></div>)}</section>
        <section className="panel"><div className="panelHead"><h3>Recent content</h3><button className="textBtn" onClick={()=>setTab('Content Planner')}>View planner →</button></div><ContentTable content={content.slice(0,6)} onStatus={changeStatus}/></section>
      </>}
      {tab==='Clients'&&<div className="twoCol"><section className="panel"><h3>Add a client</h3><form className="stack" onSubmit={addClient}><label>Brand name<input required value={clientForm.name} onChange={e=>setClientForm({...clientForm,name:e.target.value})}/></label><label>Industry<input value={clientForm.industry} onChange={e=>setClientForm({...clientForm,industry:e.target.value})}/></label><label>Target audience<textarea value={clientForm.audience} onChange={e=>setClientForm({...clientForm,audience:e.target.value})}/></label><label>Brand voice<input placeholder="Friendly, premium, energetic…" value={clientForm.tone} onChange={e=>setClientForm({...clientForm,tone:e.target.value})}/></label><label>Platforms<input value={clientForm.platforms} onChange={e=>setClientForm({...clientForm,platforms:e.target.value})}/></label><label>Products / services<textarea value={clientForm.products} onChange={e=>setClientForm({...clientForm,products:e.target.value})}/></label><label>Restrictions<textarea value={clientForm.restrictions} onChange={e=>setClientForm({...clientForm,restrictions:e.target.value})}/></label><button className="primary"><Plus size={16}/> Save client</button></form></section><section className="panel"><h3>Your clients <span className="count">{clients.length}</span></h3>{clients.map(c=><div className="clientCard" key={c.id}><div className="clientAvatar">{c.name.slice(0,1)}</div><div><b>{c.name}</b><small>{c.industry||'Industry not specified'} · {c.platforms.join(', ')}</small></div></div>)}</section></div>}
      {tab==='AI Studio'&&<div className="twoCol"><section className="panel"><h3><Sparkles size={19}/> Create with AI</h3><form className="stack" onSubmit={generate}><label>Client<select required value={aiForm.client_id} onChange={e=>setAiForm({...aiForm,client_id:e.target.value})}><option value="">Choose client</option>{clients.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label><label>Content type<select value={aiForm.kind} onChange={e=>setAiForm({...aiForm,kind:e.target.value})}>{['Reel Script','Caption','Content Ideas','Content Calendar','Campaign Plan'].map(x=><option>{x}</option>)}</select></label><label>Topic / product<input required value={aiForm.topic} onChange={e=>setAiForm({...aiForm,topic:e.target.value})}/></label><div className="inlineFields"><label>Platform<select value={aiForm.platform} onChange={e=>setAiForm({...aiForm,platform:e.target.value})}>{['Instagram','YouTube','Facebook','LinkedIn'].map(x=><option>{x}</option>)}</select></label><label>Language<select value={aiForm.language} onChange={e=>setAiForm({...aiForm,language:e.target.value})}>{['Hinglish','Hindi','English'].map(x=><option>{x}</option>)}</select></label></div><label>Objective<select value={aiForm.objective} onChange={e=>setAiForm({...aiForm,objective:e.target.value})}>{['Awareness','Engagement','Leads','Sales','Community building'].map(x=><option>{x}</option>)}</select></label><label>Duration<select value={aiForm.duration} onChange={e=>setAiForm({...aiForm,duration:e.target.value})}>{['15 seconds','30 seconds','45 seconds','60 seconds'].map(x=><option>{x}</option>)}</select></label><button className="primary" disabled={busy||!clients.length}>{busy?'Generating…':'Generate draft ✨'}</button></form></section><section className="panel resultPanel"><h3>Your generated draft</h3>{draft?<><pre className="draft">{draft}</pre><button className="secondary" onClick={()=>navigator.clipboard.writeText(draft)}>Copy draft</button></>:<div className="empty"><Sparkles size={30}/><b>Your content will appear here</b><span>Choose a client and enter a topic to get started.</span></div>}<p className="tiny">AI drafts require human fact-checking and approval before publishing.</p></section></div>}
      {tab==='Content Planner'&&<><section className="panel"><h3>Add content to planner</h3><form className="plannerForm" onSubmit={addContent}><label>Client<select required value={contentForm.client_id} onChange={e=>setContentForm({...contentForm,client_id:e.target.value})}><option value="">Choose client</option>{clients.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label><label>Title<input required value={contentForm.title} onChange={e=>setContentForm({...contentForm,title:e.target.value})}/></label><label>Date<input type="date" value={contentForm.publish_date} onChange={e=>setContentForm({...contentForm,publish_date:e.target.value})}/></label><label>Platform<select value={contentForm.platform} onChange={e=>setContentForm({...contentForm,platform:e.target.value})}>{['Instagram','YouTube','Facebook','LinkedIn'].map(x=><option>{x}</option>)}</select></label><label>Format<select value={contentForm.format} onChange={e=>setContentForm({...contentForm,format:e.target.value})}>{['Reel','Story','Carousel','Post','Short','Long video'].map(x=><option>{x}</option>)}</select></label><label>Status<select value={contentForm.status} onChange={e=>setContentForm({...contentForm,status:e.target.value})}>{['Idea','Draft','Needs Review','Approved','Published'].map(x=><option>{x}</option>)}</select></label><button className="primary"><Plus size={16}/> Add to planner</button></form></section><section className="panel"><div className="panelHead"><h3>Content pipeline</h3><span className="count">{content.length} items</span></div><ContentTable content={content} onStatus={changeStatus}/></section></>}
      {tab==='Campaigns'&&<div className="twoCol"><section className="panel"><h3>Create campaign</h3><form className="stack" onSubmit={addCampaign}><label>Client<select required value={campaignForm.client_id} onChange={e=>setCampaignForm({...campaignForm,client_id:e.target.value})}><option value="">Choose client</option>{clients.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label><label>Campaign name<input required value={campaignForm.name} onChange={e=>setCampaignForm({...campaignForm,name:e.target.value})}/></label><label>Objective<textarea value={campaignForm.objective} onChange={e=>setCampaignForm({...campaignForm,objective:e.target.value})}/></label><div className="inlineFields"><label>Start<input type="date" value={campaignForm.start_date} onChange={e=>setCampaignForm({...campaignForm,start_date:e.target.value})}/></label><label>End<input type="date" value={campaignForm.end_date} onChange={e=>setCampaignForm({...campaignForm,end_date:e.target.value})}/></label></div><button className="primary">Create campaign</button></form></section><section className="panel"><h3>Campaigns</h3>{campaigns.map(c=><div className="campaignCard" key={c.id}><b>{c.name}</b><span>{c.client_name}</span><small>{c.objective}</small><em>{c.status}</em></div>)}{!campaigns.length&&<div className="empty">No campaigns yet.</div>}</section></div>}
      {tab==='Team'&&<div className="twoCol"><section className="panel"><h3>Team members</h3>{team.map(m=><div className="clientCard" key={m.id}><div className="clientAvatar">{m.full_name.slice(0,1)}</div><div><b>{m.full_name}</b><small>{m.email} · {m.role}</small></div></div>)}</section><section className="panel"><h3>Add an existing account</h3><p className="muted">The teammate must register an account first. Then add their registered email here.</p><form className="stack" onSubmit={invite}><label>Team member email<input type="email" required value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)}/></label><button className="primary">Add team member</button></form><p className="tiny">Only agency owners and admins can add members. Invitation emails and password resets are not included in this MVP.</p></section></div>}
      <footer>Agency AI Studio · Team workspace · Review all AI-generated content before publishing.</footer>
    </main>
  </div>
}
function ContentTable({content,onStatus}:{content:Content[],onStatus:(x:Content,s:string)=>void}){
 if(!content.length)return <div className="empty">No content yet. Add your first item to get started.</div>
 return <div className="tableWrap"><table><thead><tr><th>Content</th><th>Client</th><th>Platform</th><th>Publish date</th><th>Status</th></tr></thead><tbody>{content.map(x=><tr key={x.id}><td><b>{x.title}</b><small>{x.format}</small></td><td>{x.client_name}</td><td>{x.platform}</td><td>{x.publish_date||'—'}</td><td><select className="statusSelect" value={x.status} onChange={e=>onStatus(x,e.target.value)}>{['Idea','Draft','Needs Review','Approved','Published'].map(s=><option>{s}</option>)}</select></td></tr>)}</tbody></table></div>
}
export default App
