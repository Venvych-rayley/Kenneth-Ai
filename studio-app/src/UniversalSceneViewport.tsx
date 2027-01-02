import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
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
}

type Props = {
  assets: SceneAsset[]
  selectedId: string
  onSelect: (id: string) => void
  onLoadError?: (name: string) => void
}

export default function UniversalSceneViewport({ assets, selectedId, onSelect, onLoadError }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const rootsRef = useRef(new Map<string, { root: THREE.Object3D; url: string }>())
  const assetsRef = useRef(assets)
  const selectedRef = useRef(selectedId)
  const onSelectRef = useRef(onSelect)
  const onErrorRef = useRef(onLoadError)

  useEffect(() => { assetsRef.current = assets }, [assets])
  useEffect(() => { selectedRef.current = selectedId }, [selectedId])
  useEffect(() => { onSelectRef.current = onSelect }, [onSelect])
  useEffect(() => { onErrorRef.current = onLoadError }, [onLoadError])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#0a1220')
    sceneRef.current = scene
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000)
    camera.position.set(8, 6, 10)
    cameraRef.current = camera
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setSize(host.clientWidth || 800, host.clientHeight || 520)
    host.appendChild(renderer.domElement)
    rendererRef.current = renderer

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.target.set(0, 1, 0)
    controls.maxDistance = 100
    controlsRef.current = controls

    scene.add(new THREE.HemisphereLight(0xc8ddff, 0x273044, 2.1))
    const key = new THREE.DirectionalLight(0xffffff, 3)
    key.position.set(7, 12, 8)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    scene.add(key)
    const fill = new THREE.DirectionalLight(0x7898ff, 1.1)
    fill.position.set(-8, 5, -6)
    scene.add(fill)

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshStandardMaterial({ color: '#111c2d', roughness: 0.92, metalness: 0.02 }),
    )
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
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObjects([...rootsRef.current.values()].map(item => item.root), true)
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
      controls.update()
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
      controls.dispose()
      rootsRef.current.forEach(({ root }) => {
        scene.remove(root)
      })
      rootsRef.current.clear()
      renderer.dispose()
      renderer.domElement.remove()
      sceneRef.current = null
      rendererRef.current = null
      cameraRef.current = null
      controlsRef.current = null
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
        existing.root.rotation.set(
          THREE.MathUtils.degToRad(asset.rotationX),
          THREE.MathUtils.degToRad(asset.rotationY),
          THREE.MathUtils.degToRad(asset.rotationZ),
        )
        existing.root.scale.setScalar(asset.scale)
        existing.root.traverse(node => {
          if ((node as THREE.Mesh).isMesh) {
            const mesh = node as THREE.Mesh
            mesh.castShadow = true
            mesh.receiveShadow = true
          }
        })
        return
      }
      if (existing) {
        scene.remove(existing.root)
        rootsRef.current.delete(asset.id)
      }
      loader.load(asset.url, gltf => {
        if (!sceneRef.current || !assetsRef.current.some(item => item.id === asset.id && item.url === asset.url)) return
        const root = gltf.scene
        root.name = asset.name
        root.userData.assetId = asset.id
        root.position.set(asset.positionX, asset.positionY, asset.positionZ)
        root.rotation.set(
          THREE.MathUtils.degToRad(asset.rotationX),
          THREE.MathUtils.degToRad(asset.rotationY),
          THREE.MathUtils.degToRad(asset.rotationZ),
        )
        root.scale.setScalar(asset.scale)
        root.traverse(node => {
          if ((node as THREE.Mesh).isMesh) {
            const mesh = node as THREE.Mesh
            mesh.castShadow = true
            mesh.receiveShadow = true
          }
        })
        sceneRef.current.add(root)
        rootsRef.current.set(asset.id, { root, url: asset.url })
      }, undefined, () => onErrorRef.current?.(asset.name))
    })
  }, [assets])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    const previous = scene.getObjectByName('KennethSelectedOutline')
    if (previous) scene.remove(previous)
    const selected = rootsRef.current.get(selectedId)?.root
    if (!selected) return
    const bounds = new THREE.Box3().setFromObject(selected)
    if (bounds.isEmpty()) return
    const helper = new THREE.Box3Helper(bounds, 0x91a7ff)
    helper.name = 'KennethSelectedOutline'
    scene.add(helper)
  }, [selectedId, assets])

  return <div className="universal-scene-viewport" ref={hostRef} aria-label="Plateau de scène 3D partagé">
    <div className="universal-scene-hint">Glisser : orbiter · Molette : zoomer · Cliquer un modèle : sélectionner</div>
    <div className="universal-scene-axis">X rouge · Y vert · Z bleu</div>
  </div>
}
