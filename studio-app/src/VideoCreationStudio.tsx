import { useEffect, useState } from 'react'
import ModelLibrary from './ModelLibrary'

type SceneAsset = { id: string; name: string; url: string; kind: 'character' | 'environment' | 'object'; rotationX: number; rotationY: number; rotationZ: number; scale: number }
type Scene = { id: string; name: string; duration: number }

const initialScenes: Scene[] = [{ id: 'scene-1', name: 'Scène 01 · Nouvelle scène', duration: 10 }]

export default function VideoCreationStudio() {
  const [assets, setAssets] = useState<SceneAsset[]>([])
  const [activeAsset, setActiveAsset] = useState('')
  const [scenes, setScenes] = useState<Scene[]>(initialScenes)
  const [activeScene, setActiveScene] = useState('scene-1')
  const [libraryOpen, setLibraryOpen] = useState(true)
  const [showCharacterWorkshop, setShowCharacterWorkshop] = useState(false)
  const [playhead, setPlayhead] = useState(0)
  const [status, setStatus] = useState('Commencez par ajouter un personnage ou un décor 3D.')

  useEffect(() => {
    if (!document.querySelector('script[data-kenneth-model-viewer]')) {
      const script = document.createElement('script')
      script.type = 'module'
      script.src = 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.4.0/model-viewer.min.js'
      script.dataset.kennethModelViewer = 'true'
      document.head.appendChild(script)
    }
  }, [])

  function addModel(url: string, name: string) {
    const item: SceneAsset = { id: crypto.randomUUID(), name, url, kind: /house|building|environment|forest|room|city/i.test(name) ? 'environment' : 'character', rotationX: 0, rotationY: 0, rotationZ: 0, scale: 1 }
    setAssets(current => [...current, item])
    setActiveAsset(item.id)
    setLibraryOpen(false)
    setStatus(name + ' ajouté à la scène active. Aperçu 3D chargé à la demande.')
  }

  function addScene() {
    const scene: Scene = { id: crypto.randomUUID(), name: 'Scène ' + String(scenes.length + 1).padStart(2, '0'), duration: 10 }
    setScenes(current => [...current, scene])
    setActiveScene(scene.id)
    setPlayhead(0)
  }

  const selected = assets.find(asset => asset.id === activeAsset)
  function updateSelected(patch: Partial<SceneAsset>) {
    setAssets(current => current.map(asset => asset.id === activeAsset ? { ...asset, ...patch } : asset))
  }
  const ModelViewer = 'model-viewer' as any

  return <section className="creation-studio">
    <div className="page-heading creation-heading">
      <div className="eyebrow">KENNETH AI · VIRTUAL PRODUCTION</div>
      <h1>Video Creation Studio</h1>
      <p>Construisez vos scènes depuis zéro avec des éléments 3D. Aucun clip vidéo n'est requis pour commencer.</p>
      <div className="creation-status"><span className="creation-status-dot"/> {status}</div>
    </div>

    <div className="creation-toolbar">
      <button className="button-primary" onClick={() => setLibraryOpen(value => !value)}>{libraryOpen ? 'Masquer la bibliothèque' : '＋ Ajouter des éléments 3D'}</button>
      <button className="button-quiet" onClick={() => setShowCharacterWorkshop(value => !value)}>Atelier de personnages</button>
      <button className="button-quiet" onClick={addScene}>＋ Nouvelle scène</button>
    </div>

    {libraryOpen && <div className="creation-library-panel">
      <div className="creation-panel-title"><div><span className="eyebrow">ASSET LIBRARY</span><h2>Bibliothèque de personnages et de décors</h2><p className="muted">Choisissez un modèle et ajoutez-le à la scène. Les modèles distants dépendent de la disponibilité de leur catalogue.</p></div><button className="button-quiet" onClick={() => setLibraryOpen(false)}>Fermer</button></div>
      <ModelLibrary onLoad={addModel}/>
    </div>}

    {showCharacterWorkshop && <div className="creation-workshop-note"><b>Atelier de personnages</b><p>Le Character Studio existant reste accessible depuis le menu principal. Son intégration directe dans la scène 3D sera réalisée dans une prochaine étape, afin de conserver ses outils de morphologie et de rigging.</p><button className="button-quiet" onClick={() => setShowCharacterWorkshop(false)}>Fermer</button></div>}

    <div className="creation-workspace">
      <div className="creation-stage-panel">
        <div className="creation-stage-top"><div><span className="eyebrow">SCÈNE ACTIVE</span><b>{scenes.find(scene => scene.id === activeScene)?.name}</b></div><span className="creation-quality">APERÇU 3D</span></div>
        <div className="creation-stage">
          {assets.length === 0 ? <div className="creation-empty"><span>◇</span><b>Votre plateau de tournage est vide</b><p>Ajoutez un personnage, un animal, un véhicule ou un décor depuis la bibliothèque 3D.</p><button className="button-primary" onClick={() => setLibraryOpen(true)}>Ouvrir la bibliothèque</button></div> :
            <div className="creation-model-grid">{assets.map(asset => <button key={asset.id} className={'creation-model-card ' + (activeAsset === asset.id ? 'selected' : '')} onClick={() => setActiveAsset(asset.id)}><ModelViewer src={asset.url} alt={asset.name} camera-controls auto-rotate shadow-intensity="1" exposure="1" environment-image="neutral" loading="lazy" orientation={asset.rotationX + "deg " + asset.rotationY + "deg " + asset.rotationZ + "deg"} scale={asset.scale + " " + asset.scale + " " + asset.scale}/><span>{asset.name}</span></button>)}</div>}
        </div>
        <div className="creation-stage-footer"><span>{assets.length} élément(s) dans la scène</span><span>{selected ? 'Sélection : ' + selected.name : 'Aucun élément sélectionné'}</span></div>
      </div>
      <aside className="creation-inspector">
        <span className="eyebrow">INSPECTEUR</span><h2>Éléments de la scène</h2>
        {assets.length === 0 ? <p className="muted">Les éléments ajoutés apparaîtront ici.</p> : <div className="creation-asset-list">{assets.map(asset => <div className={'creation-asset-row ' + (activeAsset === asset.id ? 'selected' : '')} key={asset.id}><button onClick={() => setActiveAsset(asset.id)}><b>{asset.name}</b><small>{asset.kind === 'environment' ? 'Décor / environnement' : 'Personnage / objet 3D'}</small></button><button className="creation-remove" aria-label={'Retirer ' + asset.name} onClick={() => {setAssets(current => current.filter(item => item.id !== asset.id));if(activeAsset === asset.id)setActiveAsset('')}}>×</button></div>)}</div>}
        {selected && <div className="creation-transform-controls">
          <div className="creation-transform-heading"><span className="eyebrow">TRANSFORMATIONS</span><b>{selected.name}</b></div>
          <label>Rotation X <strong>{selected.rotationX}°</strong><input type="range" min="-180" max="180" step="1" value={selected.rotationX} onChange={event => updateSelected({ rotationX: Number(event.target.value) })}/></label>
          <label>Rotation Y <strong>{selected.rotationY}°</strong><input type="range" min="-180" max="180" step="1" value={selected.rotationY} onChange={event => updateSelected({ rotationY: Number(event.target.value) })}/></label>
          <label>Rotation Z <strong>{selected.rotationZ}°</strong><input type="range" min="-180" max="180" step="1" value={selected.rotationZ} onChange={event => updateSelected({ rotationZ: Number(event.target.value) })}/></label>
          <label>Échelle <strong>{selected.scale.toFixed(2)}×</strong><input type="range" min="0.1" max="3" step="0.05" value={selected.scale} onChange={event => updateSelected({ scale: Number(event.target.value) })}/></label>
          <button className="button-quiet" onClick={() => updateSelected({ rotationX: 0, rotationY: 0, rotationZ: 0, scale: 1 })}>Réinitialiser les transformations</button>
        </div>}
        <div className="creation-inspector-note"><b>Prochaine couche de production</b><p>Les rotations et l’échelle sont déjà appliquées au modèle sélectionné. Le déplacement dans un plateau 3D commun, le rigging et les animations viendront ensuite.</p></div>
      </aside>
    </div>

    <div className="creation-timeline">
      <div className="creation-timeline-head"><div><span className="eyebrow">SEQUENCER</span><h2>Scènes & chronologie</h2></div><button className="button-primary" onClick={addScene}>＋ Ajouter une scène</button></div>
      <div className="creation-scene-tabs">{scenes.map(scene => <button key={scene.id} className={activeScene === scene.id ? 'active' : ''} onClick={() => {setActiveScene(scene.id);setPlayhead(0)}}>{scene.name}</button>)}</div>
      <div className="creation-ruler"><label>Position de lecture <b>{playhead.toFixed(2)} s</b></label><input type="range" min="0" max={scenes.find(scene => scene.id === activeScene)?.duration ?? 10} step="0.01" value={playhead} onChange={event => setPlayhead(Number(event.target.value))}/></div>
      <div className="creation-track"><b>Décor</b><div><span/></div></div>
      <div className="creation-track"><b>Personnages</b><div><span style={{width: assets.length ? '55%' : '0%'}}/></div></div>
      <div className="creation-track"><b>Caméra & actions</b><div><span/></div></div>
      <div className="creation-track"><b>Audio & dialogues</b><div><span/></div></div>
      <p className="creation-timeline-foot">La chronologie est une structure de travail initiale : les pistes ne pilotent pas encore des animations exportables.</p>
    </div>
  </section>
}
