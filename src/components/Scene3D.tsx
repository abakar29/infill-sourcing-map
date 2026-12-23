/**
 * Real building outlines (MassGIS) extruded over real 2025 aerial photos. 1 unit = 1 foot.
 * Heights are NOT in public data: they are estimated from the year built.
 */
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Property } from '../lib/types'
import { AERIAL, tileX, tileY, lngOfX, latOfY } from '../lib/tiles'

export const estHeight = (year: number | null) => (!year || year < 1970 ? 20 : year < 1990 ? 26 : year < 2005 ? 30 : 36)
const Z = 19
type B = { t: 0 | 1; r: [number, number][] }

function wallTexture(base: string, line: string) {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = base; g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2) }
  g.fillStyle = line; for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 2, 128)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 40, 1 / 40); t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function Scene3D({ p }: { p: Property }) {
  const ref = useRef<HTMLDivElement>(null)
  const [msg, setMsg] = useState('Loading aerial photo...')

  useEffect(() => {
    const el = ref.current!
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true }) } catch { setMsg('This device does not support 3D.'); return }
    let dead = false, frame = 0
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#9db7d0')

    const cos = Math.cos((p.lat * Math.PI) / 180)
    const xy = (lng: number, lat: number): [number, number] => [(lng - p.lng) * cos * 364000, (lat - p.lat) * 364000]
    const pts = p.ring.map((q) => xy(...q))
    const radius = Math.max(220, ...pts.map(([x, y]) => Math.hypot(x, y)))
    scene.fog = new THREE.Fog('#9db7d0', radius * 4, radius * 9)

    // Ground = stitched aerial tiles
    const dLng = (radius * 2.2) / (cos * 364000), dLat = (radius * 2.2) / 364000
    const x0 = Math.floor(tileX(p.lng - dLng, Z)), x1 = Math.floor(tileX(p.lng + dLng, Z))
    const y0 = Math.floor(tileY(p.lat + dLat, Z)), y1 = Math.floor(tileY(p.lat - dLat, Z))
    const nx = x1 - x0 + 1, ny = y1 - y0 + 1, size = Math.min(256, Math.floor(4096 / Math.max(nx, ny)))
    const canvas = document.createElement('canvas'); canvas.width = nx * size; canvas.height = ny * size
    const g = canvas.getContext('2d')!
    g.fillStyle = '#6d7568'; g.fillRect(0, 0, canvas.width, canvas.height)
    const [west, north] = xy(lngOfX(x0, Z), latOfY(y0, Z))
    const [east, south] = xy(lngOfX(x1 + 1, Z), latOfY(y1 + 1, Z))
    const W = east - west, H = north - south
    const aerial = new THREE.CanvasTexture(canvas)
    aerial.colorSpace = THREE.SRGBColorSpace; aerial.anisotropy = renderer.capabilities.getMaxAnisotropy()
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ map: aerial }))
    ground.rotation.x = -Math.PI / 2
    ground.position.set(west + W / 2, 0, -(south + H / 2))
    ground.receiveShadow = true
    scene.add(ground)
    // Roofs reuse the same photo, placed by world position
    const roof = aerial.clone(); roof.repeat.set(1 / W, 1 / H); roof.offset.set(-west / W, -south / H)

    const tiles: Promise<void>[] = []
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++)
      tiles.push(new Promise((done) => {
        const img = new Image(); img.crossOrigin = 'anonymous'
        img.onload = () => { g.drawImage(img, (x - x0) * size, (y - y0) * size, size, size); done() }
        img.onerror = () => done()
        img.src = AERIAL.replace('{z}', String(Z)).replace('{x}', String(x)).replace('{y}', String(y))
      }))
    Promise.all(tiles).then(() => { if (dead) return; aerial.needsUpdate = true; roof.needsUpdate = true; setMsg(''); draw() })

    scene.add(new THREE.HemisphereLight('#ffffff', '#5b6355', 1.7))
    const sun = new THREE.DirectionalLight('#fff1dc', 1.8)
    sun.position.set(-radius, radius * 1.3, radius * 0.7); sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -radius * 1.5, right: radius * 1.5, top: radius * 1.5, bottom: -radius * 1.5, far: radius * 6 })
    scene.add(sun)

    // Parcel boundary
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x, 1.5, -y))), new THREE.LineBasicMaterial({ color: '#fde047' }))
    scene.add(line)

    const targetWall = wallTexture('#e8edf3', '#c3ccd8'), otherWall = wallTexture('#b9b4aa', '#a29d93')
    fetch(`./b/${p.id}.json`).then((r) => r.json()).then((bs: B[]) => {
      if (dead) return
      for (const b of bs) {
        const ring = b.r.map((q) => xy(...q))
        if (ring.some(([x, y]) => x < west || x > east || y < south || y > north)) continue
        const h = b.t ? estHeight(p.yearBuilt) : 16
        const geo = new THREE.ExtrudeGeometry(new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y))), { depth: h, bevelEnabled: false })
        const mesh = new THREE.Mesh(geo, [
          new THREE.MeshLambertMaterial({ map: roof, color: b.t ? '#ffffff' : '#c8c8c8' }),
          new THREE.MeshLambertMaterial({ map: b.t ? targetWall : otherWall }),
        ])
        mesh.rotation.x = -Math.PI / 2; mesh.castShadow = mesh.receiveShadow = true
        scene.add(mesh)
        if (b.t) {
          const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), new THREE.LineBasicMaterial({ color: '#38bdf8' }))
          edge.rotation.x = -Math.PI / 2; scene.add(edge)
        }
      }
      draw()
    }).catch(() => setMsg('Building outlines could not load.'))

    const camera = new THREE.PerspectiveCamera(38, 1, 5, radius * 20)
    camera.position.set(radius * 1.1, radius * 1.1, radius * 1.5)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2.15; controls.minDistance = 80; controls.maxDistance = radius * 5
    controls.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches; controls.autoRotateSpeed = 0.6
    controls.addEventListener('start', () => (controls.autoRotate = false))
    const draw = () => renderer.render(scene, camera)
    const loop = () => { if (controls.update()) draw(); frame = requestAnimationFrame(loop) }
    const ro = new ResizeObserver(() => { renderer.setSize(el.clientWidth, el.clientHeight); camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); draw() })
    ro.observe(el); loop()

    return () => {
      dead = true; cancelAnimationFrame(frame); ro.disconnect(); controls.dispose()
      scene.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Line) { o.geometry.dispose(); [o.material].flat().forEach((m) => m.dispose()) } })
      ;[aerial, roof, targetWall, otherWall].forEach((t) => t.dispose())
      renderer.dispose(); renderer.domElement.remove()
    }
  }, [p.id])

  return (
    <figure className="scene">
      <div ref={ref} className="canvas" role="img" aria-label={`3D view of ${p.addr}`} />
      {msg && <span className="glass msg">{msg}</span>}
      <figcaption>Real building outlines and 2025 aerial photo (MassGIS). Height ~{estHeight(p.yearBuilt)} ft is an estimate. Yellow line = property boundary. Drag to rotate.</figcaption>
    </figure>
  )
}
