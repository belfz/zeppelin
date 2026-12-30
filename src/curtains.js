import * as T from 'three'

// One small, tileable field sampled in magnetic coordinates. The curtain
// profile and ray lengths use different channels. Mipmaps prevent very fine
// rays from sparkling at low resolution or in the reflection probes.
function fieldTexture() {
  const size = 256
  const pixels = new Uint8Array(size * size * 4)
  let state = 0xa43f2971
  for (let i = 0; i < pixels.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    pixels[i] = state >>> 24
  }
  const field = new T.DataTexture(pixels, size, size)
  field.wrapS = field.wrapT = T.RepeatWrapping
  field.magFilter = T.LinearFilter
  field.minFilter = T.LinearMipmapLinearFilter
  field.generateMipmaps = true
  field.needsUpdate = true
  return field
}

const fragment = /* glsl */ `
  uniform sampler2D auroraField;
  uniform vec4 aurora;
  uniform float unfurl;
  vec4 field(float x, float y, float lod) {
    return textureLod(auroraField, vec2(x,y) / 256., lod);
  }
  // Sample a folded ribbon in angle and height above the magnetic horizon.
  // The lower lip follows the fold. The dimmer fans extend well above it.
  vec3 ribbon(float x, float y, float span, float band, float t, float pixel) {
    // Drift the folds across a slowly curving sheet. A different magnetic
    // inclination on each sheet separates the crests at a crossing.
    float slope = .21 * sin(aurora.z + t * .024 + 2. * band);
    float q = x + aurora.z + t * .006 * (band - 1.65) + slope * y;
    vec4 billow = field(q * 3.2, 22. + band * 34. + t * .055, 0.) - .5;
    float loop = q + .19 * sin(q * 5. + t * .066 + band)
      + .048 * sin(q * 12. + billow.r * 3. - t * .09);
    loop += .14 * sin(6. * y + 3. * loop + t * .041);
    vec4 crease = field(loop * 13. + t * .065, 169. + band * 13. + t * .08, 0.) - .5;
    float fibre = q + .024 * crease.x + .042 * billow.z + .009 * sin(28. * q + t * .55);
    vec4 mid = field(fibre * 42., 33. + band * 43. - t * .25, 0.);
    vec4 fine = field(fibre * 182. + t * .45, 136. + band * 26. - t * .41, 0.);
    vec4 ray = field(fibre * 484. + t * 1.3, band * 24. + t * .61, max(0., log2(pixel * 550.)));
    float drape = sin(loop * 6. + t * .05 + band * 3.6);
    float base = .096 + .069 * band + (.057 + .024 * band) * drape + .092 * billow.x
      + .019 * crease.y + .0025 * (mid.b - .5);
    // In a lull, the crests settle back into a lower, quieter arc.
    float restful = .078 + .026 * band + .019 * drape;
    float h = max(.032, mix(restful, base, .24 + .76 * unfurl) * span);
    float height = (y - h) / (h + .061);
    float v = max(0., height);
    float gather = smoothstep(.02, .87, .43 + .74 * billow.w + .35 * crease.y + .28 * drape);
    float rays = .18 + mid.x * .64 + fine.x * .33 + ray.x * .26;
    float longRay = smoothstep(.46, .94, .42 * mid.b + .35 * fine.b + .23 * ray.w);
    float rise = (.55 + .45 * unfurl)
      * (.57 + .38 * mid.z + .13 * fine.w + .86 * longRay);
    float sheet = smoothstep(-.06,.062, height) * exp(-v * 3.65 / rise);
    float lip = exp(-abs(height - .014) * 21.);
    float bloom = exp(-abs(height) * 4.2);
    float glow = .20 * bloom + .37 * lip + sheet * (.40 + .59 * rays);
    float green = glow * (.16 + 1.19 * gather);
    float top = exp(-3.2 * pow(abs(v - .84) / rise, 1.55)) * smoothstep(.15,.83, v);
    float red = top * (.05 + .53 * gather) * (.35 + .61 * rays + longRay);
    return green * vec3(.201,.675,.429)
      + red * vec3(.60,.065,.132) * (.31 + .69 * unfurl);
  }
  vec3 northernLights(vec3 geo, float el, float moonSeparation, float pixel) {
    if (aurora.x <= 0. || el <= .005 || el >= 1.32) return vec3(0.);
    // The historical Alpine panorama has a 240 degree reference heading.
    // Converging field lines lean toward the southern magnetic zenith.
    float north = dot(geo.xz,vec2(.5,-.8660254));
    float east = dot(geo.xz,vec2(.8660254,.5));
    float tilt = north + .56 * geo.y;
    float x = atan(east,tilt) - aurora.w;
    float coverage = 1. - smoothstep(1.02,1.99,abs(x));
    if (coverage <= 0.) return vec3(0.);
    float span = .25 + .75 * max(0.,cos(x * .88));
    float y = atan(geo.y, length(vec2(east,tilt)));
    float t = aurora.y;
    vec3 shine = .70 * ribbon(x,y,span,0.,t,pixel)
      + ribbon(x,y,span,1.,t,pixel)
      + .44 * ribbon(x,y,span,2.,t,pixel);
    float veil = 1. - lunar * (.42 + .49 * exp(-moonSeparation * 3.));
    float air = smoothstep(.005,.095, el) * (1.-smoothstep(.72,1.32,el));
    return (1. - exp(-shine)) * coverage * air * veil * aurora.x;
  }
`

// The lightweight viewer doesn't import this module. The full game shares
// one dome, one draw and one set of uniforms across every camera.
export function curtains(edge) {
  // Reuse the daytime fill on the hull. Keep the Sun, Moon and instruments
  // independent. Blend by power so even a trace at dusk can't flip the light.
  const day = edge.color.clone()
  const green = new T.Color(0x87ffc9)
  const north = new T.Vector3()
  let base = 0,
    strength = 0,
    last = 0
  const aurora = new T.Vector4(0, 0, 0, 0)
  const unfurl = { value: 0 }
  return {
    fragment,
    uniforms: { aurora: { value: aurora }, auroraField: { value: fieldTexture() }, unfurl },
    aim(sample, light, tilt, shelter) {
      base = edge.intensity
      strength = 0.039 * (1 - shelter) * (1 - light.lunar)
      const bearing = T.MathUtils.degToRad(sample.heading)
      north.set(-Math.cos(bearing), 0.44, Math.sin(bearing)).normalize().applyQuaternion(tilt)
    },
    update(watch) {
      const power = strength * (watch?.brightness || 0)
      if (power || last) {
        const mix = power / (base + power || 1)
        edge.intensity = base + power
        edge.position.set(1, 1, -1).normalize().lerp(north, mix)
        edge.color.copy(day).lerp(green, mix)
        last = power
      }
      if (!watch?.brightness) {
        aurora.x = 0
        return
      }
      unfurl.value = watch.activity
      const { shape, phase } = watch.pattern
      aurora.set(watch.brightness, watch.seconds + 103 * phase, 43 * shape, 0.46 * (phase - 0.5))
    },
  }
}
