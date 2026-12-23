import { useEffect, useState, type FormEvent } from 'react'

type Project = { id: string; title: string }
type Character = { id: string; projectId: string; name: string }
type Scene = { id: string; projectId: string; title: string; location: string; duration: string; characters: string; action: string; camera: string; dialogue: string }

function loadScenes(projectId: string): Scene[] {
  try { return JSON.parse(localStorage.getItem(`kenneth-ai-scenes-${projectId}`) ?? '[]') as Scene[] } catch { return [] }
}

export default function StoryboardStudio({ projects, characters }: { projects: Project[]; characters: Character[] }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '')
  const [scenes, setScenes] = useState<Scene[]>(() => projects[0] ? loadScenes(projects[0].id) : [])
  const [editing, setEditing] = useState<Scene | null>(null)
  const [notice, setNotice] = useState('Sélectionne un projet pour commencer son storyboard.')
  const projectCharacters = characters.filter(item => item.projectId === projectId)

  useEffect(() => { setScenes(projectId ? loadScenes(projectId) : []); setEditing(null) }, [projectId])

  function persist(next: Scene[]) {
    setScenes(next)
    if (projectId) localStorage.setItem(`kenneth-ai-scenes-${projectId}`, JSON.stringify(next))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!projectId) return
    const form = new FormData(event.currentTarget)
    const scene: Scene = {
      id: editing?.id ?? crypto.randomUUID(), projectId,
      title: String(form.get('title') ?? '').trim() || `Scène ${scenes.length + 1}`,
      location: String(form.get('location') ?? '').trim(),
      duration: String(form.get('duration') ?? '30 secondes'),
      characters: String(form.get('characters') ?? ''),
      action: String(form.get('action') ?? '').trim(),
      camera: String(form.get('camera') ?? ''),
      dialogue: String(form.get('dialogue') ?? '').trim(),
    }
    persist(editing ? scenes.map(item => item.id === scene.id ? scene : item) : [...scenes, scene])
    setEditing(null)
    event.currentTarget.reset()
    setNotice('Scène enregistrée dans le storyboard local.')
  }

  function edit(scene: Scene) { setEditing(scene) }

  function exportStoryboard() {
    const project = projects.find(item => item.id === projectId)
    if (!project || scenes.length === 0) return
    const content = [`STORYBOARD — ${project.title}`, '', ...scenes.map((scene, index) => [
      `SCÈNE ${index + 1} — ${scene.title}`,
      `Lieu : ${scene.location || 'À définir'} | Durée : ${scene.duration}`,
      `Personnages : ${scene.characters || 'À définir'}`,
      `Action : ${scene.action || 'À définir'}`,
      `Caméra : ${scene.camera || 'À définir'}`,
      `Dialogue : ${scene.dialogue || 'Sans dialogue indiqué'}`, '',
    ].join('\n'))].join('\n')
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url; anchor.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-storyboard.txt`; anchor.click()
    URL.revokeObjectURL(url)
  }

  return <div className="panel storyboard-panel">
    <div className="story-builder-heading"><div><div className="eyebrow">04 / SCENE DIRECTION</div><h2>Storyboard Studio</h2><p className="muted">Découpe ton histoire en scènes filmables et prépare les indications de tournage.</p></div><span className="local-tag">MODE LOCAL</span></div>
    {projects.length === 0 ? <div className="empty-state compact">Crée d’abord un projet dans la bibliothèque.</div> : <>
      <label className="story-project-select">Projet actif<select value={projectId} onChange={event => setProjectId(event.target.value)}>{projects.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label>
      <div className="storyboard-layout">
        <form className="scene-form" onSubmit={submit}>
          <h3>{editing ? 'Modifier la scène' : 'Ajouter une scène'}</h3>
          <label>Titre de la scène<input name="title" key={editing?.id ?? 'new-title'} defaultValue={editing?.title ?? ''} placeholder="Ex. Une rencontre inattendue" /></label>
          <div className="form-row"><label>Lieu<input name="location" key={editing?.id ?? 'new-location'} defaultValue={editing?.location ?? ''} placeholder="Ex. Rue, chambre, école..." /></label><label>Durée<select name="duration" key={editing?.id ?? 'new-duration'} defaultValue={editing?.duration ?? '30 secondes'}><option>10 secondes</option><option>30 secondes</option><option>1 minute</option><option>2 minutes</option><option>5 minutes</option><option>10 minutes</option></select></label></div>
          <label>Personnage<select name="characters" key={editing?.id ?? 'new-character'} defaultValue={editing?.characters ?? ''}><option value="">À définir</option>{projectCharacters.map(item => <option key={item.id} value={item.name}>{item.name}</option>)}</select></label>
          <label>Action & description visuelle<textarea name="action" rows={4} key={editing?.id ?? 'new-action'} defaultValue={editing?.action ?? ''} placeholder="Que voit-on à l'écran ? Que fait le personnage ? Quelle émotion doit dominer ?" /></label>
          <label>Mouvement / cadrage caméra<select name="camera" key={editing?.id ?? 'new-camera'} defaultValue={editing?.camera ?? 'Plan moyen'}><option>Plan général</option><option>Plan moyen</option><option>Gros plan</option><option>Très gros plan</option><option>Travelling avant</option><option>Travelling arrière</option><option>Caméra à l’épaule</option><option>Plan fixe</option><option>Vue aérienne</option></select></label>
          <label>Dialogue / narration<textarea name="dialogue" rows={3} key={editing?.id ?? 'new-dialogue'} defaultValue={editing?.dialogue ?? ''} placeholder="Nom du personnage : réplique..." /></label>
          <div className="story-actions"><button className="button-primary" type="submit">{editing ? 'Enregistrer les modifications' : '＋ Ajouter la scène'}</button>{editing && <button className="button-quiet" type="button" onClick={() => setEditing(null)}>Annuler</button>}</div>
        </form>
        <div className="scene-list"><div className="scene-list-heading"><h3>Plan des scènes</h3><span>{scenes.length} scène(s)</span></div>
          {scenes.length === 0 ? <div className="empty-state compact">Aucune scène. Ajoute la première séquence de ton histoire.</div> : scenes.map((scene, index) => <article className="scene-card" key={scene.id}><div className="scene-number">{String(index + 1).padStart(2, '0')}</div><div className="scene-card-content"><b>{scene.title}</b><small>{scene.location || 'Lieu à définir'} · {scene.duration} · {scene.characters || 'Personnage à définir'}</small><p>{scene.action || 'Description visuelle à compléter'}</p><div className="scene-meta">CAMÉRA : {scene.camera} {scene.dialogue ? ' · DIALOGUE PRÉVU' : ''}</div><div className="scene-actions"><button className="button-quiet" onClick={() => edit(scene)}>Modifier</button><button className="button-quiet" onClick={() => { persist(scenes.filter(item => item.id !== scene.id)); setNotice('Scène supprimée.') }}>Supprimer</button></div></div></article>)}
          <button className="button-quiet export-storyboard" onClick={exportStoryboard} disabled={scenes.length === 0}>Exporter le storyboard (.txt)</button>
        </div>
      </div>
    </>}
    <div className="story-notice" role="status">{notice}</div>
    <p className="story-disclaimer">Les scènes et leurs indications sont enregistrées dans le navigateur de cet appareil. Aucun rendu vidéo ou synchronisation cloud n’est encore activé.</p>
  </div>
}
