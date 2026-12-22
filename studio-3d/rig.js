// A second, independently orbitable view of the same lights and subject.
// Compress distance and enlarge small objects so a tiny ring is still visible on a phone.
function studioRig(canvas) {
  const {scenes, mesh, camera, project, rad, unit, cross, mul, add, turn, pitch} = studioShapes;
  const gl=studioGPU.context(canvas);
  const vert=`#version 300 es
    layout(location=0) in vec3 pos;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec2 uv;
    layout(location=3) in float mat;
    uniform mat4 camera;
    uniform mat3 basis;
    uniform vec3 origin;
    out vec3 P, N;
    out vec2 UV;
    flat out int part;
    void main() {
      P=basis*pos+origin;
      N=normalize(basis*normal);
      part=int(mat+.5);
      UV=part==19 ? vec2(.5-(pos.x+.044)/.296,.5-(pos.y+.031)/.179) : uv;
      gl_Position=camera*vec4(P,1.);
    }`;
  const frag=`#version 300 es
    precision highp float;
    in vec3 P, N;
    in vec2 UV;
    flat in int part;
    out vec4 color;
    uniform vec3 eye;
    uniform vec4 dots[6];
    uniform vec3 colors[6];
    uniform vec3 led;
    uniform vec3 pad;
    float sat(float v){return clamp(v,0.,1.);}
    float sq(float t){return t*t;}
    float line(float x,float width){return 1.-smoothstep(width,width+fwidth(x)*.96,abs(x));}
    float random(vec2 v) {return fract(52.982*fract(dot(v,vec2(.06711,.00584))));}
    void main(){
      vec3 v=normalize(eye-P), n=normalize(N);
      if(dot(v,n)<0.)n=-n;
      float grain=random(gl_FragCoord.xy)-.5;
      if(part==0){
        vec2 p=P.xz;
        float d=length(p);
        float t=atan(p.x,p.y);
        vec3 c=vec3(.027,.037,.036)+vec3(.058,.073,.071)*exp(-d*d*.42);
        c*=1.-.7*exp(-sq(max(0.,d-.39)*8.));
        float arc=line(d-1.26,.0023)*(.45+.55*smoothstep(-.3,.3,sin(106.*t)));
        float ticks=line(d-1.26,.038)*line(sin(12.*t),.027);
        c+=vec3(.106,.102,.078)*(arc+.8*ticks);
        c*=1.-.82*exp(-sq(length(p-vec2(0.,1.31))/.18));
        for(int i=0;i<6;i++) {
          vec2 diff=p-dots[i].xy;
          float f=length(diff);
          vec2 dir=normalize(dots[i].xy+vec2(.0001));
          float along=dot(-diff,dir);
          float side=dot(diff,vec2(-dir.y,dir.x));
          float footprint=exp(-sq((along-.41)/.49)-sq(side/(.19+sat(along)*.26)));
          c+=colors[i]*(.14*footprint+.024*exp(-sq(f/.4)));
          c*=1.-dots[i].w*.9*exp(-sq(f/.154));
          if(dots[i].z>.5) c+=vec3(.55,.36,.121)*line(f-.146,.004);
        }
        color=vec4(sqrt(c)+grain*.014,1.); return;
      }
      vec3 a=vec3(.035,.039,.038);
      float metal=.22,rough=.3;
      if(part==1 || part==2 || part==4 || part==15) {a=vec3(.80,.46,.135);metal=.95;rough=.19;}
      if(part==3 || part==6) {a=vec3(.79,.74,.622);metal=.06;}
      if(part==5) a=vec3(.135,.065,.029);
      if(part==10) {a=vec3(.31,.33,.36);metal=.92;rough=.18;}
      if(part==11) a=vec3(.025,.029,.033);
      if(part==12) {a=vec3(.314,.10,.045);metal=.09;}
      if(part==13) {a=vec3(.15,.16,.16);metal=.75;rough=.21;}
      if(part==14) {a=vec3(.16,.17,.17);metal=.07;}
      if(part==16) {a=vec3(.009,.035,.046);metal=.6;rough=.14;}
      if(part==17) {a=vec3(.011,.014,.016);metal=.06;}
      if(part==18) {a=vec3(.66,.687,.692);metal=.76;rough=.24;}
      if(part==20) {a=pad;metal=.13;}
      vec3 r=reflect(-v,n),key=normalize(vec3(-.66,.75,.37));
      float value=.24+sat(dot(n,key))*.69+.22*sat(n.y);
      vec3 c=a*value;
      float fres=pow(1.-sat(dot(v,n)),4.);
      vec3 reflectance=mix(vec3(.205),a,metal);
      c+=reflectance*metal*(.33*sat(r.y)+.94*smoothstep(.65,1.,r.y));
      c+=reflectance*(2.4*pow(sat(dot(r,key)),2./sq(rough))+.66*pow(sat(dot(r,normalize(vec3(.32,.57,-.78)))),15.));
      c+=fres*vec3(.14,.16,.17);
      if(part==14)c+=led;
      if(part==19){
        vec2 b=abs(UV-.5);
        float marks=line(max(b.x*1.3,b.y),.25)*smoothstep(.12,.2,min(b.x*1.3,b.y));
        c=vec3(.007,.026,.022)+.34*marks+.2*line(length(b),.035);
      }
      if(part<9||part==20)for(int i=0;i<6;i++) {
        vec3 l=normalize(vec3(dots[i].x,.45,dots[i].y)-P);
        c+=colors[i]*a*(.26*sat(dot(n,l))+.37*pow(sat(dot(l,r)),8.));
      }
      color=vec4(sqrt(max(vec3(0.),c))+grain*.012,1.);
    }`;
  const {p,u}=studioGPU.program(gl,vert,frag);
  const cached={}, objects={};
  const ground=mesh();
  ground.quad([[-60,0,-60],[60,0,-60],[60,0,60],[-60,0,60]],[0,1,0],0);
  cached.floor=studioGPU.geometry(gl,ground.finish());
  function prepare(key,asset) {
    if (!objects[key]) objects[key]=studioGPU.geometry(gl,studioShapes.subject(key,asset?.bytes));
  }
  const floor=-.424;
  const Y=[0,1,0], Z=[0,0,1];
  function part(id,center,scale=1,z=Z,glow=[0,0,0]) {
    const obj=objects[id] || (cached[id] ||= studioGPU.geometry(gl,studioEquipment(id)));
    const x=unit(cross(Y,z)), y=cross(z,x);
    const [sx,sy,sz]=Array.isArray(scale)?scale:[scale,scale,scale];
    gl.uniformMatrix3fv(u.basis,false,[...mul(x,sx),...mul(y,sy),...mul(z,sz)]);
    gl.uniform3fv(u.origin,center);gl.uniform3fv(u.led,glow);
    gl.bindVertexArray(obj.vao);
    gl.drawElements(gl.TRIANGLES,obj.objectCount ?? obj.count,gl.UNSIGNED_INT,0);
  }
  function support(center) {
    const [x,y,z]=center;
    part('foot',[x,floor,z]);
    part('stand',[x,floor+.038,z],[1,Math.max(.025,y-floor-.038),1]);
  }
  function draw(key,rotation,lights,w,h,active=0,yaw=25,tilt=24) {
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const scene=scenes[key], aspect=w/h;
    const target=[0,tilt>65?-.05:.192,0];
    const eyeDistance=9;
    const pos=add(target,turn(pitch([0,0,eyeDistance],-tilt*rad),yaw*rad));
    const span=tilt>65 ? 4.14 : Math.max(2.85,4.54/aspect);
    const view=camera(pos,target,span,aspect,.15,48);
    const projectToView=v=>project(view,v);
    const pads=key==='ring'?[.031,.096,.082]:key==='bottle'?[.416,.232,.135]:[.081,.087,.103];
    const {distance:[low,high]}=scene;
    const dots=[],colors=[];
    const marks=lights.map((l,i)=>{
      const radius=1.16+.51*Math.sqrt((l.cm-low)/(high-low));
      const axis=unit(studioLights.position(l));
      const at=mul(axis,radius);
      // Compress the vertical diagram axis separately for high lights on narrow screens.
      at[1]*=.68;
      const z=unit(mul(at,-1)), center=add(at,mul(z,-.082));
      const strength=l.on?.36+.64*Math.sqrt(l.power/100):0;
      const led=mul(studioLights.color(l),strength);
      dots.push(center[0],center[2],Number(active===i),1);colors.push(...led);
      // Project the orbit center at this lamp's height. Undo the foreshortening
      // of its horizontal plane so dragging stays aligned after orbiting the view.
      const pivot=projectToView([0,at[1],0]), sin=Math.sin(tilt*rad), dy=at[1]-target[1];
      const squash=(eyeDistance*sin-dy)/(eyeDistance-dy*sin);
      return {at,z,center,led,pivot,squash,screen:projectToView(at),foot:projectToView([center[0],floor,center[2]])};
    });
    while(dots.length<4*studioLights.limit){dots.push(0,0,0,0);colors.push(0,0,0)}
    gl.useProgram(p);gl.viewport(0,0,w,h);
    gl.clearColor(.095,.124,.124,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(u.eye,pos);gl.uniformMatrix4fv(u.camera,false,view);
    gl.uniform4fv(u.dots,dots);gl.uniform3fv(u.colors,colors);gl.uniform3fv(u.pad,pads);
    part('floor',[0,floor,0]);
    const scale=(key==='ring'?.238:key==='bottle'?.485:.617)/scene.size;
    const level=key==='ring'?-.116:-.226;
    part('table',[0,level,0],[1,level-floor,1]);
    part(key,[0,level-scene.floor*scale,0],scale,turn(Z,rotation*rad));
    support([0,-.011,1.31]);
    part('camera',[0,.081,1.076],.888,unit([0,-.092,-1]));
    marks.forEach(({at,z,center,led},i)=>{
      support(center);part(lights[i].model,at,1,z,led);
    });
    gl.bindVertexArray(null);
    return {marks,origin:projectToView([0,0,0]),camera:projectToView([0,.057,1.31])};
  }
  return {prepare,draw};
}
