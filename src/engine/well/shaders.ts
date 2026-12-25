import { D, EDGE, HT, LAMP, SC, YARD } from './constants';

const VS = (body: string) => `varying vec3 vP,vN;
vec2 rot(vec2 v,float a){float s=sin(a),c=cos(a);return vec2(c*v.x+s*v.y,c*v.y-s*v.x);}
vec3 turned(mat4 m,vec3 n){vec3 a=m[0].xyz,b=m[1].xyz,c=m[2].xyz,k=cross(b,c);return normalize((k*n.x+cross(c,a)*n.y+cross(a,b)*n.z)*sign(dot(a,k)));}
void place(vec3 p,vec3 n){vP=p;vN=n;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}
${body}`;
export const VSTONE = VS(`attribute vec3 aP,aS,aI;varying vec3 vB,vS,vI;void main(){vB=position;vS=aS;vI=aI;place(aP+position*aS,normal);}`);
export const VINST = VS(
  `attribute float tone;attribute vec3 aC;varying float vT;varying vec3 vC;void main(){vT=tone;vC=aC;place((instanceMatrix*vec4(position,1.)).xyz,turned(instanceMatrix,normal));}`,
);
/* Whoever moves by themselves. joint is what turns with each step: how far, and the height and depth it turns about; the last of it is how far it sways. aW is where in their step they are, and how fast they go.
   People wear aC and aE; the rest of them has colours of its own. */
export const VWALK =
  VS(`attribute float tone;attribute vec4 joint;attribute vec3 aC,aE;attribute vec2 aW;uniform float uTime;varying float vT;varying vec3 vC;void main(){float a=aW.x+uTime*aW.y,s=sin(a),t=joint.x*s,c=cos(t),d=sin(t);vec3 p=position,n=normal;vec2 q=p.yz-joint.yz;
  if(joint.x!=0.){p.yz=joint.yz+vec2(c*q.x+d*q.y,c*q.y-d*q.x);n.yz=vec2(c*n.y+d*n.z,c*n.z-d*n.y);p.y+=step(joint.y,.7)*.05*max(0.,cos(a)*sign(joint.x));}else if(joint.y>0.)p.z*=1.+.3*abs(s)*max(0.,1.-p.y/joint.y);
  p.x+=joint.w*sin(a-.7);vT=tone<3.5?tone:0.;vC=tone<3.5?aC:tone<4.5?aE:tone<5.5?vec3(.97,.94,.90):tone<6.5?vec3(1.,.50,.07):tone<7.5?vec3(.16,.06,.11):vec3(.48,.24,.13);
  place((instanceMatrix*vec4(p,1.)).xyz,turned(instanceMatrix,n));}`);
/* the elephant and the camel: every point of them goes along with two of their bones (beasts.ts) */
export const BONES = 12;
export const VBEAST = VS(
  `attribute float tone;attribute vec3 aC,bone;uniform mat4 uBone[${BONES}];varying float vT;varying vec3 vC;void main(){vT=tone;vC=aC;mat4 m=instanceMatrix*(uBone[int(bone.x+.5)]*(1.-bone.z)+uBone[int(bone.y+.5)]*bone.z);place((m*vec4(position,1.)).xyz,turned(m,normal));}`,
);
/* the little darkness under whoever stands on a ledge */
export const VUNDER = VS(`varying vec2 vU;void main(){vU=uv*2.-1.;place((instanceMatrix*vec4(position,1.)).xyz,vec3(0.,1.,0.));}`);
export const FUNDER = 'precision highp float;varying vec2 vU;void main(){gl_FragColor=vec4(.07,.02,.10,.6*smoothstep(1.,.2,length(vU)));}';
export const VMESH = VS(`attribute float tone;varying float vT;varying vec2 vU;void main(){vT=tone;vU=uv;place(position,normal);}`);

/* light moving on whatever stands close to the water */
const CAUSTIC = `vec3 caustic(){float near=smoothstep(3.6,0.,vP.y+${D.toFixed(2)});if(near<=0.)return vec3(0.);vec2 q=vec2(vP.x+vP.y*.7,vP.z-vP.y*.6)*.9;float k=0.;for(int i=0;i<3;i++){float a=float(i)*2.1;vec2 d=vec2(cos(a),sin(a));k+=sin(dot(q,d)*2.1+uTime*(.9+float(i)*.2)+sin(dot(q,d.yx)*1.3-uTime*.6)*1.4);}return uWb*pow(max(0.,1.-abs(k)*.55),3.5)*near*.13;}`;
/* how much of a light reaches a point, from that light's own view of the well */
const LOOK = `float look(sampler2DShadow m,vec4 s,float wide,float bias){vec3 c=s.xyz*.5+.5;if(c.x<.002||c.y<.002||c.x>.998||c.y>.998)return 1.;float r=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)r+=texture(m,vec3(c.xy+vec2(x,y)*wide,c.z-bias));return r/9.;}`;

/* The light of one hour. With PLATE defined it is for the drawings that are made once and kept: finer shadows, and true light from the sky (uAh, seen from a different part of it in every pass).
   Those also remember, in alpha, how much of the light is the sun's, so that someone walking by can still cast a shadow on them.
   hash() is worked out in whole numbers, because every graphics chip does those alike: the pictures were drawn on another one than the visitor's, and have to look the same. */
export const LIGHT = `
precision highp float;precision highp int;precision highp sampler2DShadow;
uniform vec3 uR[9];uniform vec3 uSun,uSky,uDir,uLip,uWb;uniform float uLamp,uTime,uTx;uniform mat4 uSM;uniform sampler2DShadow uSh;uniform vec4 uDim,uFar,uNear;varying vec3 vP,vN;
float sunny=0.;
float hash(vec3 p){uvec3 q=uvec3(ivec3(floor(p)))*uvec3(1597334673U,3812015801U,2798796415U);return float((q.x^q.y^q.z)*1597334673U)*2.3283064e-10;}
vec3 ramp(float t){t=clamp(t,0.,7.999);int i=int(t);return mix(uR[i],uR[i+1],fract(t));}
${LOOK}${CAUSTIC}
#ifdef PLATE
uniform mat4 uAM;uniform sampler2DShadow uAh;uniform float uAx,uAll;
#define KEEP sunny
float shadow(){return look(uSh,uSM*vec4(vP+normalize(vN)*.035,1.),uTx,.0004);}
#else
#define KEEP 1.
float shadow(){return look(uSh,uSM*vec4(vP+normalize(vN)*.09,1.),uTx*1.3,.0009);}
#endif
/* The yard this is in, if any: the level of the ledge behind it, or 0. Of the far yards and of the near ones we get where they begin and end along the wall, their back, and where the ledges beside them end */
vec4 yard(){return vP.z<0.?uFar:uNear;}
float court(){vec4 y=yard();vec2 a=abs(vP.xz),in_=uDim.xy-${YARD}.*uDim.zw;float t=-vP.y/${HT},b=vP.z<0.?3.:4.;return a.x<y.y+.02&&a.y<y.z+.02&&a.y>y.w&&a.x>(a.y>in_.y?y.x-.02:in_.x)&&t>b+.02&&t<${YARD}.05?b:0.;}
/* the lanterns on its back wall */
float lantern(){vec3 d=vec3((fract(vP.x/${LAMP})-.5)*${LAMP},vP.y+${(YARD * HT - 2).toFixed(2)},abs(vP.z)-uFar.z+.3);return 1.25/(1.+.62*dot(d,d));}
float lampAt(float i){float dy=vP.y+i*${HT}-.35;vec2 h=uDim.xy-i*uDim.zw;vec2 a=vec2((fract(vP.x/${LAMP})-.5)*${LAMP},abs(vP.z)-h.y-${EDGE}),b=vec2((fract(vP.z/${LAMP})-.5)*${LAMP},abs(vP.x)-h.x-${EDGE});
  float fa=step(abs(vP.x),h.x),fb=step(abs(vP.z),h.y);return fa/(1.+2.6*(dot(a,a)+dy*dy))+fb/(1.+2.6*(dot(b,b)+dy*dy));}
vec3 light(vec3 base,vec3 n){float t=-vP.y/${HT},ti=floor(t-.02);float in_=court();bool c_=in_>0.;vec2 w=c_?yard().yz:uDim.xy-max(ti,0.)*uDim.zw;float wd=min(w.x-abs(vP.x),w.y-abs(vP.z));
  float ao=vN.y>.5?mix(.50,1.,smoothstep(-.1,1.25,wd)):mix(.52,1.,1.-smoothstep(.05,1.,c_?(t-in_)/(6.-in_):fract(t-.002)));float open=mix(1.,.62,clamp(t/8.,0.,1.));
#ifdef PLATE
  if(uAll>.5)ao=mix(ao,1.,.5)*mix(.66,1.26,look(uAh,uAM*vec4(vP+normalize(vN)*.06,1.),uAx*2.2,.0012));
#endif
  vec3 amb=uSky*ao*open*(.86+.14*n.y)*(1.+.13*n.x+.07*n.z),s=uSun*max(dot(n,uDir),0.)*1.35*shadow();
  vec3 c=base*(amb+s);c+=base*base*max(0.,1.-ao)*.10;
  const vec3 see=vec3(.3,.59,.11);sunny=dot(s,see)/(dot(amb+s,see)+1e-4);
  if(uLamp>0.){float f=floor(t+.02),g=c_?lampAt(6.)+(vP.z<0.?lantern():0.):lampAt(f)+lampAt(f+1.);c+=(base*.55+vec3(.16,.09,.05))*vec3(1.35,.78,.30)*g*uLamp;}
#ifndef PLATE
  c+=caustic();
#endif
  vec3 hot=max(c-.72,0.);return min(c,.72)+.28*(1.-exp(-hot/.28));}`; // the brightest stone keeps its colour instead of burning out to white

/* Surface detail, all worked out from the position in the well. A carving is a height in the well's own units; bump() turns the way it slopes into light and shade. */
const CARVE = `
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=vec4(hash(vec3(i,0.)),hash(vec3(i+vec2(1.,0.),0.)),hash(vec3(i+vec2(0.,1.),0.)),hash(vec3(i+1.,0.)));return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
vec2 face(){vec3 a=abs(vN);return a.y>.5?vP.xz:a.x>.5?vP.zy:vP.xy;}
float line(float d,float w){float f=fwidth(d)+1e-4;return (1.-smoothstep(w,w+f,abs(d)))*clamp(w*2.2/f,0.,1.);}
vec3 bump(vec3 n,float h){vec3 x=dFdx(vP),y=dFdy(vP),a=cross(y,n),b=cross(n,x);float d=dot(x,a);vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(d)*n-g+n*1e-9);}
/* sandstone: broad stains, grain, and the odd pit */
vec3 grain(vec3 b,vec2 q,inout float h){float a=noise(q*1.3+7.),m=noise(q*5.1),f=noise(vec2(q.x*26.,q.y*19.)),p=smoothstep(.80,.95,noise(q*11.+3.));h+=.010*m+.003*f-.010*p;return b*(.89+.22*(a*.55+m*.3+f*.15))*(1.-.09*p);}
/* a row of pointed petals along u, in a band of height 1 */
float petals(vec2 q){float x=abs(fract(q.x)-.5)*2.,e=1.-pow(x,1.7)*.92-q.y,f=fwidth(e)+1e-3;return smoothstep(-f,f,e);}`;

export const FSTONE = `${LIGHT}${CARVE}varying vec3 vB,vS,vI;void main(){vec3 b=vI.z>1.5?uLip:ramp(vI.x);b*=vI.y;vec2 q=face();float H=0.;
  vec3 e=(.5-abs(vB))*vS,an=abs(vN);float m=min(min(an.x>.5?9.:e.x,an.y>.5?9.:e.y),an.z>.5?9.:e.z);float px=fwidth(m)+1e-4,ed=(1.-smoothstep(0.,max(.045,px),m))*clamp(.09/px,0.,1.);
  bool alongX=vS.x>vS.z;float u=alongX?vP.x:vP.z,across=alongX?vB.z*vS.z:vB.x*vS.x;bool kerb=vP.y<${(-D + 0.75).toFixed(2)}&&vI.z<.5&&vS.y>.4&&vS.y<.6;
  if(vI.z>1.5){                                   // the pale ledge edges: a moulding of lotus petals
    if(vN.y>.5){float v=.5-across/.26*sign(alongX?vP.z:vP.x),x=abs(fract(u/.36)-.5)*2.;float pt=petals(vec2(u/.36,v*1.15-.04));b=mix(b*vec3(.90,.66,.52),b*1.03,pt);b=mix(b,b*vec3(.80,.50,.42),line(v-.93,.035)*.8);H=pt*.045*sqrt(max(0.,1.-x*x*.9));
      float dx=(fract(u/.36)-.5)*.36,dy=(v-.24)*.26,dd=length(vec2(dx,dy)),dot_=1.-smoothstep(.030,.030+fwidth(dd)+1e-4,dd);b=mix(b,vec3(.80,.27,.30),dot_*.8);H+=dot_*.02;}
  }else if(kerb){                                 // the stone round the water: inlaid diamonds, polished flat
    if(vN.y>.5){float v=across/.42,c=abs(fract(u/.62)-.5)*.62/.42+abs(v),f=fwidth(c)+1e-3;float d1=1.-smoothstep(.36-f,.36,c),d2=1.-smoothstep(.20-f,.20,c),d3=1.-smoothstep(.09-f,.09,c);float t=abs(fract(u/.62+.5)-.5)*.62/.42+abs(v),tr=1.-smoothstep(.16-f,.16,t);
      b=mix(b,vec3(.10,.44,.47),d1);b=mix(b,vec3(1.,.80,.40),d2);b=mix(b,vec3(.76,.15,.36),d3);b=mix(b,vec3(.76,.15,.36),tr*.85);b=mix(b,b*.55,line(abs(v)-.43,.025));}
  }else if(vI.z<.5){                              // walls and landings: laid blocks, each its own tone, with worn shoulders and a sunk joint
    bool up=an.y>.5;float hi=up?.52:.40,row=up?floor(across/hi):floor(vP.y/hi),bw=up?1.05:.92,x=u/bw+row*.5,own=hash(vec3(floor(x),row,floor(vI.x)+.5));b*=.88+.24*own;
    float jx=bw*(.5-abs(fract(x)-.5)),jy=hi*(.5-abs(fract((up?across:vP.y)/hi)-.5)),j=min(jx,jy),f=fwidth(j)+1e-4;H=.040*smoothstep(0.,.055,j)+.012*own;b*=1.-.46*(1.-smoothstep(.010,.010+max(f,.012),j))*clamp(.03/f,0.,1.);
    if(up&&own>.80){                              // here and there a flower cut into the landing
      vec2 c=vec2((fract(x)-.5)*bw,(fract(across/hi)-.5)*hi);float r=length(c),a=atan(c.y,c.x),pe=.165*(.62+.38*abs(cos(a*4.))),fl=1.-smoothstep(pe-.012,pe+.004,r),eye=1.-smoothstep(.034,.042,r);H-=.030*fl*(1.-eye);b*=1.-.20*fl*(1.-eye);}
  }else{                                          // the flights of steps: worn treads, a raised diamond on every riser
    b*=.92+.16*hash(vec3(floor(u/.55),floor(vP.y/.2667+.01),floor(vI.x*9.)));
    if(an.y<.5){float c=abs(fract(u/.42)-.5)*.42+abs(vB.y*vS.y)*1.15,f=fwidth(c)+1e-4,ring=smoothstep(.100,.100-f,c)*clamp(.06/f,0.,1.);H=.026*clamp((.092-c)/.06,0.,1.);b*=1.-.12*ring;b*=1.+.20*(1.-smoothstep(.05-f,.05,c))*clamp(.03/f,0.,1.);}
    else{float jt=abs(fract(u/.55)-.5)*.55;b*=1.-.22*line(.275-jt,.007);}
  }
  b=kerb?b*(.95+.10*noise(q*7.)):grain(b,q,H);b*=1.+ed*(vN.y>.5?.38:.18);vec3 c=light(b,bump(normalize(vN),H));gl_FragColor=vec4(c,KEEP);}`;
export const FINST = `${LIGHT}uniform float uKind;varying float vT;varying vec3 vC;void main(){vec3 b=vT>2.5?vec3(.17,.09,.12):vT>1.5?vec3(.98,.70,.22):vT>.5?vec3(.62,.37,.25):vC;
  vec3 n=normalize(vN),c=light(b,n)*(uKind>.1?1.3:1.12);if(uKind<.1)c+=b*vec3(1.2,.74,.36)*uLamp*.55*smoothstep(${(-D + 2).toFixed(1)},${(-D + 1).toFixed(1)},vP.y);if(uKind>.1){float e=1.-max(dot(n,normalize(cameraPosition-vP)),0.);c+=(uSky*.55+uSun*.4+vec3(.12,.08,.04))*e*e*e*.8;}float s=pow(max(dot(n,normalize(uDir+vec3(0.,1.,0.))),0.),26.);c+=(uSun*.55+.05)*s*(vT>1.5&&vT<2.5?.75:.20); // a soft shine on brass, glaze and silk
  gl_FragColor=vec4(c,KEEP);}`;
/* the carved frames: fine flutes running round them, softer the closer they come to the size of a pixel */
export const FARCH = `${LIGHT}${CARVE}varying float vT;varying vec2 vU;void main(){vec3 b=vT>10.5?ramp(7.9)*.34:vT>8.5?uLip:ramp(vT);vec2 q=face();b*=.96+.07*noise(q*2.3+4.)+.02*noise(q*13.);vec3 n=normalize(vN);if(vN.y<.5){float t=vP.y/.13,y=fract(t)*2.-1.;n=normalize(n+vec3(0.,.277*y/sqrt(max(.06,1.-y*y))*(1.-smoothstep(.16,.5,fwidth(t))),0.));}vec3 c=light(b,n);gl_FragColor=vec4(c,KEEP);}`;
export const FPANEL = `precision highp float;uniform sampler2D uA;varying vec2 vU;varying vec3 vP,vN;varying float vT;void main(){gl_FragColor=vec4(texture2D(uA,vU,-1.).rgb,0.);}`;

/* the drawings of the hour we are leaving and the hour we are going to */
const PLATES = `uniform sampler2D uA,uB;uniform float uK;uniform vec2 uRes;vec4 plate(vec2 uv){vec4 c=texture2D(uA,uv);return uK>0.?mix(c,texture2D(uB,uv),uK):c;}`;
/* what everyone who is moving keeps the sun from */
const MOVING = `uniform sampler2DShadow uMv;uniform float uMx;float moving(vec3 p,mat4 m){vec4 s=m*vec4(p,1.);vec3 c=s.xyz*.5+.5;c.z-=.0006;return .5*(texture(uMv,c+vec3(-.4,-.4,0.)*uMx)+texture(uMv,c+vec3(.4,.4,0.)*uMx));}`;
/* Everything that stands still: its colour is taken from the drawing, wherever on the screen it is; its shape only matters to whoever walks in front of it or behind. */
export const FPASTE = `precision highp float;precision highp sampler2DShadow;uniform vec3 uWb;uniform float uTime;uniform mat4 uSM;varying vec3 vP,vN;${PLATES}${MOVING}${CAUSTIC}
void main(){vec4 c=plate(gl_FragCoord.xy/uRes);gl_FragColor=vec4(c.rgb*(1.-c.a*(1.-moving(vP+vN*.05,uSM)))+caustic(),1.);}`;

/* the swell: its height, and which way it leans */
const SWELL = `vec3 swell(vec2 p){vec3 r=vec3(0.);for(int i=0;i<5;i++){float a=float(i)*1.7+.4,f=.8+float(i)*.45,w=1./(1.7+float(i));vec2 d=vec2(cos(a),sin(a));float s=dot(p,d.yx)*.6+uTime*.3,k=dot(p,d)*f+uTime*(.7+float(i)*.17)+sin(s)*1.3;r.x+=sin(k)*w;r.yz+=cos(k)*w*(d*f+d.yx*.78*cos(s));}return r;}`;
/* the water of the wells further down, seen through the water of this one */
export const FBELOW = `precision highp float;uniform float uTime;uniform vec3 uWd,uWb;varying vec3 vP,vN;${SWELL}void main(){gl_FragColor=vec4(mix(uWd,uWb,clamp(.42+.22*swell(vP.xz).x,0.,1.))*.92,.56);}`;
export const FWATER = `${LIGHT}${PLATES}${MOVING}${SWELL}uniform vec3 uWd,uCc;uniform float uCalm;uniform vec4 uPool;
void main(){vec2 p=vP.xz,uv=gl_FragCoord.xy/uRes,half_=uDim.xy*${SC},ed=half_-abs(p);vec3 sw=swell(p);float h=sw.x,edge=min(ed.x,ed.y);vec2 n=sw.yz;bool up=uDim.y>uDim.x;
  vec3 w=mix(uWd,uWb,clamp(.42+.22*h,0.,1.)),q=plate(clamp(uv+clamp(n,-2.,2.)*.0042,uPool.xy,uPool.zw)).rgb;vec3 cs=(uSM*vec4(vP+vec3(n.x,0.,n.y)*.22,1.)).xyz*.5+.5;cs.z-=.0009;float sh=1.;if(edge<3.4){sh=0.;for(int i=0;i<12;i++){float a=float(i)*2.399963;sh+=texture(uSh,cs+vec3(cos(a),sin(a),0.)*sqrt(float(i)+.5)*uTx*2.4)/12.;}sh=mix(sh,1.,smoothstep(2.4,3.4,edge));}sh*=moving(vP+vec3(n.x,0.,n.y)*.05,uSM);
  float lq=dot(q,vec3(.32,.52,.16));vec3 duo=mix(uWd*.85,uWb*1.18+.06,smoothstep(.03,.78,lq));duo=mix(duo,vec3(1.),smoothstep(.70,1.05,lq)*.35);vec3 c=mix(mix(duo,q,.24),w,.20);c*=mix(mix(.72,1.12,sh),.96,smoothstep(.72,1.04,uLamp)*.85);c=mix(c,uWd*.7,smoothstep(2.2,0.,edge+n.x*.3)*.6);
  float l=pow(clamp(1.-abs(n.x*.8+n.y*.55-.42),0.,1.),10.);c+=(uSun*.9+.18)*l*.34*(.35+.65*sh);c+=vec3(.9,1.,1.)*smoothstep(.16,.0,abs(edge-.28-.10*h))*.22;
  c=mix(c,uCc*(.90+.10*h)+c*.05,uCalm*smoothstep(up?.15:.5,up?1.5:3.0,edge+n.y*.25));
  {float night=smoothstep(.72,1.04,uLamp);vec2 at=vec2(normalize(uDir.xz).x*half_.x*.80,(up?1.15:2.0)-half_.y),d=p-at+n*vec2(.42,.30);float R=length(d),disc=1.-smoothstep(up?.40:.78,up?.50:.90,length(p-at+clamp(n,-1.5,1.5)*.075));
    vec3 tint=mix(vec3(1.,.80,.46),vec3(.80,.90,1.),night);c+=tint*exp(-R*R*(up?.30:.11))*mix(.34,.24,night);float streak=exp(-d.x*d.x*1.6)*exp(-abs(d.y)*.32)*smoothstep(.1,.9,sin(p.y*7.+n.y*5.+uTime*1.3)*.5+.5);c+=tint*streak*.30;c=mix(c,mix(vec3(1.,.93,.74),vec3(.93,.97,1.),night),disc*.80);
    if(night>.01){vec2 g=(p+n*.05)*1.25,id=floor(g),o=vec2(hash(vec3(id,1.)),hash(vec3(id,2.)));float q=length(fract(g)-.2-.6*o),tw=.55+.45*sin(uTime*(1.+2.*o.x)+o.y*40.);c+=vec3(.86,.92,1.)*step(.62,o.x)*tw*night*(1.-smoothstep(.02,.075,q))*mix(.30,.95,smoothstep(3.4,.8,edge));}}
  gl_FragColor=vec4(c,1.);}`;

/* flowers (or lamps) drifting at the edges */
export const VPETAL =
  VS(`attribute vec4 aH;uniform float uPs,uTime,uFl;varying vec2 vU;varying float vR;void main(){vU=uv*2.-1.;vR=aH.w;vec2 h=aH.xy+vec2(sin(uTime*.7+aH.w*40.),cos(uTime*.6+aH.w*70.))*.045;
  float s=uPs*(.82+.36*aH.z)*(uFl>2.5?1.9:1.),a=aH.w*6.28+uTime*.12*(aH.z-.5);vec2 k=rot(position.xy*s,a);place(vec3(h.x+k.x,-${D.toFixed(2)}+.42+aH.z*.12,h.y+k.y),vec3(0.,1.,0.));}`);
export const FPETAL = `${LIGHT}uniform float uFl,uOn;uniform vec3 uPa,uPb;varying vec2 vU;varying float vR;float cut(float e,float r){float f=max(fwidth(r)*1.2,.03);return 1.-smoothstep(e-f,e,r);}
void main(){vec2 half_=uDim.xy*${SC};if(abs(vP.x)>half_.x||abs(vP.z)>half_.y)discard;float r=length(vU),a=atan(vU.y,vU.x);vec3 c;float A;
  if(uFl<.5){float e=.84+.10*sin(a*11.+vR*9.);A=cut(e,r);float k=.5+.5*sin(r*17.+sin(a*9.)*1.3);c=mix(uPb,uPa,smoothstep(.15,.8,r)*.8+k*.25);c=mix(c,uPb*.62,smoothstep(.22,.0,r));}
  else if(uFl<1.5){float e=.48+.42*pow(abs(cos(a*2.5)),.6);A=cut(e,r);c=mix(uPb*.9,uPa,smoothstep(.05,.38,r));c*=.86+.14*smoothstep(0.,.5,abs(cos(a*2.5)));}
  else if(uFl<2.5){float e=.38+.55*pow(abs(cos(a*4.)),.45);A=cut(e,r);c=mix(uPb,uPa,smoothstep(.75,.15,r));c=mix(c,vec3(1.,.82,.35),smoothstep(.24,.14,r));c*=.84+.16*abs(cos(a*4.));}
  else{A=1.-smoothstep(.36,.42,r);c=mix(vec3(.55,.22,.09),vec3(.84,.42,.17),step(r,.31));float f=.85+.15*sin(uTime*9.+vR*60.);float g=smoothstep(.95,.0,r)*f;c=mix(c,vec3(1.,.93,.62),smoothstep(.27,.10,r));gl_FragColor=vec4(c*A+vec3(1.,.60,.18)*g*g*.80*(1.-A*.6),max(A,g*g*.55))*uOn;return;}
  if(A<.02)discard;c*=mix(.74,1.08,shadow());gl_FragColor=vec4(c*A,A)*uOn;}`;
export const VGLOW = VS(
  `attribute vec4 aH;varying vec2 vU;varying float vR;void main(){vU=uv*2.-1.;vR=aH.w;place(vec3(aH.x+position.x*3.1,aH.y,aH.z+position.y*3.1),vec3(0.,1.,0.));}`,
);
export const FGLOW = `precision highp float;uniform float uLamp,uTime;varying vec2 vU;varying float vR;varying vec3 vP,vN;void main(){float r=length(vU),f=.8+.2*sin(uTime*8.+vR*50.)*sin(uTime*5.+vR*90.);float g=pow(max(0.,1.-r),2.6)*.55*f,k=1.-smoothstep(.055,.10,r);gl_FragColor=vec4((vec3(1.,.55,.16)*g+vec3(1.,.93,.66)*k)*min(1.,uLamp),0.);}`;

/* koi: flat shapes that bend as they swim, painted from their own coordinates. aC.x is what each one looks like. */
export const VKOI =
  VS(`attribute vec3 aC;uniform float uTime,uShade;varying vec2 vU;varying float vF,vK;attribute float tone;void main(){vU=vec2(position.x,position.z);vF=tone;vK=aC.x;vec3 q=position;float t=clamp(.5-q.z,0.,1.);
  q.x+=sin(t*4.6-uTime*(5.+aC.y*3.)+aC.x*60.)*(.015+.115*t*t);vec4 p=instanceMatrix*vec4(q,1.);p.xz+=uShade*vec2(.30,.34);p.y-=uShade*.012;place(p.xyz,vec3(0.,1.,0.));}`);
export const FKOI = `${LIGHT}${CARVE}uniform float uShade;uniform vec3 uWd;varying vec2 vU;varying float vF,vK;void main(){vec2 half_=uDim.xy*${SC},ed=half_-abs(vP.xz);float edge=min(ed.x,ed.y),far=uDim.y>uDim.x?smoothstep(.9,2.,edge):smoothstep(3.4,5.2,min(ed.x*1.6,ed.y));if(edge<.05)discard;
  float a=smoothstep(.05,.5,edge)*mix(.94,.34,far);if(uShade>.5){gl_FragColor=vec4(uWd*.35,a*.42);return;}
  float t=.5-vU.y,w=vF>.5?0.:clamp(abs(vU.x)/(.150*sqrt(max(.02,sin(3.1416*min(1.,pow(clamp(t,0.,1.),.62)*.97+.02))))),0.,1.);float kind=fract(vK*7.);
  vec3 white=vec3(1.,.96,.90),red=vec3(.97,.30,.10),gold=vec3(1.,.70,.16),ink=vec3(.10,.09,.16);float n=noise(vU*vec2(9.,5.5)+vK*90.),n2=noise(vU*vec2(13.,9.)+vK*41.+9.);
  vec3 b=kind<.22?mix(gold,vec3(1.,.86,.44),n*.6):mix(white,red,smoothstep(.47,.53,n));if(kind>.66)b=mix(b,ink,smoothstep(.63,.68,n2));
  if(vF<.5){vec2 g=vec2(vU.x*34.,vU.y*30.);g.x+=.5*mod(floor(g.y),2.);float sc=length(fract(g)-vec2(.5,.2));b*=1.-.16*smoothstep(.40,.62,sc);b*=1.10-.46*w*w;b+=.20*exp(-vU.x*vU.x*900.)*smoothstep(.0,.2,t);vec2 eye=vec2(abs(vU.x)-.058,vU.y-.395);b=mix(b,ink,1.-smoothstep(.011,.017,length(eye)));}
  else{b=mix(b,white,.45);b*=.86+.14*sin(atan(vU.x,vU.y+.2)*46.);a*=.74;}
  vec3 c=light(b,normalize(vN))*1.06;c=mix(c,uWd*1.5,.14+.22*far);gl_FragColor=vec4(c,a);}`;

/* ---------- making the drawings (plates.ts) ---------- */
export const VQUAD = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
/* one pass added to the average */
export const FADD =
  'precision highp float;uniform sampler2D uT;uniform vec2 uPart,uFrom;varying vec2 vU;void main(){gl_FragColor=texture2D(uT,uFrom+vU*uPart);}';
/* The finished drawing: edges brought up to full contrast without halos, and a touch of noise so that smooth shades do not band. uPx is one pixel of the screen. */
export const FFINISH = `precision highp float;uniform sampler2D uT;uniform vec2 uPx;uniform float uSharp;varying vec2 vU;void main(){vec4 e=texture2D(uT,vU);vec3 a=texture2D(uT,vU-vec2(uPx.x,0.)).rgb,b=texture2D(uT,vU+vec2(uPx.x,0.)).rgb,c=texture2D(uT,vU-vec2(0.,uPx.y)).rgb,d=texture2D(uT,vU+vec2(0.,uPx.y)).rgb;
  vec3 mn=min(e.rgb,min(min(a,b),min(c,d))),mx=max(e.rgb,max(max(a,b),max(c,d))),w=-uSharp*sqrt(clamp(min(mn,1.-mx)/max(mx,vec3(1e-3)),0.,1.));vec3 o=clamp((e.rgb+(a+b+c+d)*w)/(1.+4.*w),0.,1.);
  o+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(o,e.a);}`;
