// Fixed in survey coordinates. The derivatives are taken before branching
// so a quad covering both a field and a lake still has valid mip gradients.
export const landCover = /* glsl */ `
  // Alpha is a categorical code, never a direction to interpolate. Read
  // the exact ID separately. Where the filtered ID disagrees, feather
  // the rows into the original hedge, headland or unresolved field.
  float swaths(vec2 parcel, vec2 dx, vec2 dy, float filtered) {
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
    vec2 keep = 1.-smoothstep(vec2(.12),vec2(.41),vec2(span,5.*span));
    float cycle = fract(dot(parcel,axis)/pitch);
    vec2 bands = cos(vec2(6.2831853,31.4159265)*cycle);
    return dot(bands*keep,vec2(.058,.073))*edge;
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
               float grade, float fan) {
    float split = .68*layer.r+.19*seam.g+.13*detail.b;
    float lip = smoothstep(.38,.57,split);
    float cleave = 1.-smoothstep(.01,.13,abs(split-.35));
    vec3 rock = base*(.86+.25*lip-.24*cleave+.25*(layer.g-.5));
    float chute = abs(.58*tuft.b+.24*seam.b+.18*detail.a-.53);
    float width = .04+.11*(1.-smoothstep(.14,.41,grade));
    float tongue = 1.-smoothstep(width*.32,width+.05,chute);
    vec3 scree = vec3(.608,.577,.529)*(.72+.42*detail.z+.31*(layer.a-.35));
    return mix(rock,scree,fan*tongue*.78);
  }
`
