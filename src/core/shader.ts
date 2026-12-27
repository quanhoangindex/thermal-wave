export const VERTEX = `attribute vec2 a;
varying vec2 vUv;
void main(){vUv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;

// Noise is displaced by noise, displaced by noise: that is the heat field, and it is the expensive part.
// The title (a blurred core + a wide glow, packed in R and G) melts along the same flow, and everything becomes
// one 0..1 "temperature" that is looked up in the palette ramp.
// - The clean look does all of it in one pass, CLEAN.
// - The textures first draw the field small, FIELD (it is soft, so a small one looks the same), then read it back
//   in TEXTURED, which decides how the temperature is drawn: in dots, as lines, through glass...
const HEAD = `precision highp float;
varying vec2 vUv;
uniform sampler2D uText,uPal;
uniform vec2 uRes,uMouse,uOrigin;
uniform float uTime,uWarp,uScale,uMelt,uTextHeat,uHalo,uGrain,uReveal,uBg,uSeed,uOutline,uMouseAmt,uPattern,uTexture,uCell,uStops;
float gMask,gCold;                                 // where the title is, left behind by temp()

float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+vec2(17.1,9.7);a*=.5;}return s;}

`;

// the heat field at one point: temperature, how hot the flow is there, and which way it pushes the title
const FIELD_FN = `
vec4 field(vec2 uv){
  vec2 asp=vec2(uRes.x/uRes.y,1.);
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
  return vec4(bg,f,r-.5);
}
`;

// the title on top of the field: the temperature, 0 cold to 1 hot
const TEMP_FN = `
float temp(vec2 uv,vec4 F){
  vec2 asp=vec2(uRes.x/uRes.y,1.);
  float bg=F.x,f=F.y;
  vec2 tx=texture2D(uText,uv+F.zw*.045*uMelt).rg;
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
  gMask=mask;gCold=uHalo*cold;
  return v;
}


vec3 pal(float v){return texture2D(uPal,vec2(clamp(v,.002,.998),.5)).rgb;}
`;

export const CLEAN = HEAD + FIELD_FN + TEMP_FN + `
void main(){
  float v=temp(vUv,field(vUv));
  v+=(h(vUv*uRes+fract(uTime)*91.7)-.5)*uGrain;
  vec3 col=pal(v);
  col+=(h(gl_FragCoord.xy+uTime)-.5)/255.;     // no banding in the soft gradients
  gl_FragColor=vec4(col,1.);
}`;

// the field, squeezed into the four 8-bit channels of a texture
export const FIELD = HEAD + FIELD_FN + `
void main(){
  vec4 F=field(vUv);
  gl_FragColor=vec4((F.x+.25)/1.5,F.y,F.zw+.5);
}`;

export const TEXTURED = HEAD + TEMP_FN + `
uniform sampler2D uField;
vec4 unpack(vec4 c){return vec4(c.x*1.5-.25,c.y,c.zw-.5);}
float b2(vec2 a){a=floor(a);return fract(a.x*.5+a.y*a.y*.75);}
float bayer(vec2 a){return (b2(a*.25)*.25+b2(a*.5))*.25+b2(a);}
vec3 ink(float v){vec3 p=pal(0.);return mix(pal(v),pal(1.),.8*smoothstep(.45,.65,dot(p,vec3(.33,.34,.33))));} // readable on light palettes too
// 5 x 5 characters, one bit per dot, from light to dense
float glyph(float k,vec2 q){
  float n=k<1.?0.:k<2.?4096.:k<3.?65600.:k<4.?163153.:k<5.?15255086.:k<6.?13121101.:k<7.?15252014.:11512810.;
  if(q.x<0.||q.x>4.||q.y<0.||q.y>4.)return 0.;
  return mod(floor(n/exp2(q.x+5.*q.y)),2.);
}
// two neighbouring palette stops and how far between them, with flat zones around each stop
vec2 steps(float v){float N=uStops-1.,x=clamp(v,0.,.9999)*N;return vec2(floor(x),clamp((fract(x)-.5)*1.3+.5,0.,1.));}

void main(){
  vec2 uv=vUv,fc=gl_FragCoord.xy,asp=vec2(uRes.x/uRes.y,1.),at=uv,g=vec2(0.),id=vec2(0.),k,p,w=vec2(0.);
  float t=uTime,N=uStops-1.,X=uTexture,c=1.,l=0.,a=0.,b=0.,v;
  mat2 R=mat2(.8660254,.5,-.5,.8660254);
  // 1. where to read the heat: at the dot's centre, through the glass, along the fold
  if(X>1.5&&X<2.5||X>3.5&&X<4.5){              // dither, pixel: one reading per block
    c=max(1.,floor(uCell*(X<3.?3.:14.)+.5));
    g=floor(fc/c);at=(g+.5)*c/uRes;
  }else if(X>2.5&&X<3.5){                      // halftone: a grid turned 30 degrees
    c=max(3.,uCell*7.);
    g=R*fc/c;id=floor(g)+.5;
  }else if(X>5.5&&X<6.5){                      // ascii: cells of 6 x 7 dots
    c=max(1.,floor(uCell*1.9+.5));w=vec2(6.,7.)*c;
    g=floor(fc/w);at=(g+.5)*w/uRes;
  }else if(X>6.5&&X<7.5){                      // ribbed: every flute squeezes a wider slice
    c=max(6.,uCell*30.);
    l=fract(fc.x/c)-.5;
    at=vec2((floor(fc.x/c)+.5+l*1.9)*c/uRes.x,uv.y+(l*l-.08)*.14);
  }else if(X>7.5&&X<8.5){                      // smoke: billows rising
    p=(uv-.5)*asp*uScale*1.7+uSeed*1.3;
    w=vec2(fbm(p*1.6+vec2(0.,-t*.5)),fbm(p*1.6+vec2(4.7,2.1-t*.4)));
    a=fbm(p*2.6+w*2.4+vec2(0.,-t*.7));b=fbm(p*6.+w*3.+vec2(2.,-t*1.1));
    at=uv+(w-.5)*.2;
  }else if(X>8.5&&X<9.5){                      // silk: long diagonal folds
    p=(uv-.5)*asp*uScale*.9;
    vec2 e=vec2(p.x*.82+p.y*.57,p.y*.82-p.x*.57);
    float z=fbm(vec2(e.x*.9+uSeed,e.y*1.6-t*.35)),y=e.y*7.+z*9.+sin(e.x*1.7+t*.5)*.9;
    a=sin(y);b=sin(y*2.7+z*7.);
    at=uv+vec2(-.57,.82)*(a*.030+b*.010);
  }else if(X>9.5){                             // liquid: metal folding over itself
    p=(uv-.5)*asp*uScale*1.25+uSeed*.1;
    for(int i=1;i<5;i++){float q=float(i);p+=.62/q*sin(p.yx*q*1.45+vec2(t*.6,-t*.5)+q*1.9);}
    at=uv+sin(p*1.7)*.02;
  }
  v=temp(at,unpack(texture2D(uField,at)));
  float film=(h(uv*uRes+fract(t)*91.7)-.5)*uGrain,free=1.-gMask*.8;
  vec3 col;
  // 2. how to draw it
  if(X<1.5){                              // grain: the colours scatter into each other
    g=floor(fc/max(1.,floor(uCell*1.1+.5)));
    col=pal(v+(h(g+3.1)+h(g*1.7+9.2)-1.)*.3*(1.-.55*gMask));
  }else if(X<2.5){k=steps(v);col=pal((k.x+step(bayer(g)+.008,k.y))/N);}
  else if(X<3.5){
    k=steps(v);k.y=clamp((v*N-k.x-.5)*1.25+.5,0.,1.);a=.75/c;b=sqrt(k.y)*.72;
    col=mix(pal(k.x/N),pal((k.x+1.)/N),smoothstep(b+a,b-a,length(g-id))*step(.015,k.y));
  }else if(X<4.5)col=pal(v+(h(g+1.7)-.5)*.045);
  else if(X<5.5){                              // lines: engraving, thick where it is hot
    c=max(4.,uCell*7.);
    l=abs(fract((fc.y+fc.x*.18)/c+v*5.)-.5)*2.;b=mix(.12,.94,smoothstep(.02,.9,v));a=clamp(3./c,.1,.5);
    col=mix(pal(0.),ink(max(v,.3)),smoothstep(b+a,b-a,l));
  }else if(X<6.5){
    v=clamp(v,0.,1.);
    p=floor(fract(fc/w)*vec2(6.,7.))-vec2(0.,1.);
    col=mix(mix(pal(0.),pal(v),.16),ink(min(1.,v*.8+.24)),glyph(floor(pow(v,.75)*7.99),vec2(4.-p.x,p.y)));
  }else if(X<7.5){
    col=pal(v+film)*(1.-.26*smoothstep(.22,.5,l));
    col+=.13*smoothstep(-.36,-.5,l)*(1.-col*.5);
  }else if(X<8.5)col=pal(v+((a-.47)*.85+(b-.47)*.32)*free+film)*mix(1.,mix(.62,1.16,smoothstep(.2,.68,a*.6+b*.4)),free);
  else if(X<9.5){
    col=pal(v+(a*.15+b*.03)*free+film)*(1.-.15*free*smoothstep(.1,-1.,a));
    col+=free*(.20*pow(max(a,0.),7.)+.04*pow(max(b,0.),6.));
  }else{
    a=sin(p.x*3.4+p.y*2.4+v*3.4)*.5+.5;
    col=pal(mix(pow(a,2.1)*1.12-.06-gCold,uTextHeat,gMask)+film)+pow(1.-abs(2.*a-1.),5.)*.16*(1.-gMask);
  }
  col+=(h(fc+t)-.5)/255.;                      // no banding in the soft gradients
  gl_FragColor=vec4(col,1.);
}`;
