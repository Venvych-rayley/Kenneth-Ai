import { useMemo, useState } from 'react'

type Faculty = { id: string; name: string; icon: string; summary: string; fields: string[] }
type Module = { id: string; title: string; goal: string; topics: string[]; task: string }
type RecordState = { fieldId: string; completed: string[]; examPassed: string[]; submitted?: string[]; startedAt: string; lastSeen: string }
type Page = 'home' | 'catalog' | 'path' | 'room' | 'practice' | 'progress' | 'certificates'

const faculties: Faculty[] = [
 {id:'science',name:'Natural & Fundamental Sciences',icon:'🔬',summary:'Understand nature, matter, life and the universe.',fields:['Mathematics','Applied mathematics','Statistics','Probability','Physics','Chemistry','Biology','Microbiology','Biotechnology','Astronomy','Astrophysics','Geology','Earth science','Environmental science','Botany','Zoology']},
 {id:'computing',name:'Computing & Digital Technology',icon:'💻',summary:'Build software, systems and intelligent technologies.',fields:['Computer science','Software engineering','Web development','Mobile development','Artificial intelligence','Machine learning','Data science','Cybersecurity','Computer networks','Cloud computing','Databases','Robotics','Game development','Operating systems','Human-computer interaction']},
 {id:'health',name:'Health & Medical Sciences',icon:'🩺',summary:'Study health, the human body and public health.',fields:['Anatomy','Physiology','Biochemistry','Public health','Epidemiology','Nutrition','Pharmacy sciences','Nursing sciences','Medical laboratory science','Health informatics','Mental health theory','Global health','Health administration']},
 {id:'business',name:'Business, Economics & Finance',icon:'📈',summary:'Understand markets, organizations and financial systems.',fields:['Economics','Microeconomics','Macroeconomics','Accounting','Corporate finance','Banking','Insurance','Entrepreneurship','Business administration','Marketing','Human resources','Auditing','Taxation','International trade','Investment analysis','Risk management']},
 {id:'law',name:'Law, Politics & Governance',icon:'⚖️',summary:'Explore legal systems, institutions and public policy.',fields:['Constitutional law','Civil law','Criminal law','Business law','International law','Human rights','Political science','International relations','Diplomacy','Public administration','Public policy','Governance','Legal research']},
 {id:'languages',name:'Languages & Communication',icon:'🌍',summary:'Develop language proficiency and communication skills.',fields:['English','French','Spanish','German','Chinese','Portuguese','Arabic','Translation','Interpretation','Linguistics','Literature','Public speaking','Professional writing','Intercultural communication']},
 {id:'engineering',name:'Engineering & Industry',icon:'⚙️',summary:'Apply science to design, build and improve systems.',fields:['Civil engineering','Mechanical engineering','Electrical engineering','Electronics','Industrial engineering','Chemical engineering','Telecommunications','Materials engineering','Mechatronics','Maintenance engineering','Biomedical engineering','Quality engineering']},
 {id:'architecture',name:'Architecture & Construction',icon:'🏗️',summary:'Design buildings, spaces and sustainable communities.',fields:['Architecture','Urban planning','Quantity surveying','Building technology','Construction management','Interior architecture','Landscape architecture','Geomatics','Technical drawing','Real estate development']},
 {id:'agriculture',name:'Agriculture, Food & Environment',icon:'🌱',summary:'Improve food systems and manage natural resources.',fields:['Agronomy','Animal science','Veterinary foundations','Horticulture','Forestry','Fisheries','Aquaculture','Soil science','Food science','Food processing','Agroforestry','Climate science','Water resources','Sustainability']},
 {id:'education',name:'Education & Pedagogy',icon:'📚',summary:'Learn how people teach, learn and develop.',fields:['Educational sciences','Pedagogy','Didactics','Primary education','Secondary education','Higher education','Adult education','Special education','Educational psychology','Instructional design','Vocational education','Educational leadership']},
 {id:'humanities',name:'Humanities & Social Sciences',icon:'🧠',summary:'Study people, societies, ideas and civilizations.',fields:['Psychology','Sociology','Philosophy','History','Geography','Anthropology','Archaeology','Demography','Cultural studies','Social work','Development studies','Peace studies']},
 {id:'arts',name:'Arts, Design & Audiovisual',icon:'🎨',summary:'Create visual, performing and digital works.',fields:['Graphic design','Photography','Film studies','Video production','Video editing','2D animation','3D animation','Music theory','Sound design','UX/UI design','Illustration','Fashion design','Fine arts','Creative writing']},
 {id:'logistics',name:'Logistics, Supply Chain & Transport',icon:'🚚',summary:'Plan the movement of goods, people and resources.',fields:['Supply chain management','Logistics','Procurement','Purchasing','Inventory management','Maritime transport','Air transport','Road transport','Rail transport','Customs','Warehouse management','Operations research']},
 {id:'tourism',name:'Tourism, Hospitality & Events',icon:'🏨',summary:'Manage travel, guest experiences and events.',fields:['Tourism management','Hotel management','Hospitality','Culinary management','Event management','Travel operations','Heritage management','Destination marketing']},
 {id:'sport',name:'Sports & Human Movement',icon:'🏅',summary:'Understand physical activity, performance and coaching.',fields:['Physical education','Sports coaching','Exercise science','Biomechanics','Sports physiology','Sports nutrition','Sports psychology','Sports management','Recreation management']},
 {id:'aviation',name:'Aviation & Maritime Studies',icon:'✈️',summary:'Explore transport systems, navigation and safety.',fields:['Aeronautical engineering','Aviation management','Flight principles','Air navigation theory','Aviation meteorology','Airport operations','Marine engineering','Maritime navigation','Maritime safety','Port management']},
 {id:'leadership',name:'Management & Leadership',icon:'🧭',summary:'Lead teams, projects and organizations responsibly.',fields:['Project management','Strategic management','Leadership','Negotiation','Organizational behaviour','Change management','Corporate governance','Team management','Business communication']},
 {id:'media',name:'Media, Journalism & Information',icon:'🎙️',summary:'Research, verify and communicate information.',fields:['Journalism','Digital media','Public relations','Strategic communication','Media studies','Broadcasting','Fact-checking','Content strategy','Documentary production']},
 {id:'energy',name:'Energy & Applied Technologies',icon:'⚡',summary:'Study energy systems and practical innovation.',fields:['Renewable energy','Solar energy','Power systems','Energy efficiency','Wind energy','Hydropower','Oil and gas foundations','Nuclear energy foundations','Battery technology','Clean technology']},
 {id:'security',name:'Security, Risk & Forensic Studies',icon:'🛡️',summary:'Understand prevention, resilience and investigation.',fields:['Criminology','Security management','Risk management','Crisis management','Occupational safety','Digital forensics','Forensic science theory','Emergency management','Disaster risk reduction']},
 {id:'interdisciplinary',name:'Interdisciplinary & Emerging Fields',icon:'🧩',summary:'Connect disciplines to solve complex challenges.',fields:['Development economics','Climate policy','Bioinformatics','Computational linguistics','Digital humanities','Fintech','Health technology','AI ethics','Sustainable development','African studies','Gender and development studies','Social entrepreneurship']}
]

const moduleTemplates: Module[] = [
 {id:'foundations',title:'Foundations & key concepts',goal:'Build a clear vocabulary and understand the essential ideas of your chosen subject.',topics:['Meaning, scope and history of the subject','Core vocabulary and definitions','Main principles and conceptual models','How the discipline is used in real life'],task:'Create a one-page concept map connecting at least five important ideas.'},
 {id:'methods',title:'Methods, tools & applications',goal:'Learn the methods used to investigate problems and apply the subject.',topics:['Common methods and tools','Step-by-step problem analysis','Worked examples and practical demonstrations','Common errors and how to avoid them'],task:'Choose a practical problem and explain which method you would use and why.'},
 {id:'advanced',title:'Advanced understanding & critical thinking',goal:'Compare approaches, interpret evidence and reason independently.',topics:['More complex concepts and models','Comparing competing approaches','Interpreting data, sources or case studies','Ethics, limitations and current debates'],task:'Analyse a case study and defend your conclusion with evidence.'},
 {id:'project',title:'Applied project & synthesis',goal:'Combine the knowledge acquired in a realistic independent task.',topics:['Project brief and success criteria','Research and source evaluation','Planning and producing an output','Reflection, presentation and improvement'],task:'Produce a portfolio project demonstrating the skills from the previous modules.'}
]

function readRecords(): RecordState[] {
 try { return JSON.parse(localStorage.getItem('kenneth-academy-progress-v1') || '[]') as RecordState[] } catch { return [] }
}
function saveRecords(records: RecordState[]) { localStorage.setItem('kenneth-academy-progress-v1', JSON.stringify(records)) }

export default function Academy() {
 const [page,setPage]=useState<Page>('home')
 const [query,setQuery]=useState('')
 const [selectedFaculty,setSelectedFaculty]=useState('all')
 const [selectedField,setSelectedField]=useState('')
 const [records,setRecords]=useState<RecordState[]>(readRecords)
 const [activeModule,setActiveModule]=useState('foundations')
 const [answer,setAnswer]=useState('')
 const [examAnswer,setExamAnswer]=useState('')
 const [notice,setNotice]=useState('Your learning progress is saved on this device.')
 const [showExam,setShowExam]=useState(false)
 const currentFaculty=faculties.find(f=>f.id===selectedField.split('::')[0])
 const currentField=selectedField.split('::')[1] || ''
 const record=records.find(r=>r.fieldId===selectedField)
 const modules=moduleTemplates
 const completed=record?.completed.length ?? 0
 const percent=Math.round(completed/modules.length*100)
 const filtered=useMemo(()=>faculties.filter(f=>(selectedFaculty==='all'||f.id===selectedFaculty)&& (f.name+' '+f.fields.join(' ')).toLowerCase().includes(query.toLowerCase())),[query,selectedFaculty])
 const fieldCount=faculties.reduce((n,f)=>n+f.fields.length,0)

 function begin(fieldId:string,field:string) {
  const id=fieldId+'::'+field
  setSelectedField(id)
  if(!records.some(r=>r.fieldId===id)){
   const now=new Date().toISOString()
   const next=[...records,{fieldId:id,completed:[],examPassed:[],submitted:[],startedAt:now,lastSeen:now}]
   setRecords(next);saveRecords(next)
  }
  setPage('path');setShowExam(false);setNotice('Your learning path is ready. Start with Module 1.')
 }
 function updateRecord(patch:Partial<RecordState>) {
  const next=records.map(r=>r.fieldId===selectedField?{...r,...patch,lastSeen:new Date().toISOString()}:r)
  setRecords(next);saveRecords(next)
 }
 function openModule(id:string) {setActiveModule(id);setPage('room');setShowExam(false);setAnswer('')}
 function finishModule() {
  if(answer.trim().length<80){setNotice('Please write at least 80 characters so you can reflect meaningfully on the lesson.');return}
  const next=[...new Set([...(record?.completed??[]),activeModule])]
  updateRecord({completed:next})
  setNotice('Reflection saved. Complete the module assessment to validate this module.')
  setPage('practice')
 }
 function passAssessment() {
  if(examAnswer.trim().length<160){setNotice('Write a developed answer of at least 160 characters before submitting.');return}
  const next=[...new Set([...(record?.submitted??[]),activeModule])]
  updateRecord({submitted:next})
  setNotice('Your written assessment has been saved locally. It is awaiting academic evaluation; it is not yet marked as passed.')
  setShowExam(false);setExamAnswer('');setPage('path')
 }
 const allPassed=record ? record.examPassed.length===modules.length : false
 const certs=records.filter(r=>r.examPassed.length===modules.length)

 return <div className="academy">
  <header className="academy-hero">
   <div><div className="academy-kicker">KENNETH AI STUDIO · PROFESSOR KEN</div><h1>KENNETH AI <em>ACADEMY</em></h1><p>Learn with purpose. Build real understanding. Prove what you know.</p><span className="academy-free">FREE LEARNING SPACE · ENGLISH</span></div>
   <div className="academy-hero-mark">K<span>A</span></div>
  </header>
  <nav className="academy-nav" aria-label="Academy navigation">
   {(['home','catalog','path','practice','progress','certificates'] as Page[]).map(p=><button key={p} className={page===p?'active':''} onClick={()=>setPage(p)}>{({home:'Overview',catalog:'Study fields',path:'My learning path',practice:'Practice & exams',progress:'My progress',certificates:'Certificates'} as Record<string,string>)[p]}</button>)}
  </nav>
  {notice && <div className="academy-notice" role="status">{notice}</div>}
  {page==='home' && <section className="academy-home">
   <div className="academy-welcome"><div><div className="academy-kicker">YOUR PERSONAL LEARNING ENVIRONMENT</div><h2>What would you like to master?</h2><p>Choose a subject and Professor Ken will guide you through a structured learning journey.</p><button className="academy-primary" onClick={()=>setPage('catalog')}>Explore all study fields →</button></div><div className="academy-stat"><strong>{fieldCount}+</strong><span>learning subjects</span><strong>{faculties.length}</strong><span>study faculties</span></div></div>
   <div className="academy-section-head"><div><h2>Explore study areas</h2><p>From foundational knowledge to professional and emerging fields.</p></div><button className="academy-link" onClick={()=>setPage('catalog')}>View catalogue →</button></div>
   <div className="academy-faculty-grid">{faculties.slice(0,8).map(f=><button key={f.id} className="academy-faculty-card" onClick={()=>{setSelectedFaculty(f.id);setPage('catalog')}}><span>{f.icon}</span><b>{f.name}</b><small>{f.fields.length} subjects</small><p>{f.summary}</p></button>)}</div>
   <div className="academy-section-head"><div><h2>Continue learning</h2><p>Your saved learning paths on this device.</p></div></div>
   {records.length===0?<div className="academy-empty">You have not started a learning path yet. Choose a subject from the catalogue to begin.</div>:<div className="academy-path-list">{records.map(r=><button key={r.fieldId} onClick={()=>{setSelectedField(r.fieldId);setPage('path')}}><b>{r.fieldId.split('::')[1]}</b><span>{r.examPassed.length}/{modules.length} modules validated</span></button>)}</div>}
  </section>}
  {page==='catalog' && <section><div className="academy-page-heading"><div className="academy-kicker">THE KNOWLEDGE LIBRARY</div><h2>Explore all study fields</h2><p>Browse faculties and choose a subject to create your adaptive learning path.</p></div>
   <input className="academy-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search a subject, faculty or specialization…" aria-label="Search study fields"/>
   <div className="academy-filters"><button className={selectedFaculty==='all'?'active':''} onClick={()=>setSelectedFaculty('all')}>All faculties</button>{faculties.map(f=><button className={selectedFaculty===f.id?'active':''} key={f.id} onClick={()=>setSelectedFaculty(f.id)}>{f.name}</button>)}</div>
   <div className="academy-catalog">{filtered.map(f=><article className="academy-faculty" key={f.id}><div className="academy-faculty-heading"><span>{f.icon}</span><div><h3>{f.name}</h3><p>{f.summary}</p></div></div><div className="academy-subjects">{f.fields.filter(x=>(x+' '+f.name).toLowerCase().includes(query.toLowerCase())).map(field=><button key={field} onClick={()=>begin(f.id,field)}>{field}<span>Start learning →</span></button>)}</div></article>)}</div>
   {filtered.length===0&&<div className="academy-empty">No matching subject found. Try another keyword.</div>}
  </section>}
  {page==='path' && <section><div className="academy-page-heading"><div className="academy-kicker">YOUR ADAPTIVE CURRICULUM</div><h2>{currentField||'Your learning path'}</h2><p>{currentFaculty?.name||'Select a subject from the catalogue'} · Four progressive modules. Your pace adapts to your progress.</p></div>
   {!record?<div className="academy-empty">Choose a study field to create your first learning path. <button className="academy-primary" onClick={()=>setPage('catalog')}>Browse study fields</button></div>:<>
    <div className="academy-progress-card"><div><b>Overall progress</b><strong>{percent}%</strong></div><div className="academy-progress-track"><span style={{width:percent+'%'}}/></div><small>{record.examPassed.length} of {modules.length} module assessments validated</small></div>
    <div className="academy-module-list">{modules.map((m,i)=><article key={m.id} className="academy-module"><div className="academy-module-number">{String(i+1).padStart(2,'0')}</div><div><h3>{m.title}</h3><p>{m.goal}</p><small>{record.completed.includes(m.id)?'Lesson completed':'Lesson not completed'} · {record.examPassed.includes(m.id)?'Assessment passed':(record.submitted??[]).includes(m.id)?'Assessment submitted · awaiting review':'Assessment pending'}</small></div><button onClick={()=>openModule(m.id)}>{record.examPassed.includes(m.id)?'Review module':(record.submitted??[]).includes(m.id)?'Review submission':'Open module →'}</button></article>)}</div>
    {allPassed&&<div className="academy-success"><h3>Congratulations! You have completed this learning path.</h3><p>Your internal Academy achievement is ready in the Certificates area.</p><button className="academy-primary" onClick={()=>setPage('certificates')}>View certificate</button></div>}
   </>}
  </section>}
  {page==='room' && <section><div className="academy-page-heading"><div className="academy-kicker">PROFESSOR KEN · LEARNING ROOM</div><h2>{modules.find(m=>m.id===activeModule)?.title}</h2><p>{currentField} · Guided lesson</p></div>
   <div className="academy-learning-layout"><article className="academy-lesson"><h3>Learning objectives</h3><p>{modules.find(m=>m.id===activeModule)?.goal}</p><h3>Lesson outline</h3><ol>{modules.find(m=>m.id===activeModule)?.topics.map(t=><li key={t}>{t}</li>)}</ol><div className="academy-tutor-box"><b>Ask Professor Ken</b><p>Use the AI assistant to request a detailed explanation, examples, a reading list or a video lesson about this topic.</p><button className="academy-primary" onClick={()=>window.dispatchEvent(new CustomEvent('kenneth-academy-ask',{detail:{subject:currentField,topic:modules.find(m=>m.id===activeModule)?.title}}))}>Prepare a tutor question</button></div><label className="academy-answer-label">Your lesson notes and reflection<textarea value={answer} onChange={e=>setAnswer(e.target.value)} placeholder="Explain the main ideas in your own words. Include examples and questions you still have…"/></label><button className="academy-primary" onClick={finishModule}>Save reflection & continue to practice</button></article><aside className="academy-lesson-aside"><h3>Module task</h3><p>{modules.find(m=>m.id===activeModule)?.task}</p><p className="academy-small-note">This first version establishes the learning structure and local progress tracking. AI-generated lessons, sourced videos, live oral scoring and tutor evaluation are not connected yet.</p><button onClick={()=>setPage('path')}>Back to learning path</button></aside></div>
  </section>}
  {page==='practice' && <section><div className="academy-page-heading"><div className="academy-kicker">ASSESSMENT CENTRE</div><h2>Practice & module exams</h2><p>Every module ends with an assessment. Build your answer with evidence and examples.</p></div>
   {!record?<div className="academy-empty">Start a learning path before taking an assessment.</div>:<><div className="academy-module-list">{modules.map((m,i)=><article className="academy-module" key={m.id}><div className="academy-module-number">{i+1}</div><div><h3>{m.title}</h3><small>{record.examPassed.includes(m.id)?'Validated':(record.submitted??[]).includes(m.id)?'Submitted · awaiting evaluation':record.completed.includes(m.id)?'Ready for assessment':'Complete the lesson reflection first'}</small></div><button disabled={!record.completed.includes(m.id)} onClick={()=>{setActiveModule(m.id);setShowExam(true)}}>Open assessment</button></article>)}</div>
   {showExam&&<div className="academy-exam"><h3>Module assessment: {modules.find(m=>m.id===activeModule)?.title}</h3><p>Explain the key concepts you learned in {currentField}. Include at least two examples, explain one practical application, and discuss one limitation or common mistake.</p><textarea value={examAnswer} onChange={e=>setExamAnswer(e.target.value)} placeholder="Write your structured answer here…"/><p className="academy-small-note">This prototype stores your written response locally. It does not yet use an AI examiner or independently verify the academic accuracy of your answer.</p><button className="academy-primary" onClick={passAssessment}>Submit written assessment</button></div>}</>}
  </section>}
  {page==='progress' && <section><div className="academy-page-heading"><div className="academy-kicker">YOUR LEARNING RECORD</div><h2>My progress</h2><p>Review your learning paths and module assessment records.</p></div>{records.length===0?<div className="academy-empty">Your progress will appear here after you start learning.</div>:records.map(r=><article className="academy-progress-row" key={r.fieldId}><div><b>{r.fieldId.split('::')[1]}</b><small>{faculties.find(f=>f.id===r.fieldId.split('::')[0])?.name}</small></div><strong>{Math.round(r.examPassed.length/modules.length*100)}%</strong><span>{r.examPassed.length}/{modules.length} assessments</span><button onClick={()=>{setSelectedField(r.fieldId);setPage('path')}}>Open path</button></article>)}</section>}
  {page==='certificates' && <section><div className="academy-page-heading"><div className="academy-kicker">ACHIEVEMENTS</div><h2>My certificates</h2><p>Success attestations are available after all four module assessments are completed.</p></div>{certs.length===0?<div className="academy-empty">No certificate yet. Complete every module assessment in a learning path to qualify.</div>:certs.map(r=><article className="academy-certificate" key={r.fieldId}><div className="academy-certificate-seal">KA</div><div><div className="academy-kicker">KENNETH AI ACADEMY · CERTIFICATE OF SUCCESS</div><h3>{r.fieldId.split('::')[1]}</h3><p>This local achievement record confirms completion of the four-module learning path.</p><small>Issued by KENNETH AI ACADEMY · Private, non-accredited learning certificate</small></div><button onClick={()=>window.print()}>Print / Save PDF</button></article>)}</section>}
  <footer className="academy-footer">KENNETH AI ACADEMY · Created by AMEDEGBE KENNETH YEDIDIA KOFFI · Private learning platform</footer>
 </div>
}
