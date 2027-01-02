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

type Props = {
  assets: SceneAsset[]
  selectedId: string
  transformMode: TransformMode
  onSelect: (id: string) => void
  onTransform: (id: string, values: Pick<SceneAsset, 'positionX' | 'positionY' | 'positionZ' | 'rotationX' | 'rotationY' | 'rotationZ' | 'scale'>) => void
  onLoadError?: (name: string) => void
}

export default function UniversalSceneViewport({ assets, selectedId, transformMode, onSelect, onTransform, onLoadError }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const rootsRef = useRef(new Map<string, { root: THREE.Object3D; url: string }>())
  const assetsRef = useRef(assets)
  const selectedRef = useRef(selectedId)
  const onSelectRef = useRef(onSelect)
  const onTransformRef = useRef(onTransform)
  const onErrorRef = useRef(onLoadError)
  const transformRef = useRef<TransformControls | null>(null)
  const orbitRef = useRef<OrbitControls | null>(null)

  useEffect(() => { assetsRef.current = assets }, [assets])
  useEffect(() => { selectedRef.current = selectedId }, [selectedId])
  useEffect(() => { onSelectRef.current = onSelect }, [onSelect])
  useEffect(() => { onTransformRef.current = onTransform }, [onTransform])
  useEffect(() => { onErrorRef.current = onLoadError }, [onLoadError])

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
    const grid = new THREE.GridHelper(100, 100, 0x536b91, 0x26364d)
    grid.position.y = 0
    scene.add(grid)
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

    let frame = 0
    let active = true
    const render = () => {
      if (!active) return
      orbit.update()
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
        rootsRef.current.delete(id)
      }
    })
    assets.forEach(asset => {
      const existing = rootsRef.current.get(asset.id)
      if (existing && existing.url === asset.url) {
        existing.root.position.set(asset.positionX, asset.positionY, asset.positionZ)
        existing.root.rotation.set(THREE.MathUtils.degToRad(asset.rotationX), THREE.MathUtils.degToRad(asset.rotationY), THREE.MathUtils.degToRad(asset.rotationZ))
        existing.root.scale.setScalar(asset.scale)
        existing.root.visible = asset.visible !== false
        return
      }
      if (existing) { scene.remove(existing.root); rootsRef.current.delete(asset.id) }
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
        rootsRef.current.set(asset.id, { root, url: asset.url })
        if (selectedRef.current === asset.id) transformRef.current?.attach(root)
      }, undefined, () => onErrorRef.current?.(asset.name))
    })
  }, [assets])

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

  return <div className="universal-scene-viewport" ref={hostRef} aria-label="Plateau de scène 3D partagé">
    <div className="universal-scene-hint">Gizmo : déplacer / tourner / redimensionner · Glisser hors gizmo : orbiter · Molette : zoomer</div>
    <div className="universal-scene-axis">X rouge · Y vert · Z bleu</div>
  </div>
}
