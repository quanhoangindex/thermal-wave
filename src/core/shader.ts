export const VERTEX = `attribute vec2 a;
varying vec2 vUv;
void main(){vUv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;

// One full-screen pass:
// 1. domain-warped noise makes the heat field (noise displaced by noise, displaced by noise)
// 2. the title (a blurred core + a wide glow, packed in R and G) melts along the same flow
// 3. everything becomes one 0..1 "temperature" that is looked up in the palette ramp
export const FRAGMENT = `precision highp float;
varying vec2 vUv;
uniform sampler2D uText,uPal;
uniform vec2 uRes,uMouse;
uniform float uTime,uWarp,uScale,uMelt,uTextHeat,uHalo,uGrain,uReveal,uBg,uSeed,uOutline,uMouseAmt;

float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+vec2(17.1,9.7);a*=.5;}return s;}

void main(){
  vec2 uv=vUv,asp=vec2(uRes.x/uRes.y,1.);
  vec2 p=(uv-.5)*asp*uScale+uSeed;
  float t=uTime;
  vec2 q=vec2(fbm(p+vec2(0.,t*.11)),fbm(p+vec2(5.2,1.3)-t*.09));
  vec2 r=vec2(fbm(p+uWarp*q+vec2(1.7,9.2)+t*.13),fbm(p+uWarp*q+vec2(8.3,2.8)-t*.1));
  float f=fbm(p+uWarp*r);
  float d=f-.5;
  float bg=uBg+(d<0.?d*2.9:d*.75);           // deep cold troughs, a gentle hot side

  vec2 tx=texture2D(uText,uv+(r-.5)*.045*uMelt).rg;
  float rv=smoothstep(0.,.35,uReveal*1.35-(1.-f)*.35);   // the title melts in where the field is hottest first
  float core=tx.r*rv,glow=tx.g*rv;
  float edge=1.-abs(2.*core-1.);
  edge=smoothstep(.12,.85,edge)*step(.004,core);
  float fill=smoothstep(.15,.75,core);
  float mask=mix(fill,edge,uOutline);
  float cold=mix(max(glow-core,0.),glow*(1.-edge),uOutline);
  float v=bg-uHalo*.62*cold;
  v=mix(v,uTextHeat,mask);

  vec2 m=(uv-uMouse)*asp;
  v+=exp(-dot(m,m)*14.)*.3*uMouseAmt;          // a warm hand passing the camera
  v+=(h(uv*uRes+fract(t)*91.7)-.5)*uGrain;

  vec3 col=texture2D(uPal,vec2(clamp(v,.002,.998),.5)).rgb;
  col+=(h(gl_FragCoord.xy+t)-.5)/255.;         // dither: no banding in the soft gradients
  gl_FragColor=vec4(col,1.);
}`;
