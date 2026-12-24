// A posable 3D hand. It makes practice pictures for the pointing model, with the exact fingertip position known.
// Hand mesh: generic-hand from @webxr-input-profiles/assets (MIT), placed in training/assets.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const FINGERS = { index: 'index-finger', middle: 'middle-finger', ring: 'ring-finger', pinky: 'pinky-finger' }
const JOINTS = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal']
/** Ten reference skin tones by Ellis Monk (skintone.google), lightest to darkest. */
export const TONES = ['#f6ede4', '#f3e7db', '#f7ead0', '#eadaba', '#d7bd96', '#a07e56', '#825c43', '#604134', '#3a312a', '#292420']

/** Degrees of bend at each knuckle. */
export const POSES = {
  point: { index: [4, 4, 3], middle: [78, 92, 48], ring: [82, 95, 50], pinky: [80, 92, 48], thumb: [18, 30, 35] },
  pointLoose: { index: [8, 12, 8], middle: [58, 74, 38], ring: [66, 80, 42], pinky: [66, 78, 40], thumb: [10, 14, 18] },
  pointThumbOut: { index: [3, 4, 3], middle: [76, 92, 48], ring: [80, 95, 50], pinky: [80, 92, 48], thumb: [-8, -14, -4] },
  open: { index: [2, 2, 2], middle: [2, 2, 2], ring: [3, 3, 2], pinky: [4, 3, 2], thumb: [0, 0, 0] },
  relaxed: { index: [28, 32, 18], middle: [34, 38, 20], ring: [38, 42, 22], pinky: [36, 40, 20], thumb: [8, 12, 12] },
  fist: { index: [80, 92, 48], middle: [80, 94, 48], ring: [82, 95, 50], pinky: [80, 92, 48], thumb: [18, 30, 35] },
  peace: { index: [2, 2, 2], middle: [4, 3, 2], ring: [82, 95, 50], pinky: [80, 92, 48], thumb: [18, 30, 35] },
  three: { index: [2, 2, 2], middle: [3, 3, 2], ring: [4, 3, 2], pinky: [78, 92, 48], thumb: [18, 30, 35] },
  rock: { index: [2, 2, 2], middle: [80, 94, 48], ring: [82, 95, 50], pinky: [3, 3, 2], thumb: [18, 30, 35] },
  pinkyOut: { index: [80, 92, 48], middle: [80, 94, 48], ring: [82, 95, 50], pinky: [3, 3, 2], thumb: [18, 30, 35] },
  thumbUp: { index: [80, 92, 48], middle: [80, 94, 48], ring: [82, 95, 50], pinky: [80, 92, 48], thumb: [-12, -20, -8] },
  grip: { index: [42, 52, 28], middle: [46, 56, 30], ring: [50, 58, 30], pinky: [50, 56, 28], thumb: [22, 18, 14] },
  callMe: { index: [80, 92, 48], middle: [80, 94, 48], ring: [82, 95, 50], pinky: [3, 3, 2], thumb: [-12, -20, -8] },
  pinch: { index: [34, 46, 22], middle: [70, 82, 40], ring: [74, 84, 42], pinky: [72, 80, 40], thumb: [20, 8, 10] },
  flat: { index: [2, 3, 2], middle: [2, 3, 2], ring: [2, 3, 2], pinky: [3, 3, 2], thumb: [14, 22, 16] },
  hook: { index: [20, 78, 44], middle: [78, 92, 48], ring: [82, 95, 50], pinky: [80, 92, 48], thumb: [18, 30, 35] },
}

/** Mottled skin or cloth, so the model can't rely on perfectly smooth colour. */
function speckle(rnd, strength, lines) {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 260; i++) { const v = Math.round(255 - strength * 255 * rnd()); g.fillStyle = `rgba(${v},${v - 6},${v - 10},.35)`; g.beginPath(); g.arc(rnd() * 128, rnd() * 128, 1 + rnd() * 9, 0, 7); g.fill() }
  if (lines) { const w = 3 + rnd() * 12; g.fillStyle = `rgba(0,0,0,${0.15 + rnd() * 0.5})`; for (let x = 0; x < 128; x += w * 2) lines > 1 ? g.fillRect(x, 0, w, 128) : g.fillRect(0, x, 128, w) }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2 + rnd() * 3, 2 + rnd() * 3); t.colorSpace = THREE.SRGBColorSpace
  return t
}

export async function makeHand(renderer, side = 'right', base = '/training/assets') {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 4 / 3, 0.01, 10)
  const model = (await new GLTFLoader().loadAsync(`${base}/${side}.glb`)).scene, root = new THREE.Group()
  root.add(model); scene.add(root)
  let mesh; model.traverse((o) => { if (o.isSkinnedMesh) mesh = o })
  mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true
  const skin = (mesh.material = new THREE.MeshStandardMaterial({ roughness: 0.6, vertexColors: true }))
  const bone = (n) => model.getObjectByName(n), V = (n) => bone(n).getWorldPosition(new THREE.Vector3())
  scene.updateMatrixWorld(true)
  // The file stores every joint side by side. Link them, so bending a knuckle carries the rest of the finger along.
  for (const f of ['thumb', ...Object.values(FINGERS)]) {
    const chain = ['wrist', `${f}-metacarpal`, `${f}-phalanx-proximal`, ...(f === 'thumb' ? [] : [`${f}-phalanx-intermediate`]), `${f}-phalanx-distal`, `${f}-tip`]
    for (let i = 1; i < chain.length; i++) bone(chain[i - 1]).attach(bone(chain[i]))
  }
  // Line the hand up: fingers away from the camera (-z), back of the hand up (+y), wrist at the origin.
  const away = V('middle-finger-phalanx-proximal').sub(V('wrist')).normalize()
  const across = V('index-finger-phalanx-proximal').sub(V('pinky-finger-phalanx-proximal')).normalize()
  const back = new THREE.Vector3().crossVectors(across, away).normalize().multiplyScalar(side === 'right' ? -1 : 1)
  const sideways = new THREE.Vector3().crossVectors(away, back).normalize()
  const turnTo = new THREE.Matrix4().makeBasis(sideways, new THREE.Vector3().crossVectors(sideways, away).normalize(), away.clone().negate()).transpose()
  const wrist0 = V('wrist'), holder = new THREE.Group(); holder.matrixAutoUpdate = false
  holder.matrix.copy(turnTo).multiply(new THREE.Matrix4().makeTranslation(-wrist0.x, -wrist0.y, -wrist0.z))
  // Each joint bends around the line that runs across its own finger; remember that line in the joint's own terms.
  const rest = new Map(), hinge = new Map(), lift = new Map()
  model.traverse((o) => {
    if (!/metacarpal|phalanx/.test(o.name)) return
    const inv = o.getWorldQuaternion(new THREE.Quaternion()).invert(), f = o.name.split('-')[0], full = f === 'thumb' ? f : `${f}-finger`
    const line = f === 'thumb' ? sideways.clone() : new THREE.Vector3().crossVectors(V(`${full}-tip`).sub(V(`${full}-phalanx-proximal`)).normalize(), back).normalize()
    rest.set(o, o.quaternion.clone()); hinge.set(o, line.applyQuaternion(inv)); lift.set(o, back.clone().applyQuaternion(inv))
  })
  // Paint fingernails: the outer half of the last joint, on the back of the hand.
  const pos = mesh.geometry.attributes.position, nor = mesh.geometry.attributes.normal, si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight
  const nail = new Uint8Array(pos.count), v = new THREE.Vector3(), n = new THREE.Vector3(), turnOnly = new THREE.Matrix3().setFromMatrix4(mesh.matrixWorld)
  for (let i = 0; i < pos.count; i++) {
    let j = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, j)) j = k
    const name = mesh.skeleton.bones[si.getComponent(i, j)].name
    if (!/distal|tip/.test(name)) continue
    const f = name.replace(/-phalanx-distal|-tip/, ''), a = V(`${f}-phalanx-distal`), b = V(`${f}-tip`).sub(a)
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).sub(a); n.fromBufferAttribute(nor, i).applyMatrix3(turnOnly).normalize()
    if (v.dot(b) / b.lengthSq() > 0.35 && n.dot(back) > 0.45) nail[i] = 1
  }
  const paint = new THREE.BufferAttribute(new Float32Array(pos.count * 3).fill(1), 3); mesh.geometry.setAttribute('color', paint)

  root.remove(model); holder.add(model); root.add(holder)
  const arm = new THREE.Group(); root.add(arm)
  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.045, 0.9, 28, 1), skin.clone()); forearm.material.vertexColors = false
  forearm.rotation.x = -Math.PI / 2; forearm.position.z = 0.43; forearm.scale.x = 1.12
  const cloth = new THREE.MeshStandardMaterial({ roughness: 0.95 }), sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.07, 1.1, 28, 1, true), cloth)
  sleeve.rotation.x = -Math.PI / 2; cloth.side = THREE.DoubleSide; arm.add(forearm, sleeve)
  for (const o of [forearm, sleeve]) o.castShadow = o.receiveShadow = true
  const sky = new THREE.HemisphereLight('#ffffff', '#8d8072', 1.5), key = new THREE.DirectionalLight('#fff4e4', 2), fill = new THREE.DirectionalLight('#ffffff', 0.5)
  key.castShadow = true; key.shadow.mapSize.set(512, 512); Object.assign(key.shadow.camera, { left: -0.3, right: 0.3, top: 0.3, bottom: -0.3, near: 0.1, far: 4 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.002
  scene.add(sky, key, key.target, fill, fill.target)

  const by = new THREE.Quaternion(), turn = (name, axes, deg) => { const o = bone(name); o.quaternion.multiply(by.setFromAxisAngle(axes.get(o), (deg * Math.PI) / 180)) }
  function pose(curl) {
    for (const [b, q] of rest) b.quaternion.copy(q)
    for (const f in FINGERS) curl[f].forEach((d, i) => turn(`${FINGERS[f]}-${JOINTS[i]}`, hinge, -d))
    const t = curl.thumb; turn('thumb-metacarpal', hinge, -t[0]); turn('thumb-phalanx-proximal', lift, -t[1]); turn('thumb-phalanx-distal', lift, -t[2])
  }
  const project = (name) => { const p = V(name); p.project(camera); return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 } }

  /** Give the hand new skin, nails, sleeve and lights. */
  function dress(rnd) {
    const span = (a, b) => a + (b - a) * rnd(), tone = Math.floor(rnd() * 10), colour = new THREE.Color(TONES[tone]).offsetHSL(span(-0.015, 0.015), span(-0.08, 0.12), span(-0.05, 0.04))
    skin.map?.dispose(); skin.map = speckle(rnd, span(0.05, 0.3), 0); skin.bumpMap = skin.map; skin.bumpScale = span(0, 1.5); skin.roughness = span(0.4, 0.85); skin.color = colour
    Object.assign(forearm.material, { map: skin.map, roughness: skin.roughness, color: colour }); skin.needsUpdate = forearm.material.needsUpdate = true
    const shine = span(1, 1.35), polish = rnd() < 0.12 ? new THREE.Color().setHSL(rnd(), 0.8, 0.5) : null
    for (let i = 0; i < pos.count; i++) nail[i] ? paint.setXYZ(i, ...(polish ? [polish.r * 1.4, polish.g * 1.4, polish.b * 1.4] : [shine, shine * 0.96, shine * 0.95])) : paint.setXYZ(i, 1, 1, 1)
    paint.needsUpdate = true
    cloth.map?.dispose(); cloth.map = speckle(rnd, span(0.05, 0.5), rnd() < 0.3 ? 1 + Math.floor(rnd() * 2) : 0); cloth.color.setHSL(rnd(), span(0, 0.7), rnd() < 0.5 ? span(0.03, 0.2) : span(0.2, 0.9)); cloth.needsUpdate = true
    sleeve.visible = rnd() < 0.7; const wide = span(0.85, 1.6); sleeve.scale.set(wide, 1, wide); sleeve.position.z = 0.55 + span(-0.02, 0.16)
    sky.intensity = span(0.4, 2.2); sky.color.setHSL(rnd() < 0.5 ? 0.09 : 0.6, span(0, 0.5), 0.85); sky.groundColor.setHSL(rnd(), span(0, 0.3), span(0.2, 0.6))
    key.intensity = span(0, 4); key.color.setHSL(rnd() < 0.6 ? 0.1 : 0.58, span(0, 0.7), 0.8); key.position.set(span(-1, 1), span(-0.1, 1), span(-0.8, 1)).normalize().multiplyScalar(1.5)
    fill.intensity = span(0, 1.2); fill.position.set(span(-1, 1), span(-1, 1), span(-1, 1))
    holder.scale.set(1, 1, 1); root.scale.set(span(0.86, 1.14), span(0.86, 1.12), span(0.9, 1.1))
    return tone
  }

  /** Choose the skin and sleeve colours yourself, with calm, even light. */
  function tint(tone, clothColour) {
    skin.color.set(tone); forearm.material.color.set(tone); cloth.color.set(clothColour); sleeve.visible = true; sleeve.scale.set(1.05, 1, 1.05); sleeve.position.z = 0.62
    sky.intensity = 1.5; sky.color.set('#ffffff'); sky.groundColor.set('#8d8072'); key.intensity = 1.8; key.color.set('#fff4e4'); key.position.set(-0.5, 1.1, 0.7).normalize().multiplyScalar(1.5); fill.intensity = 0.3
  }

  /** pitch 0 aims the finger straight away from the camera, 90 straight up. Angles in degrees, distances in metres. */
  function draw({ pitch, yaw, roll, x, y, distance, fov, aspect, bendUp = 0, bendSide = 0, background = null }) {
    const r = Math.PI / 180
    camera.fov = fov; camera.aspect = aspect; camera.updateProjectionMatrix()
    root.position.set(x, y, -distance); root.rotation.set(pitch * r, yaw * r, roll * r, 'YXZ'); arm.rotation.set(bendUp * r, bendSide * r, 0)
    key.target.position.copy(root.position); fill.target.position.copy(root.position); key.position.add(root.position)
    scene.background = background; scene.updateMatrixWorld(true); renderer.render(scene, camera); key.position.sub(root.position)
    return { tip: project('index-finger-tip'), knuckle: project('index-finger-phalanx-proximal'), wrist: project('wrist') }
  }
  const ray = new THREE.Raycaster(), eye = new THREE.Vector3()
  /** False when something nearer hides the joint. */
  function seen(name, slack = 0.018) {
    const p = V(name), far = p.length()
    ray.set(eye, p.clone().normalize()); ray.far = far
    const hit = ray.intersectObjects([mesh, forearm, ...(sleeve.visible ? [sleeve] : [])], false)[0]
    return !hit || hit.distance > far - slack
  }
  /** How close the arm passes to the camera, in metres. */
  function clearance() {
    const a = V('wrist'), d = new THREE.Vector3(0, 0, 1).transformDirection(arm.matrixWorld), k = Math.min(1, Math.max(0, -a.dot(d)))
    return a.addScaledVector(d, k).length()
  }
  return { pose, dress, tint, draw, seen, clearance, bone, project, camera, root }
}
