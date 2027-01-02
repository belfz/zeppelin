import { mapDisplay } from './exposure.js'
import { eclipseSky, updateEclipse } from './eclipse-sky.js'
import * as T from 'three'
import { Rotation_EQJ_GAL } from 'astronomy-engine'

// Astronomy Engine stores successive columns, just like Three's fromArray.
const galacticFromEq = new T.Matrix3().fromArray(Rotation_EQJ_GAL().rot.flat())

// Shared by the survey's outer terrain rings and the high-altitude sky.
export const horizonColour = /* glsl */ `
  vec3 horizonColour(float facing) {
    vec3 blue = mix(vec3(.038,.063,.109), vec3(.63,.746,.86), diffuse);
    blue += vec3(.16,.18,.23)*lunar;
    blue += vec3(.3,.26,.18)*facing*diffuse;
    blue += vec3(.34,.094,.027) * sunset * (.4 + facing);
    return blue;
  }
`

// Reproject the existing alpine panorama in a fixed geographic frame. The
// lower layer keeps the ridges and cloud deck. In the upper layer, isolate
// veil and cloud detail by its contrast with blue sky and discard the old sun.
const layers = /* glsl */ `
  uniform sampler2D alps;
  uniform vec2 bearing;
  uniform vec3 toMoon;
  uniform vec3 toSun;
  uniform float solar, lunar, daylight, sunset, nautical, civil, twilight, diffuse;
  const float pi = 3.14159265;
  vec3 geographic(vec3 d) {
    return vec3(bearing.x*d.x - bearing.y*d.z, d.y, bearing.y*d.x + bearing.x*d.z);
  }
  vec3 panorama(vec3 d, float el) {
    float u = fract(atan(d.x,-d.z)/(2.*pi)+.32)*.92+.08;
    vec2 uv = vec2(u, clamp(.485+.53*tanh(el*1.96),.002,.998));
    return mix(textureLod(alps,uv,0.).rgb, textureLod(alps,uv-vec2(.92,0.),0.).rgb,
      smoothstep(.92,1.,u));
  }
  float skyMask(float el, vec3 base) {
    float land = 1.-smoothstep(-.038,-.012,el);
    float cover = smoothstep(-.05,.235,base.r-.77*base.b);
    float haze = (1.-smoothstep(.0,.11,el))*.20;
    return (1.-land)*(1.-max(cover,haze)*(1.-smoothstep(.19,.42,el)));
  }
`

const skyFragment = (curtains) => /* glsl */ `
  ${layers}
  ${horizonColour}
  uniform bool scouting;
  uniform sampler2D ground;
  uniform sampler2D luna;
  uniform sampler2D milkyWay;
  uniform vec3 pole;
  uniform vec2 radius;
  uniform vec2 limb;
  uniform vec2 phase;
  varying vec3 ray;
  varying vec3 galacticRay;
  ${eclipseSky}
  ${curtains?.fragment ?? ''}

  // Diffuse light only. Galactic centre in the middle, longitude increasing left.
  vec3 starClouds(float h, float md, float aa) {
    if (twilight >= 1. || h < .03) return vec3(0.);
    vec3 g = normalize(galacticRay);
    if (abs(g.z) > .48) return vec3(0.);
    // Only the non-empty strip from -28.125° to +28.125° is stored.
    vec2 uv = vec2(.5-atan(g.y,g.x)/(2.*pi),.5+asin(g.z)/radians(56.25));
    // Measure the pixel's angular footprint on the sphere. Differentiating
    // u would select the coarsest mip at the Galactic longitude seam.
    float span = aa * float(textureSize(milkyWay,0).x) / (2.*pi);
    vec3 light = textureLod(milkyWay,uv,log2(span)+.55).rgb;
    float dark = (1.-twilight)*(1.-.91*lunar)*(1.-lunar*exp(-6.*md));
    dark *= smoothstep(.03,.46,h)*smoothstep(radius.y,radius.y+2.*aa,md);
    return .44*light*dark;
  }

  // Project a lit hemisphere. The light is in the local vertical frame,
  // while selenographic north sets the independent rotation of the albedo.
  vec4 moonDisc(vec3 d, float separation, float aa) {
    vec3 right = normalize(cross(toMoon, vec3(0.,1.,0.)));
    vec3 up = cross(right,toMoon);
    vec2 xy = vec2(dot(d,right),dot(d,up))/radius.y;
    float z = sqrt(max(0.,1.-dot(xy,xy)));
    vec2 north = normalize(vec2(dot(pole,right),dot(pole,up)));
    vec2 surface = vec2(dot(xy,vec2(north.y,-north.x)),dot(xy,north));
    vec2 uv = vec2(atan(surface.x,max(z,.0001))/(2.*pi),asin(clamp(surface.y,-1.,1.))/pi)+.5;
    vec3 detail = textureLod(luna,uv,1.).rgb;
    float incidence = dot(xy,limb)*phase.x + z*phase.y;
    float beam = smoothstep(-.045,.045,incidence)*(.6+.4*max(incidence,0.));
    float edge = 1.-smoothstep(radius.y-aa,radius.y+aa,separation);
    vec3 surfaceLight = detail*detail*1.46*edge*(beam+.065*(1.-civil));
    if (earthShadow.w == 0.) return vec4(surfaceLight,0.);
    vec3 tint = lunarTint(xy);
    // Avoid adding the entire blue night background through the
    // shadowed disc. Twilight still scatters in front of the Moon.
    return vec4(surfaceLight*tint,.61*edge*(1.-tint.b)*(1.-civil));
  }

  void main() {
    vec3 d = normalize(ray);
    vec3 geo = geographic(d);
    float el = asin(clamp(d.y,-1.,1.));
    float h = max(0.,d.y);
    float sd = distance(d,toSun);
    float md = distance(d,toMoon);
    float aa = max((transit.x > 0. || earthShadow.w > 0.) ? .00001 : .0001,.55*length(fwidth(d)));
    float forwardGlow = exp(-2.2*sd);
    vec3 base = panorama(geo,el);
    vec2 uv = .5+.6164*geo.xz/(1.-min(geo.y,0.));
    base = mix(base,texture2D(ground,uv).rgb,smoothstep(.32,.68,-el));
    float mask = skyMask(el,base);
    float value = dot(base,vec3(.30,.58,.12));

    // Colours below are display-referred until the final conversion. Blend
    // the horizon, upper atmosphere and cloud lighting at different rates.
    vec3 zenith = vec3(.016,.026,.067) + twilight*vec3(.025,.038,.071)
      + nautical*vec3(.043,.079,.13) + civil*vec3(.034,.12,.17)
      + daylight*vec3(.006,.078,.135);
    vec3 rim = vec3(.084,.106,.157) + twilight*vec3(.145,.08,.134)
      + nautical*vec3(.22,.10,.095) + civil*vec3(.1,.25,.27)
      + daylight*vec3(.23,.33,.32);
    float falloff = exp(-h*4.);
    vec3 air = mix(zenith,rim,falloff);
    air += vec3(.045,.065,.09)*lunar*(.45+falloff);
    air += vec3(.24,.22,.18)*daylight*forwardGlow;
    // The solar side keeps its amber band longer than the antisolar horizon.
    float belt = sunset*exp(-h*5.);
    air = mix(air,vec3(.94,.32,.19),belt*(.26+.54*exp(-sd)));
    air += sunset*vec3(.67,.35,.095)*exp(-sd*1.6-h*5.);
    air += (nautical-civil)*vec3(.50,.105,.05)*exp(-sd*1.35-h*9.);

    vec3 night = vec3(.010,.016,.034)+value*vec3(.075,.085,.108);
    night += lunar*value*vec3(.22,.255,.27)*(.5+.75*exp(-md));
    vec3 terrain = night + value*(twilight*vec3(.027,.03,.067)+nautical*vec3(.085,.062,.1));
    float cloud = smoothstep(.48,.91,value);
    vec3 day = mix(base,vec3(value),.38+.45*cloud)*vec3(.96,1.,1.055);
    vec3 amber = mix(vec3(.25,.195,.28),vec3(1.,.51,.24),cloud);
    terrain += value*amber*civil*(.69+.66*forwardGlow);
    terrain += cloud*sunset*vec3(.34,.107,.04)*(.2+forwardGlow);
    terrain = mix(terrain,day,daylight);
    // Both layers sit behind the same foreground, cirrus and lunar limb.
    air += starClouds(h,md,aa);
    ${curtains ? 'air += northernLights(geo,el,md,aa * 1.82);' : ''}
    vec3 veil = mix(night*(.8+value*.4), mix(vec3(.94,.49,.28),vec3(1.),daylight),
      clamp(diffuse+sunset*(.3+.38*forwardGlow),0.,1.));
    vec3 foreground = mix(terrain,veil,smoothstep(-.01,.16,el));
    vec3 colour = mix(foreground,air,mask);
    if (transit.y > 0.) {
      // The sky overhead cools first. Distant air beyond the shadow
      // continues to scatter a warm band around the entire horizon.
      vec3 dusk = mix(vec3(.027,.047,.106),vec3(.155,.211,.326),exp(-h*4.8));
      dusk += vec3(.76,.30,.055)*exp(-11.*abs(el))*(.19+.81*max(transit.z,1.-daylight));
      dusk += vec3(.43,.139,.028)*exp(-sd*4.)*(1.-daylight)*(1.-transit.z);
      colour = mix(colour,mix(night+value*vec3(.057,.061,.084),dusk,mask),transit.y);
    }
    // At the Lark's ceiling, continue the terrain's haze below the
    // astronomical horizon instead of exposing the old painted valleys.
    if (scouting && el < .11) {
      float facing = max(0.,dot(d,toSun));
      colour = mix(horizonColour(facing*facing*facing),colour,smoothstep(.012,.11,el));
    }
    float visible = smoothstep(-.004,.003,el)*mask;
    float halo = .22*exp(-sd*6.)+.51*exp(-sd*31.)+.42*exp(-sd*120.);
    vec3 sunlight = mix(vec3(1.,.53,.21),vec3(1.,.98,.91),daylight);
    vec3 glare = sunlight*halo*(.38*civil+.62*solar)*(.52+.48*mask);
    vec3 disc = mix(vec3(1.,.92,.68),vec3(1.),daylight);
    vec3 sky = colour;
    colour = mix(sky+glare,disc,(1.-smoothstep(radius.x-aa,radius.x+aa,sd))*visible);
    colour += vec3(.19,.21,.26)*lunar*(exp(-md*14.)+.42*exp(-md*70.))*mask;
    if (md < radius.y + aa) {
      vec4 moon = moonDisc(d,md,aa)*visible;
      colour *= 1.-moon.a;
      colour += moon.rgb*mix(vec3(1.,.66,.35),vec3(1.,.98,.91),smoothstep(.0,.22,h))
        *(1.-.55*daylight);
      // Compress the brightest highlands without losing the dark maria.
      vec3 peak = max(colour-.65, vec3(0.));
      colour = min(colour,vec3(.65)) + peak/(1.+peak/.35);
    }
    if (transit.x > 0.)
      colour = mix(colour,occultation(sky,glare,disc,d,sd,md,aa,visible),transit.x);
    gl_FragColor = sRGBTransferEOTF(vec4(clamp(colour,0.,1.),1.));
    ${mapDisplay}
    #include <colorspace_fragment>
  }
`

function starField(catalog, uniforms, binocularStars) {
  const unaided = catalog.length
  const magnified = unaided + (binocularStars?.byteLength ?? 0) / 8
  const vertices = new T.BufferAttribute(new Float32Array(magnified * 3), 3)
  const photometry = new T.BufferAttribute(new Float32Array(magnified * 2), 2)
  let index = 0
  function add(hours, degrees, magnitude, bv) {
    const ra = (hours * Math.PI) / 12
    const dec = (degrees * Math.PI) / 180
    vertices.setXYZ(index, Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec))
    photometry.setXY(index++, magnitude, bv)
  }
  for (const row of catalog) add(...row)
  if (binocularStars) {
    // scripts/star-catalog.py packs one coordinate and one photometric
    // value into each 32-bit word. Decode straight into the point buffers.
    const data = new DataView(binocularStars)
    for (let i = 0; i < data.byteLength; i += 8) {
      const x = data.getUint32(i)
      const y = data.getUint32(i + 4)
      add((x >>> 10) / 100000, (y >>> 10) / 10000 - 90, (x & 1023) / 100, (y & 1023) / 100 - 1)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', vertices)
  geometry.setAttribute('photometry', photometry)
  const points = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: /* glsl */ `
      ${layers}
      attribute vec2 photometry;
      uniform mat3 eqToShip;
      uniform float pixelRatio;
      uniform float aperture;
      uniform vec4 transit;
      uniform vec4 viewport;
      uniform vec2 radius;
      varying vec3 flux;
      varying vec4 profile;
      varying vec3 centre;
      varying vec3 viewStar, viewMoon;
      void main() {
        vec3 d = eqToShip*position;
        // Most catalogue points lie outside the narrow field of the glasses.
        gl_Position = projectionMatrix*modelViewMatrix*vec4(d*1090.,1.);
        gl_Position.z = gl_Position.w;
        if (any(greaterThan(abs(gl_Position.xy), gl_Position.ww))) return;
        float el = asin(clamp(d.y,-1.,1.));
        // Field glasses collect more starlight without moving the sources.
        float mag = photometry.x - aperture;
        float bv = photometry.y;
        float md = distance(d,toMoon);
        float haze = 1.-smoothstep(.025,.43,d.y);
        float glare = lunar*exp(-5.*md);
        // A rising sky floor takes the faintest stars first. Extinction
        // stays continuous even as the last bright stars disappear at dawn.
        // Only bright stars above the residual twilight during totality.
        float limit = 7.1 - 1.65*twilight - 3.8*nautical - 2.45*lunar - 2.1*haze - 4.5*glare;
        float contrast = 1.-nautical + .52*transit.z;
        float transmission = smoothstep(-1.,1.,limit-mag)*smoothstep(.0,.125,d.y)
          *contrast*(1.-.16*twilight)*(1.-.28*lunar)*(1.-.38*haze)*(1.-.85*glare);
        // Ease the fainter catalogue into the same draw as the glasses rise.
        if (photometry.x > 6.) transmission *= smoothstep(1.16,3.,aperture);
        if (transmission <= 0.) {
          gl_Position = vec4(3.,3.,3.,1.);
          gl_PointSize = 1.;
          return;
        }
        transmission *= skyMask(el,panorama(geographic(d),el));
        // Compress apparent magnitude for a display. The brightest stars
        // carry more light in their wings after the core approaches white.
        float light = clamp((6.2-mag)/7.7,0.,1.);
        float core = 1./(1.+exp2(2.08*(mag-4.34)));
        float wing = .19*smoothstep(.045,.86,light);
        vec3 hue = mix(vec3(.78,.875,1.),vec3(1.),smoothstep(-.3,.52,bv));
        hue = mix(hue,vec3(1.,.72,.5),smoothstep(.42,1.84,bv));
        hue = mix(vec3(.94,.96,1.),hue,core);
        flux = hue*hue*.86;

        // Work in drawing-buffer pixels. Band-limit the core at economy
        // resolution and reduce the peak to compensate for the extra area.
        float width = (.50+1.20*light)*pixelRatio;
        float sigma = max(.54,width);
        core *= pow(width/sigma,1.2);
        gl_PointSize = 2.*ceil(sigma*(3.25+4.5*smoothstep(.06,.52,light)))+2.;
        // Keep sub-pixel positions when a driver rounds the point bounds.
        centre.xy = viewport.xy + viewport.zw*(.5+.5*gl_Position.xy/gl_Position.w);
        viewStar = mat3(modelViewMatrix)*d;
        viewMoon = mat3(modelViewMatrix)*toMoon;
        centre.z = -2.*viewStar.z/(projectionMatrix[1][1]*viewport.w);
        float limb = smoothstep(radius.y,radius.y+centre.z,md);
        profile = vec4(1./sigma,wing,core*transmission*limb,md-radius.y);
      }`,
      fragmentShader: /* glsl */ `
      varying vec3 flux;
      varying vec4 profile;
      varying vec3 centre;
      varying vec3 viewStar, viewMoon;
      uniform vec2 radius;
      void main() {
        vec2 p = gl_FragCoord.xy-centre.xy;
        float r2 = dot(p,p)*profile.x*profile.x;
        float energy = mix(exp(-.5*r2),exp(-.073*r2),profile.y)*profile.z;
        // A close approach must not spill the wings over the dark limb.
        if (profile.w < .05) {
          vec3 ray = normalize(viewStar+vec3(p*centre.z,0.));
          energy *= smoothstep(radius.y,radius.y+centre.z,distance(ray,viewMoon));
        }
        gl_FragColor = vec4(flux,energy);
        ${mapDisplay}
        #include <colorspace_fragment>
      }`,
    }),
  )
  points.frustumCulled = false
  points.renderOrder = -9
  points.onBeforeRender = (renderer, _scene, camera) => {
    renderer.getCurrentViewport(uniforms.viewport.value)
    uniforms.aperture.value = 1.15 * Math.log2(T.MathUtils.clamp(camera.zoom, 1, 7))
    geometry.setDrawRange(0, camera.zoom > 2 ? magnified : unaided)
  }
  return points
}

export function createSky(map, clouds, moonMap, catalog, band, { curtains, binocularStars } = {}) {
  map.wrapS = T.MirroredRepeatWrapping
  // Both the viewer and the full-resolution band wrap across the anticentre.
  band.wrapS = T.RepeatWrapping
  band.minFilter = T.LinearMipmapLinearFilter
  const uniforms = {
    ...curtains?.uniforms,
    alps: { value: map },
    ground: { value: clouds },
    luna: { value: moonMap },
    milkyWay: { value: band },
    toSun: { value: new T.Vector3() },
    toMoon: { value: new T.Vector3() },
    bearing: { value: new T.Vector2() },
    pole: { value: new T.Vector3() },
    radius: { value: new T.Vector2() },
    solarPole: { value: new T.Vector3() },
    glint: { value: new T.Vector4() },
    transit: { value: new T.Vector4() },
    earthShadow: { value: new T.Vector4() },
    limb: { value: new T.Vector2() },
    phase: { value: new T.Vector2() },
    eqToShip: { value: new T.Matrix3() },
    shipToGalactic: { value: new T.Matrix3() },
    viewport: { value: new T.Vector4() },
    aperture: { value: 0 },
    pixelRatio: { value: 1 },
    scouting: { value: false },
  }
  for (const name of ['solar', 'lunar', 'daylight', 'sunset', 'twilight', 'civil', 'nautical', 'diffuse'])
    uniforms[name] = { value: 0 }
  const dome = new T.Mesh(
    new T.SphereGeometry(1100, 64, 32),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
      uniform mat3 shipToGalactic;
      varying vec3 ray;
      varying vec3 galacticRay;
      void main(){
        ray = position;
        galacticRay = shipToGalactic * position;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
        // The scout can see the carrier beyond the 1.1 km sky sphere.
        gl_Position.z = gl_Position.w;
      }`,
      fragmentShader: skyFragment(curtains),
      side: T.BackSide,
      depthWrite: false,
    }),
  )
  // Let opaque ship surfaces reject the costly sky shader before it runs.
  // Transparent stars and glazing are still composited after the dome.
  dome.renderOrder = 100
  dome.onBeforeRender = (_renderer, _scene, camera) => {
    uniforms.scouting.value = !!camera.userData.scouting
  }
  const stars = starField(catalog, uniforms, binocularStars)
  const backdrop = new T.Group()
  backdrop.add(dome, stars)
  const rad = Math.PI / 180
  function update({ sun, moon, heading, stars: rotation }, light, pixelRatio) {
    for (const [key, value] of Object.entries(light)) uniforms[key].value = value
    const angle = (heading - 240) * rad
    uniforms.bearing.value.set(Math.cos(angle), Math.sin(angle))
    uniforms.toSun.value.fromArray(sun.direction)
    uniforms.toMoon.value.fromArray(moon.direction)
    uniforms.pole.value.fromArray(moon.north)
    updateEclipse(uniforms, sun, moon)
    uniforms.radius.value.set(sun.angularRadius * rad, moon.angularRadius * rad)
    uniforms.limb.value.set(Math.sin(moon.limb * rad), Math.cos(moon.limb * rad))
    uniforms.phase.value.set(Math.sin(moon.phaseAngle * rad), Math.cos(moon.phaseAngle * rad))
    uniforms.eqToShip.value.fromArray(rotation)
    // Undo exactly the rotation that places the HYG points. The common
    // backdrop already accounts for the carrier's pitch and roll.
    uniforms.shipToGalactic.value.copy(uniforms.eqToShip.value).transpose().premultiply(galacticFromEq)
    uniforms.pixelRatio.value = pixelRatio
    stars.visible = light.nautical < 1 || uniforms.transit.value.z > 0
  }
  return { backdrop, update }
}
