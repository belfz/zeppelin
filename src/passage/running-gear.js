// Coordinates belong to the prototype mesh, in metres above the deck.
// A common throw drives the four coupled wheels. The connecting rod swings
// on the second crank and pushes a crosshead that can only travel along X.
export const runningGear = /* glsl */ `
  attribute float _stroke, _pin, _finish;
  uniform float advance, paddle;
  mat2 rotateCrank(float angle){
    float c=cos(angle),s=sin(angle);
    return mat2(c,s,-s,c);
  }
  void moveLinkage(inout vec3 p,inout vec3 n){
    if(_stroke<.5) return;
    float angle = -advance/.93 + 1.570796327*step(p.z,0.);
    if(_stroke==1. || _stroke>4.5){
      vec2 centre=vec2(_pin,1.155);
      if(_stroke==5.){
        angle = -advance/.66;
        centre.y=.885;
      }
      if(_stroke==6.){
        centre=vec2(-4.,2.71);
        angle=paddle;
      }
      mat2 spin=rotateCrank(angle);
      p.xy=centre+spin*(p.xy-centre);
      n.xy=spin*n.xy;
      return;
    }
    vec2 throwXY=.414*vec2(cos(angle),sin(angle));
    vec2 pin=throwXY+vec2(-7.9,1.155);
    if(_stroke==2.) p.xy += throwXY - vec2(.414,0.);
    if(_stroke==3.){
      mat2 swing=rotateCrank(-asin(throwXY.y/4.494));
      p.xy=pin+swing*(p.xy-vec2(-7.486,1.155));
      n.xy=swing*n.xy;
    }
    if(_stroke==4.) p.x+=pin.x+sqrt(4.494*4.494-throwXY.y*throwXY.y)+2.992;
  }
`

// A sailing follows an ellipse at constant angular rate. Integrate the
// actual distance (not the angle) so the blades slow at each turn. The
// lookup is tiny, immutable and derived for each of the five lakes.
export function paddleAngle(x, z) {
  const count = 512
  const turn = 2 * Math.PI
  const table = new Float64Array(count + 1)
  let a = x,
    b = 0
  for (let i = 1; i <= count; i++) {
    const t = (i * turn) / count,
      u = x * Math.cos(t),
      v = z * Math.sin(t)
    table[i] = table[i - 1] + Math.hypot(u - a, v - b)
    a = u
    b = v
  }
  return (theta) => {
    const phase = theta / turn
    const lap = Math.floor(phase)
    const index = (phase - lap) * count
    const i = Math.min(count - 1, Math.floor(index))
    const length = table[count] * lap + table[i] + (table[i + 1] - table[i]) * (index - i)
    return -(length / 3.65) % turn
  }
}
