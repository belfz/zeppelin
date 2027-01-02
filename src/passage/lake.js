import { footing } from './bridge.js'
import { wakePlan } from './wayside.js'

// Shared by the dry beach and the submerged bed. Each texel records
// reflectance and two slopes. Perturb the second, finer wash independently.
export const lakes = /* glsl */ `
  uniform vec3 moonbeam;
  uniform sampler2D shingle;
  uniform float sailing;
  uniform vec2 keelTurn;
  vec3 stones(vec2 offset, vec4 speck) {
    // At Valdora an absolute coordinate skips the smallest pebbles.
    // Rebase by whole repeats. Every 73 m spans five large patterns.
    // In the rotated wash each 57 m shift spans eight by six repeats.
    vec2 shift = speck.xy-.5;
    vec2 bed = mod(here.xz,73.)+offset;
    vec2 fines = mod(here.xz,57.)+offset;
    vec3 rock = texture2D(shingle, (bed+shift*.9)/14.6).rgb;
    vec3 grit = texture2D(shingle, (mat2(.8,.6,-.6,.8)*fines+shift*.27)/5.7).rgb;
    return mix(rock,grit,.28 + .36*speck.g);
  }
  vec3 riverBed(vec3 pebbles, vec4 speck, vec4 tuft) {
    vec2 relief = (pebbles.gb-.5)*1.95;
    float light = clamp(.74-dot(relief,lamp.xz)*.78,.21,1.26);
    vec3 sand = mix(vec3(.32,.288,.245),vec3(.817,.788,.688),tuft.g*.52+speck.z*.48);
    vec3 slate = mix(vec3(.168,.187,.18),vec3(.89,.84,.686),pebbles.r);
    vec3 stones = mix(sand,slate*light*(.34+1.67*pebbles.r),.89);
    return stones*(.91+.33*speck.r);
  }

  // Local coordinates parallel to the boat. The bow wave starts on the
  // stem, opens over the paddle boxes and sheds two diverging crests.
  // Project on the water itself so no separate wake sheet can lift away.
  float paddleWash(vec2 q,float pixelM) {
    float x=${wakePlan.length / 2 - wakePlan.astern}.-q.x;
    float y=abs(q.y);
    if(x<=0.||x>=${wakePlan.length}.||y>${wakePlan.width / 2}.) return 0.;
    // Sag of the centre line from the tangent. Fade in only behind
    // the hull. The unbent clearance still limits both outer crests.
    float astern=max(0.,-q.x);
    y=abs(q.y-min(24.,.5*keelTurn.x*astern*astern));
    vec2 drift=vec2(x-3.85*sailing,q.y);
    vec3 froth=noiseAt(drift,1.54).xyz;
    // The stem opens fast before the crests separate into the two
    // longer waves. Both wakes remain inside the surveyed clearance.
    float rake = 5.34*(1.-exp(-.108*x));
    float r=x*.189+rake+(froth.r-.5)*mix(.61,4.,smoothstep(8.,128.,x));
    float foam = stroke(y-r,.32+x*.018,.26+.37*x*.048+pixelM);
    foam += .65*stroke(y-r*.78,.15+x*.01,.3+.027*x+pixelM);
    float stern=max(0.,x-45.);
    float churn=stroke(y-7.9-.037*stern,1.2+.041*stern,.72+.064*stern+pixelM);
    float mixdown=churn*smoothstep(39.,47.,x)*(1.-smoothstep(65.,197.,x));
    float trail=(1.-smoothstep(.2,7.+stern*.072,y))*smoothstep(73.,80.,x)*(1.-smoothstep(112.,251.,x));
    float lobes=.53+.47*sin(stern*1.52-6.21*sailing+froth.b*6.283);
    float crest=foam*.8+mixdown*(.61+lobes*.47)+trail*.55;
    if(crest<=.0)return .0;
    vec3 grainy=noiseAt(drift+froth.rg,.34).rgb;
    float bubbles=noiseAt(drift+grainy.bg*.16,.112).b;
    float flecks=smoothstep(.22,.91,bubbles*.38+grainy.r*.35+froth.g*.27);
    float veil=smoothstep(.35,2.4,x)*(1.-smoothstep(68.,${wakePlan.length}.,x))*(1.-smoothstep(51.,${wakePlan.width / 2}.,abs(q.y)));
    return clamp(crest*(.23+1.23*flecks)*veil*(.3+.7*keelTurn.y),0.,1.);
  }
  // Intersect a reflected ray with the block of masonry standing at
  // this footing. Waves disturb both sides of the reflected silhouette.
  float reflection(vec2 q,vec2 ray,vec2 extent,float rise) {
    vec2 inv = (step(vec2(0.),ray)*2.-1.)/max(abs(ray),vec2(.0001));
    vec2 toward = (-extent-q)*inv, away=(extent-q)*inv;
    vec2 first=min(toward,away), last=max(toward,away);
    float start=max(.0,max(first.x,first.y));
    float stop=min(rise,min(last.x,last.y));
    return smoothstep(-1.,1.,stop-start)*(1.-smoothstep(.48*rise,rise,start));
  }

  // Both spans use the centres and spacing calculated by the builder.
  // The steel trusses only bear on every second joint. Work out the
  // distance to the edges of that footing in the local railway frame.
  vec3 millrace(vec2 p, vec3 ray, float pixelM) {
    vec2 d=p-bridge.xy;
    if(abs(d.x)>1280. || d.y<span.x-12. || d.y>span.y+12.) return vec3(0.);
    float k = bridge.z;
    float crossAt = (k*d.x+d.y)/(1.+k*k);
    float t = span.z + span.w * round((crossAt-span.z)/span.w);
    vec2 q = d-vec2(t*k,t);
    if(abs(q.x)>52.)return vec3(0.);
    mat2 bearing=mat2(k,1.,1.,-k)*inversesqrt(1.+k*k);
    vec2 along=bearing*q;
    float halfPier = k<.0?${footing.steel}:${footing.stone};
    vec2 extent=vec2(${footing.width / 2},halfPier);
    vec2 edge=abs(along)-extent;
    vec2 cutwater = vec2(along.x,abs(along.y)-halfPier);
    float point=(abs(cutwater.x)+abs(cutwater.y))*.707107-${footing.nose / 2};
    float face = min(point,max(edge.x,edge.y));
    vec2 localRay=bearing*ray.xz;
    float echo=reflection(along,localRay,extent,24./max(.26,ray.y));
    // Both noses end just above the water, under their own coping.
    mat2 bias=mat2(.707107,-.707107,.707107,.707107);
    localRay.y*=sign(along.y);
    float low=reflection(bias*cutwater,bias*localRay,vec2(${footing.nose / 2}),5.81/max(.26,ray.y));
    echo=max(echo,low);
    float flow = bridge.x<155000.?-1.:1.;
    float downstream = q.x*flow;
    // The last roller reaches 39 m astern. Elsewhere only the
    // immediate edge of the stonework can support foam or contact.
    if((downstream< -2. || downstream>=39.) && face>4.7+pixelM)
      return vec3(.0,.0,echo);
    vec2 shift = q-vec2(flow*time*1.8,0.);
    vec3 wake = noiseAt(shift,2.4).rgb;
    float curl=sin(1.34*downstream+wake.r*5.-3.2*time);
    vec2 drift = shift+wake.bg*1.57+vec2(.23,.175)*curl;
    vec3 grit = noiseAt(drift,.32).rgb;
    float spray = noiseAt(drift+grit.rg*.24,.097).b;
    float bubbles = smoothstep(.34,.79,.48*spray+.33*grit.b+.19*wake.r);
    float lip=.12+.18*wake.b+.32*(grit.r-.47);
    float pressure=1.-smoothstep(-6.,1.,downstream);
    float eddy = stroke(face-lip,.092+.21*pressure,.14+pixelM);
    eddy *= .38+.74*bubbles;
    eddy += (1.-smoothstep(.17,1.58,face))*bubbles*(.2+.63*pressure);
    // Small diverging rollers and a slower ribbon downstream. Break
    // them up into bright flecks near water level and lose them at range.
    float shoulder=(extent.x+abs(k)*extent.y)*inversesqrt(1.+k*k);
    float split = abs(q.y)-shoulder-.099*downstream+1.6*(wake.g-.37)+.24*curl;
    float width = .18+.031*max(downstream,0.);
    float wash=stroke(split,width,.37+.94*width+pixelM);
    wash += stroke(split-.9,.066,.213+pixelM)*.43;
    wash += (1.-smoothstep(3.,7.14,abs(q.y)))*.32;
    wash *= smoothstep(-2.,6.,downstream)*(1.-smoothstep(9.,39.,downstream));
    eddy += wash*(.072+.88*bubbles+.25*grit.g);
    return vec3(eddy,1.-smoothstep(.0,4.7,face),echo);
  }

  // Use the same gradient and inland reach as bankScarp in the dry
  // shelf calculation. The charted wet line stays at the survey height.
  float scarp(vec2 p,vec2 inland,float height) {
    vec2 shore = inland/max(.02,length(inland));
    float rise = land(p+shore*614.) - height;
    float wall = land(p+shore*1080.) - height;
    return smoothstep(7.,132.,max(rise,wall*.51));
  }

  vec3 lakeWater(vec2 p, vec3 v, float water, float cliff, float distanceM,
                 float height, float closeUp, float pixelM, vec3 sky, float solar, float diffuse,
                 vec4 wide, vec4 fold, vec4 tuft, vec4 detail, vec4 speck) {
    float fetch = smoothstep(0.,141.,-water);
    float shelter = 1.-fetch*(.71+.29*fold.g);
    float fade = 1.-smoothstep(720.,4900.,distanceM);
    // Mipmapped, travelling waves, crossed fine ripples and the calmer
    // surface under a lee bank. Keep the highest frequencies up close.
    vec3 swell=noiseAt(p*vec2(.44,1.6)+time*vec2(.08,.58),3.7).rgb;
    vec2 waves=(swell.rg-.5)*vec2(.078,.132);
    if(fade>0.){
      vec4 ripples=noiseAt(p*vec2(.56,1.95)+.91*swell.yz-vec2(.32,.82)*time,.86);
      waves+=(ripples.xz-.5)*.117*fade;
    }
    if(closeUp>0.){
      vec4 chop=noiseAt(p*vec2(.96,1.38)+swell.rg*.24+vec2(.22,-.13)*time,.21);
      waves+=(chop.yz-.5)*.12*closeUp;
    }
    waves *= 1.-shelter*.49;
    vec3 normal=normalize(vec3(waves.x,1.,waves.y));
    float shore = .73+.46*tuft.g+.38*(detail.b-.5)+.39*fold.g;
    float depth=max(0.,-water)*shore*mix(.0103,.037,cliff);
    vec3 deep=mix(vec3(.038,.216,.318),vec3(.035,.297,.366),wide.a);
    deep+=vec3(.044,.075,.09)*(fold.b-.5);
    vec3 lake=mix(vec3(.133,.532,.478),deep,1.-exp(-depth*1.64));
    if(depth<1.6) {
      // Ripples displace the bottom, never the land-water boundary.
      vec2 bed=vChartOffset+waves*(2.3+depth*6.)-v.xz*depth*2.;
      vec3 shingle=riverBed(stones(bed,speck),speck,tuft);
      vec3 bedLight=shingle*vec3(.77,.91,.78)+vec3(.013,.083,.073);
      float focus=1.-smoothstep(.013,.121,abs(swell.g-.5+waves.y*1.6));
      bedLight*=.95+focus*.22*solar*vShadow*fade;
      float transmission=exp(-depth*2.7)*(1.-smoothstep(.79,1.6,depth));
      lake=mix(lake,bedLight,transmission);
    }
    float light=.089+.67*diffuse+.19*lunar+.23*vShadow*solar;
    // Looking vertically into a lake leaves very little surface
    // reflection. Let the moving slopes vary the skylight absorbed
    // by the upper layer. Suppress capillary detail at altitude.
    float lift=(swell.b-.5)*.117+dot(waves,vec2(.894,-1.207));
    float turning=waves.y*1.94+waves.x*1.17+.24*(swell.r-.5);
    float ridgelet=smoothstep(.04,.186,turning);
    lake*=max(.72,1.+lift*fade*fetch);
    lake+=vec3(.051,.068,.084)*ridgelet*fade*fetch;
    lake*=light;
    float skim=1.-clamp(dot(v,normal),0.,1.);
    vec3 above=reflect(-v,normal);
    vec3 mirror=mix(sky,vec3(.16,.42,.71)*diffuse+vec3(.027,.043,.074)*(1.+lunar),
                    smoothstep(.16,.78,above.y));
    if(above.y<.46) {
      // A low-cost reflection of the real silhouette in that direction.
      // Compare three distances, then broaden the edge in disturbed water.
      vec2 across=p+above.xz*430.;
      float nearby = (land(across)-height)/430.;
      float ridge = max(nearby,(land(p+above.xz*1910.)-height)/1910.);
      ridge=max(ridge,(land(p+above.xz*6100.)-height)/6100.);
      float shaded = smoothstep(above.y-.027,above.y+.068,ridge);
      shaded *= (1.-smoothstep(.24,.46,above.y));
      mirror=mix(mirror,mirror*vec3(.26,.41,.475),shaded);
    }
    lake=mix(lake,mirror,.075+.86*skim*skim*skim);
    // Broaden the solar and lunar paths as individual wavelets become
    // smaller than a pixel. Phase, altitude and civil twilight gate the Moon.
    float sharp = mix(162.,537.,fade);
    if(solar>.0) {
      float glint=pow(max(0.,dot(above,lamp)),sharp);
      vec3 gold=mix(vec3(1.,.452,.19),vec3(1.,.938,.77),day);
      lake+=gold*glint*solar*vShadow*(.65+.98*fade);
    }
    if(lunar>.0) lake+=vec3(.51,.68,.84)*pow(max(0.,dot(above,moonbeam)),sharp)*lunar*.87;
    lake*=1.-rockEcho(water,above)*(.27+.50*skim);
    vec3 spill=millrace(p,above,pixelM)*landmarks.x;
    lake=mix(lake,vec3(.409,.321,.268)*light,spill.z*(.25+.41*skim));
    lake*=1.-.49*spill.y;
    float foam=.81*spill.x;
    vec2 dist = p-packet.xy;
    if(max(abs(dist.x),abs(dist.y))<285.) {
      vec2 side=vec2(-packet.w,packet.z);
      vec2 boat=vec2(dot(dist,packet.zw),dot(dist,side));
      // Bound the shadow at the lowest sun and the longest reflection
      // at a grazing angle. The wash travels much farther than either.
      if(abs(boat.x)<81. && abs(boat.y)<53.) {
        vec3 openWater=lake;
        vec2 dir=vec2(dot(lamp.xz,packet.zw),dot(lamp.xz,side));
        vec2 reflected=vec2(dot(above.xz,packet.zw),dot(above.xz,side));
        float sideLight=reflection(boat,reflected,vec2(34.,6.15),6.2/max(.17,above.y));
        // The paddle boxes project well beyond the hull amidships.
        float paddle=reflection(boat+vec2(4.,0.),reflected,vec2(5.78,8.85),7.8/max(.19,above.y));
        lake=mix(lake,light*vec3(.41,.354,.267),max(sideLight,paddle)*(.3+.3*skim));
        float shadeDistance = length((boat + dir*5./max(.24,lamp.y))*vec2(.188,1.));
        float keel = length(boat*vec2(.183,1.));
        lake *= 1.-.47*solar*vShadow*(1.-smoothstep(5.,11.,shadeDistance));
        lake *= 1.-.46*(1.-smoothstep(5.,9.,keel));
        lake=mix(openWater,lake,landmarks.y);
      }
      foam+=paddleWash(boat,pixelM)*landmarks.y;
    }
    return mix(lake,vec3(.875,.941,.907)*light,clamp(foam,0.,1.));
  }
`
