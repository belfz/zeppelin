// The direction and visibility of the lunar beam come from the full
// hull depth pass. Only diffuse sky and grazing reflections use the
// smaller opening model here. Coordinates are metres above A Deck.
export const saloonNatural = /* glsl */ `
  float watch = 0.;
  float adaptation = 1.;
  vec3 contact = vec3(1.);
  {
    vec3 p = shipPosition + vec3(125.,16.,0.);
    mat3 shipView = mat3(viewMatrix) * mat3(shipWorld);
    vec3 n = transpose(shipView) * geometryNormal;
    float side = abs(p.z);
    // At the two open ends of the cabin block the same carpet crosses
    // both lighting zones. Keep the narrow transition only at the wall.
    float width = .05+1.24*smoothstep(0.,.82,abs(p.x-79.)-11.);
    float outer = smoothstep(5.69-width,5.69+width,abs(p.z+.046*n.z));
    float inner = 1.-outer;
    watch = watchLight.x;
    #ifdef TONE_MAPPING
      adaptation = mix(1.,watchLight.z,watch);
    #endif
    contact = mix(vec3(1.),saloonContactAt(shipPosition,n),watch);
    if (watch > 0.) {
      // The window slopes away above the handrail. The sill, ceiling
      // and the ends of the bank cut down the visible arc of sky.
      float lunar = watchLight.y*outer;
      float window = smoothstep(5.7,12.6,side);
      float span = 1.-smoothstep(11.,16.,abs(p.x-79.));
      float opening = smoothstep(.08,1.3,p.y)*(1.-smoothstep(1.8,2.95,p.y));
      float facing = max(0.,dot(n,vec3(0.,.39,sign(p.z)*.92)));
      float canopy = (.24+.76*span) * (.17+.83*window)
        * (.36+.64*opening+.32*max(n.y,0.)) * (.44+1.12*facing);
      float foot = smoothstep(.02,.21,p.y);
      float ambient = (.0018+.012*canopy)*(.54+.46*max(foot,n.y));
      vec3 sky = vec3(.45,.69,1.) * (ambient + lunar*(.00085+.013*canopy));
      // The central block has no windows. Dark wood and bedding are
      // outlined by weak local scatter, never by a sky probe in the saloon.
      float aisle = 1.-smoothstep(1.34,1.56,side);
      float corner = smoothstep(.01,.27,p.y);
      float scatter = (.00145+.00092*aisle)*(.6+.4*max(corner,n.y));
      sky = mix(sky,vec3(.59,.75,1.)*scatter*(1.+.38*n.y),inner);
      vec3 albedo = material.diffuseColor;
      float grey = dot(albedo,vec3(.2126,.7152,.0722));
      vec3 fill = mix(albedo,vec3(grey),.76)*sky;
      vec3 v = transpose(shipView)*geometryViewDir;
      vec3 ray = reflect(-v,n);
      float edge = 1.-clamp(dot(n,v),0.,1.);
      float lobe = (1.-smoothstep(.06,.68,abs(ray.y-.08))) * max(0.,ray.z*sign(p.z));
      float gloss = 1.-.86*material.roughness;
      vec3 glint = vec3(.48,.71,1.)*(.44+.56*window)*(.007*lobe+.014*edge*edge)
        * gloss*(.57+.43*opening)*(1.+lunar);
      glint = mix(glint,vec3(.57,.74,1.)*gloss*(.00135+.0115*edge*edge),inner);
      reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse,fill*adaptation,watch)*contact.x;
      // The reflection probe lives on the port side. Suppress that return
      // on the far side of the solid cabin block when the dining lights go out.
      reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular,
        glint*adaptation + .16*outer*reflectedLight.indirectSpecular, watch)*contact.x;
      // Silvery light through the mullions. Keep the low Moon's grazing
      // incidence on the carpet and preserve colour in electric light.
      float value = dot(reflectedLight.directDiffuse,vec3(.2126,.7152,.0722));
      vec3 shaft = mix(reflectedLight.directDiffuse,value*vec3(.48,.82,1.48),.87);
      float strength = 3.2 + 5.2*max(n.y,0.) + .8*(adaptation-1.);
      reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse,shaft*strength,watch*lunar)*contact.x;
      reflectedLight.directSpecular *= 1.+watch*lunar*.55;
      float shelter = 1.-watch*inner;
      reflectedLight.directDiffuse *= shelter;
      reflectedLight.directSpecular *= shelter;
    }
  }
`

// A single atlas separates the hemispherical floor contact, ceiling
// globes and the smaller fittings. Both direct terms use live switch power.
export const saloonFixture = /* glsl */ `
  #ifdef SALOON
    // Feather the shadow of each end partition where a centre globe
    // shines past its corner onto the outboard strip of carpet.
    if (abs(bulb.z)<5.7 && abs(surface.z)>5.6 && abs(bulb.x+46.)>11.) {
      float end = smoothstep(0.,.72,abs(surface.x+46.)-11.);
      warm *= mix(1.,end,smoothstep(5.6,5.81,abs(surface.z)));
    }
    if (watch>0.) {
      bool globe = bulb.y > -13.5;
      bool writing = bulb.w < 1.5 && bulb.z > 5.7;
      bool sconce = axis.z > .9;
      bool wash = abs(bulb.z)<5.7 && abs(bulb.y+13.71)<.01;
      float shade = globe ? contact.y : contact.z;
      float lamp = 1.28;
      if (writing) {
        // The green shade is 34 cm long over a desk 0.81 m deep.
        // Shape the pool along the tube and stop it at the desktop.
        vec3 tube = delta;
        tube.x -= clamp(delta.x,-.14,.14);
        float beam = tube.y*inversesqrt(max(.0001,dot(tube,tube)));
        cone = mix(cone,smoothstep(.22,.74,beam),watch);
        pool = mix(pool,exp(-3.1*dot(tube.xz,tube.xz)),watch);
        lamp = 2.3*smoothstep(-15.27,-15.21,shipPosition.y);
      } else if (sconce) {
        // The striped vertical glass throws a fan up and down the plaster.
        float wall = exp(-2.2*delta.x*delta.x);
        cone = mix(cone,.44*cone + wall*(.38+.96*ray.y*ray.y),watch);
        lamp = 1.62;
      } else if (wash) {
        // The tubular lamp follows the long edge of the washstand mirror.
        vec3 tube = delta;
        tube.z -= clamp(delta.z,-.27,.27);
        float beam = -dot(tube,axis.xyz)*inversesqrt(max(.0001,dot(tube,tube)));
        cone = mix(cone,smoothstep(.04,.62,beam),watch);
        pool = mix(pool,exp(-.85*dot(tube.xz,tube.xz)),watch);
        lamp = 1.78;
      } else if (globe) {
        pool = mix(pool,exp(-7.5*radial*radial),watch);
      }
      vec3 tint = globe ? vec3(1.,.92,.82) : vec3(1.,.83,.63);
      if (wash) tint = vec3(1.,1.02,1.07);
      warm *= mix(vec3(1.),tint,watch)*(1.+.085*(adaptation-1.));
      intensity *= shade*mix(1.,lamp,watch);
    }
  #endif
`

export const saloonBounce = /* glsl */ `
  #ifdef SALOON
    bounce *= mix(1.,.57,watch)*contact.x;
  #endif
`

// Ray to the two ranks of opal diffusers above each rail. Intersect the
// ceiling once and test the nearest pair, including the short forward bay.
// This gives a moving reflection without drawing a second scene in the glass.
export function panorama(glow, holdFeed, watchLight, shipWorld) {
  return (shader) => {
    Object.assign(shader.uniforms, { windowGlow: glow, holdFeed, watchLight, shipWorld })
    shader.vertexShader =
      'varying vec3 paneAt;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\npaneAt = position;',
      )
    shader.fragmentShader =
      /* glsl */ `
      varying vec3 paneAt;
      uniform vec2 windowGlow;
      uniform vec3 holdFeed;
      uniform mat4 shipWorld;
      uniform vec4 watchLight;
    ` +
      shader.fragmentShader
        .replace(
          '#include <emissivemap_fragment>',
          /* glsl */ `
        #include <emissivemap_fragment>
        float sidePower = paneAt.z > 0. ? windowGlow.x : windowGlow.y;
        if (paneAt.x > 0.) {
          sidePower = .75 * holdFeed.z * (1.-smoothstep(holdFeed.x,holdFeed.y,paneAt.x));
        }
        totalEmissiveRadiance *= sidePower;
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          /* glsl */ `
        #ifdef TONE_MAPPING
          if (watchLight.x>0. && paneAt.x>0.) {
            diffuseColor.a *= mix(1.,.24+.32*sidePower,watchLight.x);
          } else if (watchLight.x>0.) {
            diffuseColor.a *= mix(1.,.24+.32*sidePower,watchLight.x);
            vec3 ray = transpose(mat3(viewMatrix)*mat3(shipWorld)) * reflect(-geometryViewDir,geometryNormal);
            if (ray.y>.08 && sidePower>0.) {
              vec3 hit = paneAt + ray*((-13.22-paneAt.y)/ray.y);
              float bulb = hit.x < -59. ? -60. : clamp(round((hit.x+58.)/3.)*3.-58.,-58.,-34.);
              float dx = hit.x-bulb, dz = abs(abs(hit.z)-8.86)-1.5;
              float r2 = dx*dx+dz*dz;
              float glow = (1.-smoothstep(.007,.041,r2))+.16*exp(-5.*r2);
              float alpha = .113*sidePower*watchLight.x*glow;
              diffuseColor.a = mix(diffuseColor.a,1.,alpha);
              outgoingLight = mix(outgoingLight,vec3(1.,.69,.36),alpha/max(.001,diffuseColor.a));
            }
          }
        #endif
        #include <opaque_fragment>
      `,
        )
  }
}
