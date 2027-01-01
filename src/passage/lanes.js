import * as T from 'three'
import { mapDisplay } from '../exposure.js'
import { localGround } from './local-window.js'
import { bridgeBank } from './corridors.js'
import { customsPrint } from './depot.js'
import { railway, towpath } from './relief.js'

// A small, ground-following print per settlement. Bend the lanes and
// their houses together. Fade gardens into the fields at each edge.
// One instanced draw per nearby sector, no large new terrain textures.
export function lanes(uniforms, geometry, cell, plots) {
  const town = new T.ShaderMaterial({
    uniforms: { ...uniforms, cell: { value: cell } },
    transparent: true,
    side: T.BackSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    depthWrite: false,
    vertexShader: `
      ${localGround}
      uniform vec4 atlas;
      uniform sampler2D relief;
      uniform float cell;
      varying vec2 uv0, place;
      varying float range, fringe, wet;
      void main(){
        float n = length(instanceMatrix[1].xyz);
        vec2 scale = vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
        uv0 = position.xy * scale;
        vec2 bend = uv0;
        bend.y += sin(bend.x*.024)*6.5;
        bend.x += sin(bend.y*.019)*9.;
        vec3 p = (instanceMatrix * vec4(-bend.x/scale.x,0.,-bend.y/scale.y,1.)).xyz;
        place = vec2(cell,0.) - p.xz;
        vec2 post = texture2D(relief,(place-atlas.xy)*atlas.zw).rg;
        p.y = post.r+groundLift(place)+.34;
        wet = smoothstep(25.,92.,post.g) * (1.-smoothstep(1850.,1980.,p.y));
        vec4 mv = modelViewMatrix * vec4(p,1.);
        range = length(mv.xyz);
        fringe = n;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D grain, relief;
      uniform vec4 atlas, bridge, span, fieldSite;
      uniform vec2 landmarks;
      ${bridgeBank}
      ${customsPrint}
      uniform float diffuse, day, solar, lunar;
      uniform vec3 lamp;
      varying vec2 uv0, place;
      varying float range, fringe, wet;
      void main(){
        vec2 pitch = vec2(36.,31.);
        vec2 q = (uv0-vec2(3.5,3.))/pitch;
        vec2 edge = abs(q);
        vec4 turf = texture2D(grain,place/(512.*8.));
        vec2 h = abs(fract(q)-.5)*pitch;
        vec2 mainLane = abs(q-vec2(.5,-.5))*pitch;
        float reach = max(edge.x,edge.y)-fringe;
        float edgeFade=1.-smoothstep(.2,1.4,reach+dot(edge,edge)*.004+turf.g*.5);
        // Small squares around the belfry and occasional kitchen gardens.
        float square = 1.-smoothstep(15.,26.,length(uv0-vec2(0.,-6.)));
        float along = min(mainLane.x,mainLane.y);
        float lane = min(along-1.6,min(h.y,h.x+1.));
        float halfPixel = clamp(length(fwidth(uv0))*.4,.47,3.);
        float dirt = max(square,1.-smoothstep(1.-halfPixel,2.4+halfPixel,lane));
        float verge = 1.-smoothstep(2.35,4.+halfPixel,lane);
        float onward = (1.-smoothstep(.2,4.7,reach))*(1.-smoothstep(1.7,4.2,along));
        float fade = max(onward,edgeFade) * wet * (1.-smoothstep(1650.,4800.,range));
        // The print sits just above the triangles. Keep its overlapping
        // gardens off the permanent way and the worn river-side verge.
        float bank=texture2D(relief,(place-atlas.xy)*atlas.zw).g;
        float track=abs(bank-${railway}.-bendBelowBridge(place).x);
        fade*=smoothstep(3.9,6.6,min(track,abs(bank-${towpath}.)));
        vec2 delta=fieldSite.xy-place;
        if(max(abs(delta.x),abs(delta.y))<510.){
          vec2 gate=gateRoad(vec2(dot(delta,fieldSite.zw),dot(delta,vec2(-fieldSite.w,fieldSite.z))));
          fade*=1.-(1.-smoothstep(3.,6.,abs(gate.x)))*gate.y;
        }
        // Parallel beds, orchards and grass behind the low stone verges.
        vec2 centre = (fract(q+.5)-.5)*pitch;
        vec4 garden = texture2D(grain,(floor(q+.5)+vec2(82.5,91.5))/512.);
        vec3 colour = mix(vec3(.24,.325,.154),vec3(.49,.54,.27),turf.r);
        float loam = smoothstep(.54,.91,garden.r)*(.41+.46*turf.a);
        float rows = mix(centre.x,centre.y,step(.49,garden.b));
        loam *= .72 + .28*sin(rows*2.7)*(1.-smoothstep(.45,1.48,halfPixel));
        colour = mix(colour,vec3(.64,.462,.28),loam);
        colour *= (1.-.29*verge)*(.83+.29*garden.g);
        colour = mix(colour,vec3(.57,.518,.407)*(.8+.34*turf.b),dirt);
        colour *= vec3(.068,.086,.12)+diffuse*vec3(.43,.48,.56)+lunar*.23
          + max(0.,lamp.y)*solar*mix(vec3(1.,.51,.24),vec3(.96,.93,.84),day);
        float alpha = fade * (.43+.43*dirt+.09*verge);
        gl_FragColor=sRGBTransferEOTF(vec4(colour,alpha));
        ${mapDisplay}
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new T.InstancedMesh(geometry, town, plots.length)
  plots.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
  mesh.computeBoundingSphere()
  // The actual elevation was sampled on the GPU at each corner.
  mesh.boundingSphere.radius += 400
  mesh.renderOrder = -6
  return mesh
}
