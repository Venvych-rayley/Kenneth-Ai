import { useEffect, useRef, useState } from 'react'
import ModelLibrary from './ModelLibrary'
import UniversalSceneViewport, { type SceneAsset, type TransformMode, type TransformKeyframe, type BezierPathPoint } from './UniversalSceneViewport'

type Scene = { id: string; name: string; duration: number }
type StudioAsset = SceneAsset & { localBlobId?: string }
type ProjectData = { version: number; assets: StudioAsset[]; scenes: Scene[]; activeScene: string; keyframes?: Record<string, TransformKeyframe[]>; paths?: Record<string, {time:number;x:number;y:number;z:number}[]> }
type EditorSnapshot = { assets: StudioAsset[]; keyframes: Record<string, TransformKeyframe[]>; paths: Record<string, BezierPathPoint[]>; sceneSettings: typeof defaultSceneSettings }
const defaultSceneSettings = {background:'#0a1220',backgroundImage:'',floorColor:'#26364d',floorStyle:'concrete' as 'concrete'|'grass'|'sand'|'water'|'dark'|'asphalt',showGround:true,showGrid:true,showStairs:false}
const MODEL_DB = 'kenneth-ai-local-3d-assets'
function openModelDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(MODEL_DB, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('models')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
async function saveLocalModel(id: string, file: Blob) {
  const db = await openModelDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('models', 'readwrite')
    tx.objectStore('models').put(file, id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}
async function readLocalModel(id: string): Promise<Blob | undefined> {
  const db = await openModelDB()
  const value = await new Promise<Blob | undefined>((resolve, reject) => {
    const request = db.transaction('models', 'readonly').objectStore('models').get(id)
    request.onsuccess = () => resolve(request.result as Blob | undefined)
    request.onerror = () => reject(request.error)
  })
  db.close()
  return value
}
async function deleteLocalModel(id: string) {
  const db = await openModelDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('models', 'readwrite')
    tx.objectStore('models').delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}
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
  const [assets, setAssets] = useState<StudioAsset[]>(Array.isArray(saved.assets) ? saved.assets as StudioAsset[] : [])
  const [activeAsset, setActiveAsset] = useState('')
  const [scenes, setScenes] = useState<Scene[]>(Array.isArray(saved.scenes) && saved.scenes.length ? saved.scenes : initialScenes)
  const [activeScene, setActiveScene] = useState(saved.activeScene || 'scene-1')
  const [libraryOpen, setLibraryOpen] = useState(true)
  const [showCharacterWorkshop, setShowCharacterWorkshop] = useState(false)
  const [playhead, setPlayhead] = useState(0)
  const [keyframes, setKeyframes] = useState<Record<string, TransformKeyframe[]>>(saved.keyframes || {})
  const [paths, setPaths] = useState<Record<string, BezierPathPoint[]>>(saved.paths || {})
  const [pathEnabled, setPathEnabled] = useState(false)
  const [timelinePlaying, setTimelinePlaying] = useState(false)
  const [keyframeEasing, setKeyframeEasing] = useState<'linear'|'smooth'|'ease-in'|'ease-out'>('smooth')
  const [transformMode, setTransformMode] = useState<TransformMode>('translate')
  const [animationCatalog, setAnimationCatalog] = useState<Record<string, string[]>>({})
  const [animationName, setAnimationName] = useState('—')
  const [animationPlaying, setAnimationPlaying] = useState(false)
  const [animationSpeed, setAnimationSpeed] = useState(1)
  const [motionPreset, setMotionPreset] = useState<'none'|'walk'|'run'|'jump'|'drive'|'drift'|'stunt'|'fly'|'float'|'bounce'|'spin'|'orbit'>('none')
  const [motionPlaying, setMotionPlaying] = useState(false)
  const [motionSpeed, setMotionSpeed] = useState(1)
  const [sceneSettings, setSceneSettings] = useState(defaultSceneSettings)
  const undoStackRef = useRef<EditorSnapshot[]>([])
  const redoStackRef = useRef<EditorSnapshot[]>([])
  const lastTransformHistoryRef = useRef(0)
  const [, setHistoryVersion] = useState(0)
  const captureSnapshot = (): EditorSnapshot => ({ assets: assets.map(item=>({...item})), keyframes: JSON.parse(JSON.stringify(keyframes)), paths: JSON.parse(JSON.stringify(paths)), sceneSettings: {...sceneSettings} })
  const recordHistory = () => { undoStackRef.current.push(captureSnapshot()); if(undoStackRef.current.length>60) undoStackRef.current.shift(); redoStackRef.current=[]; setHistoryVersion(v=>v+1) }
  const recordTransformHistory = () => { const now=Date.now(); if(now-lastTransformHistoryRef.current>350){recordHistory();lastTransformHistoryRef.current=now} }
  const applySnapshot = (snapshot: EditorSnapshot) => { setAssets(snapshot.assets);setKeyframes(snapshot.keyframes);setPaths(snapshot.paths);setSceneSettings(snapshot.sceneSettings);setHistoryVersion(v=>v+1) }
  const undo = () => { const previous=undoStackRef.current.pop(); if(!previous)return;redoStackRef.current.push(captureSnapshot());applySnapshot(previous);setStatus('Dernière modification annulée.') }
  const redo = () => { const next=redoStackRef.current.pop(); if(!next)return;undoStackRef.current.push(captureSnapshot());applySnapshot(next);setStatus('Modification rétablie.') }
  const [status, setStatus] = useState('Scène prête. Ajoutez des éléments ou restaurez votre projet.')
  const [assetSearch, setAssetSearch] = useState('')
  const [assetFilter, setAssetFilter] = useState<'all'|'character'|'environment'|'object'>('all')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const modelInputRef = useRef<HTMLInputElement>(null)
  const selected = assets.find(asset => asset.id === activeAsset)
  const selectedAnimations = animationCatalog[activeAsset] || []
  const filteredAssets = assets.filter(asset => (assetFilter === 'all' || asset.kind === assetFilter) && asset.name.toLocaleLowerCase().includes(assetSearch.trim().toLocaleLowerCase()))

  useEffect(() => {
    let alive = true
    ;(async () => {
      const restored = await Promise.all(assets.map(async asset => {
        if (!asset.localBlobId) return asset
        try {
          const blob = await readLocalModel(asset.localBlobId)
          return blob ? { ...asset, url: URL.createObjectURL(blob) } : asset
        } catch { return asset }
      }))
      if (alive && restored.some((asset, index) => asset.url !== assets[index]?.url)) {
        setAssets(restored)
        setStatus('Modèles 3D locaux restaurés depuis le stockage de cet appareil.')
      }
    })()
    return () => { alive = false }
  // Restore once on mount; subsequent changes are already live object URLs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 3, assets, scenes, activeScene, keyframes, paths })) }
    catch { setStatus('Sauvegarde automatique indisponible : stockage local saturé ou désactivé. Exportez votre projet en JSON.') }
  }, [assets, scenes, activeScene, keyframes, paths])

  useEffect(() => {
    if (!timelinePlaying) return
    const duration = scenes.find(scene => scene.id === activeScene)?.duration ?? 10
    const timer = window.setTimeout(() => {
      if (playhead + 0.04 >= duration) { setPlayhead(0); setTimelinePlaying(false) }
      else setPlayhead(Number((playhead + 0.04).toFixed(2)))
    }, 40)
    return () => window.clearTimeout(timer)
  }, [timelinePlaying, playhead, activeScene, scenes])

  async function importLocalModel(file?: File) {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.glb')) {
      setStatus('Format non pris en charge : importez un fichier .glb. Convertissez les OBJ/FBX en GLB avant import.')
      if (modelInputRef.current) modelInputRef.current.value = ''
      return
    }
    if (file.size > 150 * 1024 * 1024) {
      setStatus('Fichier trop lourd (maximum 150 Mo). Choisissez une version optimisée du modèle.')
      if (modelInputRef.current) modelInputRef.current.value = ''
      return
    }
    const id = crypto.randomUUID()
    try {
      await saveLocalModel(id, file)
      const url = URL.createObjectURL(file)
      const name = file.name.replace(/\.glb$/i, '')
      const item: StudioAsset = {
        id: crypto.randomUUID(), localBlobId: id, name, url,
        kind: /house|building|environment|forest|room|city|terrain|street|road|landscape|mountain|desert|beach|village|interior|tree|plant|architecture|bridge|island|waterfall|river|lake|volcano/i.test(name) ? 'environment' : /car|vehicle|truck|bus|motorcycle|bike|aircraft|airplane|plane|helicopter|train|ship|boat|spaceship|rocket|drone|scooter|furniture|chair|table|sofa|weapon|sword|shield|prop|object|computer|phone|camera|food|tool|lamp|helmet|mask|accessory|equipment/i.test(name) ? 'object' : 'character',
        rotationX: 0, rotationY: 0, rotationZ: 0, scale: 1,
        positionX: assets.length * 2.5, positionY: 0, positionZ: 0, visible: true,
      }
      recordHistory()
      setAssets(current => [...current, item])
      setActiveAsset(item.id)
      setLibraryOpen(false)
      setStatus(name + ' importé et enregistré sur cet appareil.')
    } catch {
      setStatus('Import impossible : le stockage local est indisponible ou saturé.')
    }
    if (modelInputRef.current) modelInputRef.current.value = ''
  }

  function addModel(url: string, name: string) {
    const item: SceneAsset = {
      id: crypto.randomUUID(), name, url,
      kind: /house|building|environment|forest|room|city|terrain|street|road|landscape|mountain|desert|beach|village|interior|forest|tree|plant|architecture|bridge|island|waterfall|river|lake|volcano/i.test(name) ? 'environment' : /car|vehicle|truck|bus|motorcycle|bike|aircraft|airplane|plane|helicopter|train|ship|boat|spaceship|rocket|drone|scooter/i.test(name) || /furniture|chair|table|sofa|weapon|sword|shield|prop|object|computer|phone|camera|food|tool|lamp|helmet|mask|accessory|equipment/i.test(name) ? 'object' : 'character',
      rotationX: 0, rotationY: 0, rotationZ: 0, scale: 1,
      positionX: assets.length * 2.5, positionY: 0, positionZ: 0, visible: true,
    }
    recordHistory()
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

  function addBezierPathPoint() {
    if (!selected) return
    recordHistory()
    const point: BezierPathPoint = { time:Number(playhead.toFixed(2)), x:selected.positionX, y:selected.positionY, z:selected.positionZ }
    setPaths(current => {
      const existing=(current[selected.id]||[]).filter(item=>Math.abs(item.time-point.time)>0.015)
      return { ...current, [selected.id]:[...existing,point].sort((a,b)=>a.time-b.time) }
    })
    setPathEnabled(true)
    setStatus('Point de trajectoire enregistré à '+point.time.toFixed(2)+' s.')
  }
  function removeBezierPathPoint() {
    if (!selected) return
    recordHistory()
    setPaths(current => ({ ...current, [selected.id]:(current[selected.id]||[]).filter(point=>Math.abs(point.time-playhead)>0.015) }))
  }

  function addTransformKeyframe() {
    if (!selected) return
    recordHistory()
    const frame: TransformKeyframe = { easing:keyframeEasing, time: Number(playhead.toFixed(2)), positionX:selected.positionX, positionY:selected.positionY, positionZ:selected.positionZ, rotationX:selected.rotationX, rotationY:selected.rotationY, rotationZ:selected.rotationZ, scale:selected.scale }
    setKeyframes(current => ({ ...current, [selected.id]: [...(current[selected.id] || []).filter(item => Math.abs(item.time-frame.time)>0.015), frame].sort((a,b)=>a.time-b.time) }))
    setStatus('Point-clé enregistré à '+frame.time.toFixed(2)+' s pour '+selected.name+'.')
  }

  function removeCurrentKeyframe() {
    if (!selected) return
    recordHistory()
    setKeyframes(current => ({ ...current, [selected.id]:(current[selected.id]||[]).filter(frame=>Math.abs(frame.time-playhead)>0.015) }))
  }

  function updateSceneSettings(patch: Partial<typeof defaultSceneSettings>) { recordHistory(); setSceneSettings(current=>({...current,...patch})) }

  function updateSelected(patch: Partial<SceneAsset>) {
    recordHistory()
    setAssets(current => current.map(asset => asset.id === activeAsset ? { ...asset, ...patch } : asset))
  }

  function duplicateAsset(asset: SceneAsset) {
    recordHistory()
    const copy: SceneAsset = { ...asset, id: crypto.randomUUID(), name: asset.name + ' (copie)', positionX: asset.positionX + 1.5, visible: true }
    setAssets(current => [...current, copy])
    setActiveAsset(copy.id)
    setStatus(asset.name + ' dupliqué.')
  }

  function removeAsset(id: string) {
    recordHistory()
    const target = assets.find(asset => asset.id === id)
    // Keep local model bytes and object URLs available so Undo can restore this item.
    setAssets(current => current.filter(asset => asset.id !== id))
    setKeyframes(current=>{const next={...current};delete next[id];return next})
    setPaths(current=>{const next={...current};delete next[id];return next})
    if (activeAsset === id) setActiveAsset('')
    setStatus((target?.name || 'Élément') + ' supprimé de la scène.')
  }

  function saveProject(download = true) {
    const project: ProjectData = { version: 3, assets, scenes, activeScene, keyframes, paths }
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
      setKeyframes(data.keyframes || {})
      setPaths(data.paths || {})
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

  function resetEntireScene() {
    recordHistory()
    setAssets(current=>current.map(item=>({...item,positionX:0,positionY:0,positionZ:0,rotationX:0,rotationY:0,rotationZ:0,scale:1,visible:true})))
    setKeyframes({})
    setPaths({})
    setPathEnabled(false)
    setPlayhead(0)
    setTimelinePlaying(false)
    setMotionPlaying(false)
    setMotionPreset('none')
    setSceneSettings({...defaultSceneSettings})
    setStatus('Scène réinitialisée : objets conservés, transformations et animations remises à zéro.')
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
      <button className="button-quiet" onClick={() => modelInputRef.current?.click()}>＋ Importer un modèle GLB</button>
      <input ref={modelInputRef} className="creation-hidden-input" type="file" accept=".glb,model/gltf-binary" onChange={event => void importLocalModel(event.target.files?.[0])}/>
      <button className="button-quiet" onClick={() => saveProject(true)}>↓ Sauvegarder / exporter</button>
      <button className="button-quiet" onClick={() => fileInputRef.current?.click()}>↑ Importer un projet</button>
      <input ref={fileInputRef} className="creation-hidden-input" type="file" accept=".json,application/json" onChange={event => void importProject(event.target.files?.[0])}/>
      <button className="button-quiet" onClick={() => setShowCharacterWorkshop(value => !value)}>Atelier de personnages</button>
      <button className="button-quiet" onClick={addScene}>＋ Nouvelle scène</button>
    </div>

    {libraryOpen && <div className="creation-library-panel">
      <div className="creation-panel-title"><div><span className="eyebrow">ASSET LIBRARY</span><h2>Bibliothèque universelle : personnages, véhicules, décors & accessoires</h2><p className="muted">Explorez les catalogues ou importez vos propres fichiers GLB depuis votre appareil.</p></div><button className="button-quiet" onClick={() => setLibraryOpen(false)}>Fermer</button></div>
      <div className="creation-local-import"><b>Importer vos propres ressources 3D</b><p>Choisissez un fichier .GLB depuis votre téléphone ou ordinateur. Le modèle est conservé dans le stockage local du navigateur (IndexedDB) et restauré lors de vos prochaines visites sur cet appareil.</p><button className="button-primary" onClick={() => modelInputRef.current?.click()}>Choisir un fichier GLB</button><small>Limite : 150 Mo par fichier. Les fichiers OBJ/FBX et les glTF avec fichiers externes doivent être convertis en GLB. Le stockage dépend de l’espace disponible du navigateur.</small></div><ModelLibrary onLoad={addModel}/>
    </div>}

    {showCharacterWorkshop && <div className="creation-workshop-note"><b>Atelier de personnages</b><p>Le Character Studio existant reste accessible depuis le menu principal. Son intégration directe dans la scène commune nécessitera une adaptation de ses données de rigging.</p><button className="button-quiet" onClick={() => setShowCharacterWorkshop(false)}>Fermer</button></div>}

    <div className="creation-workspace">
      <div className="creation-stage-panel">
        <div className="creation-stage-top"><div><span className="eyebrow">SCÈNE ACTIVE</span><b>{scenes.find(scene => scene.id === activeScene)?.name}</b></div><span className="creation-quality">ESPACE 3D COMMUN</span></div>
        <div className="creation-history-toolbar" aria-label="Historique des modifications">
          <button className="button-quiet" disabled={!undoStackRef.current.length} onClick={undo}>↶ Annuler</button>
          <button className="button-quiet" disabled={!redoStackRef.current.length} onClick={redo}>↷ Rétablir</button>
          <button className="button-quiet" disabled={!selected} onClick={()=>selected&&removeAsset(selected.id)}>✕ Supprimer l'objet</button>
          <button className="creation-danger" disabled={!assets.length} onClick={resetEntireScene}>⟲ Tout réinitialiser</button>
        </div>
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
              animationName={animationName} animationPlaying={animationPlaying} animationSpeed={animationSpeed} keyframes={keyframes} playhead={playhead} paths={paths} pathEnabled={pathEnabled} motion={{assetId:activeAsset,preset:motionPreset,playing:motionPlaying,speed:motionSpeed}} sceneSettings={sceneSettings}
              onAnimationsLoaded={(id, names) => setAnimationCatalog(current => ({ ...current, [id]: names }))}
              onTransform={(id, values) => { recordTransformHistory(); setAssets(current => current.map(asset => asset.id === id ? { ...asset, ...values } : asset)) }}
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
        <div className="creation-stage-tools">
          <section className="creation-stage-settings">
            <div className="creation-motion-heading"><span className="eyebrow">ENVIRONNEMENT</span><b>Arrière-plan & terrain</b></div>
            <label>Couleur du ciel / fond <input type="color" value={sceneSettings.background} onChange={event=>updateSceneSettings({background:event.target.value})}/></label>
            <label>Type de sol <select value={sceneSettings.floorStyle} onChange={event=>{const style=event.target.value as typeof sceneSettings.floorStyle;updateSceneSettings({floorStyle:style,floorColor:style==='grass'?'#416b3b':style==='sand'?'#b69a68':style==='water'?'#246b91':style==='dark'?'#10131b':style==='asphalt'?'#30343a':'#26364d'})}}><option value="concrete">Béton</option><option value="asphalt">Asphalte / route</option><option value="grass">Herbe</option><option value="sand">Sable</option><option value="water">Eau (surface visuelle)</option><option value="dark">Sol sombre</option></select></label>
            <label>Décor photographique <select value={sceneSettings.backgroundImage||''} onChange={event=>updateSceneSettings({backgroundImage:event.target.value})}><option value="">Aucune image (fond 3D)</option><option value="https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=1600&q=85">Rue urbaine réaliste</option><option value="https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?w=1600&q=85">Ville et immeubles</option><option value="https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=1600&q=85">Lac et montagnes</option><option value="https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1600&q=85">Forêt naturelle</option><option value="https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=1600&q=85">Paysage désertique</option><option value="https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=1600&q=85">Océan et plage</option></select></label>
            <label>Couleur du sol <input type="color" value={sceneSettings.floorColor} onChange={event=>updateSceneSettings({floorColor:event.target.value})}/></label>
            <div className="creation-stage-toggles"><label><input type="checkbox" checked={sceneSettings.showGround} onChange={event=>updateSceneSettings({showGround:event.target.checked})}/> Afficher le sol</label><label><input type="checkbox" checked={sceneSettings.showGrid} onChange={event=>updateSceneSettings({showGrid:event.target.checked})}/> Afficher la grille</label><label><input type="checkbox" checked={sceneSettings.showStairs} onChange={event=>updateSceneSettings({showStairs:event.target.checked})}/> Ajouter un escalier</label></div>
            <small>Les décors photographiques sont des arrière-plans 2D de référence ; les modèles 3D restent manipulables devant l'image. Les textures et routes détaillées pourront être ajoutées séparément.</small>
          </section>
          <section className="creation-stage-settings">
            <div className="creation-motion-heading"><span className="eyebrow">MOTION ENGINE</span><b>Mouvements de l’objet sélectionné</b></div>
            <label>Action <select value={motionPreset} onChange={event=>{setMotionPreset(event.target.value as typeof motionPreset);setMotionPlaying(false)}}><option value="none">Aucun mouvement</option><option value="walk">Marche (mouvement global)</option><option value="run">Course (mouvement global)</option><option value="jump">Saut</option><option value="drive">Conduite / déplacement</option><option value="drift">Dérapage</option><option value="stunt">Cascade / tonneau</option><option value="fly">Vol / trajectoire aérienne</option><option value="float">Flottement</option><option value="bounce">Rebond</option><option value="spin">Rotation continue</option><option value="orbit">Trajectoire circulaire</option></select></label>
            <label>Vitesse <strong>{motionSpeed.toFixed(1)}×</strong><input type="range" min="0.1" max="3" step="0.1" value={motionSpeed} onChange={event=>setMotionSpeed(Number(event.target.value))}/></label>
            <div className="creation-motion-actions"><button className="button-primary" disabled={!selected||motionPreset==='none'} onClick={()=>setMotionPlaying(true)}>▶ Lire</button><button className="button-quiet" disabled={!motionPlaying} onClick={()=>setMotionPlaying(false)}>Ⅱ Pause</button><button className="button-quiet" onClick={()=>{setMotionPlaying(false);setMotionPreset('none')}}>■ Réinitialiser</button></div>
            <small>Ces actions déplacent et orientent le modèle entier. Pour une marche articulée, utilisez un modèle riggé avec animation intégrée.</small>
          </section>
        </div>
        <div className="creation-stage-footer"><span>{assets.length} élément(s) dans la scène</span><span>{selected ? 'Sélection : ' + selected.name : 'Aucun élément sélectionné'}</span></div>
      </div>

      <aside className="creation-inspector">
        <div className="creation-asset-manager">
          <div className="creation-asset-manager-head"><span className="eyebrow">ASSET MANAGER</span><b>Gestionnaire de ressources</b><small>{filteredAssets.length} affiché(s) sur {assets.length} élément(s) dans le projet</small></div>
          <input className="creation-asset-search" type="search" value={assetSearch} onChange={event => setAssetSearch(event.target.value)} placeholder="Rechercher un personnage, véhicule, décor…"/>
          <div className="creation-asset-filters" aria-label="Filtrer les ressources">
            <button className={assetFilter === 'all' ? 'active' : ''} onClick={() => setAssetFilter('all')}>Tout ({assets.length})</button>
            <button className={assetFilter === 'character' ? 'active' : ''} onClick={() => setAssetFilter('character')}>Personnages ({assets.filter(a => a.kind === 'character').length})</button>
            <button className={assetFilter === 'environment' ? 'active' : ''} onClick={() => setAssetFilter('environment')}>Décors ({assets.filter(a => a.kind === 'environment').length})</button>
            <button className={assetFilter === 'object' ? 'active' : ''} onClick={() => setAssetFilter('object')}>Objets ({assets.filter(a => a.kind === 'object').length})</button>
          </div>
        </div>
        <span className="eyebrow">OUTLINER / HIÉRARCHIE</span><h2>Éléments de la scène</h2>
        {assets.length === 0 ? <p className="muted">Les éléments ajoutés apparaîtront ici.</p> : filteredAssets.length === 0 ? <p className="muted">Aucune ressource ne correspond à cette recherche ou à ce filtre.</p> : <div className="creation-asset-list">{filteredAssets.map(asset => <div className={'creation-asset-row ' + (activeAsset === asset.id ? 'selected' : '')} key={asset.id}>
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
      <div className="creation-path-editor">
        <div><b>TRAJECTOIRE BÉZIER 3D</b><small>Place l'objet dans la scène, puis ajoute un point à chaque position et à chaque instant.</small></div>
        <div className="creation-path-actions">
          <button className="button-primary" disabled={!selected} onClick={addBezierPathPoint}>＋ Ajouter un point de trajectoire</button>
          <button className="button-quiet" disabled={!selected || !(paths[activeAsset]||[]).some(point=>Math.abs(point.time-playhead)<0.015)} onClick={removeBezierPathPoint}>Supprimer le point ici</button>
          <button className={pathEnabled?'button-primary':'button-quiet'} disabled={!selected || (paths[activeAsset]||[]).length<2} onClick={()=>setPathEnabled(value=>!value)}>{pathEnabled?'✓ Suivre la trajectoire':'▶ Activer la trajectoire'}</button>
          <button className="button-quiet" onClick={()=>{setPathEnabled(false);setPaths(current=>({...current,[activeAsset]:[]}))}} disabled={!selected || !(paths[activeAsset]||[]).length}>Effacer la trajectoire</button>
        </div>
        <small>{(paths[activeAsset]||[]).length} point(s) · Courbes Bézier cubiques · Orientation suivant la tangente · Enregistré dans le projet.</small>
      </div>
      <div className="creation-keyframe-bar">
        <div><span className="eyebrow">ANIMATION TIMELINE</span><b>{selected ? selected.name : 'Sélectionnez un objet'} · {(keyframes[activeAsset]||[]).length} point(s)-clé</b></div>
        <div className="creation-keyframe-actions"><button className="button-primary" disabled={!selected} onClick={addTransformKeyframe}>◆ Ajouter un point-clé</button><button className="button-quiet" disabled={!selected || !(keyframes[activeAsset]||[]).some(frame=>Math.abs(frame.time-playhead)<0.015)} onClick={removeCurrentKeyframe}>Supprimer à cette position</button><button className="button-quiet" onClick={()=>{setTimelinePlaying(v=>!v)}}>{timelinePlaying?'Ⅱ Pause':'▶ Lire la timeline'}</button></div>
        <label className="creation-easing-control">Interpolation du prochain segment
          <select value={keyframeEasing} onChange={event=>setKeyframeEasing(event.target.value as typeof keyframeEasing)}><option value="linear">Linéaire · vitesse constante</option><option value="smooth">Douce · accélération et freinage</option><option value="ease-in">Ease in · démarrage progressif</option><option value="ease-out">Ease out · arrêt progressif</option></select>
        </label>
        <div className="creation-keyframe-dots">{(keyframes[activeAsset]||[]).map(frame=><button key={frame.time} title={frame.time.toFixed(2)+' s'} onClick={()=>setPlayhead(frame.time)} style={{left:(frame.time/(scenes.find(scene=>scene.id===activeScene)?.duration||10)*100)+'%'}}/> )}</div>
        <small>Déplacez ou transformez l’objet dans la scène, placez la tête de lecture, puis ajoutez un point-clé. Les positions, rotations et tailles sont interpolées entre les points.</small>
      </div>
      <div className="creation-track"><b>Décor</b><div><span/></div></div>
      <div className="creation-track"><b>Personnages</b><div><span style={{width: assets.length ? '55%' : '0%'}}/></div></div>
      <div className="creation-track"><b>Caméra & actions</b><div><span/></div></div>
      <div className="creation-track"><b>Audio & dialogues</b><div><span/></div></div>
      <p className="creation-timeline-foot">Les animations intégrées des modèles GLB peuvent être lues dans le plateau 3D. Les pistes de la chronologie ne pilotent pas encore les mouvements ni le rendu vidéo.</p>
    </div>
  </section>
}
