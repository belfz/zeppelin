import { TextureLoader } from 'three'
import mask from '../assets/hold-contact.png?inline'

export function holdShade() {
  const texture = new TextureLoader().load(mask)
  texture.name = 'Hold • fixed fittings and inspection desk'
  return texture
}

export const holdContact = /* glsl */ `
  uniform sampler2D holdShade;
  // Inverse of the four horizontal patches in scripts/hold-contact.py.
  // Compute gradients before selecting a patch to keep mip levels local.
  float holdContactAt(vec3 p, vec3 n) {
    vec2 s = vec2(p.x+125., -p.z);
    vec2 dx = dFdx(s), dy = dFdy(s);
    float h = p.y+16.;
    float mask = smoothstep(.35,.8,n.y);
    if (mask == 0.) return 1.;
    vec2 pixel;
    vec3 channel;
    float scale;
    if (abs(h-1.062) < .0035 && abs(s.x-172.) < 1.04 && abs(s.y+1.63) < .32) {
      // Only the writing shelf. The ledger, tools and pipework sit above.
      scale = 300.;
      pixel = vec2(352.,176.) + (s-vec2(172.,-1.63))*scale;
      channel = vec3(0.,0.,1.);
    } else if (h >= -.005 && h <= .016 && s.x >= 108. && s.x <= 174.) {
      if (s.x >= 148. && abs(s.y) <= 2.11) {
        scale = 24.;
        pixel = vec2(352.,72.) + (s-vec2(161.,0.))*scale;
        channel = vec3(0.,1.,0.);
      } else if (s.x <= 148. && abs(s.y) <= 10.01) {
        // Never project fixed contact onto the two movable hatch covers.
        vec2 rim = abs(s-vec2(126.,4.55));
        if ((rim.x < 1. && rim.y < .9) || (abs(s.x-143.) < 4. && abs(s.y) < 4.45)) return 1.;
        if (rim.x < 1.45 && rim.y < 1.3) {
          scale = 72.;
          pixel = vec2(352.,240.) + (s-vec2(126.,4.55))*scale;
          channel = vec3(0.,1.,0.);
        } else {
          scale = 16.;
          pixel = vec2(352.,176.) + (s-vec2(128.,0.))*scale;
          channel = vec3(1.,0.,0.);
        }
      } else return 1.;
    } else return 1.;
    const vec2 texel = vec2(1./704.,1./352.);
    vec3 blocked = textureGrad(holdShade,pixel*texel,dx*scale*texel,dy*scale*texel).rgb;
    return 1.-mask*dot(blocked,channel);
  }
`
