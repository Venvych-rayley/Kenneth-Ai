import { useMemo, useState } from 'react'

type Project = { id: string; title: string; genre: string; format: string; synopsis: string }

type Beat = { title: string; purpose: string; prompt: string }

const structures: Record<string, Beat[]> = {
  Romance: [
    { title: 'La rencontre', purpose: 'Créer une première connexion', prompt: 'Présente les deux personnages dans leur quotidien et crée une rencontre qui laisse une impression durable.' },
    { title: 'Le rapprochement', purpose: 'Faire naître le lien', prompt: 'Montre les moments qui rapprochent les personnages, leurs différences et ce qui les attire.' },
    { title: 'Le premier obstacle', purpose: 'Fragiliser la relation', prompt: 'Introduis un malentendu, une peur ou une pression extérieure qui menace leur relation.' },
    { title: 'Le choix difficile', purpose: 'Révéler les sentiments', prompt: 'Force chaque personnage à choisir entre son confort, ses obligations et ses sentiments.' },
    { title: 'La vérité', purpose: 'Faire éclater le conflit', prompt: 'Fais émerger ce qui était caché et confronte les personnages aux conséquences de leurs décisions.' },
    { title: 'La résolution', purpose: 'Conclure avec émotion', prompt: 'Donne une conclusion cohérente : réconciliation, séparation ou nouveau départ.' },
  ],
  Thriller: [
    { title: 'L’anomalie', purpose: 'Installer le mystère', prompt: 'Présente une situation ordinaire perturbée par un détail inquiétant.' },
    { title: 'Les premières preuves', purpose: 'Lancer l’enquête', prompt: 'Le protagoniste découvre des indices contradictoires et formule une première hypothèse.' },
    { title: 'La menace se précise', purpose: 'Augmenter la tension', prompt: 'Fais comprendre que le danger est réel et que quelqu’un cherche à empêcher la vérité.' },
    { title: 'Le piège', purpose: 'Renverser les certitudes', prompt: 'Révèle une information qui remet en question ce que le protagoniste croyait savoir.' },
    { title: 'La confrontation', purpose: 'Atteindre le point culminant', prompt: 'Place le protagoniste face à la source du danger et impose-lui une décision risquée.' },
    { title: 'Les conséquences', purpose: 'Fermer l’intrigue', prompt: 'Réponds aux questions principales tout en laissant, si nécessaire, une dernière zone d’ombre.' },
  ],
  Action: [
    { title: 'L’équilibre fragile', purpose: 'Présenter le héros', prompt: 'Montre les compétences du protagoniste et l’équilibre qu’il essaie de préserver.' },
    { title: 'L’incident déclencheur', purpose: 'Lancer la mission', prompt: 'Un événement urgent oblige le protagoniste à agir.' },
    { title: 'La préparation', purpose: 'Fixer les enjeux', prompt: 'Présente les alliés, les ressources, les limites et le risque d’échec.' },
    { title: 'Les revers', purpose: 'Faire monter la pression', prompt: 'Multiplie les obstacles et fais payer un prix réel aux décisions du héros.' },
    { title: 'L’affrontement final', purpose: 'Résoudre le conflit', prompt: 'Conçois une confrontation où la stratégie et les choix du héros comptent autant que l’action.' },
    { title: 'Le retour', purpose: 'Montrer le changement', prompt: 'Montre ce qui a changé et quelle conséquence durable laisse cette aventure.' },
  ],
}

const defaultStructure: Beat[] = [
  { title: 'Ouverture', purpose: 'Accrocher le public', prompt: 'Présente le personnage principal, son environnement et une image forte qui donne le ton.' },
  { title: 'Élément déclencheur', purpose: 'Lancer l’histoire', prompt: 'Fais survenir un événement qui bouleverse la situation initiale et impose un objectif.' },
  { title: 'Complications', purpose: 'Construire le conflit', prompt: 'Fais progresser le personnage à travers des obstacles, des choix et des conséquences.' },
  { title: 'Crise', purpose: 'Atteindre le point le plus difficile', prompt: 'Place le personnage devant une perte possible ou une décision qu’il ne peut plus éviter.' },
  { title: 'Climax', purpose: 'Payer la promesse narrative', prompt: 'Confronte directement le personnage au conflit central et fais découler la victoire ou l’échec de ses choix.' },
  { title: 'Dénouement', purpose: 'Laisser une impression', prompt: 'Montre les conséquences, ferme les arcs principaux et termine sur une image mémorable.' },
]

function makeOutline(project: Project, duration: string) {
  const beats = structures[project.genre] ?? defaultStructure
  const synopsis = project.synopsis.trim() || 'À définir : préciser le protagoniste, son objectif, le conflit central et les enjeux.'
  const intro = [
    project.title.toUpperCase(),
    'DÉVELOPPEMENT NARRATIF — KENNETH AI STUDIO',
    `Genre : ${project.genre} | Format : ${project.format} | Durée cible : ${duration}`,
    '',
    'PRÉMISSE',
    synopsis,
    '',
    'STRUCTURE PROPOSÉE',
    '',
  ]
  const sections = beats.map((beat, index) => [
    `${index + 1}. ${beat.title.toUpperCase()}`,
    `Fonction : ${beat.purpose}.`,
    `Piste d’écriture : ${beat.prompt}`,
    `À développer : une action visible, une émotion dominante, un obstacle concret et une conséquence pour la suite.`,
    '',
  ].join('\n'))
  return [...intro, ...sections, 'NOTE DE DÉVELOPPEMENT', 'Cette structure est une première proposition éditoriale générée par des règles locales. Elle ne remplace pas un scénario complet ni un modèle d’IA.'].join('\n')
}

export default function StoryBuilder({ projects }: { projects: Project[] }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '')
  const [duration, setDuration] = useState('2 à 3 minutes')
  const [outline, setOutline] = useState('')
  const [notice, setNotice] = useState('Choisis un projet pour construire sa structure narrative.')
  const project = useMemo(() => projects.find(item => item.id === projectId), [projects, projectId])

  function generate() {
    if (!project) return
    const result = makeOutline(project, duration)
    setOutline(result)
    localStorage.setItem(`kenneth-ai-outline-${project.id}`, result)
    setNotice('Structure générée et sauvegardée sur cet appareil.')
  }

  function loadSaved() {
    if (!project) return
    const saved = localStorage.getItem(`kenneth-ai-outline-${project.id}`) ?? ''
    setOutline(saved)
    setNotice(saved ? 'Structure sauvegardée chargée.' : 'Aucune structure sauvegardée pour ce projet.')
  }

  function exportText() {
    if (!outline || !project) return
    const blob = new Blob([outline], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-structure.txt`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="panel story-builder">
      <div className="story-builder-heading">
        <div><div className="eyebrow">03 / STORY ENGINE</div><h2>Story Builder</h2><p className="muted">Transforme le synopsis en une structure narrative claire, prête à être développée en scènes.</p></div>
        <span className="local-tag">MODE LOCAL</span>
      </div>
      {projects.length === 0 ? <div className="empty-state compact">Crée d’abord un projet dans la bibliothèque.</div> : <>
        <div className="story-controls">
          <label>Projet<select value={projectId} onChange={event => { setProjectId(event.target.value); setOutline('') }}>{projects.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
          <label>Durée cible<select value={duration} onChange={event => setDuration(event.target.value)}><option>10 à 15 secondes</option><option>30 à 60 secondes</option><option>2 à 3 minutes</option><option>5 à 10 minutes</option><option>20 à 45 minutes</option><option>Long métrage</option></select></label>
        </div>
        <div className="story-actions"><button className="button-primary" onClick={generate}>✦ Générer la structure</button><button className="button-quiet" onClick={loadSaved}>Charger la version sauvegardée</button><button className="button-quiet" onClick={exportText} disabled={!outline}>Exporter en .txt</button></div>
        {outline && <textarea className="outline-preview" aria-label="Structure narrative générée" value={outline} onChange={event => { setOutline(event.target.value); if (project) localStorage.setItem(`kenneth-ai-outline-${project.id}`, event.target.value) }} rows={20} />}
      </>}
      <div className="story-notice" role="status">{notice}</div>
      <p className="story-disclaimer">Le Story Builder actuel est un générateur local à règles prédéfinies, pas encore un modèle d’intelligence artificielle. Il ne nécessite aucune API payante.</p>
    </div>
  )
}
