import { useEffect, useRef, useState } from 'react'
import ModelLibrary from './ModelLibrary'
import UniversalSceneViewport, { type SceneAsset, type TransformMode } from './UniversalSceneViewport'

type Scene = { id: string; name: string; duration: number }
type ProjectData = { version: number; assets: SceneAsset[]; scenes: Scene[]; activeScene: string }
const STORAGE_KEY = 'kenneth-ai-video-creation-project-v1'
const initialScenes: Scene[] = [{ id: 'scene-1', name: 'Scène 01 · Nouvelle scène', duration: 10 }]

function readSavedProject(): Partial<ProjectData> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) as Partial<ProjectData> : {}
  } catch { return {} }
}

export default function VideoCreationStudio() {
  const [saved] = useState(readSavedProject)
  const [assets, setAssets] = useState<SceneAsset[]>(Array.isArray(saved.assets) ? saved.assets : [])
  const [activeAsset, setActiveAsset] = useState('')
  const [scenes, setScenes] = useState<Scene[]>(Array.isArray(saved.scenes) && saved.scenes.length ? saved.scenes : initialScenes)
  const [activeScene, setActiveScene] = useState(saved.activeScene || 'scene-1')
  const [libraryOpen, setLibraryOpen] = useState(true)
  const [showCharacterWorkshop, setShowCharacterWorkshop] = useState(false)
  const [playhead, setPlayhead] = useState(0)
  const [transformMode, setTransformMode] = useState<TransformMode>('translate')
  const [animationCatalog, setAnimationCatalog] = useState<Record<string, string[]>>({})
  const [animationName, setAnimationName] = useState('—')
  const [animationPlaying, setAnimationPlaying] = useState(false)
  const [animationSpeed, setAnimationSpeed] = useState(1)
  const [status, setStatus] = useState('Scène prête. Ajoutez des éléments ou restaurez votre projet.')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const selected = assets.find(asset => asset.id === activeAsset)
  const selectedAnimations = animationCatalog[activeAsset] || []

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, assets, scenes, activeScene })) }
    catch { setStatus('Sauvegarde automatique indisponible : stockage local saturé ou désactivé. Exportez votre projet en JSON.') }
  }, [assets, scenes, activeScene])

  function addModel(url: string, name: string) {
    const item: SceneAsset = {
      id: crypto.randomUUID(), name, url,
      kind: /house|building|environment|forest|room|city|terrain|street|road|landscape|mountain|desert|beach|village|interior|forest|tree|plant|architecture|bridge|island|waterfall|river|lake|volcano/i.test(name) ? 'environment' : /car|vehicle|truck|bus|motorcycle|bike|aircraft|airplane|plane|helicopter|train|ship|boat|spaceship|rocket|drone|scooter/i.test(name) || /furniture|chair|table|sofa|weapon|sword|shield|prop|object|computer|phone|camera|food|tool|lamp|helmet|mask|accessory|equipment/i.test(name) ? 'object' : 'character',
      rotationX: 0, rotationY: 0, rotationZ: 0, scale: 1,
      positionX: assets.length * 2.5, positionY: 0, positionZ: 0, visible: true,
    }
    setAssets(current => [...current, item])
    setActiveAsset(item.id)
    setLibraryOpen(false)
    setStatus(name + ' ajouté au plateau 3D partagé.')
  }

  function addScene() {
    const scene: Scene = { id: crypto.randomUUID(), name: 'Scène ' + String(scenes.length + 1).padStart(2, '0'), duration: 10 }
    setScenes(current => [...current, scene])
    setActiveScene(scene.id)
    setPlayhead(0)
  }

  function updateSelected(patch: Partial<SceneAsset>) {
    setAssets(current => current.map(asset => asset.id === activeAsset ? { ...asset, ...patch } : asset))
  }

  function duplicateAsset(asset: SceneAsset) {
    const copy: SceneAsset = { ...asset, id: crypto.randomUUID(), name: asset.name + ' (copie)', positionX: asset.positionX + 1.5, visible: true }
    setAssets(current => [...current, copy])
    setActiveAsset(copy.id)
    setStatus(asset.name + ' dupliqué.')
  }

  function removeAsset(id: string) {
    const target = assets.find(asset => asset.id === id)
    setAssets(current => current.filter(asset => asset.id !== id))
    if (activeAsset === id) setActiveAsset('')
    setStatus((target?.name || 'Élément') + ' supprimé de la scène.')
  }

  function saveProject(download = true) {
    const project: ProjectData = { version: 1, assets, scenes, activeScene }
    const json = JSON.stringify(project, null, 2)
    try { localStorage.setItem(STORAGE_KEY, json) } catch { /* JSON export remains available */ }
    if (download) {
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'kenneth-ai-film-project.json'
      anchor.click()
      URL.revokeObjectURL(url)
    }
    setStatus('Projet sauvegardé : ' + assets.length + ' élément(s), ' + scenes.length + ' scène(s).')
  }

  async function importProject(file?: File) {
    if (!file) return
    try {
      const data = JSON.parse(await file.text()) as ProjectData
      if (!Array.isArray(data.assets) || !Array.isArray(data.scenes)) throw new Error('Structure de projet invalide')
      const normalized = data.assets.map(asset => ({
        ...asset, visible: asset.visible !== false,
        positionX: Number(asset.positionX || 0), positionY: Number(asset.positionY || 0), positionZ: Number(asset.positionZ || 0),
        rotationX: Number(asset.rotationX || 0), rotationY: Number(asset.rotationY || 0), rotationZ: Number(asset.rotationZ || 0),
        scale: Number(asset.scale || 1),
      }))
      setAssets(normalized)
      setScenes(data.scenes)
      setActiveScene(data.scenes[0]?.id || 'scene-1')
      setActiveAsset(normalized[0]?.id || '')
      setPlayhead(0)
      setStatus('Projet importé : ' + normalized.length + ' élément(s).')
    } catch (error) {
      setStatus('Import impossible : ' + (error instanceof Error ? error.message : 'fichier invalide'))
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function resetSelected() {
    updateSelected({ rotationX: 0, rotationY: 0, rotationZ: 0, scale: 1, positionX: 0, positionY: 0, positionZ: 0 })
  }

  return <section className="creation-studio">
    <div className="page-heading creation-heading">
      <div className="eyebrow">KENNETH AI · VIRTUAL PRODUCTION</div>
      <h1>Video Creation Studio</h1>
      <p>Construisez vos scènes depuis zéro avec des éléments 3D, contrôlez-les directement et sauvegardez votre projet.</p>
      <div className="creation-status"><span className="creation-status-dot"/> {status}</div>
    </div>

    <div className="creation-toolbar creation-project-toolbar">
      <button className="button-primary" onClick={() => setLibraryOpen(value => !value)}>{libraryOpen ? 'Masquer la bibliothèque' : '＋ Ajouter des éléments 3D'}</button>
      <button className="button-quiet" onClick={() => saveProject(true)}>↓ Sauvegarder / exporter</button>
      <button className="button-quiet" onClick={() => fileInputRef.current?.click()}>↑ Importer un projet</button>
      <input ref={fileInputRef} className="creation-hidden-input" type="file" accept=".json,application/json" onChange={event => void importProject(event.target.files?.[0])}/>
      <button className="button-quiet" onClick={() => setShowCharacterWorkshop(value => !value)}>Atelier de personnages</button>
      <button className="button-quiet" onClick={addScene}>＋ Nouvelle scène</button>
    </div>

    {libraryOpen && <div className="creation-library-panel">
      <div className="creation-panel-title"><div><span className="eyebrow">ASSET LIBRARY</span><h2>Bibliothèque universelle : personnages, véhicules, décors & accessoires</h2><p className="muted">Explorez les familles d’éléments et les catalogues externes pour enrichir tous vos types de production.</p></div><button className="button-quiet" onClick={() => setLibraryOpen(false)}>Fermer</button></div>
      <ModelLibrary onLoad={addModel}/>
    </div>}

    {showCharacterWorkshop && <div className="creation-workshop-note"><b>Atelier de personnages</b><p>Le Character Studio existant reste accessible depuis le menu principal. Son intégration directe dans la scène commune nécessitera une adaptation de ses données de rigging.</p><button className="button-quiet" onClick={() => setShowCharacterWorkshop(false)}>Fermer</button></div>}

    <div className="creation-workspace">
      <div className="creation-stage-panel">
        <div className="creation-stage-top"><div><span className="eyebrow">SCÈNE ACTIVE</span><b>{scenes.find(scene => scene.id === activeScene)?.name}</b></div><span className="creation-quality">ESPACE 3D COMMUN</span></div>
        <div className="creation-transform-toolbar" aria-label="Outils de transformation">
          <span>OUTIL</span>
          <button className={transformMode === 'translate' ? 'active' : ''} disabled={!selected} onClick={() => setTransformMode('translate')}>↔ Déplacer</button>
          <button className={transformMode === 'rotate' ? 'active' : ''} disabled={!selected} onClick={() => setTransformMode('rotate')}>⟳ Rotation</button>
          <button className={transformMode === 'scale' ? 'active' : ''} disabled={!selected} onClick={() => setTransformMode('scale')}>⤢ Échelle</button>
          <small>Manipulez les poignées colorées sur l'objet sélectionné.</small>
        </div>
        <div className="creation-stage">
          {assets.length === 0 ? <div className="creation-empty"><span>◇</span><b>Votre plateau de tournage est vide</b><p>Ajoutez un personnage, un animal, un véhicule ou un décor depuis la bibliothèque 3D.</p><button className="button-primary" onClick={() => setLibraryOpen(true)}>Ouvrir la bibliothèque</button></div> :
            <UniversalSceneViewport assets={assets} selectedId={activeAsset} transformMode={transformMode} onSelect={id => { setActiveAsset(id); setAnimationName('—'); setAnimationPlaying(false) }}
              animationName={animationName} animationPlaying={animationPlaying} animationSpeed={animationSpeed}
              onAnimationsLoaded={(id, names) => setAnimationCatalog(current => ({ ...current, [id]: names }))}
              onTransform={(id, values) => setAssets(current => current.map(asset => asset.id === id ? { ...asset, ...values } : asset))}
              onLoadError={name => setStatus('Impossible de charger ' + name + '. Vérifiez le lien GLB et son accès CORS.')}/>}
        </div>
        {selected && <div className="creation-motion-panel">
          <div className="creation-motion-heading"><span className="eyebrow">KENNETH MOTION ENGINE</span><b>Contrôle des animations</b></div>
          {selectedAnimations.length ? <>
            <label>Action intégrée
              <select value={animationName} onChange={event => { setAnimationName(event.target.value); setAnimationPlaying(false) }}>
                <option value="—">Choisir une animation…</option>
                {selectedAnimations.map(name => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
            <div className="creation-motion-actions">
              <button className="button-primary" disabled={animationName === '—'} onClick={() => setAnimationPlaying(true)}>▶ Lire</button>
              <button className="button-quiet" disabled={animationName === '—'} onClick={() => setAnimationPlaying(false)}>Ⅱ Pause</button>
              <button className="button-quiet" disabled={animationName === '—'} onClick={() => { setAnimationPlaying(false); setAnimationName('—') }}>■ Arrêter</button>
            </div>
            <label>Vitesse <strong>{animationSpeed.toFixed(1)}×</strong>
              <input type="range" min="0.25" max="2" step="0.05" value={animationSpeed} onChange={event => setAnimationSpeed(Number(event.target.value))}/>
            </label>
            <small>{selectedAnimations.length} animation(s) détectée(s) dans ce modèle 3D.</small>
          </> : <p className="muted">Aucune animation intégrée détectée pour cet élément. Choisissez un personnage GLB riggé et animé pour tester les mouvements.</p>}
        </div>}
        <div className="creation-stage-footer"><span>{assets.length} élément(s) dans la scène</span><span>{selected ? 'Sélection : ' + selected.name : 'Aucun élément sélectionné'}</span></div>
      </div>

      <aside className="creation-inspector">
        <span className="eyebrow">OUTLINER / HIÉRARCHIE</span><h2>Éléments de la scène</h2>
        {assets.length === 0 ? <p className="muted">Les éléments ajoutés apparaîtront ici.</p> : <div className="creation-asset-list">{assets.map(asset => <div className={'creation-asset-row ' + (activeAsset === asset.id ? 'selected' : '')} key={asset.id}>
          <button className="creation-asset-select" onClick={() => setActiveAsset(asset.id)}><b>{asset.kind === 'environment' ? '▧ ' : asset.kind === 'character' ? '♙ ' : '◇ '}{asset.name}</b><small>{asset.kind === 'environment' ? 'Décor / environnement' : asset.kind === 'character' ? 'Personnage 3D' : 'Objet 3D'}</small></button>
          <div className="creation-asset-actions">
            <button title={asset.visible === false ? 'Afficher' : 'Masquer'} aria-label={asset.visible === false ? 'Afficher ' + asset.name : 'Masquer ' + asset.name} onClick={() => setAssets(current => current.map(item => item.id === asset.id ? { ...item, visible: item.visible === false } : item))}>{asset.visible === false ? '◉' : '◌'}</button>
            <button title="Dupliquer" aria-label={'Dupliquer ' + asset.name} onClick={() => duplicateAsset(asset)}>＋</button>
            <button title="Supprimer" aria-label={'Supprimer ' + asset.name} onClick={() => removeAsset(asset.id)}>×</button>
          </div>
        </div>)}</div>}

        {selected && <div className="creation-transform-controls">
          <div className="creation-transform-heading"><span className="eyebrow">INSPECTEUR DE TRANSFORMATION</span><b>{selected.name}</b></div>
          <label>Position X <strong>{selected.positionX.toFixed(2)}</strong><input type="number" step="0.1" value={selected.positionX} onChange={event => updateSelected({ positionX: Number(event.target.value) })}/></label>
          <label>Position Y <strong>{selected.positionY.toFixed(2)}</strong><input type="number" step="0.1" value={selected.positionY} onChange={event => updateSelected({ positionY: Number(event.target.value) })}/></label>
          <label>Position Z <strong>{selected.positionZ.toFixed(2)}</strong><input type="number" step="0.1" value={selected.positionZ} onChange={event => updateSelected({ positionZ: Number(event.target.value) })}/></label>
          <label>Rotation X <strong>{selected.rotationX.toFixed(1)}°</strong><input type="number" step="1" value={selected.rotationX} onChange={event => updateSelected({ rotationX: Number(event.target.value) })}/></label>
          <label>Rotation Y <strong>{selected.rotationY.toFixed(1)}°</strong><input type="number" step="1" value={selected.rotationY} onChange={event => updateSelected({ rotationY: Number(event.target.value) })}/></label>
          <label>Rotation Z <strong>{selected.rotationZ.toFixed(1)}°</strong><input type="number" step="1" value={selected.rotationZ} onChange={event => updateSelected({ rotationZ: Number(event.target.value) })}/></label>
          <label>Échelle uniforme <strong>{selected.scale.toFixed(2)}×</strong><input type="range" min="0.05" max="8" step="0.05" value={selected.scale} onChange={event => updateSelected({ scale: Number(event.target.value) })}/></label>
          <div className="creation-inspector-actions"><button className="button-quiet" onClick={() => duplicateAsset(selected)}>＋ Dupliquer</button><button className="button-quiet" onClick={resetSelected}>Réinitialiser</button><button className="creation-danger" onClick={() => removeAsset(selected.id)}>Supprimer</button></div>
        </div>}
        <div className="creation-inspector-note"><b>Hiérarchie de scène</b><p>Sélectionnez, masquez, dupliquez ou supprimez les éléments. Les transformations peuvent se faire avec les poignées 3D ou avec les valeurs numériques.</p></div>
      </aside>
    </div>

    <div className="creation-timeline">
      <div className="creation-timeline-head"><div><span className="eyebrow">SEQUENCER</span><h2>Scènes & chronologie</h2></div><button className="button-primary" onClick={addScene}>＋ Ajouter une scène</button></div>
      <div className="creation-scene-tabs">{scenes.map(scene => <button key={scene.id} className={activeScene === scene.id ? 'active' : ''} onClick={() => {setActiveScene(scene.id);setPlayhead(0)}}>{scene.name}</button>)}</div>
      <div className="creation-ruler"><label>Position de lecture <b>{playhead.toFixed(2)} s</b><input type="range" min="0" max={scenes.find(scene => scene.id === activeScene)?.duration ?? 10} step="0.01" value={playhead} onChange={event => setPlayhead(Number(event.target.value))}/></label></div>
      <div className="creation-track"><b>Décor</b><div><span/></div></div>
      <div className="creation-track"><b>Personnages</b><div><span style={{width: assets.length ? '55%' : '0%'}}/></div></div>
      <div className="creation-track"><b>Caméra & actions</b><div><span/></div></div>
      <div className="creation-track"><b>Audio & dialogues</b><div><span/></div></div>
      <p className="creation-timeline-foot">Les animations intégrées des modèles GLB peuvent être lues dans le plateau 3D. Les pistes de la chronologie ne pilotent pas encore les mouvements ni le rendu vidéo.</p>
    </div>
  </section>
}
