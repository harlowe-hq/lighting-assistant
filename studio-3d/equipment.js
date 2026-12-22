// Simplified fixture silhouettes for the placement diagram, not product CAD.
const studioEquipment = (() => {
  const {mesh,add,sub,mul,unit}=studioShapes;
  const steel=10, charcoal=11, tan=12, nickel=13, glow=14, brass=15, glass=16, rubber=17, silver=18, screen=19;
  const X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
  // The emitting surface is at the origin; the lamp shines along local +Z.
  function fixture(id) {
    const m=mesh();
    function box(center,size,mat,bevel=.008) {
      const half=size.map(t=>t/2);
      const r=Math.min(bevel,...half.map(x=>x*.88));
      // A bevel on each side keeps the edges legible when the light moves.
      for(let side=0;side<3;side++)for(const sign of [-1,1]) {
        const a=(side+1)%3,b=(side+2)%3;
        const steps=i=>[-half[i],-half[i]+r,half[i]-r,half[i]];
        for(const f of steps(b))for(const e of steps(a)){
          const p=[0,0,0];p[a]=e;p[b]=f;p[side]=half[side]*sign;
          const closest=p.map((v,i)=>Math.max(-half[i]+r,Math.min(half[i]-r,v)));
          const n=unit(sub(p,closest));
          m.vertex(add(center,add(closest,mul(n,r))),n,0,0,mat);
        }
        const start=m.data.length/9-16;
        for(let r=0;r<3;r++)for(let c=0;c<3;c++) {
          const a=start+r*4+c;
          m.indices.push(a,a+1,a+5,a,a+5,a+4);
        }
      }
    }
    function cylinder(center,r,h,mat,axis=Y,detail=30) {
      const b=Math.min(h*.23,r*.16,.009);
      const apply=axis===Z ? p=>[p[0],-p[2],p[1]] : axis===X ? p=>[p[1],-p[0],p[2]] : p=>p;
      const y=h/2;
      m.revolve([[0,-y],[r-b,-y],[r,-y+b],[r,y-b],[r-b,y],[0,y]],detail,mat,apply,center);
    }
    function lens(radius,depth,mat) {
      cylinder([0,0,-depth/2-.006],radius,depth,mat,Z,48);
      cylinder([0,0,-.014],radius+.001,.014,charcoal,Z,48);
      cylinder([0,0,-.004],radius*.92,.008,glow,Z,48);
    }
    if(id==='stand'){
      cylinder([0,.5,0],.013,1,steel,Y,12);
    }else if(id==='foot'){
      cylinder([0,.014,0],.109,.028,rubber);
      cylinder([0,.03,0],.105,.014,nickel);
      cylinder([0,.052,0],.035,.048,charcoal);
      cylinder([0,.082,0],.024,.028,brass);
    }else if(id==='table'){
      cylinder([0,-.5,0],.403,1,20,Y,88);
      cylinder([0,-.055,0],.405,.014,15,Y,88);
    }else if(id==='camera'){
      box([0,0,-.287],[.52,.321,.17],charcoal,.035);
      box([0,.13,-.286],[.512,.078,.177],steel,.016);
      box([.19,-.008,-.275],[.143,.32,.244],rubber,.03);
      box([-.026,.171,-.28],[.19,.114,.174],charcoal,.026);
      box([-.02,.177,-.376],[.114,.073,.035],rubber);
      box([-.044,-.031,-.377],[.32,.201,.022],nickel);
      box([-.044,-.031,-.392],[.296,.179,.015],screen);
      for(const x of [-.18,.168]){
        cylinder([x,.173,-.291],.059,.041,rubber);
        cylinder([x,.196,-.291],.052,.014,nickel);
      }
      for(let i=0;i<3;i++) cylinder([.169,.068-i*.067,-.393],.018,.026,steel,Z,16);
      cylinder([0,0,-.111],.136,.236,charcoal,Z,44);
      for(let i=0;i<5;i++) cylinder([0,0,-.04-i*.017],.143,.01,rubber,Z,44);
      cylinder([0,0,-.129],.138,.009,brass,Z);
      cylinder([0,0,0],.124,.018,glass,Z);
    }else if(id==='blade'){
      box([0,0,-.055],[.18,.82,.101],silver,.019);
      box([0,0,-.005],[.158,.769,.065],glow,.029);
      for(const x of [-.091,.091]){
        box([x,.082,-.062],[.009,.566,.064],tan,.004);
        box([x,-.292,-.062],[.009,.145,.064],tan,.004);
        cylinder([x,-.188,-.053],.021,.014,charcoal,X,12);
      }
      for(const y of [-.368,.368])box([0,y,-.05],[.181,.014,.107],steel,.004);
      for(let j=-4;j<=4;j++)box([j*.016,0,-.107],[.004,.66,.004],nickel);
      box([0,-.12,-.113],[.128,.29,.009],charcoal);
      box([0,-.088,-.119],[.102,.086,.006],glass);
    }else if(id==='sol'||id==='sol5'||id==='sol5RGB'){
      const r=id==='sol'?.275:.164;
      lens(r,.058,silver);
      cylinder([0,0,-.064],r*.92,.039,nickel,Z,48);
      cylinder([0,0,-.087],r*.73,.025,silver,Z,48);
      if(id==='sol') {
        const base=m.data.length/9;
        for(let i=0;i<=40;i++){
          const a=Math.PI*i/40;
          for(const [rr,d] of [[.008,0],[.011,.024],[.029,.024],[.032,0],[.029,-.024],[.011,-.024],[.008,0]]) {
            const n=unit([(rr-.02)*Math.cos(a),-(rr-.02)*Math.sin(a),d*.6]);
            m.vertex([(r+rr)*Math.cos(a),-(r+rr)*Math.sin(a),d-.057],n,0,0,tan);
          }
          if(i)for(let k=0;k<6;k++){
            const j=base+i*7+k;
            m.indices.push(j-7,j,j+1,j-7,j+1,j-6);
          }
        }
        for(const x of [-r,r])cylinder([x,0,-.052],.035,.068,nickel,X);
        box([0,0,-.108],[.228,.118,.044],charcoal);
      }else {
        box([0,-r,-.062],[.109,.08,.055],nickel);
      }
    }else if(id==='atom'||id==='flash'){
      const w=id==='atom'?.224:.31,h=id==='atom'?.215:.169;
      box([0,0,-.052],[w,h,.103],steel,.026);
      box([0,0,-.003],[w-.025,h-.027,.024],glow,.01);
      box([0,0,-.109],[w*.76,h*.72,.017],tan);
      box([0,-h/2-.023,-.07],[.12,.049,.066],charcoal);
    }else{
      const mini=id==='mini', max=id.startsWith('max'), iris=id.startsWith('iris');
      const w=mini?.266:max?.34:iris?.19:.226,h=mini?.34:max?.36:.263;
      const d=max?.395:mini?.244:iris?.098:.166,l=max?.201:mini?.103:.065;
      const leather=(id==='iris'||id==='max')?rubber:tan;
      const z=-d/2-l;
      box([0,0,z],[w,h,d],silver,.028);
      for(const side of [-1,1]) {
        box([side*w/2,0,z],[.01,h*.85,d*.91],leather,.005);
        box([side*(w/2+.006),.024,z],[.006,h*.16,d*.31],nickel,.002);
        for(const t of [-1,1]) box([side*(w/2+.007),h*.378*t,z],[.004,.006,d*.785],steel);
      }
      cylinder([0,h*.085,-l+.014],w*.456,.058,nickel,Z);
      lens(w*.438,l,steel);
      box([0,0,z-d*.5],[w*.84,h*.76,.014],charcoal);
      box([0,h*.093,z-d*.5-.011],[w*.61,h*.291,.009],glass);
      for(const x of [-w*.24,w*.24])cylinder([x,h*.52,z],.037,.038,steel);
      for(let i=0;i<4;i++)box([0,-h*.232-i*.012,z-d*.5-.009],[w*.61,.006,.006],rubber);
      cylinder([0,-h*.52,z],.045,.049,nickel);
    }
    return m.finish();
  }
  return fixture;
})();
