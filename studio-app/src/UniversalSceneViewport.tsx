import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export type SceneAsset = {
  id: string
  name: string
  url: string
  kind: 'character' | 'environment' | 'object'
  rotationX: number
  rotationY: number
  rotationZ: number
  scale: number
  positionX: number
  positionY: number
  positionZ: number
  visible?: boolean
}

export type TransformMode = 'translate' | 'rotate' | 'scale'

type LoadedRoot = { root: THREE.Object3D; url: string; mixer: THREE.AnimationMixer | null; clips: THREE.AnimationClip[]; action: THREE.AnimationAction | null; activeClip: string; basePosition: THREE.Vector3; baseRotation: THREE.Euler }

type MotionPreset = 'none'|'walk'|'run'|'jump'|'drive'|'drift'|'stunt'|'fly'|'float'|'bounce'|'spin'|'orbit'
export type TransformKeyframe = { easing?: 'linear'|'smooth'|'ease-in'|'ease-out'; time: number; positionX: number; positionY: number; positionZ: number; rotationX: number; rotationY: number; rotationZ: number; scale: number }
export type BezierPathPoint = { time: number; x: number; y: number; z: number }
type SceneSettings = { background: string; backgroundImage?: string; floorColor: string; floorStyle: 'concrete'|'grass'|'sand'|'water'|'dark'|'asphalt'; showGround: boolean; showGrid: boolean; showStairs: boolean }
type Props = {
  assets: SceneAsset[]
  selectedId: string
  transformMode: TransformMode
  onSelect: (id: string) => void
  onTransform: (id: string, values: Pick<SceneAsset, 'positionX' | 'positionY' | 'positionZ' | 'rotationX' | 'rotationY' | 'rotationZ' | 'scale'>) => void
  onLoadError?: (name: string) => void
  animationName: string
  animationPlaying: boolean
  animationSpeed: number
  onAnimationsLoaded: (id: string, names: string[]) => void
  motion: { assetId: string; preset: MotionPreset; playing: boolean; speed: number }
  sceneSettings: SceneSettings
  keyframes: Record<string, TransformKeyframe[]>
  playhead: number
  paths: Record<string, BezierPathPoint[]>
  pathEnabled: boolean
}

export default function UniversalSceneViewport({ assets, selectedId, transformMode, onSelect, onTransform, onLoadError, animationName, animationPlaying, animationSpeed, onAnimationsLoaded, motion, sceneSettings, keyframes, playhead, paths, pathEnabled }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const rootsRef = useRef(new Map<string, LoadedRoot>())
  const assetsRef = useRef(assets)
  const selectedRef = useRef(selectedId)
  const onSelectRef = useRef(onSelect)
  const onTransformRef = useRef(onTransform)
  const onErrorRef = useRef(onLoadError)
  const onAnimationsRef = useRef(onAnimationsLoaded)
  const animationRef = useRef({ name: animationName, playing: animationPlaying, speed: animationSpeed })
  const motionRef = useRef(motion)
  const settingsRef = useRef(sceneSettings)
  const keyframesRef = useRef(keyframes)
  const playheadRef = useRef(playhead)
  const pathLinesRef = useRef(new Map<string, THREE.Line>())
  const floorRef = useRef<THREE.Mesh | null>(null)
  const backdropRef = useRef<THREE.Mesh | null>(null)
  const gridRef = useRef<THREE.GridHelper | null>(null)
  const stairsRef = useRef<THREE.Group | null>(null)
  const transformRef = useRef<TransformControls | null>(null)
  const orbitRef = useRef<OrbitControls | null>(null)

  useEffect(() => { assetsRef.current = assets }, [assets])
  useEffect(() => { selectedRef.current = selectedId }, [selectedId])
  useEffect(() => { onSelectRef.current = onSelect }, [onSelect])
  useEffect(() => { onTransformRef.current = onTransform }, [onTransform])
  useEffect(() => { onErrorRef.current = onLoadError }, [onLoadError])
  useEffect(() => { onAnimationsRef.current = onAnimationsLoaded }, [onAnimationsLoaded])
  useEffect(() => { animationRef.current = { name: animationName, playing: animationPlaying, speed: animationSpeed } }, [animationName, animationPlaying, animationSpeed])
  useEffect(() => { motionRef.current = motion }, [motion])
  useEffect(() => { keyframesRef.current = keyframes; playheadRef.current = playhead }, [keyframes, playhead])
  useEffect(() => { settingsRef.current = sceneSettings; const scene=sceneRef.current; if(scene) scene.background=new THREE.Color(sceneSettings.background); if(floorRef.current){ const mat=floorRef.current.material as THREE.MeshStandardMaterial; mat.color.set(sceneSettings.floorColor); mat.opacity=sceneSettings.floorStyle==='water'?0.72:1; mat.transparent=sceneSettings.floorStyle==='water'; mat.roughness=sceneSettings.floorStyle==='water'?0.22:sceneSettings.floorStyle==='asphalt'?0.98:0.92; mat.metalness=sceneSettings.floorStyle==='water'?0.35:0.02; floorRef.current.visible=sceneSettings.showGround } if(gridRef.current) gridRef.current.visible=sceneSettings.showGrid; if(stairsRef.current) stairsRef.current.visible=sceneSettings.showStairs }, [sceneSettings])

  useEffect(() => {
    const scene=sceneRef.current
    if(!scene) return
    const previous=backdropRef.current
    if(previous){scene.remove(previous);(previous.material as THREE.Material).dispose();previous.geometry.dispose();backdropRef.current=null}
    if(!sceneSettings.backgroundImage) return
    const loader=new THREE.TextureLoader()
    loader.setCrossOrigin('anonymous')
    const texture=loader.load(sceneSettings.backgroundImage,loaded=>{loaded.colorSpace=THREE.SRGBColorSpace;loaded.needsUpdate=true},undefined,()=>{scene.background=new THREE.Color(sceneSettings.background)})
    const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,depthWrite:false})
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(120,68),material)
    plane.position.set(0,17,-52)
    plane.renderOrder=-10
    plane.name='KennethPhotographicEnvironment'
    scene.add(plane);backdropRef.current=plane
    return ()=>{scene.remove(plane);material.dispose();plane.geometry.dispose();texture.dispose();if(backdropRef.current===plane)backdropRef.current=null}
  },[sceneSettings.backgroundImage,assets.length])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#0a1220')
    sceneRef.current = scene
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000)
    camera.position.set(8, 6, 10)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setSize(host.clientWidth || 800, host.clientHeight || 520)
    host.appendChild(renderer.domElement)

    const orbit = new OrbitControls(camera, renderer.domElement)
    orbit.enableDamping = true
    orbit.dampingFactor = 0.08
    orbit.target.set(0, 1, 0)
    orbit.maxDistance = 100
    orbitRef.current = orbit

    const transform = new TransformControls(camera, renderer.domElement)
    transform.setMode('translate')
    transform.setSpace('world')
    transform.setSize(0.85)
    scene.add(transform.getHelper())
    transform.addEventListener('dragging-changed', event => { orbit.enabled = !(event as unknown as { value: boolean }).value })
    transform.addEventListener('objectChange', () => {
      const object = transform.object
      const id = object?.userData.assetId
      if (!object || !id) return
      const p = object.position, r = object.rotation
      onTransformRef.current(String(id), {
        positionX: Number(p.x.toFixed(3)), positionY: Number(p.y.toFixed(3)), positionZ: Number(p.z.toFixed(3)),
        rotationX: Number(THREE.MathUtils.radToDeg(r.x).toFixed(2)),
        rotationY: Number(THREE.MathUtils.radToDeg(r.y).toFixed(2)),
        rotationZ: Number(THREE.MathUtils.radToDeg(r.z).toFixed(2)),
        scale: Number(object.scale.x.toFixed(3)),
      })
    })
    transformRef.current = transform

    scene.add(new THREE.HemisphereLight(0xc8ddff, 0x273044, 2.1))
    const key = new THREE.DirectionalLight(0xffffff, 3)
    key.position.set(7, 12, 8)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    scene.add(key)
    const fill = new THREE.DirectionalLight(0x7898ff, 1.1)
    fill.position.set(-8, 5, -6)
    scene.add(fill)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#111c2d', roughness: 0.92, metalness: 0.02 }))
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -0.025
    floor.receiveShadow = true
    floor.name = 'KennethSceneFloor'
    scene.add(floor)
    floorRef.current = floor
    const grid = new THREE.GridHelper(100, 100, 0x536b91, 0x26364d)
    grid.position.y = 0
    scene.add(grid)
    gridRef.current = grid
    const stairs = new THREE.Group()
    stairs.name = 'KennethProceduralStairs'
    for (let i=0;i<8;i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3,0.22,0.48),new THREE.MeshStandardMaterial({color:'#8b929e',roughness:0.88}))
      step.position.set(0,0.11+i*0.22,-i*0.48)
      step.castShadow = true; step.receiveShadow = true; stairs.add(step)
    }
    stairs.position.set(4,0,0); stairs.visible = settingsRef.current.showStairs
    scene.add(stairs); stairsRef.current = stairs
    const axes = new THREE.AxesHelper(2.5)
    axes.position.set(0, 0.02, 0)
    scene.add(axes)

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    const handlePointer = (event: PointerEvent) => {
      if (transform.dragging) return
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const visibleRoots = [...rootsRef.current.values()].map(item => item.root)
      const hits = raycaster.intersectObjects(visibleRoots, true)
      if (!hits.length) return
      let node: THREE.Object3D | null = hits[0].object
      while (node && !node.userData.assetId) node = node.parent
      if (node?.userData.assetId) onSelectRef.current(String(node.userData.assetId))
    }
    renderer.domElement.addEventListener('pointerdown', handlePointer)

    const clock = new THREE.Clock()
    let frame = 0
    let active = true
    const render = () => {
      if (!active) return
      orbit.update()
      const delta = clock.getDelta()
      const elapsed = clock.elapsedTime
      rootsRef.current.forEach((item, id) => {
        item.mixer?.update(delta)
        const m = motionRef.current
        if (id !== m.assetId || !m.playing || m.preset === 'none') {
          if (id === m.assetId) { item.root.position.copy(item.basePosition); item.root.rotation.copy(item.baseRotation) }
          return
        }
        const t = elapsed * Math.max(0.05, m.speed), p = item.root.position, r = item.root.rotation
        p.copy(item.basePosition); r.copy(item.baseRotation)
        if (m.preset === 'walk') { p.y += Math.abs(Math.sin(t*8))*0.07; p.z += Math.sin(t*2)*0.12; r.z += Math.sin(t*8)*0.025 }
        else if (m.preset === 'run') { p.y += Math.abs(Math.sin(t*12))*0.14; p.z += Math.sin(t*4)*0.35; r.x -= 0.08 }
        else if (m.preset === 'jump') p.y += Math.max(0,Math.sin(t*2.5))*1.8
        else if (m.preset === 'drive') { p.z += ((t*2)%20)-10; r.y += Math.sin(t*1.5)*0.035 }
        else if (m.preset === 'drift') { p.z += ((t*2)%20)-10; r.y += Math.sin(t*5)*0.32; r.z += Math.sin(t*5)*0.08 }
        else if (m.preset === 'stunt') { p.y += Math.abs(Math.sin(t*2))*1.5; r.z += t*2.8; r.x += Math.sin(t*2)*0.35 }
        else if (m.preset === 'fly') { p.y += Math.sin(t*2)*0.35; p.z += Math.sin(t)*1.5; r.x += Math.sin(t)*0.08 }
        else if (m.preset === 'float') { p.y += Math.sin(t*1.8)*0.35; r.y += Math.sin(t)*0.12 }
        else if (m.preset === 'bounce') p.y += Math.abs(Math.sin(t*3))*0.9
        else if (m.preset === 'spin') r.y += t*1.6
        else if (m.preset === 'orbit') { p.x += Math.cos(t)*2; p.z += Math.sin(t)*2 }
      })
      renderer.render(scene, camera)
      frame = requestAnimationFrame(render)
    }
    render()
    const resize = () => {
      const width = host.clientWidth || 800
      const height = host.clientHeight || 520
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()

    return () => {
      active = false
      cancelAnimationFrame(frame)
      observer.disconnect()
      renderer.domElement.removeEventListener('pointerdown', handlePointer)
      transform.detach()
      transform.dispose()
      orbit.dispose()
      rootsRef.current.clear()
      renderer.dispose()
      renderer.domElement.remove()
      sceneRef.current = null
      floorRef.current = null; gridRef.current = null; stairsRef.current = null
      transformRef.current = null
      orbitRef.current = null
    }
  }, [])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    const loader = new GLTFLoader()
    const currentIds = new Set(assets.map(asset => asset.id))
    rootsRef.current.forEach(({ root }, id) => {
      if (!currentIds.has(id)) {
        scene.remove(root)
        rootsRef.current.get(id)?.mixer?.stopAllAction()
        rootsRef.current.delete(id)
      }
    })
    assets.forEach(asset => {
      const existing = rootsRef.current.get(asset.id)
      if (existing && existing.url === asset.url) {
        existing.root.position.set(asset.positionX, asset.positionY, asset.positionZ)
        existing.root.rotation.set(THREE.MathUtils.degToRad(asset.rotationX), THREE.MathUtils.degToRad(asset.rotationY), THREE.MathUtils.degToRad(asset.rotationZ))
        existing.root.scale.setScalar(asset.scale)
        existing.basePosition.copy(existing.root.position); existing.baseRotation.copy(existing.root.rotation)
        existing.root.visible = asset.visible !== false
        return
      }
      if (existing) { scene.remove(existing.root); existing.mixer?.stopAllAction(); rootsRef.current.delete(asset.id) }
      loader.load(asset.url, gltf => {
        if (!sceneRef.current || !assetsRef.current.some(item => item.id === asset.id && item.url === asset.url)) return
        const root = gltf.scene
        root.name = asset.name
        root.userData.assetId = asset.id
        root.position.set(asset.positionX, asset.positionY, asset.positionZ)
        root.rotation.set(THREE.MathUtils.degToRad(asset.rotationX), THREE.MathUtils.degToRad(asset.rotationY), THREE.MathUtils.degToRad(asset.rotationZ))
        root.scale.setScalar(asset.scale)
        root.visible = asset.visible !== false
        root.traverse(node => {
          if ((node as THREE.Mesh).isMesh) {
            const mesh = node as THREE.Mesh
            mesh.castShadow = true
            mesh.receiveShadow = true
          }
        })
        sceneRef.current.add(root)
        const mixer = gltf.animations.length ? new THREE.AnimationMixer(root) : null
        rootsRef.current.set(asset.id, { root, url: asset.url, mixer, clips: gltf.animations, action: null, activeClip: '', basePosition: root.position.clone(), baseRotation: root.rotation.clone() })
        onAnimationsRef.current(asset.id, gltf.animations.map((clip, index) => clip.name || 'Animation ' + (index + 1)))
        if (selectedRef.current === asset.id) transformRef.current?.attach(root)
      }, undefined, () => onErrorRef.current?.(asset.name))
    })
  }, [assets])

  useEffect(() => {
    rootsRef.current.forEach((item,id) => {
      const frames=(keyframes[id]||[]).slice().sort((a,b)=>a.time-b.time)
      if(!frames.length) return
      const t=playhead
      let left=frames[0], right=frames[frames.length-1]
      for(let i=0;i<frames.length-1;i++){ if(t>=frames[i].time && t<=frames[i+1].time){left=frames[i];right=frames[i+1];break} }
      const span=Math.max(0.0001,right.time-left.time)
      let alpha=THREE.MathUtils.clamp((t-left.time)/span,0,1)
      if(left.easing==='smooth') alpha=alpha*alpha*(3-2*alpha)
      else if(left.easing==='ease-in') alpha=alpha*alpha
      else if(left.easing==='ease-out') alpha=1-(1-alpha)*(1-alpha)
      const lerp=(a:number,b:number)=>THREE.MathUtils.lerp(a,b,alpha)
      item.root.position.set(lerp(left.positionX,right.positionX),lerp(left.positionY,right.positionY),lerp(left.positionZ,right.positionZ))
      item.root.rotation.set(THREE.MathUtils.degToRad(lerp(left.rotationX,right.rotationX)),THREE.MathUtils.degToRad(lerp(left.rotationY,right.rotationY)),THREE.MathUtils.degToRad(lerp(left.rotationZ,right.rotationZ)))
      item.root.scale.setScalar(lerp(left.scale,right.scale))
      item.basePosition.copy(item.root.position); item.baseRotation.copy(item.root.rotation)
    })
  }, [keyframes, playhead, assets])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    pathLinesRef.current.forEach(line => { scene.remove(line); line.geometry.dispose(); (line.material as THREE.Material).dispose() })
    pathLinesRef.current.clear()
    Object.entries(paths).forEach(([id, points]) => {
      if (points.length < 2) return
      const ordered = [...points].sort((a,b)=>a.time-b.time)
      const sampled: THREE.Vector3[] = []
      for (let i=0;i<ordered.length-1;i++) {
        const p0=ordered[i], p1=ordered[i+1], prev=ordered[Math.max(0,i-1)], next=ordered[Math.min(ordered.length-1,i+2)]
        const a=new THREE.Vector3(p0.x,p0.y,p0.z), b=new THREE.Vector3(p1.x,p1.y,p1.z)
        const c1=a.clone().add(new THREE.Vector3((p1.x-prev.x)/6,(p1.y-prev.y)/6,(p1.z-prev.z)/6))
        const c2=b.clone().sub(new THREE.Vector3((next.x-p0.x)/6,(next.y-p0.y)/6,(next.z-p0.z)/6))
        sampled.push(...new THREE.CubicBezierCurve3(a,c1,c2,b).getPoints(20).slice(i===0?0:1))
      }
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(sampled),new THREE.LineBasicMaterial({color:id===selectedId?0xffd36a:0x65a8ff,transparent:true,opacity:id===selectedId?0.95:0.42}))
      line.name='KennethBezierPath:'+id
      scene.add(line); pathLinesRef.current.set(id,line)
    })
    return () => {
      pathLinesRef.current.forEach(line => { scene.remove(line); line.geometry.dispose(); (line.material as THREE.Material).dispose() })
      pathLinesRef.current.clear()
    }
  }, [paths, selectedId, assets])

  useEffect(() => {
    if (!pathEnabled) return
    const item=rootsRef.current.get(selectedId)
    const points=[...(paths[selectedId]||[])].sort((a,b)=>a.time-b.time)
    if (!item || points.length<2) return
    const t=playhead
    let index=points.findIndex((point,i)=>i<points.length-1 && t>=point.time && t<=points[i+1].time)
    if(index<0) index=t<points[0].time?0:points.length-2
    const p0=points[index],p1=points[index+1],prev=points[Math.max(0,index-1)],next=points[Math.min(points.length-1,index+2)]
    const span=Math.max(0.0001,p1.time-p0.time)
    const alpha=THREE.MathUtils.clamp((t-p0.time)/span,0,1)
    const a=new THREE.Vector3(p0.x,p0.y,p0.z), b=new THREE.Vector3(p1.x,p1.y,p1.z)
    const c1=a.clone().add(new THREE.Vector3((p1.x-prev.x)/6,(p1.y-prev.y)/6,(p1.z-prev.z)/6))
    const c2=b.clone().sub(new THREE.Vector3((next.x-p0.x)/6,(next.y-p0.y)/6,(next.z-p0.z)/6))
    const curve=new THREE.CubicBezierCurve3(a,c1,c2,b)
    item.root.position.copy(curve.getPoint(alpha))
    const tangent=curve.getTangent(alpha)
    if(tangent.lengthSq()>0.0001) item.root.rotation.y=Math.atan2(tangent.x,tangent.z)
    item.basePosition.copy(item.root.position); item.baseRotation.copy(item.root.rotation)
  }, [paths, pathEnabled, selectedId, playhead, assets])

  useEffect(() => {
    const transform = transformRef.current
    if (!transform) return
    const root = rootsRef.current.get(selectedId)?.root
    if (root) transform.attach(root)
    else transform.detach()
  }, [selectedId, assets])

  useEffect(() => {
    const transform = transformRef.current
    if (!transform) return
    transform.setMode(transformMode)
    transform.enabled = Boolean(rootsRef.current.get(selectedId))
  }, [transformMode, selectedId, assets])


  useEffect(() => {
    const item = rootsRef.current.get(selectedId)
    if (!item?.mixer) return
    if (!animationName || animationName === '—') {
      item.mixer.stopAllAction()
      item.action = null
      item.activeClip = ''
      return
    }
    const clip = item.clips.find((candidate, index) => (candidate.name || 'Animation ' + (index + 1)) === animationName)
    if (!clip) return
    if (item.activeClip !== animationName) {
      item.mixer.stopAllAction()
      item.action = item.mixer.clipAction(clip)
      item.action.reset()
      item.action.setLoop(THREE.LoopRepeat, Infinity)
      item.action.clampWhenFinished = false
      item.activeClip = animationName
    }
    if (item.action) {
      item.action.timeScale = Math.max(0.1, Math.min(3, animationSpeed))
      if (animationPlaying) { item.action.paused = false; item.action.play() }
      else item.action.paused = true
    }
  }, [selectedId, animationName, animationPlaying, animationSpeed, assets])
  return <div className="universal-scene-viewport" ref={hostRef} aria-label="Plateau de scène 3D partagé">
    <div className="universal-scene-hint">Gizmo : déplacer / tourner / redimensionner · Glisser hors gizmo : orbiter · Molette : zoomer</div>
    <div className="universal-scene-axis">X rouge · Y vert · Z bleu</div>
  </div>
}
