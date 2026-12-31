import * as T from 'three'
import { runningGear } from './running-gear.js'
import { railwayAir } from './highlands.js'

// The glass stays opaque. Trace the cab in its own metres so its bench,
// dash, steering rim and far windows track a walking viewer. No second
// scene or sorting of transparent panes is needed.
const glazing = /* glsl */ `
  float rectangle(vec2 p,vec2 halfSize) {
    vec2 d=abs(p)-halfSize;
    return 1.-smoothstep(-.012,.012,max(d.x,d.y));
  }
  vec3 cab(vec3 p, vec3 r) {
    vec3 walls=mix(vec3(.038,1.361,-1.03),vec3(1.663,2.47,1.03),step(vec3(.0),r));
    vec3 t=(walls-p) / (sign(r)*max(vec3(.0001),abs(r))+vec3(1e-6));
    float stop=min(min(t.x,t.y),t.z);
    vec3 exitPoint=p+stop*r;
    vec3 leather=vec3(.083,.039,.023);
    vec3 inside=vec3(.053,.056,.046);
    float pane=.0;
    if(t.z<=stop){
      pane=rectangle(exitPoint.xy-vec2(.819,2.108),vec2(.652,.249));
      pane*=smoothstep(.021,.036,abs(exitPoint.x-1.11));
    }else if (t.x<=stop) {
      pane=rectangle(exitPoint.zy-vec2(0.,2.11),r.x<0.?vec2(.472,.146):vec2(.857,.248));
      if(r.x>.0)pane*=smoothstep(.044,.067,abs(exitPoint.z));
    }
    inside=mix(inside,vec3(.266,.352,.403),pane);
    // Seats and their stitched top edge, reflected from the back wall.
    float seat=(.347-p.x)/(abs(r.x)>.001?r.x:.001);
    if(seat>.0 && seat<stop){
      vec2 q=(p+seat*r).zy;
      float head=2.081-.16*pow(min(1.,abs(q.x)),6.);
      if(q.y<head && abs(q.x)<.923)
        inside=leather*(.62+.14*smoothstep(.43,.5,abs(fract(q.x*6.)-.5))+.367*smoothstep(head-.126,head,q.y));
    }
    // A tilted steering wheel on the left side, with three spokes.
    vec3 pivot=vec3(1.139,1.919,-.448);
    vec3 n=vec3(.8,-.6,0.);
    float plane=dot(n,pivot-p);
    float hit=plane/(dot(n,r)+.00001);
    if(hit>.0 && hit<stop){
      vec3 local=p+hit*r-pivot;
      vec2 q=vec2(local.z,dot(local,vec3(.6,.8,0.)));
      float d=length(q);
      float rim=1.-smoothstep(.014,.028,abs(d-.261));
      float spoke=q.y>.0 ? abs(abs(q.x)*.5-abs(q.y)*.866) : abs(q.x);
      float metal=(1.-smoothstep(.009,.015,spoke))*step(d,.25);
      inside=mix(inside,vec3(.19,.168,.132),max(metal,1.-smoothstep(.047,.054,d)));
      inside=mix(inside,vec3(.013,.015,.013),rim);
    }
    return inside;
  }
`

// Any point along the route sees at most one train and one sailing.
// All the moving and stationary parts share the same program and probe.
function enamel(shared, drive) {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.7 })
  mat.name = 'Carriage works'
  mat.customProgramCacheKey = () => 'Rolling stock'
  mat.onBeforeCompile = (shader) => {
    const uniforms = shader.uniforms
    uniforms.advance = drive.advance
    uniforms.paddle = drive.paddle
    uniforms.tunnel = drive.tunnel
    uniforms.landmarks = shared.landmarks
    uniforms.soot = shared.grain
    railwayAir(shader, shared)
    uniforms.day = shared.day
    uniforms.here = shared.here
    const common = /* glsl */ `
      varying vec3 vBody,vThrough;
      varying vec2 vWeather;
      varying float vAlcove;
      varying vec3 vFinish;
    `
    shader.vertexShader =
      common +
      runningGear +
      'uniform vec2 tunnel, landmarks;\n' +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          /* glsl */ `
        #include <beginnormal_vertex>
        vec3 link=position;
        bool parked=instanceColor.b>1.5;
        if(!parked)moveLinkage(link,objectNormal);
      `,
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
        vec3 transformed=link;
        // The tint stream is a per-instance body ID, livery mix and
        // two bits for small fittings and stationary yard stock.
        vColor=color;
        vBody=position;
        float along=instanceMatrix[3].x+link.x;
        float open=min(along-tunnel.x,tunnel.y-along);
        vAlcove=!parked && instanceColor.r<=2.?smoothstep(-6.,2.,open):1.;
        vec3 mv=(modelViewMatrix*instanceMatrix*vec4(link,1.)).xyz;
        vThrough=mv * mat3(modelViewMatrix) * mat3(instanceMatrix);
        float range=length(mv);
        float scaled=range/max(.001,projectionMatrix[1][1]);
        float fitting=mod(instanceColor.b,2.);
        float coverage=parked ? 1. : instanceColor.r==3.?landmarks.y:landmarks.x;
        float visible=coverage*(1.-fitting*smoothstep(104.,319.,scaled));
        vFinish=vec3(_finish,instanceColor.r,instanceColor.g);
        vWeather=vec2(visible,(modelMatrix*instanceMatrix*vec4(link,1.)).y);
      `,
        )
    shader.fragmentShader =
      common +
      /* glsl */ `
      uniform sampler2D soot;
      uniform float day;
      uniform vec3 here;
      ${glazing}
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
        #include <color_fragment>
        // Stable ordered coverage between the axle bearings and their
        // small pins. Keep glass and the hull fully opaque at distance.
        if(vWeather.x<.999 && vWeather.x <=
          fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;
        int finish=int(vFinish.x+.5), vehicle=int(vFinish.y+.5);
        float tint=vFinish.z;
        vec2 st=vec2(vBody.x+.746*vBody.z,vBody.y+vBody.z*.515);
        vec3 streak=texture2D(soot,st*vec2(.016,.0017)).rgb;
        float dust=texture2D(soot,st*.079).r;
        vec3 c=diffuseColor.rgb;
        float high=smoothstep(.35,2.4,vBody.y);
        float clean=mix(.53,1.,high);
        // Faint silty streaks collect under the gunwales. The train
        // roofs catch most of the soot on the line under the stack.
        if(vehicle==3)clean=mix(.26,1.,smoothstep(.0,.54,vBody.y+.16*(streak.r-.5)));
        if(vehicle==1 || vehicle==0){
          float chimney=1.-smoothstep(.2,2.,abs(vBody.z)+.68*(streak.b-.5));
          clean*=1.-.49*chimney*smoothstep(4.6,5.63,vBody.y);
        }
        if(vehicle==2 || vehicle==6) {
          if(c.r>.19 && c.g<.041)c=mix(c,vec3(.019,.085,.079),tint);
        }
        // Keep the red coaches on the masonry line and pine green on
        // the steel line. Retain the lighter paint inside each panel.
        if(((vehicle==1 && finish==1) || (vehicle==5 && (finish==1 || finish==2))) && c.g>1.3*c.r && c.b<.172)
          c=mix(c,vec3(.292,.039,.025)*(.13+9.87*c.g),tint);
        if(vehicle==4)c*=vec3(1.+.11*tint,.91+.19*tint,.85+.3*tint);
        c*=.922+.128*streak.g+.066*(dust-.5);
        if(finish==2){
          float timber=texture2D(soot,st*vec2(.006,.14)).a;
          c*=.63+.48*timber+.27*streak.b;
        }
        if(finish==6)c*=.68+.46*streak.b+.17*dust;
        // Contact exposure was baked from both layers while still
        // assembled, in Blender. It travels with the metal and timber.
        diffuseColor.rgb=c*clean*vColor.a;
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          /* glsl */ `
        #include <roughnessmap_fragment>
        if(finish==0)roughnessFactor=.48+.267*streak.g;
        if(finish==1)roughnessFactor=.27+.24*streak.b;
        if(finish==3)roughnessFactor=.125+.092*streak.r;
        if(finish==4)roughnessFactor=.128;
        if(finish==6)roughnessFactor=.932;
      `,
        )
        .replace(
          '#include <metalnessmap_fragment>',
          /* glsl */ `
        #include <metalnessmap_fragment>
        if(finish==0)metalnessFactor=.39;
        if(finish==3)metalnessFactor=.84;
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          /* glsl */ `
        vec3 eye=normalize(vViewPosition);
        vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        float skyward=smoothstep(-.032,.137,ray.y);
        if(finish==3)outgoingLight+=reflectedLight.indirectSpecular*mix(-.58,.732,skyward);
        if(finish==4){
          // Register the pool of light with the actual mullions so one
          // dark compartment doesn't end in the middle of a window.
          float pane=(vBody.x+8.1)/1.62;
          if(vehicle==3){
            pane=vBody.y<3.? (vBody.x+29.0485)/1.737 :
              vBody.y<7.? (vBody.x+27.)*.5 :
              vBody.y<10.5? (vBody.x+15.99)*.5 : (vBody.x-10.)/1.2;
          }
          if(vehicle==0) pane=(vBody.x+13.394)/1.902;
          float lit=step(.24,fract((floor(pane)+tint*.38)*.732));
          float inset=smoothstep(.0,.23,min(fract(pane),1.-fract(pane)));
          float curtains=(.57+.27*streak.b)*mix(.65,1.,inset);
          vec3 through=vThrough/max(.0001,length(vThrough));
          float grazing=pow(1.-clamp(abs(dot(eye,normal)),0.,1.),4.);
          vec3 gloss=vec3(.132,.31,.428)*skyward*diffuseSky;
          if(vehicle==5){
            vec3 inside=cab(vBody,through)*(.061+.91*diffuseSky);
            vec3 image=outgoingLight+gloss*.43;
            outgoingLight=mix(inside,image,.285+.525*grazing);
          }else{
            float sill=vehicle==1 ? 3.64 : (vBody.y<7.?5.19:vBody.y<10.5?8.93:12.22);
            vec2 behind=vBody.xy-vec2(0.,sill)+through.xy*(.78/max(.12,abs(through.z)));
            float side=abs(vBody.z);
            float pitch=vehicle==1?1.62:2.;
            float along=fract(pane+(behind.x-vBody.x)/pitch);
            float lined=rectangle(vec2(along-.5,behind.y), vec2(.37,.445));
            float valance=1.-smoothstep(.15,.43,abs(behind.y-.39));
            if(vehicle<4 && vehicle!=2){
              float rooms=(vehicle==1 || (vehicle==3 && vBody.y>3.)) ? 1.:0.;
              float recess=rooms*step(1.71,side);
              vec3 interior=vec3(.063,.042,.022)*(.21+.79*diffuseSky);
              interior+=vec3(.075,.128,.139)*lined*diffuseSky;
              outgoingLight=mix(outgoingLight,interior,.5*recess*inset);
              float brightness=.17+.68*lit;
              brightness*=1.+recess*(.127*lined+.252*valance-.17);
              outgoingLight+=vec3(1.,.52,.184)*(1.-day)*brightness*curtains;
            }
            outgoingLight+=gloss*(.343+.289*grazing);
          }
        }
        // Keep parked headlights dark. Running vessels and the train
        // carry actual lamps under their protective glass.
        if(finish==5 && vehicle!=5) outgoingLight+=vColor.rgb*(.43+.984*(1.-day));
        outgoingLight*=mix(.065,1.,vAlcove);
        outgoingLight=railwayLight(outgoingLight,here.y+vWeather.y);
        #include <opaque_fragment>
      `,
        )
  }
  return mat
}

const prototypes = ['Locomotive', 'Coach', 'Van', 'Packet', 'Trolley', 'Lorry', 'Tanker']

// Reuse Blender meshes, including identical coach fittings, across all
// districts. Only local geometry is needed from the editable line-up.
export function rollingStock(model, shared) {
  const rig = {
    advance: { value: 0 },
    paddle: { value: 0 },
    tunnel: { value: new T.Vector2(-1e6, 1e6) },
  }
  const paint = enamel(shared, rig)
  const temp = new T.Object3D()
  const tone = new T.Color()
  const centre = new T.Vector3(),
    eye = new T.Vector3()

  function place(parent, name, sites, parked = false) {
    const type = prototypes.indexOf(name)
    for (const close of [false, true]) {
      const key = name + (close ? 'Fittings' : '')
      const mesh = new T.InstancedMesh(model.getObjectByName(key).geometry, paint, sites.length)
      mesh.name = key
      mesh.userData.fitting = close
      for (let j = 0; j < sites.length; j++) {
        const [x, y, z, rotation = 0, tint = 0, scale = 1] = sites[j]
        temp.position.set(x, y, z)
        temp.rotation.y = rotation
        if (Array.isArray(scale)) temp.scale.fromArray(scale)
        else temp.scale.setScalar(scale)
        temp.updateMatrix()
        mesh.setMatrixAt(j, temp.matrix)
        mesh.setColorAt(j, tone.setRGB(type, tint, Number(close) + (parked ? 2 : 0)))
      }
      mesh.computeBoundingSphere()
      mesh.boundingSphere.radius += 0.95
      parent.add(mesh)
      if (close)
        mesh.onBeforeRender = (_renderer, _scene, camera) => {
          // Use the active camera, including the first 7x frame. A zero
          // count skips the draw once every pin is below the fade limit.
          const sphere = mesh.boundingSphere
          centre.copy(sphere.center).applyMatrix4(mesh.matrixWorld)
          const limit = 319 * camera.projectionMatrix.elements[5]
          eye.setFromMatrixPosition(camera.matrixWorld)
          mesh.count = centre.distanceTo(eye) < limit + sphere.radius ? sites.length : 0
        }
    }
  }

  return { place, rig, park: (parent, name, sites) => place(parent, name, sites, true) }
}
