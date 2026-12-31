export const railBrass = 0xc98e39

// The sky probe deliberately excludes the ship. Mask its specular term
// with the same ellipsoid as the pad shadow and a softer, darker reflection
// below the horizon. Both the hinged stair and the shore rail use this.
export const railLight = /* glsl */ `
  vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
  vec3 pRail=(cameraPosition-transpose(mat3(viewMatrix))*vViewPosition)/vec3(125.,21.,21.);
  vec3 dRail=normalize(ray/vec3(125.,21.,21.));
  float hull=smoothstep(.86,1.08,length(pRail+max(0.,dot(-pRail,dRail))*dRail));
  float clearSky=smoothstep(-.075,.18,ray.y);
  float reflection=mix(.14,1.85,clearSky)*mix(.21,1.,hull);
  outgoingLight += reflectedLight.indirectSpecular*(reflection-1.);
`
