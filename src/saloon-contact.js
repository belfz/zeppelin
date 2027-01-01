import { TextureLoader } from 'three'
import mask from '../assets/saloon-contact.png?inline'

// Store occlusion as linear data. A pending texture (zeroes) is neutral.
export function saloonShade() {
  const texture = new TextureLoader().load(mask)
  texture.name = 'A Deck • saloons, promenades and cabins'
  return texture
}

export const saloonContact = /* glsl */ `
  uniform sampler2D saloonShade;
  // Ship-space floor visibility for indirect light, ceiling globes and
  // local lamps (sconces, writing desk, washstands, pantry), respectively.
  vec3 saloonContactAt(vec3 p, vec3 n) {
    // Blender XY becomes X,-Z. The raised washroom floor is 18 mm high.
    vec2 offset = vec2(p.x+46.,-p.z) / vec2(31.,28.);
    vec2 dx = dFdx(offset), dy = dFdy(offset);
    float floorMask = (1.-smoothstep(.021,.043,abs(p.y+16.))) * smoothstep(.5,.9,n.y);
    if (floorMask == 0. || max(abs(offset.x),abs(offset.y)) >= .5) return vec3(1.);
    return 1. - textureGrad(saloonShade, offset+.5, dx, dy).rgb * floorMask;
  }
`
