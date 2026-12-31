import { Color, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three'
import { sunlit } from './highlands.js'
import { offices } from './office-atlas.js'

const sheet = new PlaneGeometry(1, 1)
const up = new Vector3(0, 1, 0)

// The window and the enclosed room share a coordinate system in metres.
// Keep the camera ray in that frame even when the ship rolls or yaws.
const room = /* glsl */ `
  varying vec2 paneUV, baySize;
  varying vec3 paneRay, bay;
`
const boxView = /* glsl */ `
  uniform float sunFill;
  vec4 sampleRoom(vec2 p,float column,float rear,float lod){
    vec2 inset=vec2(1./512.,1./384.)*exp2(lod);
    vec2 cell=clamp(p,inset,1.-inset);
    return textureLod(map,(vec2(column,rear)+cell)/vec2(3.,2.),lod);
  }
  vec3 roomLight(vec2 uv,vec2 span,vec3 ray,float distanceM){
    // A repeat may span several panes. The two sides of a mullion see
    // the same room. Each shop keeps its opening hours at every distance.
    float unit=floor(uv.x*bay.z);
    float choice=fract(.627*unit+bay.y);
    // One light, two foreground desks, stock bays, fluted glass and files.
    float style=floor(bay.x+.01);
    float room=style>=4.?1.:style;
    float depot=step(1.9,room);
    float activeLamp=mix(.026,1.,smoothstep(.17,.61,choice));
    float evening=1.-smoothstep(.04,.65,sunFill);
    float fade=smoothstep(95.,460.,distanceM);
    vec3 wick=vec3(1.,.585,.226);
    vec3 farColour=wick*(.09+.62*activeLamp)*evening+vec3(.04,.095,.113)*sunFill;
    vec2 start=vec2(uv.x*bay.z-unit,uv.y);
    vec2 roomM=vec2(span.x/bay.z, max(span.y,3.2));
    vec2 field=vec2(start.x,.5+(uv.y-.5)*span.y/roomM.y);
    vec2 stepUV=ray.xy/max(-ray.z,.005)/roomM;
    vec2 screen=vec2(uv.x*bay.z,uv.y);
    vec2 footprint=fwidth(screen);
    vec2 drift=fwidth(stepUV);
    if(fade>=1.)return farColour;
    if(style==3.){
      // Narrow transoms and doors have translucent reeded glass.
      float rib=sin(345.*start.x)*(1.-smoothstep(.003,.018,footprint.x));
      vec3 opal=mix(vec3(.076,.109,.123),wick*.61,activeLamp*evening);
      opal*=.75+.29*start.y+.12*rib;
      return mix(opal,farColour,fade);
    }
    // Intersect a box with a recessed rear wall. Side returns and the
    // soffit hide the artwork entirely at a sufficiently oblique angle.
    float depth=3.45+depot*1.12;
    vec2 toSide=mix(field,1.-field,step(vec2(0.),stepUV))/max(abs(stepUV),vec2(.0001));
    float distanceIn=min(min(toSide.x,toSide.y),depth);
    vec2 wall=field+distanceIn*stepUV;
    float lod=clamp(log2(410.*length(footprint+drift*distanceIn)),0.,4.);
    float k=distanceIn/depth;
    vec3 paint;
    if(k>.999){
      paint=sampleRoom(wall,room,1.,lod).rgb;
    }else if(toSide.x<toSide.y) {
      // Picture rail, wood dado and corner shade on both returns.
      vec3 oak=vec3(.235,.108,.056)*(.74+.26*smoothstep(.02,.07,fract(k*6.)));
      paint=mix(oak,vec3(.76,.533,.288),smoothstep(.30,.32,wall.y));
      paint*=.86-.48*smoothstep(.87,.902,wall.y)+.4*smoothstep(.905,.925,wall.y);
      paint*=.5+.23*sin(3.14*k);
    }else{
      paint=stepUV.y>0.?vec3(.46,.355,.242):vec3(.158,.081,.042);
      paint*=.67+.26*sin(3.14*k);
    }
    paint*=1.-.21*smoothstep(.39,.5,max(abs(wall.x-.5),abs(wall.y-.5)))*k;
    float curtain=.98+.32*depot;
    if(distanceIn>curtain && style<3.){
      vec4 front=sampleRoom(field+curtain*stepUV,room,0.,lod);
      paint=mix(paint,front.rgb,front.a);
    }
    vec3 lamplight=mix(vec3(.045,.056,.075),vec3(1.28,1.08,.81),activeLamp);
    vec3 lit=paint*mix(vec3(.129,.19,.228)+activeLamp*vec3(.17,.131,.054),lamplight,evening);
    // Fitted ivory blinds have different drop heights and pull cords.
    float open=mix(.42,.9,choice);
    float thin=1.-smoothstep(.009,.036,footprint.y);
    float slats=fract(start.y*39.);
    float shadow=mix(.65,smoothstep(.15,.43,slats),thin);
    if(start.y>open && depot<.5){
      vec3 ivory=vec3(.66,.5,.31)*(.43+.32*evening*activeLamp+.32*sunFill);
      lit=mix(lit,ivory*(.62+.49*shadow),.42+.44*shadow);
    }
    float string=1.-smoothstep(.0012,.003+footprint.x,abs(start.x-.916));
    lit*=1.-.54*string*step(open-.24,start.y)*thin*(1.-depot);
    vec2 d=min(start,1.-start);
    lit*=.48+.52*smoothstep(0.,.059,min(d.x,d.y));
    return mix(lit,farColour,fade);
  }
  // The sky environment omits the airship. Trace its silver silhouette
  // directly in the ship frame. No second camera or reflection pass.
  vec3 reflectedShip(vec3 v,vec3 n,vec3 reflection) {
    vec3 scale=vec3(125.,21.,21.);
    vec3 p=(cameraPosition-transpose(mat3(viewMatrix))*v)/scale;
    vec3 d=normalize(inverseTransformDirection(reflect(-normalize(v),n),viewMatrix)/scale);
    float hit=max(0.,-dot(p,d));
    vec3 nearest=p+d*hit;
    float gap=dot(nearest,nearest);
    vec3 point=nearest-d*sqrt(max(0.,1.-gap));
    float face=dot(normalize(point/scale),vec3(.0,.92,.0))+.5;
    float cover=1.-smoothstep(.84,1.14,gap);
    float stripe=smoothstep(.02,.07,abs(point.y+.048));
    vec3 linen=vec3(.48,.496,.51)*(.23+.65*max(face,0.))*(.35+.65*stripe);
    return mix(reflection,linen*(.19*sunFill+.006),cover);

  }
`

// Shared by the three stations. One opaque, instanced batch avoids glass
// sorting and keeps distant glow stable as the captain uses binoculars.
export function stationGlass({ diffuse }) {
  const mat = new MeshStandardMaterial({ color: 0x27404c, metalness: 0.1, roughness: 0.155 })
  mat.map = offices()
  mat.onBeforeCompile = (shader) => {
    sunlit(shader)
    shader.uniforms.sunFill = diffuse
    shader.vertexShader =
      room +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      mat4 frame=modelViewMatrix*instanceMatrix;
      vec3 eye=(frame*vec4(transformed,1.)).xyz;
      baySize=vec2(length(frame[0].xyz),length(frame[1].xyz));
      paneRay=vec3(dot(eye,frame[0].xyz)/baySize.x,dot(eye,frame[1].xyz)/baySize.y,dot(eye,normalize(frame[2].xyz)));
      paneUV=position.xy+vec2(.5);
      bay=instanceColor;
      #include <project_vertex>
    `,
      )
    shader.fragmentShader =
      room +
      shader.fragmentShader
        .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + boxView)
        .replace('#include <map_fragment>', '')
        .replace('#include <color_fragment>', '')
        .replace(
          '#include <opaque_fragment>',
          `
        float distanceM=length(vViewPosition);
        vec3 interior=roomLight(paneUV,baySize,paneRay,distanceM);
        float fresnel=pow(1.-clamp(-paneRay.z/distanceM,0.,1.),3.);
        vec3 reflected=reflectedLight.indirectSpecular+reflectedLight.directSpecular;
        float detail=1.-smoothstep(135.,360.,distanceM);
        vec3 gloss=reflected*(1.85-.92*fresnel);
        if(detail>.0)gloss=mix(gloss,reflectedShip(vViewPosition,normal,gloss),detail);
        outgoingLight=interior*(.91-.8*fresnel)+.28*outgoingLight+gloss;
        #include <opaque_fragment>
      `,
        )
  }
  mat.customProgramCacheKey = () => 'Station glass'
  return (place) =>
    (x, y, z, w, h, yaw, room, light, units = 1) => {
      const turn = new Quaternion().setFromAxisAngle(up, yaw)
      place(sheet, x, y, z, w, h, 1, new Color(room, light, units), turn, mat)
    }
}
