import { useRef, useState, type ChangeEvent } from 'react'

type Project = { id: string; title: string; genre: string; format: string; synopsis: string }
type Character = {
  id: string; projectId: string; name: string; role: string; age: string
  appearance: string; wardrobe: string; personality: string; voice: string
  motivation: string; backstory: string
}
type BackupData = { version: 1; exportedAt: string; projects: Project[]; characters: Character[] }

type Props = {
  projects: Project[]
  characters: Character[]
  onImport: (data: { projects: Project[]; characters: Character[] }, mode: 'replace' | 'merge') => void
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isProject(value: unknown): value is Project {
  return isRecord(value) && ['id', 'title', 'genre', 'format', 'synopsis'].every(key => typeof value[key] === 'string')
}

function isCharacter(value: unknown): value is Character {
  return isRecord(value) && ['id', 'projectId', 'name', 'role', 'age', 'appearance', 'wardrobe', 'personality', 'voice', 'motivation', 'backstory'].every(key => typeof value[key] === 'string')
}

export default function BackupPanel({ projects, characters, onImport }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState<{ projects: Project[]; characters: Character[] } | null>(null)

  function exportBackup() {
    const backup: BackupData = { version: 1, exportedAt: new Date().toISOString(), projects, characters }
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `kenneth-ai-studio-backup-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
    setStatus('Sauvegarde téléchargée. Conserve ce fichier dans un endroit sûr.')
  }

  async function readBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setPending(null)
    setStatus('')
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Le fichier dépasse la limite de 10 Mo.')
      const parsed: unknown = JSON.parse(await file.text())
      if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.projects) || !Array.isArray(parsed.characters)) {
        throw new Error('Ce fichier ne correspond pas à une sauvegarde KENNETH AI STUDIO valide.')
      }
      if (!parsed.projects.every(isProject) || !parsed.characters.every(isCharacter)) {
        throw new Error('Certaines données du fichier sont invalides ou incomplètes.')
      }
      const projectIds = new Set((parsed.projects as Project[]).map(project => project.id))
      if ((parsed.characters as Character[]).some(character => !projectIds.has(character.projectId))) {
        throw new Error('La sauvegarde contient un personnage associé à un projet absent.')
      }
      setPending({ projects: parsed.projects as Project[], characters: parsed.characters as Character[] })
      setStatus('Fichier vérifié. Choisis comment restaurer les données.')
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Impossible de lire ce fichier.')
    } finally {
      event.target.value = ''
    }
  }

  function applyImport(mode: 'replace' | 'merge') {
    if (!pending) return
    onImport(pending, mode)
    setPending(null)
    setStatus(mode === 'replace' ? 'Sauvegarde restaurée. Les données actuelles ont été remplacées.' : 'Sauvegarde fusionnée avec les données actuelles.')
  }

  return <section className="backup-panel panel">
    <div><div className="eyebrow">DATA PORTABILITY</div><h2>Sauvegarde & restauration</h2><p className="muted">Protège tes projets et personnages avec un fichier JSON que tu peux conserver ou transférer vers un autre appareil.</p></div>
    <div className="backup-stats"><span><b>{projects.length}</b> projets</span><span><b>{characters.length}</b> personnages</span></div>
    <div className="backup-actions"><button className="button-primary" onClick={exportBackup}>↓ Exporter ma sauvegarde</button><button className="button-quiet" onClick={() => inputRef.current?.click()}>↑ Importer un fichier JSON</button><input ref={inputRef} type="file" accept="application/json,.json" onChange={readBackup} hidden /></div>
    {pending && <div className="backup-confirm"><b>Fichier prêt à importer</b><p>{pending.projects.length} projets · {pending.characters.length} personnages</p><div className="backup-actions"><button className="button-primary" onClick={() => applyImport('merge')}>Fusionner avec mes données</button><button className="button-quiet" onClick={() => applyImport('replace')}>Remplacer mes données</button><button className="button-quiet" onClick={() => setPending(null)}>Annuler</button></div></div>}
    {status && <p className="backup-status" role="status">{status}</p>}
    <p className="backup-warning">Important : cette sauvegarde contient tes textes et fiches de personnages. Elle ne contient pas les fichiers image ou vidéo. Garde une copie privée et ne partage pas un fichier contenant des informations sensibles.</p>
  </section>
}
