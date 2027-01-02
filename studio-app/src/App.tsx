import { useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import StoryBuilder from './features/story/StoryBuilder'
import KennethCore from './KennethCore'
import VisualStudio from './VisualStudio'
import DatasetStudio from './DatasetStudio'
import Assistant from './Assistant'
import KnowledgeStudio from './KnowledgeStudio'
import Academy from './Academy'
import VideoStudio from './VideoStudio'
import VideoCreationStudio from './VideoCreationStudio'
import CharacterStudio from './CharacterStudio'

type Project = { id: string; title: string; genre: string; format: string; synopsis: string }
type Character = {
  id: string; projectId: string; name: string; role: string; age: string
  appearance: string; wardrobe: string; personality: string; voice: string
  motivation: string; backstory: string; portrait?: string
}
type StudioData = { projects: Project[]; characters: Character[] }
type View = 'overview' | 'characters' | 'character3d' | 'story' | 'core' | 'visual' | 'video' | 'videoCreation' | 'study' | 'dataset' | 'assistant' | 'knowledge'

const STORAGE_KEY = 'kenneth-ai-studio-v2'
const emptyData: StudioData = { projects: [], characters: [] }

function readData(): StudioData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyData
    const parsed = JSON.parse(raw) as Partial<StudioData>
    return { projects: parsed.projects ?? [], characters: parsed.characters ?? [] }
  } catch {
    return emptyData
  }
}

const blankCharacter = (projectId: string): Character => ({
  id: crypto.randomUUID(), projectId, name: '', role: 'Personnage principal', age: '',
  appearance: '', wardrobe: '', personality: '', voice: '', motivation: '', backstory: '', portrait: '',
})

export default function App() {
  const [data, setData] = useState<StudioData>(readData)
  const [view, setView] = useState<View>(() => {
    const params = new URLSearchParams(window.location.search)
    const requestedView = params.get('view') ?? params.get('mode')
    return requestedView === 'test' || requestedView === 'core' ? 'core' : 'overview'
  })
  const [menuOpen, setMenuOpen] = useState(false)
  const [selectedProject, setSelectedProject] = useState('')
  const [character, setCharacter] = useState<Character | null>(null)
  const [notice, setNotice] = useState('Vos données restent dans le stockage local de ce navigateur.')

  const activeProject = useMemo(
    () => data.projects.find(project => project.id === selectedProject) ?? data.projects[0],
    [data.projects, selectedProject],
  )

  function persist(next: StudioData) {
    setData(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const project: Project = {
      id: crypto.randomUUID(),
      title: String(form.get('title') ?? '').trim(),
      genre: String(form.get('genre') ?? 'Drame'),
      format: String(form.get('format') ?? 'Mini-film'),
      synopsis: String(form.get('synopsis') ?? '').trim(),
    }
    if (!project.title) return
    persist({ ...data, projects: [project, ...data.projects] })
    setSelectedProject(project.id)
    event.currentTarget.reset()
    setNotice('Projet créé et enregistré sur cet appareil.')
  }

  function saveCharacter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!character) return
    const form = new FormData(event.currentTarget)
    const saved: Character = {
      ...character,
      name: String(form.get('name') ?? '').trim(),
      role: String(form.get('role') ?? ''),
      age: String(form.get('age') ?? ''),
      appearance: String(form.get('appearance') ?? ''),
      wardrobe: String(form.get('wardrobe') ?? ''),
      personality: String(form.get('personality') ?? ''),
      voice: String(form.get('voice') ?? ''),
      motivation: String(form.get('motivation') ?? ''),
      backstory: String(form.get('backstory') ?? ''),
      portrait: character.portrait ?? '',
    }
    if (!saved.name) return
    persist({ ...data, characters: [saved, ...data.characters.filter(item => item.id !== saved.id)] })
    setCharacter(null)
    setNotice('Fiche personnage enregistrée.')
  }

  function deleteCharacter(id: string) {
    persist({ ...data, characters: data.characters.filter(item => item.id !== id) })
  }

  const projectCharacters = data.characters.filter(item => item.projectId === (activeProject?.id ?? ''))
  const publicPreview = new URLSearchParams(window.location.search).get('view') === 'public'

  return (
    <div className={publicPreview ? "studio-shell public-preview" : "studio-shell"}>
      {createPortal(
        <div className="global-navigation">
          <button className="menu-toggle" type="button" aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}>
            <span className="menu-toggle-icon">{menuOpen ? '×' : '☰'}</span><span>{menuOpen ? 'FERMER' : 'MENU'}</span>
          </button>
          {menuOpen && <div className="quick-menu" role="navigation" aria-label="Menu principal">
            <div className="quick-menu-heading"><b>KENNETH AI STUDIO</b><small>ACCÈS RAPIDE À TOUS LES ESPACES</small></div>
            <button onClick={() => { setView('overview'); setMenuOpen(false) }}>⌂ <span>Accueil / Tableau de bord</span></button>
            <button onClick={() => { setView('assistant'); setMenuOpen(false) }}>✦ <span>Assistant IA</span><small>Conversation · Aide · Orientation</small></button>
            <button onClick={() => { setView('knowledge'); setMenuOpen(false) }}>▤ <span>Recherche Web</span><small>Sources · Analyse · Informations</small></button>
            <button onClick={() => { setView('study'); setMenuOpen(false) }}>🎓 <span>KEN ACADEMY</span><small>Parcours · Modules · Examens · Certificats</small></button>
            <button onClick={() => { setView('videoCreation'); setMenuOpen(false) }}>🎬 <span>Video Creation Studio</span><small>Créer un film depuis zéro · 3D</small></button>\n            <button onClick={() => { setView('video'); setMenuOpen(false) }}>▶ <span>Video Editor</span><small>Importer · Modifier · Monter</small></button>
            <button onClick={() => { setView('story'); setMenuOpen(false) }}>✎ <span>Projets & scénario</span></button>
            <button onClick={() => { setView('characters'); setMenuOpen(false) }}>♙ <span>Fiches personnages</span></button>
            <button onClick={() => { setView('character3d'); setMenuOpen(false) }}>📸 <span>Studio photo des personnages</span><small>Modèles · morphologie · poses · animations</small></button>
            <button onClick={() => { setView('visual'); setMenuOpen(false) }}>✧ <span>Image Studio</span></button>
            <button onClick={() => { setView('dataset'); setMenuOpen(false) }}>▦ <span>Dataset & apprentissage</span></button>
            <button className="quick-menu-core" onClick={() => { setView('core'); setMenuOpen(false) }}>⌘ <span>PHASE DE TEST</span><small>Calculs · Code · Neurones · Images · Audio · Voix · Vidéo</small></button>
          </div>}
        </div>,
        document.body
      )}
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">✦</span><span><b>KENNETH AI STUDIO</b><small>CINEMATIC CREATION SUITE</small></span></div>
        <div className="nav-label">ESPACE CRÉATIF</div>
        <nav>
          <button className={view === 'overview' ? 'nav-active' : ''} onClick={() => setView('overview')}>⌂ <span>Vue d'ensemble</span></button>
          <button className={view === 'assistant' ? 'nav-active' : ''} onClick={() => setView('assistant')}>✦ <span>Assistant IA</span></button>
          <button className={view === 'knowledge' ? 'nav-active' : ''} onClick={() => setView('knowledge')}>▤ <span>Recherche Web</span></button>
          <button className={view === 'study' ? 'nav-active' : ''} onClick={() => setView('study')}>🎓 <span>KEN ACADEMY</span></button>
          <button className={view === 'videoCreation' ? 'nav-active' : ''} onClick={() => setView('videoCreation')}>🎬 <span>Video Creation Studio</span></button>\n          <button className={view === 'video' ? 'nav-active' : ''} onClick={() => setView('video')}>▶ <span>Video Editor</span></button>
          <button className={view === 'story' ? 'nav-active' : ''} onClick={() => setView('story')}>✎ <span>Projets & scénario</span></button>
          <button className={view === 'characters' ? 'nav-active' : ''} onClick={() => setView('characters')}>♙ <span>Fiches personnages</span></button>
          <button className={view === 'character3d' ? 'nav-active' : ''} onClick={() => setView('character3d')}>🧍 <span>Studio photo des personnages</span></button>
        <button className={view === 'visual' ? 'nav-active' : ''} onClick={() => setView('visual')}>✧ <span>Image Studio</span></button>
        <button className={view === 'dataset' ? 'nav-active' : ''} onClick={() => setView('dataset')}>▦ <span>Dataset & apprentissage</span></button>
        <button className={view === 'core' ? 'nav-active' : ''} onClick={() => setView('core')}>⌘ <span>Phase de test</span></button>
        </nav>
        <div className="sidebar-note"><b>Laboratoire disponible</b><p>C'est ici que nous testons les calculs, le générateur de code, les réseaux neuronaux, la vision, les images, l'audio et les autres moteurs avant leur intégration dans l'interface publique.</p><small>OPEN SOURCE FIRST · NO PAID API</small></div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="topbar-left">
            <div className="crumb">Studio <span>/</span> {view === 'overview' ? 'Vue d’ensemble' : view === 'assistant' ? 'Assistant IA' : view === 'story' ? 'Projets & scénario' : view === 'core' ? 'KENNETH AI Core' : view === 'visual' ? 'Image Studio' : view === 'video' ? 'Video Editor' : view === 'videoCreation' ? 'Video Creation Studio' : view === 'study' ? 'KEN ACADEMY' : view === 'dataset' ? 'Dataset & apprentissage' : view === 'knowledge' ? 'Knowledge Studio' : view === 'character3d' ? 'Studio photo des personnages' : 'Fiches personnages'}</div>
          </div>
          <div className="user-mark">K</div>

        </header>
        {view === 'overview' && <section>
          <div className="assistant-gallery-page">
            <div className="studio-hero">
              <div className="studio-hero-copy">
                <div className="eyebrow">KENNETH AI STUDIO · VOTRE UNIVERS INTELLIGENT</div>
                <h1>Bienvenue sur <em>KENNETH AI STUDIO !</em></h1>
                <p>Votre assistant IA intelligent, polyvalent et toujours à vos côtés.</p>
                <button className="studio-hero-cta" type="button" onClick={() => setView('assistant')}><span>✦</span> Choisissez votre assistant<br/> ou posez votre question…</button>
                <div className="studio-hero-proof"><span><i/> En ligne</span><span>Texte · Image · Recherche · Création</span></div>
              </div>
              <div className="studio-hero-portrait">
                <img src="https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=1000&q=90" alt="Portrait professionnel de l'assistant KENNETH AI" />
                <div className="studio-hero-sign"><b>KENNETH AI</b><span>STUDIO</span><small>Stronger Together</small></div>
              </div>
            </div>
            <div className="assistant-gallery-heading">
              <div className="eyebrow">RENCONTREZ VOS ASSISTANTS</div>
              <h2>Que souhaitez-vous <em>accomplir aujourd’hui ?</em></h2>
              <p>Choisissez un spécialiste pour commencer.</p>
            </div>
            <div className="assistant-gallery-grid">
              <article className="assistant-persona-card persona-professor">
                <div className="assistant-persona-photo"><img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43b?auto=format&fit=crop&w=700&q=90" alt="Portrait de Professor Ken" loading="lazy" /></div>
                <div className="assistant-persona-icon">🎓</div><h2>Professor Ken</h2><b>Apprendre · Étudier · Réussir</b><p>Votre professeur personnel pour progresser dans toutes les matières.</p>
                <button onClick={() => setView('study')}>Ouvrir l'espace d'étude <span>→</span></button>
              </article>
              <article className="assistant-persona-card persona-creative">
                <div className="assistant-persona-photo"><img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=700&q=90" alt="Portrait de Creative Bella" loading="lazy" /></div>
                <div className="assistant-persona-icon">🎨</div><h2>Creative Bella</h2><b>Créer · Concevoir · Inspirer</b><p>Donnez vie à vos idées avec des images et du contenu créatif.</p>
                <button onClick={() => setView('visual')}>Choisir <span>→</span></button>
              </article>
              <article className="assistant-persona-card persona-search recommended">
                <div className="persona-recommended">★ Assistant polyvalent</div>
                <div className="assistant-persona-photo"><img src="https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=700&q=90" alt="Portrait de Search Max" loading="lazy" /></div>
                <div className="assistant-persona-icon">⌕</div><h2>Search Max</h2><b>Rechercher · Analyser · Explorer</b><p>Explorez le Web et trouvez des informations utiles.</p>
                <button onClick={() => setView('knowledge')}>Ouvrir la recherche <span>→</span></button>
              </article>
              <article className="assistant-persona-card persona-video">
                <div className="assistant-persona-photo"><img src="https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=700&q=90" alt="Portrait de Video Pro" loading="lazy" /></div>
                <div className="assistant-persona-icon">▶</div><h2>Video Pro</h2><b>Créer · Filmer · Monter</b><p>Préparez vos scènes et développez vos projets vidéo.</p>
                <button onClick={() => setView('video')}>Ouvrir Video Studio <span>→</span></button>
              </article>
              <article className="assistant-persona-card persona-science">
                <div className="assistant-persona-photo"><img src="https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=700&q=90" alt="Portrait de Dr. Science" loading="lazy" /></div>
                <div className="assistant-persona-icon">⚗</div><h2>Dr. Science</h2><b>Sciences · Maths · Technologie</b><p>Comprenez les phénomènes et résolvez les problèmes.</p>
                <button onClick={() => setView('core')}>Ouvrir le laboratoire <span>→</span></button>
              </article>
            </div>
            <div className="assistant-gallery-footer"><span>⚡ Réponses intelligentes <small>Rapides ou approfondies</small></span><span>🛡️ Espace personnel <small>Historique sur votre appareil</small></span><span>✧ Création multimédia <small>Texte · Image · Vidéo</small></span><span>🌐 Accès mobile <small>Web & Android</small></span></div>
          </div>
          <div className="stats">
            <div className="stat"><small>PROJETS</small><strong>{data.projects.length}</strong></div>
            <div className="stat"><small>PERSONNAGES</small><strong>{data.characters.length}</strong></div>
            <div className="stat"><small>FICHES COMPLÈTES</small><strong>{data.characters.filter(item => item.appearance && item.personality && item.wardrobe).length}</strong></div>
          </div>
          <div className="panel" style={{ marginTop: 22 }}>
            <div className="eyebrow">ESPACE PRIVÉ DE DÉVELOPPEMENT · PHASE DE TEST</div>
            <h2>Moteurs disponibles</h2>
            <p className="muted">Réseau neuronal, calcul scientifique, génération sonore, synthèse vocale, vidéo procédurale et analyse audio. Ouvre le laboratoire pour lancer chaque test directement sur cet appareil.</p>
            <button className="button-primary" onClick={() => setView('core')}>Accéder à la phase de test →</button>
          </div>
          <div className="section-heading"><h2>Projets récents</h2><button className="button-quiet" onClick={() => setView('story')}>Voir les projets →</button></div>
          {data.projects.length === 0 ? <div className="empty-state"><span>✧</span><h3>Ton premier film commence ici.</h3><p>Crée un projet pour organiser ton histoire et ses personnages.</p><button className="button-primary" onClick={() => setView('story')}>Créer mon premier projet</button></div> :
            <div className="project-grid">{data.projects.slice(0, 6).map(project => <button className="project-tile" key={project.id} onClick={() => { setSelectedProject(project.id); setView('characters') }}><span>{project.format} · {project.genre}</span><b>{project.title}</b><small>{project.synopsis || 'Synopsis à compléter'}</small></button>)}</div>}
        </section>}

        {view === 'story' && <section>
          <div className="page-heading"><div className="eyebrow">01 / STORY DEVELOPMENT</div><h1>Projets & scénario</h1><p>Pose les bases de ton film ou de ta série.</p></div>
          <div className="content-grid">
            <form className="panel form-panel" onSubmit={createProject}>
              <h2>Créer un projet</h2>
              <label>Titre<input name="title" required maxLength={90} placeholder="Ex. L'Héritage du silence" /></label>
              <div className="form-row"><label>Genre<select name="genre"><option>Drame</option><option>Romance</option><option>Thriller</option><option>Action</option><option>Comédie</option><option>Fantastique</option><option>Documentaire</option></select></label><label>Format<select name="format"><option>Mini-film</option><option>K-drama</option><option>Série</option><option>Film</option><option>Épisode court</option></select></label></div>
              <label>Synopsis<textarea name="synopsis" rows={5} placeholder="Présente le personnage principal, son objectif et le conflit central..." /></label>
              <button className="button-primary" type="submit">Enregistrer le projet</button>
            </form>
            <div className="panel"><h2>Bibliothèque</h2><p className="muted">Sélectionne un projet pour préparer ses personnages.</p>
              {data.projects.length === 0 ? <p className="muted">Aucun projet pour le moment.</p> : data.projects.map(project => <button key={project.id} className={'project-row ' + (selectedProject === project.id ? 'selected' : '')} onClick={() => setSelectedProject(project.id)}><b>{project.title}</b><small>{project.format} · {project.genre}</small></button>)}
            </div>
          </div>
          <div className="story-builder-wrap"><StoryBuilder projects={data.projects} /></div>
        </section>}

        {view === 'assistant' && <Assistant onOpenModule={module => setView(module)} />}
        {view === 'core' && <KennethCore />}
        {view === 'visual' && <VisualStudio />}
        {view === 'video' && <VideoStudio />}\n        {view === 'videoCreation' && <VideoCreationStudio />}
        {view === 'study' && <Academy />}
        {view === 'dataset' && <DatasetStudio />}
        {view === 'knowledge' && <KnowledgeStudio />}
        {view === 'character3d' && <section><div className="page-heading"><div className="eyebrow">03 / 3D CHARACTER WORKSHOP</div><h1>Studio photo des personnages</h1><p>Importe des modèles GLB, ajuste leur apparence, leurs morphologies, leurs articulations et leurs animations intégrées.</p></div><CharacterStudio /></section>}
        {view === 'characters' && <section>
          <div className="page-heading"><div className="eyebrow">02 / CHARACTER DESIGN</div><h1>Character Studio</h1><p>Crée des personnages détaillés et garde leurs caractéristiques constantes d'une scène à l'autre.</p></div>
          <div className="project-selector"><label>Projet actif<select value={activeProject?.id ?? ''} onChange={event => setSelectedProject(event.target.value)}><option value="">Choisir un projet</option>{data.projects.map(project => <option value={project.id} key={project.id}>{project.title}</option>)}</select></label><button className="button-primary" disabled={!activeProject} onClick={() => setCharacter(blankCharacter(activeProject!.id))}>＋ Nouveau personnage</button></div>
          {!activeProject ? <div className="empty-state"><h3>Commence par créer un projet.</h3><p>Chaque personnage doit être associé à un film ou à une série.</p><button className="button-primary" onClick={() => setView('story')}>Créer un projet</button></div> :
            <div className="character-layout">
              <div className="character-list">{projectCharacters.length === 0 ? <div className="empty-state compact">Aucun personnage pour ce projet.</div> : projectCharacters.map(item => <article className="character-card" key={item.id}>{item.portrait ? <img className="character-avatar-image" src={item.portrait} alt={item.name} /> : <div className="character-avatar">{item.name.slice(0, 1).toUpperCase()}</div>}<div className="character-summary"><b>{item.name}</b><small>{item.role}</small><p>{item.personality || 'Personnalité à définir'}</p></div><button className="button-quiet" onClick={() => setCharacter(item)}>Modifier</button><button className="delete-button" aria-label={'Supprimer ' + item.name} onClick={() => deleteCharacter(item.id)}>×</button></article>)}</div>
              {character && <form className="panel form-panel character-form" onSubmit={saveCharacter}>
                <div className="form-title"><div><div className="eyebrow">CHARACTER PROFILE</div><h2>Fiche du personnage</h2></div><button type="button" className="button-quiet" onClick={() => setCharacter(null)}>Fermer</button></div>
                <div className="form-row"><label>Nom<input name="name" required defaultValue={character.name} placeholder="Nom complet" /></label><label>Âge<input name="age" defaultValue={character.age} placeholder="Âge" /></label></div>
                <label>Portrait de référence<input type="file" accept="image/*" onChange={event => { const file = event.target.files?.[0]; if (!file) return; if (file.size > 5 * 1024 * 1024) { setNotice("Image trop volumineuse : 5 Mo maximum."); return; } const reader = new FileReader(); reader.onload = () => setCharacter(current => current ? { ...current, portrait: String(reader.result ?? "") } : current); reader.readAsDataURL(file); }} /></label>
                {character.portrait && <img className="character-form-portrait" src={character.portrait} alt="Portrait de référence sélectionné" />}
                <label>Rôle<select name="role" defaultValue={character.role}><option>Personnage principal</option><option>Antagoniste</option><option>Personnage secondaire</option><option>Allié</option><option>Mentor</option><option>Personnage récurrent</option></select></label>
                <label>Apparence physique<textarea name="appearance" rows={3} defaultValue={character.appearance} placeholder="Taille, silhouette, visage, cheveux, signes distinctifs..." /></label>
                <label>Vêtements & accessoires<textarea name="wardrobe" rows={3} defaultValue={character.wardrobe} placeholder="Tenue habituelle, couleurs, accessoires et variations selon les scènes..." /></label>
                <label>Personnalité<textarea name="personality" rows={3} defaultValue={character.personality} placeholder="Qualités, défauts, peurs, habitudes et contradictions..." /></label>
                <label>Voix & manière de parler<textarea name="voice" rows={2} defaultValue={character.voice} placeholder="Timbre, accent, débit, expressions habituelles..." /></label>
                <label>Motivation principale<textarea name="motivation" rows={2} defaultValue={character.motivation} placeholder="Que veut-il vraiment obtenir ?" /></label>
                <label>Histoire personnelle<textarea name="backstory" rows={3} defaultValue={character.backstory} placeholder="Origines, événements marquants, secrets..." /></label>
                <button className="button-primary" type="submit">Sauvegarder la fiche</button>
              </form>}
            </div>}
          <div className="info-note">Ajoute un portrait de référence à chaque personnage pour mieux suivre son identité visuelle. Les images sont conservées localement dans ce navigateur.</div>
        </section>}
        <div className="toast" role="status">{notice}</div>
        <footer>KENNETH AI STUDIO · Built for stories worth telling.</footer>
      </main>
    </div>
  )
}
