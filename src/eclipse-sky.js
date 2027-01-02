import { MathUtils as M } from 'three'
import { solarShadow } from './natural-light.js'

// Only reached in the existing sky pass. Angular structure follows solar
// north so that turning, banking or using the glasses cannot spin the rays.
export const eclipseSky = /* glsl */ `
  uniform vec3 solarPole;
  uniform vec4 transit, glint, earthShadow;

  vec3 corona(vec3 d, float sd, float aa) {
    float r = sd / radius.x;
    if (r > 7. || r < .45) return vec3(0.);
    vec3 east = normalize(cross(toSun,solarPole));
    vec3 north = cross(east,toSun);
    float a = atan(dot(d,north),dot(d,east));
    float h = max(0.,r-1.);
    float pixel = aa / radius.x;
    // Open out the polar brushes. Streamers beyond the inner corona
    // converge towards the equator. Fade unresolved strands at low zoom.
    float b = a + (.155*sin(2.*a)+.044*sin(5.*a+.7))*(1.-exp(-h));
    float loop = b + .073*sin(b*6.+1.2) + .043*cos(11.*b);
    float polar = abs(sin(a));
    float lobe = pow(.5+.5*cos(6.*loop+1.6),3.);
    float brushes = .5+.5*cos(41.*b+3.*cos(17.*b));
    float fine = .5+.5*cos(137.*b+7.*sin(31.*b));
    float rays = .75 + .39*lobe + .20*cos(3.*b+.8)
      + (.23*brushes-.115)*(1.-smoothstep(.05,.19,pixel/r))
      + (.16*fine-.08)*(1.-smoothstep(.015,.05,pixel/r));
    float fan = exp(-h*(.86+.92*polar-.28*lobe)) * rays;
    vec3 outer = vec3(.54,.65,.87)*.57*fan + vec3(.30,.39,.57)*.37*exp(-.51*h);
    vec3 inner = vec3(.92,.97,1.)*(.52+.22*rays)*exp(-4.3*h);
    // Short, sparsely spaced prominences just outside the white limb.
    float knots = pow(max(0.,cos(7.*a+.8*sin(9.*a))),22.)*(.64+.36*cos(3.*a));
    float rose = knots*exp(-h*8.)*(1.-smoothstep(.04,.2,pixel));
    return mix(inner+outer,vec3(1.7,.14,.26),rose)*(1.-smoothstep(4.,7.,r));
  }

  vec3 occultation(vec3 air, vec3 glare, vec3 disc, vec3 d, float sd, float md, float aa, float visible) {
    float sun = 1.-smoothstep(radius.x-aa,radius.x+aa,sd);
    float moon = 1.-smoothstep(radius.y-aa,radius.y+aa,md);
    // Subtract coverage before compositing. Multiplying two filtered
    // masks leaves a false ring of sunlight even in full totality.
    float sliver = max(0.,sun-moon);
    vec3 glow = glare*(1.-transit.y)*(1.-.48*transit.y);
    if (sd < 8.*radius.x)
      glow += disc*.35*(1.-transit.y)*exp(-max(sd/radius.x-1.,0.)*1.25)*visible;
    // Keep the unocculted photosphere distinct from its surrounding
    // glare, even at early contact with much of the Sun still visible.
    vec3 room = max(vec3(.09),vec3(.96)-air);
    glow = mix(glow,glow*room/(glow+room),smoothstep(.0,.08,transit.y));
    vec3 colour = air + glow;
    colour = mix(colour,air*mix(.96-.25*transit.y,.025,transit.z),moon*visible);
    // A very fine crescent still saturates the eye when the width of
    // the bright photosphere is much smaller than a screen pixel.
    colour = mix(colour,disc,visible*min(1.,sliver*(2.5+4.*transit.z)));
    if (glint.w > 0. && sd < 8.*radius.x) {
      float s = distance(d,glint.xyz)/radius.x;
      float spread = max(.085,aa/radius.x);
      float bead = exp(-s*s/(spread*spread));
      float arc = exp(-abs(sd/radius.x-1.)*19.-s*s*3.);
      colour += vec3(1.,.94,.83)*glint.w*visible*
        (1.45*bead+.52*arc+.60*exp(-s*3.4)+.14*exp(-s));
    }
    if (transit.w > 0. && sd < 7.*radius.x)
      colour += corona(d,sd,aa)*(1.-moon)*visible*transit.w;
    return colour;
  }

  vec3 lunarTint(vec2 xy) {
    float distanceToAxis = length(xy-earthShadow.xy);
    float direct = smoothstep(earthShadow.z,earthShadow.w,distanceToAxis);
    // Sunlight refracted through the atmosphere reaches the umbra.
    // The edge is amber, the deeper regions much dimmer and redder.
    float rim = smoothstep(earthShadow.z-1.6,earthShadow.z+.04,distanceToAxis);
    vec3 copper = mix(vec3(.30,.078,.025),vec3(.62,.235,.085),rim);
    // Display-space response. Even a small fraction of direct light
    // overwhelms the red rim once the surface leaves the umbra.
    return mix(copper,vec3(1.),pow(direct,.31));
  }
`

export function updateEclipse(uniforms, sun, moon) {
  const { earthShadow, solarPole, transit, toMoon, toSun, glint } = uniforms
  if (moon.shadow) {
    const { x, y, umbra, penumbra } = moon.shadow
    earthShadow.value.set(x, y, umbra, penumbra)
  } else earthShadow.value.set(0, 0, 0, 0)
  const blocked = solarShadow(sun)
  if (!blocked) {
    transit.value.set(0, 0, 0, 0)
    glint.value.w = 0
    return
  }
  const { separation } = sun.eclipse
  const approach = M.smoothstep(blocked, 0, 0.003)
  // Use one refraction displacement across the two nearby discs. Preserve
  // the position angle but keep the same separation as the contact solver.
  const a = toSun.value
  const b = toMoon.value
  const angle = M.lerp(a.angleTo(b), M.degToRad(separation), approach)
  b.addScaledVector(a, -a.dot(b)).setLength(Math.sin(angle)).addScaledVector(a, Math.cos(angle))
  solarPole.value.fromArray(sun.north)
  const width = (separation + sun.angularRadius - moon.angularRadius) / sun.angularRadius
  const dark = M.smoothstep(blocked, 0.994, 1)
  const corona = M.smoothstep(-width, 0, 0.00085)
  transit.value.set(approach, 1 - Math.sqrt(1 - blocked), dark, corona)
  // The final point of direct sunlight lies on the solar limb opposite
  // the Moon. The glint moves as the chord rotates, and fades at contact.
  const flash = M.smoothstep(width, -0.00062, 0.00028) * (1 - M.smoothstep(width, 0.002, 0.085))
  if (flash > 0 && moon.angularRadius > sun.angularRadius && separation > 0) {
    const r = M.degToRad(sun.angularRadius)
    const offset = Math.sin(r) / Math.sin(angle)
    const centre = Math.cos(r) + offset * Math.cos(angle)
    glint.value.set(
      a.x * centre - b.x * offset,
      a.y * centre - b.y * offset,
      a.z * centre - b.z * offset,
      flash,
    )
  } else glint.value.w = 0
}
