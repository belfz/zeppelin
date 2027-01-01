// Fixed in survey coordinates. The derivatives are taken before branching
// so a quad covering both a field and a lake still has valid mip gradients.
export const landCover = /* glsl */ `
  // Alpha is a categorical code, never a direction to interpolate. Read
  // the exact ID separately. Where the filtered ID disagrees, feather
  // the rows into the original hedge, headland or unresolved field.
  float swaths(vec2 parcel, vec2 dx, vec2 dy, float filtered, out vec3 drill) {
    drill = vec3(0.);
    vec2 uv = fract(parcel/4096.);
    ivec2 at = ivec2(uv * vec2(textureSize(pasture,0)));
    float tag = round(texelFetch(pasture,at,0).a*255.);
    float edge = 1.-smoothstep(.15,1.5,abs(tag-255.*filtered));
    if (tag>254.5 || edge<=0.) return 0.;
    float cut = floor(tag/64.)-1.;
    float x = (mod(tag,64.)-31.)/31.;
    vec2 axis = normalize(vec2(x,1.-abs(x)));
    // Two bands per plot. One broad cut and five narrower windrows.
    // Filter across the rows, so they can be seen end-on at low angles.
    float pitch = 16.+5.*cut;
    float span = max(abs(dot(dx,axis)),abs(dot(dy,axis))) / pitch;
    vec2 keep = 1.-smoothstep(vec2(.11),vec2(.34),vec2(span,5.*span));
    float cycle = fract(dot(parcel,axis)/pitch);
    vec2 bands = cos(vec2(6.2831853,31.4159265)*cycle);
    // Four furrows per windrow. Return cross-slope and crown height
    // together so a freshly ploughed ridge catches light from one side.
    float depth = (1.-smoothstep(.09,.35,span*20.))*edge;
    if (depth>0.) {
      float phase = cycle*125.663706;
      drill = vec3(axis*sin(phase),cos(phase))*depth;
    }
    return dot(bands*keep,vec2(.052,.062))*edge;
  }

  // Areas of uneven grazing and dry, wind-combed turf between the fields.
  // Break up the long patches with smaller bare spots and dark clumps.
  vec3 turf(vec3 base, vec4 sweep, vec4 tuft, vec4 detail) {
    float dry = smoothstep(.47,.78,.48*sweep.r+.29*tuft.g+.23*detail.b);
    float wear = smoothstep(.56,.78,.63*sweep.a+.37*detail.g);
    float clump = smoothstep(.54,.87,.61*sweep.g+.39*detail.a);
    return base*(1.+.21*(sweep.b-.5)-.16*clump)
      + vec3(.124,.063,.029)*dry + vec3(.061,.009,-.017)*wear;
  }

  // Beds wrap round the slope at constant geological height. The chipped
  // rim casts a short dark line under the lighter face. Pale loose stone
  // runs farther down fractures where the mountain flattens out.
  vec3 bedding(vec3 base, vec4 layer, vec4 seam, vec4 tuft, vec4 detail,
               float grade, float fan, out float loose) {
    float split = .59*layer.r+.2*seam.g+.21*detail.b;
    float lip = smoothstep(.38,.57,split);
    float cleave = 1.-smoothstep(.01,.13,abs(split-.35));
    vec3 rock = base*(.86+.25*lip-.24*cleave+.25*(layer.g-.5));
    float chute = abs(.58*tuft.b+.24*seam.b+.18*detail.a-.53);
    float width = .04+.11*(1.-smoothstep(.14,.41,grade));
    float tongue = 1.-smoothstep(width*.32,width+.05,chute);
    vec3 scree = vec3(.608,.577,.529)*(.72+.42*detail.z+.31*(layer.a-.35));
    loose = fan*tongue;
    return mix(rock,scree,loose*.78);
  }

  // Two neighbouring taps of the same height field give the lip of
  // each bed its own slope. The second runs up the cliff, across the
  // tilted strata. The independent pebble relief breaks up the faces.
  vec3 strata(vec2 st, vec2 dx, vec2 dy) {
    vec4 chip = textureGrad(shingle,st,dx,dy);
    float above = textureGradOffset(shingle,st,dx,dy,ivec2(0,1)).a;
    vec2 tilt = (chip.gb-.5)*.73 + vec2(0.,2.52*(above-chip.a));
    float tone = 1.29*(.5*(above+chip.a)-.485) + .56*(chip.r-.474);
    tone += .5*(above-chip.a) - .16*(1.-smoothstep(.15,.43,chip.a));
    // A finer fracture pattern follows the same face without sharing
    // its repeat length. Filter across it before mixing the projections.
    vec4 chipGrain = textureGrad(grain,st*2.613,dx*2.613,dy*2.613);
    tone += (chipGrain.g-.5)*.57 + (chipGrain.a-.5)*.36;
    return vec3(tilt,tone);
  }

  // Chart-space triplanar projection without a hard change of axis.
  // Skip projections that run nearly edge-on. A common height
  // coordinate keeps the beds running around corners of the escarpment.
  vec4 faces(vec3 st, vec3 dx, vec3 dy, vec3 face) {
    vec3 gain = max(abs(face)-.41,vec3(0.));
    // Give the vertical projections priority on the approach to a cliff.
    gain.y *= .55;
    gain *= gain;
    gain /= dot(gain,vec3(1.));
    vec4 stone = vec4(0.);
    if (gain.x>0.) stone.zyw += gain.x*strata(st.zy,dx.zy,dy.zy);
    if (gain.y>0.) stone.xzw += gain.y*strata(st.xz,dx.xz,dy.xz);
    if (gain.z>0.) stone.xyw += gain.z*strata(st.xy,dx.xy,dy.xy);
    return stone;
  }

  // Relative strengths of bedrock, talus, living ground and old snow.
  // A texture changes the lighting normal only. The mesh remains the
  // point of contact for the wheels, shadows and terrain clearance.
  float groundFinish(inout vec3 ground, inout vec3 n, out float roughness,
                     vec3 face, vec3 chart, vec3 dx, vec3 dy,
                     vec4 speck, vec4 detail, vec3 drill, vec2 crop,
                     vec4 mass, float fine, float weight) {
    roughness = dot(mass,vec4(.59,.76,.95,.48));
    vec3 slope = vec3(0.);
    float tone = 0., grass = 0.;
    if (mass.x>.005) {
      // 160 m at 512 texels gives one sample every 31.25 cm.
      vec4 chip = faces(chart/160.,dx/160.,dy/160.,face);
      slope += mass.x*chip.xyz;
      tone += mass.x*(chip.w + .19*(speck.g-.5));
    }
    if (mass.x<.995) {
      // Pick up different-sized stones at the foot of the face and
      // small, uneven clods where the plough turned over the soil.
      vec3 crumbs = textureGrad(shingle,chart.xz/39.7,dx.xz/39.7,dy.xz/39.7).rgb;
      vec2 tilt = crumbs.gb-.5;
      float pits = crumbs.r-.474;
      slope.xz += mass.y*tilt*1.52;
      tone += mass.y*(.94*pits + .21*(speck.g-.5));
      if (mass.z>.005) {
        mat2 wind = mat2(.8,-.6,.6,.8);
        vec2 stretch = vec2(1./144.,1./87.);
        vec4 blades = textureGrad(grain,(wind*chart.xz)*stretch,
          (wind*dx.xz)*stretch,(wind*dy.xz)*stretch)-.5;
        float bare = smoothstep(.57,.84,.42*detail.a+.37*speck.g+.21*crumbs.r);
        float earth = max(crop.y,bare);
        float rows = (.16+.84*crop.x)*smoothstep(.23,.66,.48*speck.r+.52*detail.g);
        // Patchy straw on top, darker exposed clods in the hollows.
        grass = (blades.g*.53+blades.a*.39+.21*(speck.b-.5))*fine;
        float ridges = drill.z*rows*(.21+.19*earth);
        float straw = smoothstep(.1,.52,blades.b+drill.z*.19)*rows*(1.-earth);
        tone += mass.z*(mix(grass,pits*.83,earth)+ridges);
        slope.xz += mass.z*(mix(.22*blades.rb*fine,.94*tilt,earth)
                            - drill.xy*rows*(.14+.24*earth));
        ground += mass.z*weight*(vec3(.11,.076,.018)*straw
                   - bare*vec3(.038,.106,.056));
        roughness -= .11*mass.z*earth;
      }
      if (mass.w>0.) {
        // Shallow, wind-ridged crust. Keep the specular lobe broad and
        // small so it cannot bleach the shaded side of the snowfield.
        float ridge = .61*detail.g+.39*speck.a-.5;
        slope.xz += mass.w*(.14*tilt+.13*vec2(ridge,speck.r-.5));
        tone += mass.w*(.11*pits-.087*ridge);
      }
    }
    ground *= max(.24,1.+weight*tone);
    n = normalize(n-weight*(slope-n*dot(n,slope)));
    return 1.+weight*grass;
  }

  float sheen(vec3 n,vec3 view,vec3 light,float roughness) {
    vec3 h = light + view;
    float alignment = max(0.,dot(n,h))*inversesqrt(max(.0001,dot(h,h)));
    float finish = 1.-roughness;
    return .29*finish*finish*pow(alignment,8.+64.*finish);
  }
`
