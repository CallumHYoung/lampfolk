// The look. Pass 1 writes what each pixel is. Pass 2 finds the light reaching it, and lets paper tint the light it lets through.
// Pass 3 is the paper itself: backlit and casting coloured shadows by day, lit from inside by night.
const GLSL = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
`, NOISE = `
float h1(float n){return fract(sin(n*91.3458)*47453.5453);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return n3(p)*.55+n3(p*2.1+3.)*.28+n3(p*4.3+7.)*.17;}
`, CAM = `
uniform vec3 cT,cR,cU,cD; uniform vec2 cS,cO,res; const float FAR=34.;
vec4 proj(vec3 p){vec3 q=p-cT;return vec4(dot(q,cR)*cS.x+cO.x,dot(q,cU)*cS.y+cO.y,-dot(q,cD)/FAR,1);}
vec3 onPlane(vec2 P){vec2 n=(P/res*2.-1.-cO)/cS;return cT+cR*n.x+cU*n.y;}
vec3 unproj(vec2 P,float z){return onPlane(P)-cD*(z*2.-1.)*FAR;}
vec3 ground(vec2 P){vec3 a=onPlane(P);return a+cD*((-.36-a.y)/cD.y);}
vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
`;
// printed washi: which print, where on the sheet -> how much of the second colour
const PAT = `
float line(float d,float w){return smoothstep(w+upp*.9,w-upp*.9,abs(d));}
float aa(float d){return smoothstep(-upp,upp,d);}
float pat(int k,vec2 u){
 if(k==1){vec2 q=u/vec2(.17,.075);float best=0.;for(int i=2;i>=0;i--){float r=floor(q.y)+float(i)-1.;vec2 c=vec2((floor(q.x-.5*mod(r,2.))+.5+.5*mod(r,2.))*.17,r*.075);float d=length(u-c);if(d<.086){best=line(d-.076,.006)+line(d-.052,.006)+line(d-.028,.006);}}return min(best,1.);}
 if(k==2){float s=.19;vec2 q=u/s;float a=0.;for(int i=0;i<3;i++){float t=float(i)*1.0472;vec2 d=vec2(cos(t),sin(t));float x=dot(q,d)/.866;a=max(a,line((fract(x+.5)-.5)*s*.866,.0045));float t2=t+.5236;vec2 e=vec2(cos(t2),sin(t2));a=max(a,line((fract(dot(q,e)*2.+.5)-.5)*s*.5,.003)*.8);}return a;}
 if(k==3){vec2 q=u/.115;q.x+=.5*mod(floor(q.y),2.);return aa(.030-length(fract(q)-.5)*.115);}
 if(k==4){vec2 q=floor(u/.105);return mod(q.x+q.y,2.);}
 if(k==5){return aa(.026-abs(fract(u.x/.115)-.5)*.115);}
 if(k==6){vec2 q=u/vec2(.13,.17);float s=abs(fract(q.x)-.5);return aa(.042-abs(fract(q.y-s*.9+.5*mod(floor(q.x),2.))-.5)*.17);}
 if(k==7){vec2 q=u/.21;q.x+=.5*mod(floor(q.y),2.);vec2 f=(fract(q)-.5)*.21;float a=atan(f.y,f.x)+h2(floor(q))*3.,r=length(f);return aa(.040+.022*cos(a*5.)-r)*(1.-aa(.013-r));}
 if(k==8){vec2 q=u/.13;q.x+=.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5)*.13;return aa(.032-max(f.x+f.y*2.6,f.y+f.x*2.6)*.72);}
 return 0.;}
`;
export const SH = {};
SH.gvs = GLSL + CAM + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU; layout(location=3) in vec4 aE;
uniform mat4 M,LM; uniform float breathe; uniform bool shadow; out vec3 vN; out vec2 vU; out float vE,vH,vY; flat out vec3 vK;
void main(){vec3 p=aP;p.y*=1.+breathe;vH=aP.y;vec4 w=M*vec4(p,1);vY=w.y;vN=mat3(M)*aN;vU=aU;vE=aE.x;vK=aE.yzw;gl_Position=shadow?LM*w:proj(w.xyz);}`;
SH.gfs = GLSL + CAM + `
in vec3 vN; in vec2 vU; in float vE,vH,vY; flat in vec3 vK; uniform vec3 S[32]; uniform float id;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
void main(){if(vY<-.362)discard;vec3 n=normalize(vN);if(dot(n,cD)<-.12)n=-n;
 vec2 g=vec2(dFdx(vU.x),dFdy(vU.x)),gv=vec2(dFdx(vU.y),dFdy(vU.y));float l=max(length(g),1e-5);vec2 d=vec2(-g.y,g.x)/l;if(dot(d,gv)<0.)d=-d;
 o0=vec4(S[int(vK.x+.5)],vE*.5+.5);o1=vec4(n,id);o2=vec4(vU,vK.y,vK.z*32.+vK.x);o3=vec4(d,vH,1);}`;
// the shadow map also remembers the colour of whatever blocked the sun, and whether light passes through it
SH.sfs = GLSL + `flat in vec3 vK; uniform vec3 S[32]; out vec4 o; void main(){int k=int(vK.z+.5);o=vec4(S[int(vK.x+.5)],k==1||k==5||k==6||k==8?1.:0.);}`;
SH.quad = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
SH.light = GLSL + CAM + NOISE + `
uniform sampler2D g1,gd,sc; uniform sampler2DShadow sm; uniform mat4 LM; uniform float soft,upp; uniform vec2 lres; out vec4 o;
void main(){
 vec2 P=gl_FragCoord.xy*res/lres;ivec2 q=ivec2(P);float z=texelFetch(gd,q,0).r;vec4 a=texelFetch(g1,q,0);bool bgr=a.w<.5;
 vec3 w=bgr?ground(P):unproj(P,z),n=bgr?vec3(0,1,0):a.xyz;float rnd=h2(mod(gl_FragCoord.xy,4.)+.5)*6.283;
 vec4 s=LM*vec4(w+n*.035,1);vec3 c=s.xyz*.5+.5,T=vec3(0);float sf=bgr?soft*2.2:soft;
 for(int i=0;i<16;i++){float r=sqrt((float(i)+.5)/16.)*sf,t=float(i)*2.399+rnd;vec2 u=c.xy+vec2(cos(t),sin(t))*r;float l=texture(sm,vec3(u,c.z-.0016));if(any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1))))l=1.;
  vec4 k=l<1.?textureLod(sc,u,0.):vec4(0);T+=mix(pow(k.rgb,vec3(1.9))*.80*k.a,vec3(1),l);}
 float oc=0.,RR=.62;if(!bgr)for(int i=0;i<18;i++){float f=(float(i)+.5)/18.,t=float(i)*2.399+rnd;vec2 Q=P+vec2(cos(t),sin(t))*f*RR/upp;if(any(lessThan(Q,vec2(0)))||any(greaterThanEqual(Q,res)))continue;
  vec3 v=unproj(Q,texelFetch(gd,ivec2(Q),0).r)-w;float l=length(v)+1e-4;oc+=max(dot(v,n)/l-.1,0.)*smoothstep(1.35,.15,l/RR);}
 o=vec4(T/16.,clamp(1.-oc/18.*2.1,0.,1.));}`;
SH.blur = GLSL + `uniform sampler2D t,gd; uniform vec2 res,lres; out vec4 o;
void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec2 k2=res/lres;float z0=texelFetch(gd,ivec2(gl_FragCoord.xy*k2),0).r;vec4 s=vec4(0);float k=0.;ivec2 m=textureSize(t,0)-1;
 for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){ivec2 p=clamp(q+ivec2(x,y),ivec2(0),m);float z=texelFetch(gd,ivec2((vec2(p)+.5)*k2),0).r,w=exp(-abs(z-z0)*900.)+1e-4;s+=texelFetch(t,p,0)*w;k+=w;}o=s/k;}`;

SH.paper = GLSL + CAM + NOISE + `
uniform sampler2D g0,g1,g2,g3,gd,lt,od; uniform vec3 S[32],L,sunC,upC,downC,backC,deep,skyC,hi,lo; uniform float upp,time,win0,moon,dayK,expo; uniform vec2 mid,wallUp; uniform int nL,nP; uniform bool room; uniform vec4 win; uniform ivec4 K; uniform vec3 koi; uniform vec4 up4; uniform float RN;
out vec4 o;
struct G{vec3 c;float e;vec3 n;int id;vec2 uv;float part;int kind,slot;vec2 dir;float h;vec3 w;};
vec4 D(int i,int r){return texelFetch(od,ivec2(i,r),0);}
G get(vec2 P){ivec2 q=clamp(ivec2(P),ivec2(0),ivec2(res)-1);G g;vec4 a=texelFetch(g1,q,0);g.id=int(a.w+.5);g.n=a.xyz;vec4 b=texelFetch(g0,q,0);g.c=b.rgb;g.e=b.a*2.-1.;vec4 c=texelFetch(g2,q,0);g.uv=c.xy;g.part=c.z;int k=int(c.w+.5);g.kind=k/32;g.slot=k%32;vec4 d=texelFetch(g3,q,0);g.dir=d.xy;g.h=d.z;g.w=unproj(P,texelFetch(gd,q,0).r);return g;}
vec4 lit(vec2 P){return texture(lt,P/res);}
${PAT}
// light from every lamp except the one we are looking at
vec3 spill(vec3 w,vec3 n,int self){vec3 s=vec3(0);for(int j=0;j<nL;j++){vec4 b=D(j,6),c=D(j,7);if(int(c.w+.5)==self)continue;vec3 d=b.xyz-w;float q=dot(d,d),f=clamp(dot(n,d)/sqrt(q+1e-4)*.68+.32,0.,1.);s+=c.rgb*b.w*f/(.38+q*1.25)*smoothstep(26.,4.,q);}return s;}
float strands(vec2 u,float s){float a=n2(u*vec2(4.,21.)+s),b=n2(vec2(u.x*.8+u.y*.6,u.y*.8-u.x*.6)*vec2(19.,3.5)+s*3.);return smoothstep(.030,.0,abs(a-.5))*.42*smoothstep(.35,.7,n2(u*5.+s))+smoothstep(.026,.0,abs(b-.46))*.36*smoothstep(.4,.7,n2(u*4.-s));}
vec3 alongV(G g){float kd=max(dot(g.n,cD),.12);return normalize(cR*g.dir.x+cU*g.dir.y-cD*(dot(g.n,cR)*g.dir.x+dot(g.n,cU)*g.dir.y)/kd);}
// bamboo moving outside the screens, soft because the paper scatters it
float leafAt(vec2 p,float a,float len,float w){p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;float t=clamp(p.x/len,0.,1.);return p.x<0.||p.x>len?0.:smoothstep(.022,-.022,abs(p.y)-w*sin(3.1416*pow(t,.65)));}
float bamboo(vec2 u){float s=0.;u.x+=(sin(time*.55+u.y*.7)*.05+sin(time*1.3+u.x)*.012)*u.y*.35;
 for(int i=0;i<4;i++){float f=float(i),x=.85+f*1.80+h1(f+3.)*.7,wd=.030+.012*h1(f+8.),y=u.y*.95+h1(f),sx=x+(u.y-1.5)*(.05+.06*(h1(f+5.)-.5));
  s=max(s,smoothstep(wd+.022,wd-.022,abs(u.x-sx))*(.62-.45*smoothstep(.46,.49,abs(fract(y)-.5))));
  for(int k=0;k<4;k++){float jy=float(k)+1.-h1(f)*1.05;vec2 o=vec2(x+(jy-1.5)*.05,jy/.95+.02),q=u-o;if(abs(q.x)>1.1||abs(q.y)>1.)continue; // a fan of leaves at each joint
   float side=mod(f+float(k),2.)*2.-1.,sw=sin(time*.8+f*2.+float(k))*.07;for(int m=0;m<4;m++){float g=float(m),h=h1(f*7.+float(k)*3.+g);vec2 b=vec2(side*(.10+.15*g),.10+.02*g);s=max(s,leafAt(q-b,(side>0.?-.35-h*.95:3.49+h*.95)+sw,.42+.22*h,.050+.02*h)*(.42+.16*h));}}}
 return s;}
vec3 view(vec2 u){ // paper hills and sky through the window
 float y=(u.y-win.y)/win.w;vec3 c=mix(lin(lo),lin(hi),smoothstep(.1,1.,y));vec2 q=u-vec2(win.x+.42,win.y+1.2);float r=length(q);
 c+=mix(vec3(1.0,.72,.38)*dayK,vec3(1.5,1.42,1.15),moon)*smoothstep(.25,.235,r)*(.82+.25*n2(u*9.)*moon);c+=vec3(.35,.38,.36)*exp(-r*3.2)*mix(.5,1.,moon);
 vec2 s=u*11.;c+=step(.93,h2(floor(s)))*smoothstep(.16,.04,length(fract(s)-.5))*.8*moon;
 float cl=0.;for(int i=0;i<3;i++){vec2 p=u-vec2(win.x-1.+mod(float(i)*.9+time*.02,2.6),win.y+.98+.24*float(i%2));cl=max(cl,aa(.10-length(p*vec2(.62,1.))))+0.;cl=max(cl,aa(.075-length((p-vec2(.15,-.02))*vec2(.7,1.))));}c=mix(c,vec3(1.)*mix(.10,1.05,dayK),cl*.8*(1.-moon*.7));
 float h1_=.46+.10*sin(u.x*2.1+1.),h2_=.30+.12*sin(u.x*3.1);vec3 g1=mix(vec3(.03,.10,.11),vec3(.36,.62,.50)*(.5+.6*dayK),max(dayK,.12)),g2=mix(vec3(.015,.06,.06),vec3(.17,.45,.27)*(.5+.6*dayK),max(dayK,.08));
 c=mix(c,g1,aa(h1_-(u.y-win.y)));c=mix(c,g2,aa(h2_-(u.y-win.y)));return c;}
float beam(vec3 w,vec3 n){if(!room||win0<.02||L.x>-.2)return 0.;float t=(w.x-.05)/-L.x;if(t<.2)return 0.;vec3 h=w+L*t;float x=RN-h.z-win.x,y=h.y-win.y,b=.012+t*.02;
 return smoothstep(win.z+b,win.z-b,abs(x))*smoothstep(-b,b,y)*smoothstep(win.w+b,win.w-b,y)*smoothstep(.03-b*.4,.03+b,abs(x))*smoothstep(.03-b*.4,.03+b,abs(y-win.w*.58))*max(dot(n,L),0.)*win0*smoothstep(.2,.45,-L.x);}
// inside the room the sun arrives through paper screens, or straight in through the window
float indoors(vec3 w){if(!room||w.y<-.04)return 1.;float s=1.;for(int i=0;i<4;i++){if(up4[i]<.02)continue;float a=i==0?w.x:i==1?w.z:i==2?RN-w.x:RN-w.z,v=i==0?-L.x:i==1?-L.z:i==2?L.x:L.z;if(v<.06||a<-.02)continue;vec3 h=w+L*(a/v);float k=smoothstep(.05,-.05,h.y-3.95*up4[i])*step(-.2,h.x)*step(h.x,RN+.2)*step(-.2,h.z)*step(h.z,RN+.2);
  if(i==0){vec2 q=vec2(RN-h.z-win.x,h.y-win.y);float b=.015+a*.012,o=smoothstep(win.z+b,win.z-b,abs(q.x))*smoothstep(-b,b,q.y)*smoothstep(win.w+b,win.w-b,q.y)*(1.-smoothstep(.035+b*.5,.035-b*.3,abs(q.x)))*(1.-smoothstep(.035+b*.5,.035-b*.3,abs(q.y-win.w*.58)));s*=mix(1.,mix(.36,2.05,o),k);}else s*=mix(1.,.44,k);}return s;}
vec3 paperLit(vec3 b,vec3 n,vec4 l,float ao,vec3 sp){return b*(mix(downC,upC,n.y*.5+.5)*ao+sunC*max(dot(n,L),0.)*l.rgb+sp);}
// what a surface looks like in a reflection: cheap, no texture
vec3 brief(G g,vec2 P){vec4 l=lit(P);vec3 b=lin(g.c),c=paperLit(b,g.n,l,l.a,vec3(0));if(g.id>5){vec4 B=D(g.id,1);float R=D(g.id,2).w,q=dot(g.w-B.xyz,g.w-B.xyz)/(R*R);if(g.kind==1||g.kind==6||g.kind==8)c+=b*D(g.id,5).rgb*B.w*(.2+1.05*exp(-q*1.25))*1.5+b*sunC*max(-dot(g.n,L),0.)*.5;}else if(g.kind==2)c+=b*backC*.7;return c;}
// a rope: something else straight above it and straight below it. It would only leave speckles
bool thin(ivec2 q,vec3 h){bool o=true;int k=int(ceil(.055/upp));for(int s=-1;s<2;s+=2){ivec2 p=clamp(q+ivec2(0,k*s),ivec2(0),ivec2(res)-1);o=o&&abs(dot(unproj(vec2(p)+.5,texelFetch(gd,p,0).r)-h,cD))>.12;}return o;}
vec4 mirror(vec3 w,vec3 r,int n,float st,float j){for(int i=1;i<n;i++){vec3 p=w+r*((float(i)-j)*st),q=p-cT;vec2 Q=(vec2(dot(q,cR),dot(q,cU))*cS+cO)*.5*res+.5*res;if(any(lessThan(Q,vec2(1)))||any(greaterThan(Q,res-1.)))break;
  ivec2 iq=ivec2(Q);if(texelFetch(g1,iq,0).w<.5)continue;vec3 h=unproj(Q,texelFetch(gd,iq,0).r);if(h.y<-.27)continue;float d=dot(h-p,cD);if(d>0.&&d<st*3.+.10&&!thin(iq,h))return vec4(brief(get(Q),Q),smoothstep(float(n),float(n)*.3,float(i)));}return vec4(0);}
float slab(vec3 g){vec2 d=abs(g.xz-RN*.5)-RN*.5-.2;return length(max(d,0.))+min(max(d.x,d.y),0.);}
vec3 water(vec2 P){
 vec3 w=ground(P);vec4 l=lit(P);vec2 u=w.xz;float t=time;
 vec2 rp=vec2(n2(u*1.3+t*.13)-.5,n2(u*1.3+vec2(7.,-t*.11))-.5)+.45*vec2(n2(u*3.3-t*.2)-.5,n2(u*3.3+vec2(3.,t*.23))-.5);
 float near=9.,ring=0.;if(room){float s=slab(w);near=s;ring=sin(s*9.-t*1.1+rp.x*4.)*exp(-max(s,0.)*.6);}
 for(int i=0;i<nP;i++){vec4 p=D(i,8);float s=length(u-p.xy)-p.z;near=min(near,s);ring+=sin(s*13.-t*1.6+p.w+rp.x*3.)*exp(-max(s,0.)*3.4)*.7;}
 float fr=smoothstep(-6.,7.,dot(w-cT,-normalize(vec3(cD.x,0,cD.z)))); // far water shows more sky
 vec3 dp=lin(deep),sk=lin(skyC),k=mix(dp*(.86+.35*(rp.x+.5)),sk,clamp(.03+fr*.30+rp.y*.20+ring*.07,0.,.9));
 k*=mix(vec3(1),.55+.45*l.rgb,.75*max(dayK,.25)); // coloured shadows on the water
 for(int i=0;i<5;i++){float f=float(i),a=t*(.10+.02*f)+f*1.9;vec2 c=koi.xy+vec2(cos(a)*(koi.z+f*.55),sin(a*1.0+f)*(koi.z+f*.4)),e=vec2(-sin(a)*(koi.z+f*.55),cos(a+f)*(koi.z+f*.4));e=normalize(e);vec2 q=u-c;q=vec2(dot(q,e),dot(q,vec2(-e.y,e.x)));if(abs(q.x)>.9||abs(q.y)>.5)continue; // paper koi
  q.y+=sin(q.x*5.+t*4.+f)*.045*(.6-q.x);float x=clamp((q.x+.42)/.84,0.,1.);float bd=.115*sin(3.1416*pow(x,.62))-abs(q.y)-.006;float tail=(q.x<-.34&&q.x>-.62)?(.02+.42*(-.34-q.x))-abs(q.y)-.004:-1.;float fin=.10-length((abs(q.y)>.06?vec2(q.x-.12,abs(q.y)-.13):vec2(9.))*vec2(.8,1.6));float m=max(max(aa(bd),aa(tail)*.8),aa(fin)*.7);
  vec3 kc=mix(vec3(1.,.93,.80),lin(vec3(1.,.42,.18)),smoothstep(.48,.54,n2(q*vec2(6.,7.)+f*9.)));k*=1.-.22*smoothstep(.1,-.12,length((q-vec2(.05,.12))*vec2(.45,1.))-.12);k=mix(k,kc*mix(vec3(.75,.55,.34)*1.3,vec3(.95),dayK),m*.72);k+=kc*vec3(1.,.6,.3)*.10*(1.-dayK)*max(exp(-dot(q,q)*9.)-.1,0.);}
 if(near<3.2&&near>-.2){vec4 m=mirror(w+vec3(0,.01,0),reflect(-cD,normalize(vec3(rp.x*.20+ring*.02,1,rp.y*.20))),44,.052,.25*float((int(P.x)&1)+2*(int(P.y)&1)));k=mix(k,m.rgb,m.a*.52*smoothstep(3.2,.6,near));}
 k+=spill(w,normalize(vec3(rp.x*.5,1,rp.y*.5)),-1)*.10*(.6+1.2*max(ring+rp.x,0.));
 vec2 ax=vec2(dot(u,cR.xz),dot(u,normalize(cD.xz)));float gz=n2(ax*vec2(2.6,11.)+vec2(t*.22,0.))*n2(ax*vec2(4.3,17.)-vec2(t*.31,t*.1));k+=sunC*vec3(1.,.95,.85)*smoothstep(.63,.77,gz+.10*n2(u*.35+t*.03)+ring*.03)*.20*l.g*(.15+.85*dayK); // glints
 k+=(sk*.5+.05)*max(ring,0.)*.30;k*=1.-.45*smoothstep(.14,-.05,near);
 vec2 v=(P-mid)/res.y;return k*(1.05-.42*dot(v,v));}
vec3 shade(vec2 P){
 G g=get(P);if(g.id==0)return water(P);
 vec4 l=lit(P);float ao=mix(.32,1.,l.a);vec3 b=lin(g.c),n=g.n,c;int self=g.id>5?g.id:-1;
 l.rgb*=indoors(g.w);float fib=strands(g.uv,g.part),mot=n2(g.uv*9.+g.part)*.6+n2(g.uv*31.+g.part)*.4;vec3 sp=spill(g.w,n,self)*ao*.62;float bm=beam(g.w,n);
 if(g.kind==3){ // straw mats
  vec2 t=g.uv,k=floor(vec2(t.x/2.,t.y));if(mod(k.y,2.)>.5)t.x+=1.;float mx=fract(t.x/2.)*2.,my=fract(t.y),d=min(min(mx,2.-mx),min(my,1.-my)),rush=.80+.28*n2(vec2(t.x*5.,t.y*70.))+.10*sin(t.x*42.);
  float bd=smoothstep(.045+upp,.045-upp,d);b=mix(b*rush,lin(S[K.x])*(.8+.4*step(.5,fract((mx+my)*9.))),bd)*(1.-.4*line(d,.004));c=paperLit(b,n,l,ao,sp);c+=b*bm*vec3(.24,.38,.50)*moon;}
 else if(g.kind==2){ // paper screens
  vec2 t=g.uv;vec3 f=normalize(vec3(cD.x,0,cD.z));bool face=abs(n.y)<.5&&dot(n,f)>.3&&t.y<3.88&&t.x>-.01&&t.x<RN+.01;vec3 wd=lin(S[K.y]);
  if(face){float gx=abs(fract(t.x/.5+.5)-.5)*.5,gy=abs(fract((t.y-.2)/.62+.5)-.5)*.62,big=abs(fract(t.x/1.75+.5)-.5)*1.75,bar=max(max(line(gx,.011),line(gy,.011)),line(big,.045));
   float sun=.62+.55*max(-dot(n,L),0.),bs=bamboo(t)*mix(.66,.35,moon);vec3 pp=b*(.86+.22*fib+.16*mot);
   vec3 sh=vec3(1.-.22*line(gx-.02,.02)-.16*line(gy-.02,.02));c=pp*sh*((mix(downC,upC,.5)*.62+sp*1.15)*ao+backC*sun*(1.-bs)*(.55+.45*ao)+vec3(.0,.002,.003));c=mix(c,paperLit(wd,n,l,ao,sp)*.9,bar);}
  else c=paperLit(wd,n,l,ao,sp)*1.1;}
 else if(g.kind==4)c=view(g.uv);
 else if(g.kind==9){float I=g.id>5?D(g.id,1).w:0.;c=b*(.35+1.15*dayK+I*1.5)*(.62+.5*smoothstep(0.,2.3,g.h));} // the light on the other side of a door
 else{
  vec4 B=D(g.id,1),C=D(g.id,2),Q=D(g.id,3),pc=D(g.id,4),tn=D(g.id,5);bool ob=g.id>5,pap=g.kind==1||g.kind==6||g.kind==8;float I=ob?B.w:0.;
  if(ob&&pap){int k=g.slot==int(Q.y+.5)?int(Q.x+.5):g.slot==int(Q.w+.5)?int(Q.z+.5):0;if(k>0)b=mix(b,lin(pc.rgb),pat(k,g.uv*C.x)*.92);}
  if(pap||g.kind==5){
   vec3 Tv=alongV(g);float rib=0.,crease=smoothstep(.25,.95,g.e);
   if(g.kind!=6&&g.kind!=5&&abs(n.y)<.80){float pit=pc.w>0.?pc.w:.105,v=fract(g.uv.y/pit)-.5,r=.5-abs(v);float w=max(.0055,upp*.5);rib=smoothstep(w+upp,w,r*pit);n=normalize(n+Tv*v*.62);}
   n=normalize(n+.10*(vec3(n3(g.w*9.),n3(g.w*9.+5.),n3(g.w*9.+9.))-.5));
   vec3 pb=b*(.93+.10*fib+.07*mot);c=paperLit(pb,n,l,ao,sp);
   float nl=dot(g.n,L),bk=(.16+.50*smoothstep(-.1,-1.,nl)+.34*smoothstep(-.55,.25,nl)*smoothstep(.55,-.05,nl));vec3 thru=pow(pb,vec3(1.32))*1.12;c+=thru*sunC*bk*mix(.62,1.,clamp(l.g,0.,1.))*(.40+.60*ao)*(1.-.30*rib)*(g.kind==5?.9:1.);if(g.kind==1||g.kind==8){float nv0=max(dot(g.n,cD),0.);c=c*mix(1.,.84,dayK)+pow(pb,vec3(1.18))*sunC*vec3(1.05,.92,.74)*(.68*pow(nv0,1.6)*(1.-.55*rib)*(.55+.45*smoothstep(-.6,.7,-dot(g.n,cR)+.4*g.n.y))*clamp(l.g*.6+.4,0.,1.2));}  // sun coming through the sheet
   c*=1.-.26*rib;c*=1.-.10*crease;
   vec3 d=g.w-B.xyz;float q=dot(d,d)/(C.w*C.w),nv=max(dot(g.n,cD),0.),gl=I*(.10+1.55*exp(-q*1.9))*(.26+.86*nv*nv)*(.86+.22*fib+.16*mot);
   if(g.kind==5)c+=pb*vec3(.8,1.,.55)*I*(.20+.35*exp(-q))*(1.-.3*line(fract(g.uv.x/.07)*.07-.035,.004));
   else{if(g.kind==8)gl*=1.25;gl*=(1.-.45*rib)*(1.-.42*crease)*1.62/(.62+1.05*dot(pb,vec3(.3,.55,.15)));vec3 dk=pow(pb,vec3(1.75));c+=mix(dk,pb,clamp(gl*.62,0.,1.))*gl*tn.rgb+tn.rgb*(pb*.12+vec3(.055,.045,.028))*gl*gl;}
   if(g.kind==5)c*=1.-.16*line(fract(g.uv.x/.07)*.07-.035,.004);
  }else if(g.kind==7){c=b*(mix(downC,upC,.6)*ao+sunC*.22)*.7+b*I*.10;}
  else{c=paperLit(b*(.86+.28*n2(g.uv*vec2(34.,3.)+g.part)),n,l,ao,sp)*1.05;if(ob){vec3 d=g.w-B.xyz;c+=b*tn.rgb*I*.16*exp(-dot(d,d)/(C.w*C.w));}else if(g.kind==0)c+=b*backC*.12;}
  c+=b*bm*vec3(.24,.38,.50)*moon;
 }
 return c;}
void main(){vec3 c=shade(gl_FragCoord.xy);o=vec4(pow(1.-exp(-max(c,0.)*expo),vec3(1./2.2)),1);}
`;
SH.glow = `#version 300 es
precision highp float; uniform sampler2D t; uniform vec2 d; uniform bool first; out vec4 o;
void main(){vec2 r=vec2(textureSize(t,0));vec2 uv=gl_FragCoord.xy*(first?4.:1.)/r;vec3 s=vec3(0);float k=0.;
 if(first){for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec3 c=texture(t,uv+(vec2(x,y)-.5)*2./r).rgb;s+=pow(c,vec3(3.2));}o=vec4(s*.25,1);return;}
 for(int i=-14;i<=14;i++){float w=exp(-float(i*i)/70.);s+=texture(t,uv+d*float(i)/r).rgb*w;k+=w;}o=vec4(s/k,1);}`;
SH.final = `#version 300 es
precision highp float; uniform sampler2D t,b; uniform vec2 out_; uniform float glow; uniform vec4 fly[14]; out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy/out_;vec3 c=texture(t,uv).rgb,g=texture(b,uv).rgb*glow;for(int i=0;i<14;i++){if(fly[i].w<.01)continue;vec2 d=(gl_FragCoord.xy-fly[i].xy)/fly[i].z;float q=dot(d,d);if(q<60.)g+=vec3(1.,.86,.42)*fly[i].w*(1.6*exp(-q*2.2)+.16*exp(-q*.16)-.0001);}c=1.-(1.-c)*exp(-g);
 float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);o=vec4(c+(n-.5)/255.,1);}`;
// small pictures of a part for the buttons: one light inside, no scene
SH.thumbV = GLSL + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU; layout(location=3) in vec4 aE; uniform mat4 M; uniform vec3 cT,cR,cU,cD; uniform float zoom; out vec3 vN; out vec2 vU; flat out vec3 vK; out float vE;
void main(){vec3 q=(M*vec4(aP,1)).xyz-cT;vN=mat3(M)*aN;vU=aU;vK=aE.yzw;vE=aE.x;gl_Position=vec4(dot(q,cR)*zoom,dot(q,cU)*zoom,-dot(q,cD)/6.,1);}`;
SH.thumbF = GLSL + NOISE + `in vec3 vN; in vec2 vU; flat in vec3 vK; in float vE; uniform vec3 S[32],cD,cU,patC,tint; uniform float upp,ps; uniform ivec2 pt; out vec4 o;
${PAT}
void main(){vec3 n=normalize(vN);if(dot(n,cD)<0.)n=-n;int s=int(vK.x+.5),k=int(vK.z+.5);vec3 b=S[s];bool pap=k==1||k==6||k==8;if(pap&&s==pt.y&&pt.x>0)b=mix(b,patC,pat(pt.x,vU*ps)*.92);b=pow(b,vec3(2.2));
 float nv=dot(n,cD),up=dot(n,cU);vec3 c=b*(.42+.26*up);if(pap||k==5)c=b*tint*(.36+.52*nv+.12*up);if(k==7)c=b*.9;if(k==1)c*=1.-.20*line(fract(vU.y/.105)*.105-.0525,.006);c*=1.-.25*max(vE,0.);o=vec4(pow(1.-exp(-c*1.75),vec3(1./2.2)),1);}`;
