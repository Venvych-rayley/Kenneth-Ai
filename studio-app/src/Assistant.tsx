import { useMemo, useState, type FormEvent } from 'react'

type Module = 'overview' | 'story' | 'characters' | 'visual' | 'dataset' | 'core'
type Message = { id: string; role: 'assistant' | 'user'; text: string; action?: { label: string; module: Module } }

const suggestions = [
  'Que peut faire KENNETH AI STUDIO ?',
  'Aide-moi à créer un personnage.',
  'Comment entraîner le moteur d’images ?',
  'Ouvre le laboratoire mathématique.',
]

function answerFor(question: string): Message {
  const q = question.toLocaleLowerCase()
  const make = (text: string, label?: string, module?: Module): Message => ({
    id: crypto.randomUUID(), role: 'assistant', text,
    ...(label && module ? { action: { label, module } } : {}),
  })
  if (/bonjour|salut|bonsoir|hello|hi\b/.test(q)) return make('Bonjour ! Je suis l’assistant intégré de KENNETH AI STUDIO. Je peux te guider dans les espaces du studio et t’aider à utiliser les outils déjà présents. Que souhaites-tu faire ?')
  if (/personnage|character|portrait/.test(q)) return make('Pour préparer un personnage, ouvre Character Studio. Tu peux y enregistrer son nom, son apparence, ses vêtements, sa personnalité, sa voix et son histoire. La génération de portraits cohérents reste une fonction à connecter au moteur visuel.', 'Ouvrir Character Studio', 'characters')
  if (/image|photo|dessin|diffusion|génér/.test(q)) return make('Image Studio permet actuellement de créer des visuels procéduraux et de les exporter. Le moteur de diffusion entraînable est développé dans le dossier training, mais il doit encore être relié à l’interface web et entraîné sur un jeu d’images adapté. Je ne présenterai pas cette génération comme déjà opérationnelle.', 'Ouvrir Image Studio', 'visual')
  if (/dataset|donnée|entra[iî]n|appren/.test(q)) return make('Dans Dataset & apprentissage, tu peux importer et organiser des images, ajouter des descriptions et préparer les données. Pour entraîner le modèle de diffusion, le pipeline Python se trouve dans le dossier training. Il faut un ordinateur ou un environnement de calcul compatible pour exécuter cet entraînement.', 'Ouvrir Dataset Studio', 'dataset')
  if (/math|calcul|équation|matrice|dériv/.test(q)) return make('Le laboratoire mathématique contient des outils de calcul, dérivation, intégration et matrices. Ouvre KENNETH AI Core puis sélectionne Mathématiques.', 'Ouvrir KENNETH AI Core', 'core')
  if (/audio|voix|parle|parler|transcri|micro|son/.test(q)) return make('KENNETH AI Core regroupe les fonctions audio, voix et transcription. Certaines fonctions utilisent les capacités du navigateur ou téléchargent un petit modèle de reconnaissance vocale.', 'Ouvrir KENNETH AI Core', 'core')
  if (/vidéo|video|film|scène|scenario|scénario|histoire/.test(q)) return make('Pour structurer un film, commence dans Projets & scénario. Le moteur vidéo actuel sait produire des séquences procédurales exportables ; la génération vidéo réaliste et la cohérence avancée des personnages restent à développer.', 'Ouvrir Projets & scénario', 'story')
  if (/aide|fonction|capabilit|faire|module|studio/.test(q)) return make('Le studio contient plusieurs espaces : Projets & scénario, Character Studio, Image Studio, Dataset & apprentissage et KENNETH AI Core. Je peux t’orienter vers chacun. Mon moteur conversationnel actuel est une première version locale à règles : il ne possède pas encore un grand modèle de langage entraîné.', 'Voir le tableau de bord', 'overview')
  return make('J’ai bien reçu ta demande. Mon assistant conversationnel est actuellement une première version locale : il reconnaît quelques intentions et oriente vers les outils du studio, mais il ne dispose pas encore d’un modèle de langage général capable de répondre librement à toutes les questions. Cette prochaine étape nécessitera un modèle de langage et une mémoire de conversation.')
}

export default function Assistant({ onOpenModule }: { onOpenModule: (module: Module) => void }) {
  const [messages, setMessages] = useState<Message[]>([{
    id: 'welcome', role: 'assistant',
    text: 'Bienvenue. Je suis l’assistant de KENNETH AI STUDIO. Je peux t’orienter dans les modules et expliquer les fonctions disponibles. Mon intelligence conversationnelle complète est encore en cours de développement.',
  }])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const count = useMemo(() => messages.filter(message => message.role === 'user').length, [messages])

  function send(value = draft) {
    const text = value.trim()
    if (!text || busy) return
    setMessages(current => [...current, { id: crypto.randomUUID(), role: 'user', text }])
    setDraft('')
    setBusy(true)
    window.setTimeout(() => {
      setMessages(current => [...current, answerFor(text)])
      setBusy(false)
    }, 220)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    send()
  }

  return <section className="assistant-page">
    <div className="page-heading">
      <div className="eyebrow">KENNETH AI · CONVERSATIONAL INTERFACE</div>
      <h1>Assistant IA</h1>
      <p>Un point d’accès unique pour comprendre et utiliser les outils de KENNETH AI STUDIO.</p>
    </div>
    <div className="assistant-status"><span className="assistant-status-dot" /> <b>Assistant local initialisé</b><span>Prototype conversationnel · {count} message(s) utilisateur</span></div>
    <div className="assistant-chat">
      <div className="assistant-messages" aria-live="polite">
        {messages.map(message => <article className={'assistant-message ' + message.role} key={message.id}>
          <div className="assistant-avatar">{message.role === 'assistant' ? 'K' : 'VOUS'}</div>
          <div className="assistant-bubble"><small>{message.role === 'assistant' ? 'KENNETH AI' : 'VOUS'}</small><p>{message.text}</p>
            {message.action && <button className="button-primary assistant-action" onClick={() => onOpenModule(message.action!.module)}>{message.action.label} →</button>}
          </div>
        </article>)}
        {busy && <div className="assistant-typing"><span /><span /><span /> KENNETH AI prépare une réponse…</div>}
      </div>
      <div className="assistant-suggestions"><small>ESSAYER UNE DEMANDE</small><div>{suggestions.map(item => <button key={item} onClick={() => send(item)}>{item}</button>)}</div></div>
      <form className="assistant-composer" onSubmit={submit}>
        <textarea value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send() } }} placeholder="Écris ton message à KENNETH AI…" rows={2} aria-label="Message à KENNETH AI" />
        <button className="button-primary" type="submit" disabled={!draft.trim() || busy}>Envoyer</button>
      </form>
      <p className="assistant-disclaimer">Transparence : cette première version utilise un moteur local à règles, pas encore un grand modèle de langage. Les réponses libres, la mémoire avancée et les outils multimodaux seront connectés dans les prochaines phases.</p>
    </div>
  </section>
}
