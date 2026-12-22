// All geometry is in cm, centered on the point the lights aim at.
const studioShapes = (() => {
  const rad = Math.PI / 180;
  const add = (p,q) => p.map((v,i) => v + q[i]);
  const sub = (p,q) => p.map((v,i) => v - q[i]);
  const mul = (p,k) => p.map(v => v*k);
  const dot = (p,q) => p[0]*q[0] + p[1]*q[1] + p[2]*q[2];
  const cross = (p,q) => [p[1]*q[2]-p[2]*q[1], p[2]*q[0]-p[0]*q[2], p[0]*q[1]-p[1]*q[0]];
  const unit = p => mul(p, 1 / (Math.hypot(...p) || 1));
  const turn = (p,a) => [p[0]*Math.cos(a)+p[2]*Math.sin(a), p[1], p[2]*Math.cos(a)-p[0]*Math.sin(a)];
  const pitch = (p,a) => [p[0],p[1]*Math.cos(a)-p[2]*Math.sin(a),p[1]*Math.sin(a)+p[2]*Math.cos(a)];
  // Perspective matrix with a vertical span specified in world units at the target.
  function camera(eye, target, span, aspect, near, far) {
    const z = unit(sub(eye,target)), x = unit(cross([0,1,0],z)), y = cross(z,x);
    const height = 2 * Math.hypot(...sub(eye,target)) / span;
    const row = (basis, scale, offset=0) => [...mul(basis,scale), offset-dot(basis,eye)*scale];
    const rows = [row(x,height/aspect), row(y,height), row(z,(near+far)/(near-far),2*near*far/(near-far)), row(z,-1)];
    return new Float32Array([0,1,2,3].flatMap(i => rows.map(r=>r[i])));
  }
  function project(m,p) {
    const val = i => m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i];
    return [.5 + .5*val(0)/val(3), .5 - .5*val(1)/val(3)];
  }

  // Vertices store position, normal, UV and a material index. Keep hard edges separate.
  function mesh() {
    const data = [], indices = [];
    function vertex(p, n, u, v, mat) {
      data.push(...p, ...n, u, v, mat);
    }
    function revolve(profile, count, material, apply=p=>p, offset=[0,0,0]) {
      const base = data.length/9, stride = profile.length;
      for (let i=0; i<=count; i++) {
        const u = i/count, a = (u-.5)*2*Math.PI, s = Math.sin(a), c = Math.cos(a);
        for (let j=0; j<stride; j++) {
          const [r,h] = profile[j], prev = profile[Math.max(j-1,0)], next = profile[Math.min(j+1,stride-1)];
          const dr = next[0]-prev[0], dh=next[1]-prev[1];
          const p = add(apply([r*s,h,r*c]),offset);
          vertex(p, apply(unit([dh*s,-dr,dh*c])), u, h, profile[j][2] ?? material);
          if (j===0 || i===0) continue;
          const k = base + stride*i + j;
          indices.push(k-stride-1,k-1,k, k-stride-1,k,k-stride);
        }
      }
    }
    function quad(points,n,mat) {
      const i = data.length/9;
      points.forEach((p,k)=>vertex(p,n,k%2,k>>1,mat));
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    function finish() {
      return {vertices:new Float32Array(data), indices:new Uint32Array(indices)};
    }
    return {data,indices,vertex,revolve,quad,finish};
  }

  const scenes = {
    ring: {name:'Jewelry', object:'Gold band', size:2.22, floor:-1.104, span:2.89, tilt:17, turn:48, ref:3100,
      distance:[16,100], start:()=>[studioLights.lamp('mini',-78,27,25,12,4700), studioLights.lamp('blade',170,30,21,85,6100)]},
    bottle: {name:'Product', object:'Ceramic bottle', size:14.4, floor:-7.2, span:19.1, tilt:8, turn:0, ref:2100,
      distance:[20,150], start:()=>[studioLights.lamp('mini',-46,32,62,38,4900),studioLights.lamp('sol',63,18,42,46,5600)]},
    bust: {name:'Portrait', object:'Marble study', size:51.5, floor:-32, span:37.8, tilt:5, turn:6, ref:680,
      distance:[45,250], start:()=>[studioLights.lamp('sol',-49,26,65,88,4800),studioLights.lamp('micro',127,22,62,86,6200)]}
  };

  function ring(m) {
    // Rounded shoulders, a matched pair of cut grooves and a fine satin centre.
    const half = [[.893,0],[.893,-.202],[.894,-.225],[.898,-.246],[.906,-.268],[.924,-.29],
      [.942,-.3],[.959,-.304],[.999,-.304],[1.021,-.298],[1.045,-.283],[1.059,-.261],
      [1.066,-.24],[1.071,-.209],[1.072,-.181],[1.071,-.176],[1.064,-.171],[1.061,-.166],
      [1.063,-.161],[1.072,-.158],[1.074,-.152,2],[1.075,-.124,2],[1.077,-.06,2],[1.078,0,2]];
    const profile = [...half,...half.slice(0,-1).reverse().map(([r,y,id])=>[r,-y,id])];
    m.revolve(profile,256,1,p=>pitch(p, -78*rad));
    let bottom=0;
    for (let i=1;i<m.data.length;i+=9) bottom=Math.min(bottom,m.data[i]);
    for (let i=1;i<m.data.length;i+=9) m.data[i]+=scenes.ring.floor-bottom;
  }
  function bottle(m) {
    m.revolve([[0,-7.2],[2.84,-7.2],[3,-7.18],[3.19,-7.09],[3.29,-6.96],[3.35,-6.78],[3.36,-6.57],
      [3.36,1.35],[3.34,1.63],[3.27,1.94],[3.15,2.16],[2.98,2.36],[2.78,2.51],[2.54,2.62],
      [2.27,2.68],[1.55,2.74],[1.43,2.8],[1.35,2.91],[1.34,3.39],[0,3.39]],160,3);
    // The bottle is oval in plan. Its shoulders roll from light to shade as it turns.
    for(let i=0;i<m.data.length;i+=9) {
      m.data[i]*=1.055; m.data[i+2]*=.8;
      const n=unit([m.data[i+3]/1.055,m.data[i+4],m.data[i+5]/.8]);
      m.data[i+3]=n[0]; m.data[i+4]=n[1]; m.data[i+5]=n[2];
    }
    m.revolve([[1.28,3.04],[1.52,3.04],[1.57,3.08],[1.57,3.39],[1.54,3.42],[1.34,3.45]],128,4);
    m.revolve([[0,3.44],[2.14,3.44],[2.23,3.46],[2.28,3.52],[2.3,3.59],[2.3,6.92],
      [2.27,7.01],[2.21,7.08],[2.12,7.12],[1.91,7.14],[0,7.14]],144,5);
    m.revolve([[2.28,3.77],[2.312,3.8],[2.312,3.93],[2.28,3.96]],144,4);
  }
  function bust(m,bytes) {
    // Poly Haven Marble Bust 01 by Rico Cilliers, CC0. Offsets from the 1k glTF.
    const pos = new Float32Array(bytes,0,29238), nor = new Float32Array(bytes,116952,29238);
    const uv = new Float32Array(bytes,233904,19492), faces = new Uint16Array(bytes,311872,52368);
    for (let i=0;i<9746;i++) {
      m.vertex([pos[3*i]*100-1.3,pos[3*i+1]*100-29.17,pos[3*i+2]*100-.5],
        [nor[3*i],nor[3*i+1],nor[3*i+2]],uv[2*i],uv[2*i+1],6);
    }
    for (const i of faces) m.indices.push(i);
  }
  function subject(key,bytes) {
    const m = mesh(), {size:s,floor:y} = scenes[key];
    if (key==='ring') ring(m);
    if (key==='bottle') bottle(m);
    if (key==='bust') bust(m,bytes);
    const objectCount=m.indices.length;
    // A low plinth and a separate sweep allow real contact and cast shadows.
    if (key!=='bust') {
      const r = key==='ring' ? 1.16*s : .608*s;
      m.revolve([[r,-s*1.22],[r,y-.021*s],[r-.004*s,y-.009*s],[r-.014*s,y-.002*s],[r-.021*s,y],[0,y]],144,8,p=>p,[0,0,key==='ring'?.35*s:.13*s]);
    }
    const base = m.data.length/9, bottom = y - (key==='bust'?0:.121*s);
    function row(z,h,ny,nz) {
      const i=m.data.length/9;
      for(const side of [-1,1]) m.vertex([side*14*s,bottom+h*s,z*s],[0,ny,nz],0,0,7);
      if(i>base) m.indices.push(i-2,i-1,i,i-1,i+1,i);
    }
    row(12,0,1,0);
    for(let i=0;i<=32;i++) {
      const a=i*Math.PI/64;
      row(-.68-1.31*Math.sin(a),1.31*(1-Math.cos(a)),Math.cos(a),Math.sin(a));
    }
    row(-1.99,12,0,1);
    return {...m.finish(),objectCount};
  }
  return {scenes,rad,add,sub,mul,dot,cross,unit,turn,pitch,camera,project,mesh,subject};
})();
