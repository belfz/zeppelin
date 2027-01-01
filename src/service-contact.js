import { TextureLoader } from 'three'
import mask from '../assets/service-contact.png?inline'

export function serviceShade() {
  const texture = new TextureLoader().load(mask)
  texture.name = 'Service passages • Keel and B Deck'
  return texture
}

export const serviceContact = /* glsl */ `
  uniform sampler2D serviceShade;
  // R = ambient visibility, G = overhead lamps, B = galley work tubes.
  // The atlas holds horizontal and vertical patches at the same scale.
  vec3 serviceContactAt(vec3 p, vec3 n) {
    vec3 s = vec3(p.x+125., -p.z, p.y+16.);
    vec3 dx = dFdx(s), dy = dFdy(s);
    vec2 uv, u = dx.xy, v = dy.xy;
    float side = abs(s.y), h = s.z+2.88;
    float mask = smoothstep(.3,.85,n.y);
    bool forwardRun = s.x >= 48. && s.x < 64.;
    bool keelRun = s.x >= 94. && s.x < 108.;
    if (abs(s.x-48.) < .012 && side < .62 && s.z > -2.51 && s.z < 0.) {
      // Vertical lining behind the fifteen ladder rungs.
      uv = s.yz + vec2(10.,23.75);
      u = dx.yz; v = dy.yz;
      mask = smoothstep(.55,.95,-n.x);
    } else if (forwardRun || keelRun) {
      if ((abs(s.z) < .02 && side <= 2.11) ||
          (s.z >= .65 && s.z <= .81 && side > 2.51 && side < 3.51)) {
        uv = s.xy + (forwardRun ? vec2(-46.5,4.) : vec2(-93.5,12.));
      } else {
        // Manifold backing plates. Keep moving handwheels and doors clear.
        float station = (forwardRun ? 52. : 98.) + (s.y < 0. ? 4. : 0.);
        if (abs(s.x-station) >= 1.18 || s.z <= .78 || s.z >= 2.65 ||
            side <= 2.24 || side >= 2.84) return vec3(1.);
        uv = vec2(19.5+s.x-station,s.z+(forwardRun ? 0. : 8.)+(s.y < 0. ? 4. : 0.));
        u = dx.xz; v = dy.xz;
        mask = smoothstep(.3,.85,sign(s.y)*n.z);
      }
    } else if (s.x > 86.15 && s.x < 93.9 && s.y > -1.6 && s.y < 5.7 && abs(h) < .02) {
      uv = s.xy + vec2(-85.5,18.);
    } else if (s.x > 90.45 && s.x < 91.65 && s.y >= -5.7 && s.y < -1.6 && h > 0. && s.z < -.04) {
      // Test tread height too, so no shadow projects onto a handrail.
      float tread = floor((s.y+5.7)*(16./4.1));
      mask *= 1.-smoothstep(.017,.035,abs(s.z+.18*(tread+.5)));
      uv = s.xy + vec2(-81.25,22.25);
    } else if (h > .712 && h < 1.022 &&
        ((s.x > 86.26 && s.x < 90. && s.y > 1.65 && s.y < 2.54) ||
         (s.x > 87.61 && s.x < 92.04 && s.y > 4.54 && s.y < 5.68))) {
      uv = s.xy + vec2(-74.9,18.);
    } else return vec3(1.);
    if (mask == 0.) return vec3(1.);
    const vec2 scale = vec2(1./21.,1./24.);
    return 1.-mask*textureGrad(serviceShade,uv*scale,u*scale,v*scale).rgb;
  }
`
