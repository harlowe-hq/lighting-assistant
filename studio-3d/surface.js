// A fixed camera renders the shot. Each lamp has its own depth pass.
// The face of the emitter is projected onto the reflected ray for highlights.
// This is a visual area-light approximation, not a measured exposure solver.
const shotVertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
layout(location=3) in float material;
uniform mat4 camera;
uniform vec2 spin;
out vec3 P, N;
out vec2 UV;
flat out int kind;
vec3 turn(vec3 p) {
  return vec3(p.x*spin.x + p.z*spin.y, p.y, p.z*spin.x - p.x*spin.y);
}
void main() {
  kind = int(material+.5);
  bool fixedPart = kind==0 || kind>=7;
  P = fixedPart ? position : turn(position);
  N = fixedPart ? normal : turn(normal);
  UV = uv;
  gl_Position = camera * vec4(P,1.);
}`;

const shotFragment = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 P, N;
in vec2 UV;
flat in int kind;
out vec4 outputColor;
uniform vec3 eye;
uniform int scene;
uniform vec2 stage;
uniform vec2 resolution;
uniform vec3 lampPos[6];
uniform vec3 energy[6];
uniform vec4 face[6];  // half width, half height, tan(half beam), round
uniform mat4 shadowMatrix[6];
uniform sampler2DShadow map0, map1, map2, map3, map4, map5;
uniform sampler2D labelMap, stoneColor, stoneNormal, stoneAO;

float sat(float f) {return clamp(f,0.,1.);}
float square(float f) {return f*f;}
float hash(vec2 p) {
  vec3 v = fract(p.xyx * vec3(.1031,.1030,.0973));
  v += dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float detail(vec2 p) {
  return noise(p)*.5+noise(p*3.13)*.26+noise(p*8.99)*.16+noise(p*25.)*.08;
}
vec3 film(vec3 c) {
  // A soft shoulder keeps the camera and white balance fixed when lights change.
  c = max(c,vec3(0.));
  c = c*(1.+c*.035)/(1.+c);
  c = clamp(c,0.,1.);
  return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
}
vec3 room(vec3 r) {
  float y = r.y+.035;
  float lower = 1.-smoothstep(-.18,.12,y);
  float wall = .045+.16*sat(y)*sat(y)+.055*smoothstep(-.1,.25,r.x);
  vec3 c = mix(vec3(wall)*vec3(.96,1.,1.035),vec3(.016,.026,.023),lower);
  float sky = smoothstep(.82,.99,dot(r,normalize(vec3(-.46,.97,.15))));
  float soft = smoothstep(.91,1.,dot(r,normalize(vec3(.24,.4,-1.))));
  float shade = smoothstep(.07,.13,abs(r.x-.19*r.y));
  c *= .33+.67*shade;
  c += vec3(.44,.5,.54)*sky+vec3(.23,.22,.195)*soft;
  c += vec3(.18,.19,.2)*exp(-abs(y+.23)*14.)*sat(r.x+.6);
  return c;
}
float occlusion(int i,vec3 n,vec3 light,float dist,vec3 px,vec3 py) {
  float s=stage.x;
  float contact=max(0.,(P.y-stage.y)/s);
  float floorHeight=clamp(.48-contact,0.,.42);
  vec3 bias=n*(.0013*s)+light*(.0012*s);
  vec4 v=shadowMatrix[i]*vec4(P+bias,1.);
  vec3 at=v.xyz/v.w*.5+.5;
  if(v.w<=0. || at.z>=1. || at.z<=0. || max(abs(at.x-.5),abs(at.y-.5))>.498) return 1.;
  bool ground=kind==0 || kind>=7;
  float radius = ground ? (kind==7 ? .52 : .24+.09*floorHeight) : .035;
  vec2 blur = clamp(face[i].xy*(radius/max(.1,dist)),vec2(.00082),vec2(.044));
  // Correct for the receiver's slope before filtering the local depth comparison.
  vec4 vx=shadowMatrix[i]*vec4(px,0.),vy=shadowMatrix[i]*vec4(py,0.);
  vec3 sx=(vx.xyz-v.xyz/v.w*vx.w)*(.5/v.w), sy=(vy.xyz-v.xyz/v.w*vy.w)*(.5/v.w);
  vec2 dx=sx.xy, dy=sy.xy;
  float det=dx.x*dy.y-dx.y*dy.x;
  vec2 slope = (sx.z*vec2(dy.y,-dy.x)+sy.z*vec2(-dx.y,dx.x))
    / (abs(det)<1.e-11 ? 1. : det);
  slope=clamp(slope,vec2(-2.5),vec2(2.5));
  float sum=0.;
  float t=hash(floor(gl_FragCoord.xy))*6.28318;
  vec2 dir=vec2(cos(t),sin(t));
  for(int j=0; j<16; j++){
    vec2 offset=dir*blur*sqrt((float(j)+.5)/16.);
    vec3 uv=vec3(at.xy+offset,at.z+dot(offset,slope)-.00054);
    if (i==0) sum+=texture(map0,uv);
    else if(i==1) sum+=texture(map1,uv);
    else if(i==2) sum+=texture(map2,uv);
    else if(i==3) sum+=texture(map3,uv);
    else if(i==4) sum+=texture(map4,uv);
    else sum+=texture(map5,uv);
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  return sum/16.;
}
float panelReflection(vec3 r,vec3 toLight,vec3 direction,vec4 src,float rough) {
  float d=dot(r,direction);
  if(d<=.025) return 0.;
  vec3 hit=r*(dot(toLight,direction)/d)-toLight;
  vec3 h=normalize(cross(vec3(0.,1.,0.),direction)), v=cross(direction,h);
  vec2 q=abs(vec2(dot(hit,h),dot(hit,v)));
  float width=max(.002,rough*length(toLight));
  vec2 halfSize=src.xy;
  float outside = src.w>.5 ? length(q)-halfSize.x : max(q.x-halfSize.x,q.y-halfSize.y);
  float balance = min(1.,halfSize.x/width)*min(1.,halfSize.y/width);
  return (1.-smoothstep(-width,1.52*width,outside))*balance;
}
vec3 ceramic(vec3 color) {
  float t = UV.y;
  vec2 uv = vec2((UV.x-.5)*4.35+.5, .5-(t+2.37)*.168);
  if(all(greaterThanEqual(uv,vec2(0))) && all(lessThanEqual(uv,vec2(1)))) {
    color = mix(color, vec3(.052,.032,.021),texture(labelMap,uv).a);
  }
  return color;
}
vec3 surfaceNormal(vec3 n) {
  vec3 dp1=dFdx(P), dp2=dFdy(P);
  vec2 duv1=dFdx(UV), duv2=dFdy(UV);
  vec3 u=cross(dp2,n), v=cross(n,dp1);
  vec3 T=u*duv1.x+v*duv2.x, B=u*duv1.y+v*duv2.y;
  float scale=inversesqrt(max(max(dot(T,T),dot(B,B)),1.e-18));
  vec3 map=texture(stoneNormal,UV).xyz*2.-1.;
  return normalize(mat3(T*scale,B*scale,n)*vec3(map.x,-map.y,map.z));
}
void main(){
  vec3 n=normalize(N), view=normalize(eye-P);
  vec3 px=dFdx(P), py=dFdy(P);
  if(dot(n,view)<0.) n=-n;
  float s=stage.x;
  vec3 p=P/s;
  float grain=hash(gl_FragCoord.xy)-.5;
  bool ground=kind==0||kind>=7, band=kind==1||kind==2, metal=band||kind==4;
  vec3 albedo=vec3(.87,.47,.145);
  float rough=.044, ao=1.;
  if(band){
    albedo=kind==1?vec3(1.,.62,.23):vec3(.96,.579,.213);
    rough=kind==1?.038:.098;
    rough*=1.+grain*.08;
    ao=.61+.39*smoothstep(.04,.28,p.y-stage.y/s);
  }else if(kind==3){
    vec2 st=(P.xy+P.z*.41)*18.;
    albedo=ceramic(vec3(.82,.732,.578))*(.95+.09*detail(st));
    rough=.214;
    if(UV.y< -5.71 && UV.y> -6.94) {
      float k=sin(UV.x*490.09)*.105;
      n=normalize(n+vec3(n.z,0.,-n.x)*k);
    }
  }else if(kind==4){
    albedo=vec3(.98,.64,.265);rough=.055;
  }else if(kind==5){
    float wood=detail(vec2(UV.x*144.+sin(P.y*1.7)*.21,UV.y*1.15));
    albedo=mix(vec3(.038,.014,.007),vec3(.228,.076,.022),wood);
    rough=.16;
  }else if(kind==6){
    vec3 tex=texture(stoneColor,UV).rgb;
    albedo=vec3(.74,.685,.571)*mix(vec3(1.),tex*tex*2.,.55);
    ao=pow(texture(stoneAO,UV).r,1.7);
    n=surfaceNormal(n); rough=.34;
  }else {
    vec2 tex=(kind==7?p.xy:p.xz);
    float speck=detail(tex*22.);
    float mottle=detail(tex*3.43);
    albedo=scene==0?vec3(.018,.069,.057):scene==1?vec3(.505,.271,.169):vec3(.066,.081,.105);
    albedo *= kind==8 ? .56+.6*speck+.28*mottle+.13*grain : .52+.18*mottle;
    if(kind==7) albedo*=1.-.42*smoothstep(.13,.73,p.y);
    if(kind==7) albedo*=.52+.56*smoothstep(-.6,.31,p.y);
    rough=.6;
    float contact=scene==0 ? length(p.xz)*6.
      : max(0.,length(p.xz)-(scene==1?.228:.145))*19.;
    if(kind!=7) ao=1.-.78*exp(-contact*contact);
  }
  vec3 r=reflect(-view,n);
  float f=pow(1.-sat(dot(n,view)),5.);
  vec3 spec=metal ? mix(albedo,vec3(1.),f) : vec3(.032+f*.46);
  vec3 diffuse=metal?vec3(0.):albedo;
  vec3 c=diffuse*(.064+.09*sat(n.y*.55+.5)) * vec3(.97,1.,1.07)*ao;
  if(metal) c+=room(r)*spec*ao*.81;
  if(!ground&&!metal) c+=spec*room(r)*ao*.56;
  if(ground) {
    float halo=exp(-.7*dot(p.xy,p.xy));
    c+=albedo*(kind==7 ? .18*halo : .056)*ao;
  }
  for(int i=0; i<6; i++){
    if (energy[i].x+energy[i].y+energy[i].z<=0.) continue;
    vec3 delta=lampPos[i]-P;
    float d=length(delta);
    vec3 l=delta/d, axis=normalize(lampPos[i]);
    float cosine=sat(dot(l,axis));
    float tan2=(1.-cosine*cosine)/max(.0001,cosine*cosine);
    float cone=face[i].z>1.2 ? cosine : exp2(-tan2/square(face[i].z))*cosine;
    if(cone<.00002) continue;
    float wrap=min(.32,.42*length(face[i].xy)/d);
    float lambert=sat((dot(n,l)+wrap)/(1.+wrap));
    if(lambert<=0.) continue;
    vec3 e=energy[i]*(cone/(square(d)+.35*dot(face[i].xy,face[i].xy)));
    float visibility=occlusion(i,n,l,d,px,py);
    c+=diffuse*e*lambert*(visibility*.97+.03)*mix(.53,1.,ao);
    if(!ground) {
      if(band) c+=albedo*e*(kind==2?.16:.077)*lambert*visibility;
      float shape=panelReflection(r,delta,axis,face[i],rough);
      float area=face[i].x*face[i].y/square(d);
      float sharp=shape*(metal?.31:.092)/(area+rough*rough+.0012);
      float lobe=pow(sat(dot(r,l)),2./(rough*rough+.022+area));
      float velvet=lobe*(kind==2 ? 1.4 : metal?.36:1.8);
      c+=spec*e*(sharp+velvet)*visibility*smoothstep(0.,.16,lambert);
    }
  }
  vec2 frame=gl_FragCoord.xy/resolution-.5;
  c*=max(.65,1.-.67*dot(frame,frame));
  outputColor=vec4(film(c)+grain*(ground?.012:.006),1.);
}`;
