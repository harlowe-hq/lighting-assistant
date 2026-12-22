const studioGPU = (() => {
  const {scenes, rad, camera, add, pitch, subject} = studioShapes;
  function context(canvas) {
    const gl=canvas.getContext('webgl2',{alpha:false, antialias:true, preserveDrawingBuffer:true, powerPreference:'low-power'});
    if (!gl) throw Error('WebGL 2 is unavailable');
    gl.enable(gl.DEPTH_TEST);
    return gl;
  }
  function program(gl, vert, frag) {
    const p=gl.createProgram();
    for (const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader); gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u={};
    for(let i=0; i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); i++) {
      const name=gl.getActiveUniform(p,i).name;
      u[name.replace('[0]','')]=gl.getUniformLocation(p,name);
    }
    return {p,u};
  }
  function geometry(gl,mesh) {
    const vao=gl.createVertexArray(), vbo=gl.createBuffer(), ibo=gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
    gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
    for(const [i,n,offset] of [[0,3,0],[1,3,12],[2,2,24],[3,1,32]]) {
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,n,gl.FLOAT,false,36,offset);
    }
    gl.bindVertexArray(null);
    return {vao, count:mesh.indices.length, objectCount:mesh.objectCount, dispose(){
      gl.deleteVertexArray(vao);gl.deleteBuffer(vbo);gl.deleteBuffer(ibo);
    }};
  }
  function label() {
    const sheet=document.createElement('canvas');
    sheet.width=768;sheet.height=960;
    const pen=sheet.getContext('2d');
    pen.textAlign='center';
    pen.strokeStyle=pen.fillStyle='#231a11';
    pen.lineWidth=3;
    pen.beginPath();pen.arc(384,176,75,0,Math.PI*2);pen.stroke();
    pen.beginPath();pen.arc(384,176,59,-Math.PI/2,Math.PI/2);pen.stroke();
    pen.beginPath();pen.moveTo(384,101);pen.lineTo(384,251);pen.stroke();
    pen.font='43px Georgia,serif';pen.fillText('No.  07',384,370);
    pen.font='118px Georgia,serif';pen.fillText('Neroli',384,512);
    pen.font='31px sans-serif';pen.fillText('E A U   D E   P A R F U M',384,635);
    pen.font='28px sans-serif';pen.fillText('5 0   M L',384,837);
    return sheet;
  }
  const loadImage = url => new Promise((resolve,reject)=>{
    const el=new Image(); el.onload=()=>resolve(el); el.onerror=()=>reject(Error('Cannot load '+url)); el.src=url;
  });
  const marbleFiles = ['marble-color.jpg','marble-normal.jpg','marble-ao.jpg'];
  async function marbleAsset() {
    const src=window.studioAsset || (name=>'studio-3d/'+name);
    const response=await fetch(src('marble.bin'));
    if(!response.ok) throw Error('Cannot load marble mesh');
    const [bytes,...images]=await Promise.all([response.arrayBuffer(),...marbleFiles.map(f=>loadImage(src(f)))]);
    if(bytes.byteLength!==416608) throw Error('Incomplete marble mesh');
    return {bytes,images};
  }
  function shot(canvas) {
    const gl=context(canvas), maps=[], objects={};
    const main=program(gl,shotVertex,shotFragment);
    const depth=program(gl,shotVertex,'#version 300 es\nprecision highp float; void main(){}');
    const resolution=768, limit=studioLights.limit;
    gl.useProgram(main.p);
    for(let i=0;i<limit;i++) {
      const tex=gl.createTexture(), fbo=gl.createFramebuffer();
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,resolution,resolution);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
      gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Shadow map failed');
      gl.uniform1i(main.u['map'+i],i); maps.push({tex,fbo});
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    const textures=['labelMap','stoneColor','stoneNormal','stoneAO'].map((key,i)=>{
      gl.uniform1i(main.u[key],limit+i);
      return gl.createTexture();
    });
    function upload(i,img) {
      gl.activeTexture(gl.TEXTURE0+limit+i);
      gl.bindTexture(gl.TEXTURE_2D,textures[i]);
      if(img) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([220,220,220,255]));
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    }
    upload(0,label());for(let i=1;i<=3;i++)upload(i);
    function prepare(key,asset) {
      if(objects[key])return;
      objects[key]=geometry(gl,subject(key,asset?.bytes));
      if(key==='bust') asset.images.forEach((img,i)=>upload(i+1,img));
    }
    function draw(key,rotation,lights,w,h,usableHeight=0) {
      const mesh=objects[key], scene=scenes[key], size=scene.size;
      if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h}
      const focus=[0,key==='bust'?3.3:0,0], cam=add(focus,pitch([0,0,5.7*size],-scene.tilt*rad));
      const scale = scene.span * Math.max(1,.88*h/w);
      const fit=usableHeight && key!=='bust' ? Math.min(1,(usableHeight-96)/(.77*usableHeight)) : 1;
      const view=camera(cam,focus,scale/Math.max(.68,fit),w/h,.1*size,26*size);
      if(usableHeight && key!=='bust') for(let i=0;i<16;i+=4) view[i+1]+=view[i+3]*14/usableHeight;
      const angle=rotation*rad, spin=[Math.cos(angle),Math.sin(angle)];
      gl.bindVertexArray(mesh.vao);
      const positions=[], colors=[], shapes=[], matrices=[];
      gl.useProgram(depth.p);
      gl.viewport(0,0,resolution,resolution);
      gl.uniform2fv(depth.u.spin,spin);
      for(let i=0; i<limit; i++) {
        const light=lights[i];
        if (!light?.on) {
          positions.push(0,0,1); colors.push(0,0,0); shapes.push(1,1,1,0); matrices.push(...view);
          continue;
        }
        const p=studioLights.profile(light), d=light.cm;
        const shadow=camera(p.position,[0,0,0],size*2.75,1,Math.max(.08*size,d-size),d+size*3.4);
        const id=[key,rotation,light.cm,light.az,light.el].join('/');
        if (maps[i].id!==id) {
          gl.bindFramebuffer(gl.FRAMEBUFFER,maps[i].fbo);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.uniformMatrix4fv(depth.u.camera,false,shadow);
          gl.drawElements(gl.TRIANGLES,mesh.objectCount,gl.UNSIGNED_INT,0);
          maps[i].id=id;
        }
        matrices.push(...shadow);
        positions.push(...p.position);
        colors.push(...p.color.map(x=>x*p.center*10000/scene.ref));
        shapes.push(p.w/2,p.h/2,Math.tan(p.beam*rad/2),Number(p.shape==='spot'||p.shape==='panel'));
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.useProgram(main.p);gl.viewport(0,0,w,h);
      gl.clearColor(.053,.092,.085,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const u=main.u;
      gl.uniformMatrix4fv(u.camera,false,view);
      gl.uniform2fv(u.spin,spin);
      gl.uniform3fv(u.eye,cam);
      gl.uniform1i(u.scene,['ring','bottle','bust'].indexOf(key));
      gl.uniform2f(u.stage,size,scene.floor);
      gl.uniform2f(u.resolution,w,h);
      gl.uniformMatrix4fv(u.shadowMatrix,false,matrices);
      gl.uniform3fv(u.lampPos,positions);gl.uniform3fv(u.energy,colors);gl.uniform4fv(u.face,shapes);
      gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0);
      gl.bindVertexArray(null);
    }
    return {prepare,draw};
  }
  return {context,program,geometry,shot,marbleAsset};
})();
