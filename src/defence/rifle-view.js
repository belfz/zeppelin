import * as T from 'three'
import { loadModel } from '../model-loader.js'
import { naturalLight } from '../natural-light.js'

const { smoothstep } = T.MathUtils
const up = new T.Vector3(0, 0, 1)

// A brief star of incandescent gas. The smoke stays in the world scene.
// The flash light belongs only to the foreground pass, so a shot never
// changes the number of lights or shader programs in the Alpine scene.
function muzzle() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 128
  const g = tile.getContext('2d')
  g.translate(64, 64)
  for (let i = 0; i < 13; i++) {
    g.rotate(2.4)
    g.save()
    g.scale(1, i ? 0.045 + 0.2 * (i % 3) : 1)
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, i ? 58 - i * 2 : 32)
    glow.addColorStop(0, '#fffedb')
    glow.addColorStop(0.35, '#ffd77ea8')
    glow.addColorStop(0.7, '#ec712040')
    glow.addColorStop(1, '#e7421300')
    g.fillStyle = glow
    g.fillRect(-64, -64, 128, 128)
    g.restore()
  }
  const map = new T.CanvasTexture(tile)
  map.colorSpace = T.SRGBColorSpace
  const flash = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, blending: T.AdditiveBlending }))
  flash.position.set(0, 0.008, -0.78)
  flash.scale.setScalar(0.26)
  return flash
}

function kit(renderer, world, model) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(45, 1, 0.008, 4)
  const bolt = model.getObjectByName('Bolt')
  const spent = model.getObjectByName('Spent')
  const hand = model.getObjectByName('Operating')
  const leather = model.getObjectByName('Gauntlet')
  const { Reach, Thumb } = leather.morphTargetDictionary
  const support = model.getObjectByName('Support')
  const ball = hand.position.clone().sub(bolt.position)
  const home = new T.Vector3(0.024, -0.045, 0.049)
  const curl = new T.Vector3()
  const grip = new T.Vector3()
  const inverse = new T.Quaternion()
  const skyLight = new T.HemisphereLight(0xfff3e5, 0x9d7062)
  const sun = new T.DirectionalLight(0xffe6c6)
  const rim = new T.DirectionalLight(0xb4dcff)
  rim.position.set(-1, 1.2, -1.6)
  const fire = new T.PointLight(0xff9a41, 0, 1.2)
  fire.position.set(-0.02, 0.12, -0.65)
  const flare = muzzle()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  model.add(fire, flare)
  model.traverse((o) => {
    if (!o.isMesh) return
    const m = o.material
    for (const map of [m.map, m.normalMap, m.roughnessMap]) if (map) map.anisotropy = 4
    if (m.name === 'French walnut') m.color.setRGB(0.68, 0.52, 0.4)
    if (m.name === 'Ivory') m.emissive.set(0xc8ab67).multiplyScalar(0.38)
  })
  scene.add(model, skyLight, sun, rim)
  const reset = renderer.info.autoReset
  return (view, sky, amount, t, age, duration, focus) => {
    const { solar, diffuse, lunar } = naturalLight(sky)
    camera.aspect = view.aspect
    camera.updateProjectionMatrix()
    scene.environment = world.environment
    inverse.copy(view.quaternion).invert()
    scene.environmentRotation.setFromQuaternion(inverse)
    scene.environmentIntensity = 0.25 + 0.48 * diffuse
    skyLight.intensity = 0.55 + 1.09 * diffuse + 0.16 * lunar
    sun.position.fromArray(sky.sun.direction).applyQuaternion(inverse)
    sun.intensity = 2.7 * solar
    rim.intensity = 0.78 + 1.27 * diffuse

    const a = age / duration
    const reach = smoothstep(a, 0.043, 0.215) - smoothstep(a, 0.794, 0.99)
    const unlock = smoothstep(a, 0.2, 0.33) - smoothstep(a, 0.65, 0.79)
    const pull = smoothstep(a, 0.32, 0.46) - smoothstep(a, 0.51, 0.67)
    const kick = (1 - smoothstep(age, 0.029, 0.245)) * (reduced.matches ? 0.18 : 1)
    const sway = reduced.matches ? 0 : Math.sin(t * 2.54)
    const lift = reduced.matches ? 0 : 1 - amount
    const cant = (reduced.matches ? 0.11 : 0.29) * reach
    // Bring the ivory front bead between the two rear dots, just below
    // the point of aim. Roll off the cheek to work the bolt, then settle
    // back onto the same sight line without disturbing the view camera.
    const brace = focus * (1 - 0.65 * reach)
    const rest = 1 - brace
    model.position.set(
      0.097 * rest - 0.065 * reach + lift * 0.095,
      -0.123 + 0.079 * brace + 0.002 * sway * rest + 0.009 * reach - lift * 0.38,
      -0.265 + 0.053 * kick + lift * 0.11 - 0.085 * reach - 0.068 * pull,
    )
    model.rotation.set(
      0.071 - 0.098 * brace + (0.087 - 0.034 * brace) * kick - 0.041 * reach - 0.63 * lift,
      (0.117 + 0.002 * sway) * rest - 0.027 * reach + 0.33 * lift,
      -0.076 * rest + cant - lift * 0.48,
      'YXZ',
    )
    // A little give at the supporting wrist under recoil. Open the
    // fingers on the way to and from the bolt, settle on the knob in turn.
    support.position.z = 0.022 - 0.004 * kick
    support.position.y = -0.0017 * kick
    leather.morphTargetInfluences[Reach] =
      smoothstep(a, 0.043, 0.136) -
      smoothstep(a, 0.15, 0.241) +
      smoothstep(a, 0.768, 0.848) -
      smoothstep(a, 0.858, 0.986)
    leather.morphTargetInfluences[Thumb] =
      smoothstep(a, 0.032, 0.125) -
      smoothstep(a, 0.17, 0.254) +
      smoothstep(a, 0.75, 0.831) -
      smoothstep(a, 0.85, 0.98)
    bolt.rotation.z = 1.05 * unlock
    bolt.position.z = 0.081 * pull
    grip.copy(ball).applyAxisAngle(up, bolt.rotation.z).add(bolt.position)
    hand.rotation.set(
      -0.32 + 0.46 * reach + 0.21 * unlock + 0.088 * pull,
      0.06 + 0.23 * reach + 0.29 * unlock - 0.08 * pull,
      -0.21 + 0.16 * unlock + 0.058 * pull,
    )
    // Swing clear of the shank before closing over the ball from the
    // right. Keep the centre of the web on the moving handle throughout.
    curl.set(0.082, 0, -0.014).applyQuaternion(hand.quaternion)
    hand.position.copy(grip).addScaledVector(curl, 1 - smoothstep(reach, 0.32, 1))
    hand.position.lerp(home, 1 - smoothstep(reach, 0, 0.59))
    hand.position.x += 0.048 * Math.sin(Math.PI * Math.min(reach / 0.48, 1)) ** 2
    const flight = age - 0.37
    spent.visible = flight > 0 && flight < 0.46
    if (spent.visible) {
      spent.position.set(
        0.014 + flight * 1.32,
        0.028 + flight * (1.94 - 4.9 * flight),
        -0.075 + flight * 0.08,
      )
      spent.rotation.set(flight * 17, -flight * 23, flight * 8)
    }
    const burst = reduced.matches ? 0 : 1 - smoothstep(age, 0.019, 0.088)
    flare.visible = burst > 0
    flare.material.opacity = burst
    flare.material.rotation = t * 38
    fire.intensity = burst * 0.91
    const clear = renderer.autoClear
    try {
      renderer.info.autoReset = false
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(scene, camera)
    } finally {
      renderer.autoClear = clear
      renderer.info.autoReset = reset
    }
  }
}

export function rifleView(renderer, scene) {
  let load, draw
  return {
    prepare() {
      load ??= loadModel('/rifle.glb', 'rifle-gzip')
        .then(({ scene: model }) => {
          draw = kit(renderer, scene, model)
        })
        .catch((error) => {
          // A failed prefetch can be retried on the next alarm. Keep aiming
          // and hit detection available if the foreground art is missing.
          load = null
          console.warn('Could not load the rifle', error)
        })
      return load
    },
    draw(...args) {
      draw?.(...args)
    },
  }
}
