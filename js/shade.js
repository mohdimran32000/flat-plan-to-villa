// Turns a packed scene into drawable things: surfaces, shadow casters, clear glass. Every surface also writes which way it faces, what it is and how dark it is, for the ink drawing.
import * as T from 'three';import {G,LIB,OCT,CUT,mat} from './glsl.js';
const SWAY=`uniform float uTime;vec3 sway(vec3 P,float k){if(k<=0.)return vec3(0.);vec2 w=vec2(sin(uTime*1.05+P.x*.9+P.z*.7),cos(uTime*.87+P.z*1.1+P.x*.6))*.020+vec2(sin(uTime*2.7+P.y*4.+P.x*5.),cos(uTime*3.1+P.x*5.+P.y*3.))*.005;return vec3(w.x,-.3*abs(w.x),w.y)*k*1.6;}`;
// One vertex and one surface program for everything: missing data (tint, copies, light on points) gets a fixed value, settings choose the rest. Windows prepares each program slowly, so few programs = quick start.
const VERT=`uniform vec3 uLo,uLoT;in vec2 nrm,uv0,uv2;in vec4 tint,la,lb,lc,i0,i1,i2,i3;out vec4 vU;out vec3 vA,vB,vC;uniform vec4 uU;uniform float uTS;uniform vec3 uTC;out vec3 vP,vN,vT;out float vI;${SWAY}${OCT}
void main(){mat4 I=mat4(i0,i1,i2,i3);vec4 p=I*vec4(position*uLo+uLoT,1.);vec3 n=mat3(I)*oct(nrm);vI=fract(dot(i3.xyz,vec3(.137,.071,.193)));vec3 P=p.xyz+sway(p.xyz,tint.a);vT=tint.rgb*uTS*uTC;
vN=normalize(n);vU=vec4(uU.xy+uv0*uU.zw,uv2);vA=rgbe(la);vB=rgbe(lb);vC=rgbe(lc);vP=P;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`;
export const DEF={tint:[1,1,1,0],la:[0,0,0,0],lb:[0,0,0,0],lc:[0,0,0,0],i0:[1,0,0,0],i1:[0,1,0,0],i2:[0,0,1,0],i3:[0,0,0,1],uv2:[0,0]};
const HEAD=`${LIB}in vec3 vP,vN,vT;in vec4 vU;in vec3 vA,vB,vC;in float vI;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;uniform vec3 uCol,uEm,uTr;uniform vec4 uSc,uUse,uGr;uniform vec2 uTwo;uniform float uR,uMet,uSheen,uCoat,uNs,uF0,uId,uHm;uniform sampler2D uC,uN,uL0,uL1,uL2;uniform vec3 uLw;`;
const FRAG=D=>`${HEAD}
// outdoor plants stop at the walls: inside the house's outline but not in the courtyard means indoors
bool indoors(vec3 P){return P.y<3.3&&P.x>7.2&&P.x<27.&&P.z<-6.3&&P.z>-30.4&&!(P.x>9.04&&P.x<25.16&&P.z<-8.26&&P.z>-22.44);}
void main(){if(dot(vec4(vP,1.),uClip)<0.||(uTwo.y>.5?offPlot(vP)||indoors(vP):cutAway(vP))||(uGr.w>.5&&uGr.z<90.&&distance(vP.xz,uGr.xy)>uGr.z-.4))discard;vec4 tc=vec4(1.);if(uUse.x>.5)tc=texture(uC,vU.xy*uSc.x);${D.alpha?'if(tc.a<.42)discard;':''}float nz=fract(ign(gl_FragCoord.xy)+uFr*.61803);vec3 V=normalize(uCam-vP),Nf=normalize(vN),Ng=Nf;float dv=dot(Ng,V);if(dv<0.)Ng=uTwo.x>.5?-Ng:normalize(Ng-V*dv*1.02);
 vec3 al=uCol*vT*tc.rgb;float ro=uR;vec3 N=Ng;if(uUse.y>.5){vec3 tn=texture(uN,vU.xy*uSc.y).xyz;ro*=tn.z;N=bumpN(vP,Ng,vU.xy,(tn.xy*2.-1.)*uNs);}ro=clamp(ro,.04,1.);
 float sv;vec3 sb,il;if(uUse.z>.5){sv=dot(texture(uL0,vU.zw).rgb,uLw);sb=texture(uL1,vU.zw).rgb;il=texture(uL2,vU.zw).rgb;}else{sv=lum(vA);sb=vB;il=vC;}il*=uLamp;
 float tone=mix(sqrt(clamp(sv*mix(1.6,9.,uHm),0.,1.)),1.,.12);float off=uHm*step(uCut.y,distance(vP.xz,uCut.zw))*uOpen;sv*=mix(1.,uIn.x,uHm);sb*=mix(1.,uIn.y,uHm);il*=mix(1.,uIn.z,uHm);sv=mix(sv,.24+.52*sqrt(sv),off);
 vec3 c=surf(vP,N,Ng,V,al,ro,uMet,uSheen,uCoat,uTr,uF0,sv,sb,il,nz)+uEm*uLamp*(.65+.35*max(dot(Ng,V),0.));
 vec3 Nn=uTwo.x+uTwo.y>.5?Ng:Nf;if(uTwo.y>.5){float fl=1.-smoothstep(3.,40.,uOut);Nn=normalize(mix(Ng,vec3(0.,1.,0.),fl*.94));tone=mix(tone,1.,fl*.45);}
 o0=vec4(min(haze(c,vP),vec3(80.)),1.);o1=vec4(oc2(Nn),fract(dot(floor(vT*24.+.5),vec3(.1313,.2771,.0937))+uId+vI),tone*(.72+.28*sqrt(clamp(lum(al)*1.5,0.,1.))));}`;
const CLEAR=`${HEAD}
void main(){if(dot(vec4(vP,1.),uClip)<0.||cutAway(vP))discard;vec3 V=normalize(uCam-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;float nv=max(dot(N,V),0.),F=.04+.96*pow(1.-nv,5.);vec3 R=reflect(-V,N);R.y=max(R.y,-.3);gP=vP;vec3 c=env(R,.5)*F*.9;vec3 H=normalize(uSun+V);c+=uSunC*ggx(max(dot(N,H),0.),.07)*F*.15;float a=mix(.03,.45,uUse.w);c+=uCol*(shE(N)*.25+vec3(1.,.7,.42)*uLamp*.35)*a*uUse.w;o0=vec4(c,clamp(F*.75+a,0.,1.));o1=vec4(0.);}`;
const DEPTH=D=>`precision highp float;in vec4 vU;in vec3 vP;uniform float uTop;uniform vec2 uTwo;layout(location=0) out vec4 o0;${D.alpha?'uniform sampler2D uC;uniform vec4 uSc;':''}void main(){if(vP.y>uTop&&uTwo.y<.5)discard;${D.alpha?'if(texture(uC,vU.xy*uSc.x).a<.4)discard;':''}o0=vec4(gl_FragCoord.z);}`;
export const TOP={value:99};
let ID=0;const M=o=>{const m=mat(o);m.defaultAttributeValues=DEF;return m};
const OPEN=new T.Vector4(0,0,99,0);
// grass: real blades would scribble the pencil drawing full, so they appear only once the colour has reached them
export function build(P,rooms,grass){ // -> {main, clear, shad} groups
  const {J,TX,LM,geos}=P,main=new T.Group,clear=new T.Group,shad=new T.Group;
  J.meshes.forEach((m,i)=>{const d=J.mats[m.m]||{col:[1,1,1],r:.5},g=geos[i],cl=!!d.glass,D={c:!!d.c,n:!!d.n,alpha:!!d.alpha,tint:!!m.t,lm:!!m.l2,vb:!!m.a,two:!!d.two,emit:!!d.emit,inst:!!m.inst,keep:!rooms[m.room]&&(!!d.trans&&m.m!=='o_lin'||/bark|stem|twig/.test(m.m)),cup:['amber','smoke'].includes(m.m)};
    const es=d.emit?Math.min(d.es||5,60):0,V3=a=>new T.Vector3(...a),u={uLo:{value:V3(m.s)},uLoT:{value:V3(m.lo)},uU:{value:new T.Vector4(...m.ul,...m.us)},uTS:{value:m.ts||1},uTC:{value:V3(m.t?[1,1,1]:m.tc||[1,1,1])},uUse:{value:new T.Vector4(+D.c,+D.n,+D.lm,+D.cup)},uTwo:{value:new T.Vector2(+D.two,+D.keep)},uCol:{value:V3(d.col)},uEm:{value:V3(d.emit||[0,0,0]).multiplyScalar(es)},uTr:{value:V3(d.trans||[0,0,0])},uSc:{value:new T.Vector4(1/(d.sc||1),1/(d.sn||1),0,0)},uR:{value:d.r},uMet:{value:d.metal||0},uSheen:{value:d.sheen||0},uCoat:{value:d.coat||0},uNs:{value:d.ns||1},uF0:{value:d.trans?.028:.04},uId:{value:(ID++*.61803)%1},uHm:{value:rooms[m.room]?1:0},uTop:TOP,uGr:{value:grass&&(m.turf||(m.o||'').startsWith('turf'))?grass:OPEN},uC:{value:TX[d.c+'_c']||null},uN:{value:TX[d.n+'_n']||null},uLw:{value:J.lv===2?new T.Vector3(1,0,0):new T.Vector3(.2126,.7152,.0722)},uL0:{value:LM?.[0]||null},uL1:{value:LM?.[1]||null},uL2:{value:LM?.[2]||null}};
    const b=new T.Box3(V3(m.lo),V3(m.lo).add(V3(m.s)));if(m.inst){const q=new T.Box3,M=new T.Matrix4;m.inst.forEach(a=>q.union(b.clone().applyMatrix4(M.fromArray(a))));g.boundingBox=q}else g.boundingBox=b;g.boundingBox.expandByScalar(.08);g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere);
    const put=(s,mt)=>{const o=new T.Mesh(g,mt);o.userData=m;s.add(o);o.matrixAutoUpdate=false;return o},mt=M({uniforms:u,vertexShader:VERT,fragmentShader:cl?CLEAR:FRAG(D),side:T.DoubleSide});
    if(cl){mt.transparent=true;mt.depthWrite=false;mt.blending=T.CustomBlending;mt.blendSrc=T.OneFactor;mt.blendDst=T.OneMinusSrcAlphaFactor;mt.blendSrcAlpha=T.ZeroFactor;mt.blendDstAlpha=T.OneFactor;put(clear,mt);return}
    const o=put(main,mt);if(D.alpha)o.renderOrder=2;if(!d.emit)put(shad,M({uniforms:u,vertexShader:VERT,fragmentShader:DEPTH(D),side:T.DoubleSide}));
  });return{main,clear,shad}}
