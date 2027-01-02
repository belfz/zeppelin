import * as T from 'three'
import { createSky } from './sky.js'

export async function loadSky(band, { curtains, binocularStars } = {}) {
  const loader = new T.TextureLoader()
  const [panorama, clouds, moon, catalog, milkyWay, faint] = await Promise.all([
    loader.loadAsync('/alps.jpg'),
    loader.loadAsync('/clouds.jpg'),
    loader.loadAsync('/moon.jpg'),
    fetch('/stars.json').then((r) => r.json()),
    loader.loadAsync(band),
    binocularStars && fetch(binocularStars).then((r) => r.arrayBuffer()),
  ])
  return createSky(panorama, clouds, moon, catalog, milkyWay, { curtains, binocularStars: faint })
}

// Both experiences use the same physical directions, twilight colours and
// lunar response. Only the game changes attitude or enters a sheltered deck.
export function daylightRig(scene) {
  const sun = new T.DirectionalLight(0xffe6c6, 3)
  sun.position.set(-102, 118, 64)
  const ambient = new T.HemisphereLight(0xe1ecff, 0xd4c0ac, 1)
  const edge = new T.DirectionalLight(0xffe2b9, 0.65)
  edge.position.set(1, 1, -1)
  const moonlight = new T.DirectionalLight(0xbcdcff, 0)
  scene.add(sun, ambient, edge, moonlight)
  const warm = new T.Color(0xff9451)
  const noon = new T.Color(0xffeed9)
  const cool = new T.Color(0x9ebaea)
  const skyWhite = new T.Color(0xe1ecff)
  const level = new T.Quaternion()
  function set(sample, { daylight, diffuse, solar, lunar }, tilt = level, shelter = 0) {
    sun.position.fromArray(sample.sun.direction).applyQuaternion(tilt)
    sun.color.copy(warm).lerp(noon, daylight)
    sun.intensity = 3.27 * solar
    moonlight.position.fromArray(sample.moon.direction).applyQuaternion(tilt)
    moonlight.intensity = 0.135 * lunar
    edge.intensity = T.MathUtils.lerp(0.64, 0.1, shelter) * diffuse
    ambient.color.copy(cool).lerp(skyWhite, diffuse)
    ambient.intensity = T.MathUtils.lerp(
      0.031 + 0.7 * diffuse + 0.054 * lunar,
      0.58 + 0.87 * diffuse,
      shelter,
    )
    scene.environmentIntensity = T.MathUtils.lerp(0.65, 0.28, shelter)
  }
  return { sun, moonlight, set, edge }
}
