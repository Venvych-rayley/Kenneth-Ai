import { useEffect, useMemo, useState } from 'react'

type Project = { id: string; title: string; genre?: string; synopsis?: string }
type Character = { id: string; projectId: string; name: string; role: string; age: string; appearance: string; wardrobe: string; personality: string; voice: string; motivation: string; backstory: string }
type Scene = { id: string; projectId: string; title: string; location: string; duration: string; characters: string; action: string; camera: string; dialogue: string }
type VisualProfile = { style?: string; palette?: string; fixedDetails?: string; avoid?: string }

const defaultStyle = 'Cinéma réaliste'
const styles = ['Cinéma réaliste', 'Animation 3D stylisée', 'Anime cinématographique', 'Illustration réaliste', 'Documentaire']
const lightingOptions = ['Éclairage cinématographique naturel', 'Golden hour / lumière chaude', 'Low-key / clair-obscur', 'Lumière douce et diffuse', 'Néons nocturnes', 'Lumière dramatique de studio']

function readScenes(projectId: string): Scene[] {
  try { return JSON.parse(localStorage.getItem('kenneth-ai-scenes-' + projectId) ?? '[]') as Scene[] } catch { return [] }
}
function readVisualProfile(characterId: string): VisualProfile {
  try { return JSON.parse(localStorage.getItem('kenneth-ai-visual-' + characterId) ?? '{}') as VisualProfile } catch { return {} }
}
function buildScenePrompt(project: Project, scene: Scene, character: Character | undefined, visual: VisualProfile, style: string, lighting: string, aspect: string, extra: string) {
  const characterBlock = character ? [
    'PERSONNAGE — CONTINUITÉ VISUELLE',
    'Nom : ' + character.name + (character.age ? ', ' + character.age + ' ans' : ''),
    'Rôle : ' + character.role,
    'Apparence à respecter : ' + (character.appearance || 'Non renseignée'),
    'Tenue : ' + (character.wardrobe || 'Non renseignée'),
    'Traits de personnalité à traduire visuellement : ' + (character.personality || 'Non renseignés'),
    'Référence visuelle : ' + (visual.style || style),
    'Palette du personnage : ' + (visual.palette || 'Cohérente avec la scène'),
    'Détails immuables : ' + (visual.fixedDetails || 'Respecter fidèlement la fiche personnage'),
  ].join('\n') : 'PERSONNAGE : aucun personnage précis sélectionné. Ne pas inventer de traits identitaires.'
  return [
    'KENNETH AI STUDIO — CINEMATIC SCENE IMAGE PROMPT',
    'PROJET : ' + project.title + (project.genre ? ' | Genre : ' + project.genre : ''),
    'SCÈNE : ' + scene.title,
    'LIEU : ' + (scene.location || 'À définir'),
    'DURÉE PRÉVUE : ' + scene.duration,
    '',
    'DESCRIPTION DE L’IMAGE',
    scene.action || 'Développer une image fidèle à l’action de la scène, sans ajouter d’événements non indiqués.',
    '',
    characterBlock,
    '',
    'DIRECTION CINÉMATOGRAPHIQUE',
    'Style global : ' + style,
    'Cadrage / caméra : ' + (scene.camera || 'Choix adapté à l’action'),
    'Éclairage : ' + lighting,
    'Format : ' + aspect,
    'Ambiance : cohérente avec le genre du projet et l’émotion de la scène.',
    'Composition : sujet lisible, profondeur de champ maîtrisée, arrière-plan cohérent, hiérarchie visuelle claire.',
    'Rendu : détails soignés, textures crédibles, anatomie naturelle, qualité cinématographique.',
    '',
    'DIALOGUE / TEXTE DE CONTEXTE',
    scene.dialogue || 'Aucun dialogue indiqué. Ne pas ajouter de texte visible dans l’image.',
    '',
    'À ÉVITER',
    visual.avoid || 'Déformations anatomiques, visages incohérents, membres supplémentaires, texte aléatoire, watermark, changements non justifiés de tenue ou d’apparence.',
    extra ? 'INSTRUCTIONS SUPPLÉMENTAIRES\n' + extra : '',
    '',
    'IMPORTANT : une seule image fixe représentant ce moment précis. Respecter les informations fournies et ne pas inventer de détails biographiques.'
  ].filter(Boolean).join('\n')
}

export default function SceneToImageEngine({ projects, characters }: { projects: Project[]; characters: Character[] }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '')
  const [scenes, setScenes] = useState<Scene[]>(() => projects[0] ? readScenes(projects[0].id) : [])
  const [sceneId, setSceneId] = useState('')
  const [style, setStyle] = useState(defaultStyle)
  const [lighting, setLighting] = useState(lightingOptions[0])
  const [aspect, setAspect] = useState('16:9 — Cinéma')
  const [extra, setExtra] = useState('')
  const [notice, setNotice] = useState('Choisis un projet et une scène pour préparer son prompt.')
  const project = projects.find(item => item.id === projectId)
  const projectScenes = useMemo(() => scenes.filter(item => item.projectId === projectId), [scenes, projectId])
  const scene = projectScenes.find(item => item.id === sceneId) ?? projectScenes[0]
  const character = scene ? characters.find(item => item.projectId === projectId && item.name === scene.characters) : undefined
  const visual = character ? readVisualProfile(character.id) : {}
  const prompt = project && scene ? buildScenePrompt(project, scene, character, visual, style, lighting, aspect, extra) : ''

  useEffect(() => {
    const next = projectId ? readScenes(projectId) : []
    setScenes(next)
    setSceneId(next[0]?.id ?? '')
  }, [projectId])

  useEffect(() => { if (!projectScenes.some(item => item.id === sceneId)) setSceneId(projectScenes[0]?.id ?? '') }, [projectScenes, sceneId])

  async function copyPrompt() {
    try { await navigator.clipboard.writeText(prompt); setNotice('Prompt copié dans le presse-papiers.') }
    catch { setNotice('Copie indisponible dans ce navigateur. Utilise l’export texte.') }
  }
  function exportPrompt() {
    if (!prompt || !scene) return
    const url = URL.createObjectURL(new Blob([prompt], { type: 'text/plain;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = (scene.title || 'scene').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-image-prompt.txt'
    anchor.click()
    URL.revokeObjectURL(url)
    setNotice('Prompt exporté au format .txt.')
  }

  return <div className="panel scene-image-engine">
    <div className="story-builder-heading"><div><div className="eyebrow">05 / CINEMATIC IMAGE PROMPTS</div><h2>Scene-to-Image Engine</h2><p className="muted">Un prompt structuré à partir de tes scènes, personnages et références visuelles.</p></div><span className="local-tag">MODE LOCAL</span></div>
    {projects.length === 0 ? <div className="empty-state compact">Crée d’abord un projet.</div> : <>
      <div className="scene-image-controls">
        <label>Projet<select value={projectId} onChange={event => setProjectId(event.target.value)}>{projects.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
        <label>Scène du storyboard<select value={scene?.id ?? ''} onChange={event => setSceneId(event.target.value)}>{projectScenes.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      </div>
      {!scene ? <div className="empty-state compact">Aucune scène trouvée pour ce projet. Ajoute d’abord des scènes dans Storyboard Studio.</div> : <>
        <div className="scene-image-summary"><b>{scene.title}</b><span>{scene.location || 'Lieu à définir'} · {scene.duration} · {scene.characters || 'Sans personnage sélectionné'}</span><p>{scene.action || 'La description visuelle de cette scène est encore vide.'}</p></div>
        <div className="scene-image-controls">
          <label>Style visuel<select value={style} onChange={event => setStyle(event.target.value)}>{styles.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Éclairage<select value={lighting} onChange={event => setLighting(event.target.value)}>{lightingOptions.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Format d’image<select value={aspect} onChange={event => setAspect(event.target.value)}><option>16:9 — Cinéma</option><option>9:16 — Vertical</option><option>1:1 — Carré</option><option>4:5 — Portrait</option><option>2.39:1 — Scope cinéma</option></select></label>
        </div>
        <label className="scene-image-extra">Instructions complémentaires<textarea rows={3} value={extra} onChange={event => setExtra(event.target.value)} placeholder="Ex. pluie légère, atmosphère mélancolique, arrière-plan urbain flou..." /></label>
        <div className="visual-prompt-head"><b>Prompt cinématographique prêt à utiliser</b><span>{character ? 'Référence personnage intégrée' : 'Sans fiche personnage associée'}</span></div>
        <pre className="visual-prompt scene-image-prompt">{prompt}</pre>
        <div className="story-actions"><button className="button-primary" onClick={() => void copyPrompt()}>Copier le prompt</button><button className="button-quiet" onClick={exportPrompt}>Exporter (.txt)</button></div>
      </>}
    </>}
    <div className="story-notice" role="status">{notice}</div>
    <p className="story-disclaimer">Ce module assemble des prompts textuels localement. Il ne génère pas encore d’image. La génération réelle nécessitera la connexion d’un moteur compatible (par exemple un runtime ComfyUI) et une capacité de calcul disponible.</p>
  </div>
}
