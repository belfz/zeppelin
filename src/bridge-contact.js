import { TextureLoader } from 'three'
import mask from '../assets/bridge-contact.png?inline'

// Linear visibility data in ship space. Store occlusion so the empty
// texture at startup is neutral. Vite also inlines it in Aurelia.html.
export function bridgeShade() {
  const texture = new TextureLoader().load(mask)
  texture.name = 'Control car • deck shadows'
  return texture
}

export const bridgeContact = /* glsl */ `
  uniform sampler2D bridgeShade;
  // Ambient, ceiling and hooded instrument light respectively.
  vec3 bridgeContactAt(vec3 p, vec3 n) {
    // Blender XY becomes X,-Z. The actual plank surface is 2.4 mm
    // above the sole. Include the shallow rubber mats and brass strips.
    vec2 offset = vec2(p.x+81.,-p.z) / vec2(10.24,3.2);
    vec2 dx = dFdx(offset), dy = dFdy(offset);
    float floorMask = (1.-smoothstep(.017,.036,abs(p.y+20.64))) * smoothstep(.5,.9,n.y);
    if (floorMask == 0. || max(abs(offset.x),abs(offset.y)) >= .5) return vec3(1.);
    return 1. - textureGrad(bridgeShade, offset+.5, dx, dy).rgb * floorMask;
  }
`
