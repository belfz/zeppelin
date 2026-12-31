import { mapDisplay } from './exposure.js'
import * as T from 'three'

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
  uniform vec3 pole;
  uniform vec2 radius;
  uniform vec2 limb;
  uniform vec2 phase;
  varying vec3 ray;
  ${curtains?.fragment ?? ''}

  // Project a lit hemisphere. The light is in the local vertical frame,
  // while selenographic north sets the independent rotation of the albedo.
  vec3 moonDisc(vec3 d, float separation, float aa) {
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
    return detail*detail*1.46*edge*(beam+.065*(1.-civil));
  }

  void main() {
    vec3 d = normalize(ray);
    vec3 geo = geographic(d);
    float el = asin(clamp(d.y,-1.,1.));
    float h = max(0.,d.y);
    float sd = distance(d,toSun);
    float md = distance(d,toMoon);
    float aa = max(.0001,.55*length(fwidth(d)));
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
    // The same foreground and cirrus mask covers auroras and both discs.
    ${curtains ? 'air += northernLights(geo,el,md,aa * 1.82);' : ''}
    vec3 veil = mix(night*(.8+value*.4), mix(vec3(.94,.49,.28),vec3(1.),daylight),
      clamp(diffuse+sunset*(.3+.38*forwardGlow),0.,1.));
    vec3 foreground = mix(terrain,veil,smoothstep(-.01,.16,el));
    vec3 colour = mix(foreground,air,mask);
    // At the Lark's ceiling, continue the terrain's haze below the
    // astronomical horizon instead of exposing the old painted valleys.
    if (scouting && el < .11) {
      float facing = max(0.,dot(d,toSun));
      colour = mix(horizonColour(facing*facing*facing),colour,smoothstep(.012,.11,el));
    }
    float visible = smoothstep(-.004,.003,el)*mask;
    float halo = .22*exp(-sd*6.)+.51*exp(-sd*31.)+.42*exp(-sd*120.);
    vec3 sunlight = mix(vec3(1.,.53,.21),vec3(1.,.98,.91),daylight);
    colour += sunlight*halo*(.38*civil+.62*solar)*(.52+.48*mask);
    colour = mix(colour, mix(vec3(1.,.92,.68),vec3(1.),daylight),
      (1.-smoothstep(radius.x-aa,radius.x+aa,sd))*visible);
    colour += vec3(.19,.21,.26)*lunar*(exp(-md*14.)+.42*exp(-md*70.))*mask;
    if (md < radius.y + aa) {
      vec3 moon = moonDisc(d,md,aa)*visible;
      colour += moon*mix(vec3(1.,.66,.35),vec3(1.,.98,.91),smoothstep(.0,.22,h))
        *(1.-.55*daylight);
      // Compress the brightest highlands without losing the dark maria.
      vec3 peak = max(colour-.65, vec3(0.));
      colour = min(colour,vec3(.65)) + peak/(1.+peak/.35);
    }
    gl_FragColor = sRGBTransferEOTF(vec4(clamp(colour,0.,1.),1.));
    ${mapDisplay}
    #include <colorspace_fragment>
  }
`

function starField(catalog, uniforms) {
  const vertices = [],
    photometry = []
  for (const [hours, degrees, magnitude, bv] of catalog) {
    const ra = (hours * Math.PI) / 12
    const dec = (degrees * Math.PI) / 180
    vertices.push(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec))
    photometry.push(magnitude, bv)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('photometry', new T.Float32BufferAttribute(photometry, 2))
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
      varying vec3 flux;
      void main() {
        vec3 d = eqToShip*position;
        float el = asin(clamp(d.y,-1.,1.));
        float transmission = skyMask(el,panorama(geographic(d),el))*smoothstep(.0,.18,d.y);
        float brightness = clamp((6.4-photometry.x)/6.,0.,1.);
        vec3 hue = mix(vec3(.67,.82,1.),vec3(1.,.76,.52),smoothstep(.0,1.8,photometry.y));
        flux = hue*(.25+brightness*.98)*transmission*(1.-nautical)*(1.-.6*lunar)
          *smoothstep(.005,.012,distance(d,toMoon));
        gl_Position = projectionMatrix*modelViewMatrix*vec4(d*1090.,1.);
        gl_Position.z = gl_Position.w;
        gl_PointSize = (2.1+3.3*brightness*brightness)*pixelRatio;
      }`,
      fragmentShader: /* glsl */ `
      varying vec3 flux;
      void main() {
        vec2 p = (gl_PointCoord-.5)*2.;
        gl_FragColor = vec4(flux,exp(-dot(p,p)*3.2));
        ${mapDisplay}
        #include <colorspace_fragment>
      }`,
    }),
  )
  points.frustumCulled = false
  points.renderOrder = -9
  return points
}

export function createSky(map, clouds, moonMap, catalog, curtains) {
  map.wrapS = T.MirroredRepeatWrapping
  const uniforms = {
    ...curtains?.uniforms,
    alps: { value: map },
    ground: { value: clouds },
    luna: { value: moonMap },
    toSun: { value: new T.Vector3() },
    toMoon: { value: new T.Vector3() },
    bearing: { value: new T.Vector2() },
    pole: { value: new T.Vector3() },
    radius: { value: new T.Vector2() },
    limb: { value: new T.Vector2() },
    phase: { value: new T.Vector2() },
    eqToShip: { value: new T.Matrix3() },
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
      varying vec3 ray;
      void main(){
        ray = position;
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
  const stars = starField(catalog, uniforms)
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
    uniforms.radius.value.set(sun.angularRadius * rad, moon.angularRadius * rad)
    uniforms.limb.value.set(Math.sin(moon.limb * rad), Math.cos(moon.limb * rad))
    uniforms.phase.value.set(Math.sin(moon.phaseAngle * rad), Math.cos(moon.phaseAngle * rad))
    uniforms.eqToShip.value.fromArray(rotation)
    uniforms.pixelRatio.value = pixelRatio
    stars.visible = light.nautical < 1
  }
  return { backdrop, update }
}
