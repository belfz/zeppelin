import { BoxGeometry, InstancedBufferAttribute, MeshStandardMaterial } from 'three'
import { sunlit } from './highlands.js'

// One batch across the whole field. A per-instance style keeps the
// fabric of the buildings separate from vehicles, trains and the mast.
const course = /* glsl */ `
  varying vec3 localFace;
  varying vec2 extent;
  varying float coat, railDust;
`
const surface = /* glsl */ `
  uniform sampler2D flecks;
  float edge(float x,float low,float high){return 1.-smoothstep(low,high,x);}
  // Mortar, standing seams and chips dissolve into the plate colour once
  // a pixel spans more than a course. All measurements are in metres.
  float rule(float x,float halfWidth,float px) {
    return (smoothstep(-px,px,x+halfWidth)-smoothstep(-px,px,x-halfWidth));
  }
  vec3 patina(vec3 paint){
    vec2 p=localFace.xy;
    float px=max(.003,length(fwidth(p))*.48);
    vec2 q=vec2(p.x+localFace.z,p.y);
    vec4 dust=texture2D(flecks,q*vec2(.0023,.0011));
    vec4 chip=texture2D(flecks,q/15.3);
    vec4 streak=texture2D(flecks,q*vec2(.044,.002));
    float high=extent.y-p.y;
    float near=1.-smoothstep(.067,.41,px);
    float gutter=abs(abs(p.x)-extent.x*.5+1.12);
    float drip=edge(gutter,.014,.48+.41*dust.r)*(streak.r*.52+.48);
    float soot=(chip.b-.5)*.18+(dust.b-.5)*.19;
    soot-=railDust*(.087+.16*streak.r+.22*edge(high,0.,1.6));
    float leach=.28*drip*(.32+.68*edge(high,1.,6.))+.18*edge(p.y,.1,.76+chip.r);
    paint*=1.+soot-.16*edge(high,.015,.42)-leach;
    if(coat<1.5){
      // Hammer-dressed foundations and warm lime render.
      float base=coat<.5?1.:edge(p.y,1.08,1.105);
      vec2 block=vec2(.87,.346);
      vec2 unit=p/block;
      unit.x+=mod(floor(unit.y),2.)*.5;
      vec2 joint=abs(fract(unit+.5)-.5)*block;
      float gap=min(joint.x,joint.y);
      vec4 batch=textureLod(flecks,(floor(unit)+vec2(.5,13.5))/512.,0.);
      float slab=.72+.34*batch.r+.16*chip.g-.08;
      float bevel=rule(gap,.022,px);
      float lime=rule(gap,.010,px);
      vec3 stone=paint*(slab-.31*bevel+.62*lime)*vec3(.69,.66,.61);
      paint=mix(paint,stone,base*near);
      paint*=1.-.33*base*(1.-near);
      paint*=1.-.24*edge(high,.0,.79);
      // Shade cast by the fascia onto the facade below it.
      float brow=extent.y>7.?extent.y*.49:4.92;
      paint*=1.-.37*edge(p.y-brow,0.,.21)*edge(brow-p.y,.3,2.44)*step(4.,extent.y);
    }else if(coat<2.5) {
      // The paint is rubbed back around handles and along the slide rail.
      float side=extent.x*.5-abs(p.x);
      float panel=abs(fract(p.x/.205+.5)-.5)*.205;
      float wear=chip.g*.52+streak.b*.47+.37*edge(side,.035,.23)+.43*edge(p.y,.035,.35);
      paint=mix(paint,vec3(.52,.37,.22),smoothstep(.84,1.12,wear)*.69*near);
      paint*=.86+(.14-.44*rule(panel,.009,px))*near;
      paint*=1.-.57*edge(high,.02,.72)-.14*edge(side,.0,.29);
    }else{
      // Rolled zinc or clay tiles. Smoke lies mostly on the railway side.
      float fold=abs(fract(p.x/.68+.5)-.5)*.68;
      float hem=rule(fold,.024,px)-.57*rule(fold-.038,.022,px);
      if(coat>3.5)hem+=rule(abs(fract(p.y/.34+.5)-.5)*.34,.017,px);
      paint*=1.-.32*hem*near-.28*edge(high,0.,1.4)*dust.g-.23*streak.g;
    }
    return paint;
  }
`
export function masonry(kit, { grain }, side) {
  const shape = new BoxGeometry()
  const styles = []
  const mat = new MeshStandardMaterial({ roughness: 0.84 })
  mat.onBeforeCompile = (shader) => {
    sunlit(shader)
    shader.uniforms.flecks = grain
    shader.uniforms.sidetrack = { value: 71 * side }
    shader.vertexShader =
      course +
      'uniform float sidetrack; attribute float finishType;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        bool top=abs(normal.y)>.6;
        bool end=abs(normal.x)>.6;
        vec3 p=position*size;
        extent=vec2(end?size.z:size.x,top?size.z:size.y);
        localFace=vec3(end?p.z:p.x,(top?p.z:p.y)+extent.y*.5,
                       dot(instanceMatrix[3].xz,vec2(.73,.41)));
        coat=finishType;
        railDust=1.-smoothstep(8.,85.,abs(sidetrack-instanceMatrix[3].z));
        #include <project_vertex>
      `,
      )
    shader.fragmentShader =
      course +
      surface +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n diffuseColor.rgb=patina(diffuseColor.rgb);',
      )
  }
  mat.customProgramCacheKey = () => 'Station masonry'
  function block(style) {
    return (x, y, z, w, h, d, paint, q) => {
      kit.place(shape, x, y, z, w, h, d, paint, q, mat)
      styles.push(style)
    }
  }
  const finish = () => {
    shape.setAttribute('finishType', new InstancedBufferAttribute(new Float32Array(styles), 1))
  }
  return {
    finish,
    stone: block(0),
    render: block(1),
    slide: block(2),
    zinc: block(3),
    tile: block(4),
  }
}
