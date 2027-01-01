// All distances are in the control car's local metre grid. The depth map
// already includes the envelope, glazing bars and the equipment between
// the Moon and a receiver. Never add a second, unshadowed directional light.
export const bridgeUniforms = /* glsl */ `
  uniform vec4 bridgeNight; // twilight blend, moonlight, instrument power, ceiling power
  uniform float bridgeGain;
`

// Run before fixture light, emissive diffusers and the red beacon. Eye
// response belongs to the viewer, never the room's reflection probe.
export const bridgeNatural = /* glsl */ `
  // The aft ladder continues through the roof to the service passage.
  float watch = bridgeNight.x * (1.-smoothstep(-18.51,-18.22,shipPosition.y));
  vec3 contact = vec3(1.);
  float adaptation = 1.;
  #ifdef TONE_MAPPING
    adaptation = mix(1., bridgeGain, watch);
  #endif
  reflectedLight.indirectDiffuse *= .55;
  if (watch > 0.) {
    contact = mix(vec3(1.),bridgeContactAt(shipPosition,n),watch);
    float lunar = bridgeNight.y;
    // The sill and headlining shelter the bottom and top of the room.
    // Sky seen across the aisle reaches both walls. Very little reaches
    // under the chart shelf, or between the bottom of a console and the deck.
    float height = shipPosition.y + 20.64;
    float opening = smoothstep(.1,1.3,height)*(1.-smoothstep(1.7,2.2,height));
    float side = smoothstep(.25,1.8,abs(shipPosition.z));
    float end = 1.-smoothstep(3.4,5.9,abs(shipPosition.x+81.));
    float sky = (.32+.68*end) * (.28+.72*max(n.y,0.)+.47*abs(n.z))
      * (.26+.74*opening+.16*side);
    float foot = smoothstep(0.,.16,height);
    float ambient = (.00091 + .006*sky) * (.49+.51*max(foot,n.y));
    vec3 skylight = vec3(.46,.69,1.) * (ambient + lunar*(.0011+.011*sky));
    vec3 albedo = material.diffuseColor;
    float grey = dot(albedo,vec3(.2126,.7152,.0722));
    vec3 fill = mix(albedo,vec3(grey),.63) * skylight;

    // Broad window reflection in rounded fittings. At grazing angles even
    // a dark varnish picks up the sky, outlining the wheel rim and handles.
    vec3 v = transpose(shipView)*geometryViewDir;
    vec3 ray = reflect(-v,n);
    float horizon = 1.-smoothstep(.12,.78,abs(ray.y-.12));
    float edge = 1.-clamp(dot(n,v),0.,1.);
    float gloss = (1.-material.roughness)*.75 + .25;
    float window = horizon*(.19+.81*opening)*(.23+.77*abs(ray.z));
    vec3 glint = vec3(.49,.69,1.) * gloss * (.004*window + .010*edge*edge) * (1.+lunar);
    reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse,fill*adaptation,watch)*contact.x;
    reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular,
      glint*adaptation + .26*reflectedLight.indirectSpecular, watch)*contact.x;
    // Moonlit timber loses its red saturation at low luminance. Use the
    // shadowed irradiance for both the colour and the scotopic response.
    float moonEV = watch*lunar;
    float value = dot(reflectedLight.directDiffuse,vec3(.21,.72,.07));
    vec3 shaft = mix(reflectedLight.directDiffuse,vec3(.53,.81,1.32)*value,.86);
    reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse,
      shaft*(3.25+.8*(adaptation-1.)+4.*max(n.y,0.)),moonEV);
    reflectedLight.directSpecular *= 1.+moonEV*.6;
    #ifdef WATCH_PRINT
      // The altitude, telegraph and speed scale share the print atlas.
      // Let the ink stay dark and the pale graduations take the warm light.
      bool chart = shipPosition.x > -81.;
      vec3 backlight = vec3(1.,.60,.28)*diffuseColor.rgb * bridgeNight.z * (chart ? .155 : .54);
      totalEmissiveRadiance = mix(totalEmissiveRadiance,backlight,watch);
    #endif
  }
`

// Applied inside the existing shortlist of lamps. The flush shades throw a
// wide cone, whereas the reading lamps direct a short pool through a hood.
export const bridgeFixture = /* glsl */ `
  #ifdef HELM
    if (watch>0.) {
      bool task = bulb.w < 1.5;
      bool mapLight = task && bulb.x > -81.;
      float shadow = task ? contact.z : contact.y;
      // The chart hood is a half-metre long. Spread its pool along the tube
      // and use the same warm falloff on the edge of the wooden shelf.
      if (mapLight) {
        // The 68 cm deep shelf intercepts rays that would otherwise
        // illuminate the wall and drawers from below the map.
        float t = clamp((-19.677-shipPosition.y)/max(delta.y,.001),0.,1.);
        vec2 through = abs(shipPosition.xz + t*delta.xz - vec2(-80.,-1.22));
        float shelf = (1.-smoothstep(.88,.97,through.x))*(1.-smoothstep(.30,.38,through.y));
        warm *= 1.-.94*watch*smoothstep(.0,.12,t)*shelf;
        vec3 fromTube = delta;
        fromTube.x -= clamp(delta.x,-.225,.225);
        float beam = fromTube.y*inversesqrt(max(.0001,dot(fromTube,fromTube)));
        cone = mix(cone,smoothstep(.42,.91,beam),watch);
        pool = mix(pool,exp(-8.*dot(fromTube.xz,fromTube.xz)),watch);
      }
      vec3 tint = task ? vec3(1.,.84,.70) : vec3(1.,.92,.83);
      warm *= mix(vec3(1.),tint,watch) * (1.+.14*(adaptation-1.));
      intensity *= shadow * mix(1.,mapLight ? .69 : (task ? 1.24 : 1.08),watch);
    }
  #endif
`

export const bridgeBounce = /* glsl */ `
  #ifdef HELM
    bounce *= mix(1.,.84,watch)*contact.x;
  #endif
`

// A cubemap gives brass a broad reflection but pins each lamp to the
// middle of the room. Reflect the actual opal shades in each glass facet
// using the camera ray, so their small highlights slide as the pilot walks.
// No extra cameras, transparent geometry, masks or per-frame ray casts.
export function reflectLamps(lamps, bridgeNight, shipWorld) {
  const shades = new Float32Array(lamps.flatMap((f) => f.position))
  return (shader) => {
    Object.assign(shader.uniforms, { bridgeNight, shipWorld, shades: { value: shades } })
    shader.fragmentShader = /* glsl */ `
      uniform vec3 shades[${lamps.length}];
      uniform vec4 bridgeNight;
      uniform mat4 shipWorld;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
      #ifdef TONE_MAPPING
        float power = bridgeNight.x * bridgeNight.w;
        if (power > 0.) {
          mat4 cabin = viewMatrix * shipWorld;
          vec3 ray = reflect(-geometryViewDir,geometryNormal);
          float gloss = 0.;
          for (int i=0; i<${lamps.length}; i++) {
            vec3 delta = (cabin*vec4(shades[i],1.)).xyz + vViewPosition;
            vec3 miss = delta - max(0.,dot(delta,ray))*ray;
            float y = dot(miss,cabin[1].xyz);
            float r2 = dot(miss,miss)+3.*y*y;
            gloss += (1.-smoothstep(.004,.041,r2))+.28*exp(-7.*r2);
          }
          float angle = 1.-clamp(dot(geometryViewDir,geometryNormal),0.,1.);
          float alpha = power*gloss*(.063+.16*angle*angle);
          diffuseColor.a = mix(diffuseColor.a,1.,alpha);
          outgoingLight = mix(outgoingLight,vec3(1.,.70,.39),alpha/diffuseColor.a);
        }
      #endif
      #include <opaque_fragment>
    `)
  }
}
