// The gallery apertures, the two open wells and the faint return from
// other surfaces have different reach. Only the shadowed directional
// term can paint a hard patch of moonlight through the canvas.
export const holdNatural = /* glsl */ `
  #ifdef ENCLOSED
    float holdNight = watchLight.x * smoothstep(103.,107.,station);
    float occlusion = mix(1.,holdContactAt(shipPosition,n),holdNight);
    float holdGain = 1.;
    #ifdef TONE_MAPPING
      holdGain = mix(1.,watchLight.z,holdNight);
    #endif
    if (holdNight > 0.) {
      vec3 v = transpose(shipView)*geometryViewDir;
      float edge = 1.-clamp(dot(n,v),0.,1.);
      float upward = max(0.,n.y);
      vec3 albedo = material.diffuseColor;
      float grey = dot(albedo,vec3(.2126,.7152,.0722));
      vec3 steel = vec3(.46,.67,1.);
      float gloss = 1.-.84*material.roughness;
      float lunar = watchLight.y;
      // The centre aisle has low route markers, with only a narrow walk
      // along the repair gallery. Do not lift the distant trusswork.
      float deck = 1.-smoothstep(1.6,6.1,work.y);
      float aisle = 1.-smoothstep(1.49,3.8,run);
      float gantry = smoothstep(106.,109.,station)*(1.-smoothstep(147.,150.,station));
      float side = gantry*(1.-smoothstep(6.6,10.5,run));
      float reach = deck*(.08+.54*aisle+.38*max(aisle,side));
      float low = smoothstep(.02,.24,work.y);
      float scatter = .00043 + (.0018+.0016*upward)*reach*(.53+.47*max(low,upward));
      float gleam = .00024+.001*reach+.012*edge*edge*reach;

      // Gallery glass spans frames 162 to 174 on both sides. A higher
      // Moon is cut off by the curved shoulder. The depth test also sees
      // bracing and the frames between each pane.
      float end = max(0.,abs(station-168.)-4.);
      float opening = smoothstep(146.,148.,station) * exp(-.031*end*end) *
        smoothstep(-1.,0.,work.y)*(1.-smoothstep(2.7,5.6,work.y));
      float sky = opening*(.0012+.006*lunar)*(.6+.4*abs(n.z));
      // Ground reflection enters the belly from below as the lids part.
      // Keep the response on the coaming, hatch lining and the aircraft.
      float freight = holdDoors.x*exp(-1.32*dot(work.xz-vec2(126.,-4.55),work.xz-vec2(126.,-4.55)));
      vec2 distanceToRim = max(abs(work.xz-vec2(143.,0.))-vec2(3.83,4.23),vec2(0.));
      float trapeze = holdDoors.y*exp(-1.6*dot(distanceToRim,distanceToRim));
      float rim = (freight+trapeze)*(.35+.65*max(0.,-n.y))*(1.-smoothstep(1.8,5.,work.y));
      sky += rim*(.006+.018*lunar);
      // Reflected floor light on the side canvas separates the ribs from
      // their backdrop, without letting the sky shine through opaque linen.
      float lining = smoothstep(5.5,12.,run)*(1.-smoothstep(3.,11.,work.y));
      float exposure = mix(.002,.0036,gantry)*lining;
      vec3 fill = steel * mix(albedo,vec3(grey),.76)*(scatter+sky+exposure);
      vec3 glint = steel * gloss * (gleam+sky*(.3+edge));
      // The web and the lower face of each cell catch the upward return
      // from the live work lamps. Cold rows retain no broad ambient wash.
      float feed = holdFeed.z*(1.-smoothstep(holdFeed.x,holdFeed.y,shipPosition.x));
      float high = smoothstep(2.5,5.,work.y)*(1.-smoothstep(5.5,9.,work.y));
      float width = mix(2.,6.8,gantry);
      float returnLight = feed * high * (1.-smoothstep(width,width+2.6,run));
      float warmCanvas = lining*mix(.006,.011,gantry)*(1.-smoothstep(10.,17.,run))*feed;
      fill += albedo*vec3(1.,.57,.28)*(returnLight*.024+warmCanvas);
      // Soft overhead occlusion beneath the parked biplane. The actual
      // direct shadows are projected along each lamp ray in workShadow.
      if (holdDoors.z>-16. && abs(station-142.25)<7. && abs(work.y)<.045) {
        vec2 d = work.xz - vec2(141.88,0.);
        float softness = .66+.27*(holdDoors.z+16.);
        float shelter = exp(-dot(d,d*vec2(1.,.22))/(softness*softness));
        fill *= 1.-.33*shelter;
        glint *= 1.-.49*shelter;
      }
      reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse,fill*holdGain*occlusion,holdNight);
      reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular,glint*holdGain*occlusion,holdNight);
      float value = dot(reflectedLight.directDiffuse,vec3(.21,.72,.07));
      vec3 shaft = vec3(.52,.81,1.3)*value*(3.2+holdGain+3.*upward);
      reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse,shaft*opening*lunar,holdNight);
      reflectedLight.directSpecular *= mix(1.,opening*lunar,holdNight);
    }
  #endif
`

export const holdFixture = /* glsl */ `
  #ifdef ENCLOSED
    if (holdNight>0. && powerSlot.y>.5) {
      bool bench = bulb.w<3.1;
      bool aisleLight = abs(bulb.z)<.5;
      float lamp = bench ? 1.88 : aisleLight ? 1.83 : 1.96;
      float shape = bench ? 4.5 : aisleLight ? 4.73 : 5.42;
      pool = mix(pool,exp(-shape*radial*radial),holdNight);
      intensity *= mix(1.,lamp,holdNight)*mix(1.,occlusion,.4);
      warm *= mix(vec3(1.),vec3(1.,.94,.82),holdNight);
      // The short bridge of light across the bronze visor is tied to
      // this fixture. It leaves with the same contactor as the desk.
      if (bench) bounce += warm * .057 * exp(-2.2*radial*radial)*holdNight;
    }
  #endif
`
export const holdBounce = /* glsl */ `
  #ifdef ENCLOSED
    bounce *= mix(1.,.47+.053*(holdGain-1.),holdNight)*occlusion;
  #endif
`
