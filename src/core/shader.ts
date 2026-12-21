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
uniform vec2 uRes,uMouse,uOrigin;
uniform float uTime,uWarp,uScale,uMelt,uTextHeat,uHalo,uGrain,uReveal,uBg,uSeed,uOutline,uMouseAmt,uPattern;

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
  float bg=uBg+(d<0.?d*2.9:d*.75);           // flow: deep cold troughs, a gentle hot side
  if(uPattern>.5){
    // wave patterns: a periodic wave, wobbled by the same flow, so they still breathe like heat
    vec2 o=(uv-uOrigin)*asp;
    float wob=(q.x+q.y-1.)*.09*uWarp+(f-.5)*.06,k=uScale*.62,ph=0.,env=1.,lobe;
    if(uPattern<1.5){                          // ripple: arcs fanning out from a source
      float rr=length(o*vec2(.78,1.))*k+wob;
      env=smoothstep(1.5,.3,abs(atan(o.x,o.y)))*mix(.55,1.,smoothstep(.05,1.,rr))*smoothstep(2.4,1.6,rr);
      ph=pow(max(rr,0.),.8)*30.-t*3.;            // the arcs spread wider as they travel
    }else if(uPattern<2.5){                    // rings: full circles from a centre
      float rr=length(o)*k+wob;
      env=mix(.4,1.,smoothstep(1.7,.1,rr));
      ph=rr*18.-t*3.;
    }else if(uPattern<3.5){                    // bands: stacked heat layers rolling upward
      env=mix(.55,1.,f);
      ph=(o.y*k+wob*1.4+sin(o.x*k*2.2+t*.7)*.08)*20.-t*2.;
    }else if(uPattern<4.5){                    // swirl: a spiral vortex
      float rr=length(o)*k+wob;
      env=smoothstep(2.3,.2,rr)*mix(.5,1.,smoothstep(0.,.45,rr));
      ph=atan(o.y,o.x)*3.+rr*14.-t*2.4;
    }else if(uPattern<5.5){                    // interference: two sources, a moire of crossing waves
      float r1=length(o+vec2(.32,0.))*k+wob,r2=length(o-vec2(.32,0.))*k+wob;
      env=mix(.5,1.,smoothstep(2.4,.3,min(r1,r2)));
      ph=-1.;
      lobe=pow(clamp(.25*(cos(r1*20.-t*3.)+cos(r2*20.-t*3.))+.5,0.,1.),1.6);
    }else if(uPattern<6.5){                    // contour: the flow drawn as topographic isobands
      env=smoothstep(.2,.7,f)*.85+.15;
      ph=f*34.-t*1.4;
    }else{                                     // flames: fire licking up from the bottom edge, with embers
      vec2 g=vec2(uv.x*asp.x,uv.y)*k*2.2;
      float body=(1.-uv.y)*1.3-.36+(fbm(vec2(g.x*1.6,g.y-t*2.6)+q*.8*uWarp)-.5)*1.5+(fbm(vec2(g.x*3.2+4.,g.y*1.4-t*3.8))-.5)*.6;
      vec2 e=vec2(uv.x*asp.x*13.,uv.y*9.-t*2.2);
      e.x+=sin(e.y*.9+t*1.7)*.35;               // sparks sway as they rise
      vec2 id=floor(e),sp=(vec2(h(id+3.1),h(id+7.7))-.5)*.6;
      float hs=h(id+uSeed);
      ph=-1.;
      lobe=pow(clamp(body,0.,1.),1.25)*.9+step(.86,hs)*smoothstep(.13,0.,length(fract(e)-.5-sp))*smoothstep(1.,.25,uv.y)*(.6+.4*sin(t*9.+hs*40.))*1.3;
    }
    if(ph!=-1.)lobe=pow(.5+.5*cos(ph),1.35);
    bg=.035+(f-.5)*.08+lobe*env*clamp(uBg*1.6,0.,1.15);
    f=mix(f,lobe,.6);
  }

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
