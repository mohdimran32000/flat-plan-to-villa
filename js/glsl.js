// Shared pieces of shading code and the values every surface needs.
import * as T from 'three';
const v=x=>({value:x});
export const SUN=new T.Vector3(-.513,.602,.612).normalize();
export const G={uCam:v(new T.Vector3),uTime:v(0),uFr:v(0),uTaps:v(12),uSun:v(SUN),uSunC:v(new T.Vector3),uSh:v(null),uShZ:v(null),uSh2:v(null),uShM:v(new T.Matrix4),uShS:v(new T.Vector4),uSH:v(Array.from({length:9},()=>new T.Vector3)),uSky:v(null),uEnv:v(null),uEnvOn:v(0),uLamp:v(0),uHaze:v(1),uClip:v(new T.Vector4(0,0,0,1)),uRes:v(new T.Vector2),uRefl:v(null),uReflM:v(new T.Matrix4),uPl:v(1),
  uCut:v(new T.Vector4(1.25,0,0,0)), // x: height of the knife, y: how far the roof has grown back round (z,w)
  uOut:v(.3),uOpen:v(1),uIn:v(new T.Vector3(3.3,2.3,1)),uB0:v(new T.Vector3),uB1:v(new T.Vector3),uPp:v(new T.Vector3),uBx:v(0)}; // open: roof off. in: how much brighter daylight is shown indoors (sky, bounce, lamps), the way an eye evens it out
// from above, everything beyond the plot is taken away as well
export const CUT=`uniform vec4 uCut;uniform float uOut;bool offPlot(vec3 P){vec2 o=max(vec2(-4.65,-39.8)-P.xz,P.xz-vec2(39.3,9.8));return max(o.x,o.y)>uOut;}bool cutAway(vec3 P){return offPlot(P)||P.y>uCut.x&&distance(P.xz,uCut.zw)>uCut.y;}`;
export const LIB=`
precision highp float;precision highp int;precision highp sampler2DShadow;
uniform vec3 uCam,uSun,uSunC,uSH[9],uIn;uniform vec4 uClip,uShS;uniform float uTime,uFr,uTaps,uLamp,uHaze,uEnvOn,uOpen,uPl;uniform vec2 uRes;uniform sampler2D uShZ,uSky,uRefl;uniform sampler2DShadow uSh,uSh2;uniform mat4 uShM,uReflM;uniform samplerCube uEnv;uniform vec3 uB0,uB1,uPp;uniform float uBx;vec3 gP;${CUT}
const float PI=3.14159265;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec2 eq(vec3 d){return vec2(.5+atan(d.x,-d.z)/(2.*PI),.5+asin(clamp(d.y,-1.,1.))/PI);}
vec3 sky(vec3 d,float l){vec2 u=eq(d);u.y=max(u.y,.503);return textureLod(uSky,u,l).rgb;}
vec3 shE(vec3 n){return max(uSH[0]*.282095+.488603*(uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x)+1.092548*(uSH[4]*n.x*n.y+uSH[5]*n.y*n.z+uSH[7]*n.x*n.z)+uSH[6]*.315392*(3.*n.y*n.y-1.)+uSH[8]*.546274*(n.x*n.x-n.z*n.z),0.);}
// light from the sky on a surface: stored openness (sv) x the real sky's colour from that side
vec3 amb(vec3 N,float sv){vec3 a=shE(N)/(.61+.39*N.y),b=uSH[0]*.282095/.61;return sv*mix(b,a,clamp(sv*1.7,0.,1.));}
// inside a room the stored surroundings are pulled onto its walls, so mirrors and metal show the right spot
vec3 env(vec3 R,float l){if(uBx>.5&&all(greaterThan(gP,uB0-.3))&&all(lessThan(gP,uB1+.3))){vec3 p=clamp(gP,uB0+.02,uB1-.02),a=(mix(uB0,uB1,step(0.,R))-p)/(R+vec3(1e-5));R=p+R*min(a.x,min(a.y,a.z))-uPp;}return uEnvOn>.5?textureLod(uEnv,R,l).rgb:sky(R,min(l,5.));}
float shadow(vec3 P,vec3 N,float nz){
 if(uSunC.x<=0.)return 0.;vec3 q=P+N*.02+uSun*.008;vec4 s=uShM*vec4(q,1.);vec3 c=s.xyz*.5+.5;if(c.x<.002||c.x>.998||c.y<.002||c.y>.998||c.z>1.||c.z<0.)return 1.;
 float a0=nz*6.2831;if(distance(P.xz,uCut.zw)>uCut.y){float o=0.;for(float i=0.;i<6.;i++){float r=sqrt((i+.5)/6.)*.035;o+=texture(uSh2,vec3(c.xy+r*vec2(cos(a0+i*2.39996),sin(a0+i*2.39996))/uShS.xy,c.z-.0002));}return o/6.;}
 float zr=c.z-.00012,zb=0.,n=0.;for(float i=0.;i<8.;i++){float r=sqrt((i+.5)/8.)*.09,a=a0+i*2.39996;float z=texture(uShZ,c.xy+r*vec2(cos(a),sin(a))/uShS.xy).r;if(z<zr-.0002){zb+=z;n++;}}
 if(n<.5)return 1.;zb/=n;float pen=clamp((zr-zb)*uShS.z*.011,.010,.16),o=0.;
 for(float i=0.;i<uTaps;i++){float r=sqrt((i+.5)/uTaps)*pen,a=a0*1.7+i*2.39996;o+=texture(uSh,vec3(c.xy+r*vec2(cos(a),sin(a))/uShS.xy,zr-.00006));}return o/uTaps;}
vec2 ab(float r,float nv){vec4 c=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y;return vec2(-1.04,1.04)*a+c.zw;}
float ggx(float nh,float r){float a=max(r*r,.002),a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float smv(float nl,float nv,float r){float k=r+1.;k=k*k/8.;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
vec3 haze(vec3 c,vec3 P){vec3 d=P-uCam;float L=length(d);d/=L;float f=(1.-exp(-max(L-60.,0.)/900.))*uHaze;vec3 h=normalize(vec3(d.x,.05,d.z)),k=textureLod(uSky,eq(h),5.).rgb*.90;return mix(c,mix(vec3(lum(k)),k,.82),f);}
// what a polished floor shows: the mirrored scene, blurred by its roughness
vec3 mirr(vec3 P,vec3 N,float l,out float w){vec4 q=uReflM*vec4(P,1.);vec2 s=q.xy/q.w*.5+.5+N.xz*.10;w=smoothstep(0.,.03,s.x)*smoothstep(1.,.97,s.x)*smoothstep(0.,.03,s.y)*smoothstep(1.,.97,s.y)*step(0.,q.w)*uPl;return textureLod(uRefl,clamp(s,.002,.998),l).rgb;}
// finished surface: stored light + live sun + reflections
vec3 surf(vec3 P,vec3 N,vec3 Ng,vec3 V,vec3 al,float ro,float met,float sheen,float coat,vec3 tr,float f0,float sv,vec3 sb,vec3 il,float nz){
 gP=P;vec3 L=uSun;float ndl=dot(N,L),ngl=dot(Ng,L),nv=max(dot(N,V),.03),sh=0.;bool lf=tr.x+tr.y>0.;if(uSunC.x>0.&&(ngl>0.||lf))sh=shadow(P,ngl>0.?Ng:-Ng,nz);
 vec3 irr=amb(N,sv)+sb*uSunC+il,F0=mix(vec3(f0),al,met),df=al*(1.-met),S=uSunC*sh;vec3 c=df*(irr+S*max(ndl,0.)*smoothstep(-.02,.06,ngl));
 if(lf)c+=df*tr*1.75*(S*(max(-ndl,0.)*.85+.10)+irr*.30);if(sheen>0.){float g=pow(1.-nv,3.2);c+=df*sheen*g*(irr*1.1+S*max(ndl+.25,0.)*.55);}
 vec3 R=reflect(-V,N);R.y=max(R.y,-.35);float lod=clamp(log2(1.+ro*ro*300.),0.,7.);vec2 e=ab(ro,nv);float oc=max(clamp(sv*1.25+.12,0.,1.),step(ro,.045)*met);vec3 en=env(R,lod)*oc+irr*(1.-oc)*.75;float mw=0.;vec3 mr=vec3(0.);
 if(Ng.y>.99&&abs(P.y)<.03&&ro<.75&&uPl>.01){mr=mirr(P,N,clamp(ro*5.2,0.,4.5),mw);mw*=1.-smoothstep(.42,.75,ro);en=mix(en,mr,mw);}
 vec3 sp=en*(F0*e.x+e.y);
 if(sh>0.&&ndl>0.){vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.),r2=max(ro,.12);sp+=S*PI*ndl*min(ggx(nh,r2)*smv(ndl,nv,r2),30.)*(F0+(1.-F0)*pow(1.-vh,5.));}
 if(coat>0.){float f=(.04+.96*pow(1.-max(dot(Ng,V),0.),5.))*coat;c*=1.-f;vec3 ce=mix(env(reflect(-V,Ng),1.5)*oc,mr,mw);sp=sp*(1.-f)+ce*f;}
 return c+sp;}
vec3 bumpN(vec3 P,vec3 Ng,vec2 uv,vec2 m){vec3 dp1=dFdx(P),dp2=dFdy(P);vec2 d1=dFdx(uv),d2=dFdy(uv);vec3 a=cross(dp2,Ng),b=cross(Ng,dp1),t=a*d1.x+b*d2.x,q=a*d1.y+b*d2.y;float iv=inversesqrt(max(max(dot(t,t),dot(q,q)),1e-20));return normalize(Ng+(t*m.x+q*m.y)*iv);}
vec2 oc2(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z)+1e-6;vec2 s=vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return (n.z<0.?(1.-abs(n.yx))*s:n.xy)*.5+.5;}
`;
export const OCT=`vec3 oct(vec2 e){vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-n.z,0.);n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;return normalize(n);}vec3 rgbe(vec4 c){return c.rgb*exp2(floor(c.a*255.+.5)-128.);}`;
export const mat=(o)=>new T.ShaderMaterial({glslVersion:T.GLSL3,...o,uniforms:{...G,...(o.uniforms||{})}});
