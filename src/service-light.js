// The forward passage and aft walk share the same family of lamps. Their
// steel lining sees little sky. Keep light local to the occupied deck band
// and let the existing night markers and independent fuses stay emissive.
export const serviceUniforms = /* glsl */ `
  uniform bool boardLamp;
  uniform vec4 servicePower; // forward, aisle & stairs, galley, aft walk
`

export const serviceNatural = /* glsl */ `
  #if defined(ENCLOSED) || defined(HELM)
    vec3 work = shipPosition + vec3(125.,16.,0.);
    float station = work.x;
    float run = abs(work.z);
    #ifdef HELM
      float service = watchLight.x * smoothstep(-18.51,-18.22,shipPosition.y);
    #else
      float service = watchLight.x * (1.-smoothstep(107.,108.,station));
    #endif
    vec3 workContact = mix(vec3(1.), serviceContactAt(shipPosition,n), service);
    float well = 0.;
    float shaft = 0.;
    float workGain = 1.;
    #ifdef TONE_MAPPING
      workGain = mix(1.,watchLight.z,service);
    #endif
    if (service>0.) {
      vec3 v = transpose(shipView)*geometryViewDir;
      float edge = 1.-clamp(dot(n,v),0.,1.);
      float upward = max(0.,n.y);
      bool below = station>86. && station<94.16 && work.y<.3 && run<5.85;
      float plane = below ? work.y+2.88 : work.y;
      float foot = smoothstep(.015,.23,plane);
      float roof = 1.-smoothstep(1.7,6.,plane);
      float lane = (1.-smoothstep(1.8,5.8,run))*roof;
      float field = below ? .83 : .12+.88*lane;
      float scatter = .00055 + (.0018+.0016*upward)*field*(.60+.40*max(foot,upward));
      vec3 steel = vec3(.50,.69,1.);
      vec3 ambient = steel * scatter;
      vec3 albedo = material.diffuseColor;
      float grey = dot(albedo,vec3(.2126,.7152,.0722));
      vec3 fill = mix(albedo,vec3(grey),.73)*ambient;
      float gloss = 1.-.86*material.roughness;
      // Reflections of the low path lights outline rounded railings and
      // valve rims. High bracing and the gas cells recede from the path.
      vec3 glint = steel * gloss * (.00076+.0115*edge*edge) * field;
      reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse,fill*workGain,service)*workContact.x;
      reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular,glint*workGain,service)*workContact.x;
      reflectedLight.directDiffuse *= 1.-service;
      reflectedLight.directSpecular *= 1.-service;

      vec3 warm = vec3(1.,.58,.27);
      vec3 extra = vec3(0.);
      // A shielded bulb on the optional fuse board has its own supply.
      // Let the rim and the near side of the pipe catch a little of it.
      if (boardLamp && abs(station-56.)<1.3 && work.z<-.65) {
        vec3 delta = vec3(56.04,1.86,-1.685)-work;
        float facing = max(0.,dot(n,normalize(delta)));
        float hood = smoothstep(-.17,.06,delta.z)*smoothstep(-.08,.12,delta.y);
        float spread = .22*exp(-4.3*dot(delta,delta));
        extra += warm*hood*spread*(.17+.83*facing);
      }
      // A little light through the aisle doors falls on the near end
      // of the steel walk. It stops at the narrow jambs and coaming.
      if (station<64. || station>94.) {
        float distanceToDoor = min(abs(station-64.),abs(station-94.));
        float openingGlow = exp(-.52*distanceToDoor*distanceToDoor)*
          (1.-smoothstep(1.35,1.6+.12*distanceToDoor,run))*
          smoothstep(-.1,0.,work.y)*(1.-smoothstep(.15,1.9,work.y));
        extra += warm*servicePower.y*openingGlow*(.016+.074*upward);
      }
      // The A Deck globe at station 91 shines through a 1.2 m wide cut.
      // Keep the landing glow at the bottom, away from the closed lift.
      well = (1.-smoothstep(.59,.68,abs(station-91.05))) *
        smoothstep(1.38,1.72,work.z)*(1.-smoothstep(5.64,5.85,work.z));
      if (well>0.) {
        vec3 delta = vec3(91.,2.78,3.55)-work;
        float falloff = exp(-.28*dot(delta.xz,delta.xz));
        float angle = max(0.,dot(n,normalize(delta)));
        float steps = (.042+.29*angle)*falloff/(1.-.29*min(0.,work.y));
        extra += warm * well * servicePower.y * steps;
      }
      // The bridge and the nearest overhead lamp light opposite ends
      // of the ladder. Do not spread their light through the hatch lining.
      shaft = (1.-smoothstep(.52,.63,abs(station-47.5))) * (1.-smoothstep(.53,.69,run));
      if (shaft>0.) {
        float lower = 1.-smoothstep(-2.51,-1.34,work.y);
        float top = smoothstep(-2.65,.48,work.y);
        float fromAbove = servicePower.x*(.017+.12*top)*(.57+.43*upward);
        extra += warm * shaft*(fromAbove+.088*lower*watchLight.w);
        glint = steel * gloss * (.002+.008*edge*edge);
        reflectedLight.indirectSpecular += glint*shaft*workGain*service;
      }
      // The landing and galley share an open doorway at z = -1.6.
      // Trace a ray to the bulb on the far side through both jambs.
      if (below && work.y<-.3 && abs(work.z+1.6)<2.06) {
        bool galley = work.z < -1.6;
        vec3 lamp = galley ? vec3(91.32,-.56,0.) : vec3(91.58,-.52,-3.63);
        vec3 delta = lamp-work;
        float across = (-1.6-work.z)/delta.z;
        float jamb = abs(work.x+across*delta.x-91.25);
        float opening = (1.-smoothstep(.57,.78,jamb))*
          (1.-smoothstep(-.94,-.77,work.y+across*delta.y));
        float power = galley ? servicePower.y : servicePower.z;
        float beam = .048+.21*max(0.,dot(n,normalize(delta)));
        extra += warm*power*opening*beam*exp(-.30*dot(delta.xz,delta.xz));
      }
      reflectedLight.indirectDiffuse += albedo*extra*service*workContact.x*workContact.y;
    }
  #endif
`

export const serviceFixture = /* glsl */ `
  #if defined(ENCLOSED) || defined(HELM)
    if (service>0. && powerSlot.y<.5) {
      bool galley = bulb.y < -16.4 && bulb.y > -17. && bulb.z < -1.6;
      bool tube = galley && bulb.y < -16.65;
      float gain = 1.;
      if (tube) {
        // Long, shielded work tubes run across the preparation boards.
        vec3 strip = delta;
        strip.x -= clamp(strip.x,-.4,.4);
        float beam = strip.y*inversesqrt(max(.001,dot(strip,strip)));
        cone = mix(cone,smoothstep(.15,.83,beam),service);
        pool = mix(pool,exp(-1.6*dot(strip.xz,strip.xz)),service);
        gain = 1.4;
      } else if (bulb.y>-12.) {
        // The narrow walkway lamps hang higher than the cabin globes.
        pool = mix(pool,exp(-4.65*radial*radial),service);
        gain = 1.73;
        // White gauge faces and brass handles are outboard of the
        // main beam, on the same station as their nearest bulkhead.
        float side = smoothstep(1.3,1.95,run)*(1.-smoothstep(2.84,3.,run));
        float panel = side*smoothstep(.55,1.25,work.y)*(1.-smoothstep(2.25,2.7,work.y));
        float highlight = panel*exp(-.51*delta.x*delta.x)*service;
        bounce += warm * .24 * highlight * workContact.y;
        pool += .16 * highlight;
      }
      vec3 tint = galley ? vec3(1.,1.02,1.07) : vec3(1.,.94,.83);
      float shade = tube ? workContact.z : workContact.y;
      // The light down each shaft is continuous across the height at
      // which the grid changes floors. The portal term supplies it above.
      float seam = max(well,shaft)*service;
      warm *= mix(vec3(1.),tint,service)*(1.+.065*(workGain-1.))*(1.-seam);
      intensity *= mix(1.,gain,service)*shade;
    }
  #endif
`
export const serviceBounce = /* glsl */ `
  #if defined(ENCLOSED) || defined(HELM)
    bounce *= mix(1.,.68,service)*workContact.x;
  #endif
`
