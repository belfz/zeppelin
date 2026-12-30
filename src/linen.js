export function linen(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    float angle=vMapUv.y*6.2831853;
    float top=cos(angle);
    // Indirect sky light falls off toward the keel.
    outgoingLight*=mix(vec3(.39,.46,.54),vec3(1.15,1.12,1.06),smoothstep(-.96,.5,top));
    outgoingLight*=1.+.037*sin(angle*36.);
    #include <opaque_fragment>`,
  )
}
