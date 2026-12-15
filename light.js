// Relative light, not exposure. The original pixels are kept separate from the preview.
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const smooth=t=>t*t*(3-2*t);

function lightColor(lamp) {
  if (lamp.rgb) {
    const h=lamp.hue/60;
    return [0,4,2].map(n=>.045+.955*Math.pow(clamp(Math.abs((h+n)%6-3)-1),1.5));
  }
  // A neutral camera white balance around 5100 K. The temperature scale is illustrative.
  const t=lamp.temp;
  if (t<5100) {
    const f=(5100-t)/3400;
    return [1+.42*f,1-.52*f,Math.pow(1-.85*f,2)];
  }
  const f=Math.pow((t-5100)/4900,.7);
  return [1-.76*f,1-.28*f,1+.52*f];
}

// Interpolate only between published white-light samples, with no extrapolation.
function atTemperature(samples,k,read=v=>v){
  const keys=Object.keys(samples).map(Number);
  let a=keys[0];
  for(const b of keys){
    if(k<=b){
      if(a===b)return read(samples[b]);
      return read(samples[a])+(read(samples[b])-read(samples[a]))*(k-a)/(b-a);
    }
    a=b;
  }
  return read(samples[a]);
}

function profile(lamp){
  const m=catalog[lamp.model], tube=lamp.model==='blade';
  const radius=m.zoom ? 1.55*Math.tan(lamp.spread*Math.PI/360) :
    tube ? .064+.0047*lamp.spread : .105+.0068*lamp.spread;
  // Display-space gain. White uses compressed nominal lumens, never lux at the subject.
  // RGB has no measured per-hue output. Keep its preview gain independent of CCT.
  const power=lamp.boost?100:lamp.bright;
  let gain;
  if(lamp.rgb){
    gain=.075*Math.pow(m.lm[6500]/400,.24);
  }else{
    const lm=atTemperature(lamp.boost?m.boost:m.lm,lamp.temp);
    gain=.031*Math.sqrt(lm/1450);
    if(m.spotFlood){
      // Same fixture and lens, 1 m white spot/flood pairs only.
      const ratio=atTemperature(m.spotFlood,lamp.temp,([spot,flood])=>spot/flood);
      const focus=(m.zoom[1]-lamp.spread)/(m.zoom[1]-m.zoom[0]);
      gain*=Math.sqrt(1+(ratio-1)*focus);
    }
  }
  return {power:lamp.on?gain*power:0, falloff:-1/(radius*radius), vertical:tube ? .74 : 1};
}

// Approximate the subject from how easily each pixel connects to the frame
// edge. Keep surface normals flat until the optional depth model has run.
function quickLayers(source){
  const thumb=document.createElement('canvas');
  const scale=192/Math.max(source.width,source.height);
  const w=thumb.width=Math.max(3,Math.round(source.width*scale));
  const h=thumb.height=Math.max(3,Math.round(source.height*scale));
  const ctx=thumb.getContext('2d');
  ctx.drawImage(source,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h).data;
  const cost=new Float32Array(w*h), map=new Float32Array(3*w*h);
  const step=1.7/Math.min(w,h);
  function through(i,j){
    const a=i*4,b=j*4;
    const delta=Math.max(Math.abs(pixels[a]-pixels[b]),Math.abs(pixels[a+1]-pixels[b+1]),
      Math.abs(pixels[a+2]-pixels[b+2]));
    return cost[j]+step+Math.max(0,delta-12)/110;
  }
  // Relax paths from all four borders. Crossing a strong edge costs more
  // than crossing a patch of similar color.
  for(let y=1;y<h-1;y++)cost.fill(1,y*w+1,(y+1)*w-1);
  for(const d of [1,-1,1,-1]){
    for(let i=d===1?w+1:w*h-w-2;i>w&&i<w*h-w-1;i+=d){
      if(cost[i])cost[i]=Math.min(cost[i],through(i,i-d),through(i,i-d*w));
    }
  }
  for(let i=0;i<cost.length;i++){
    const x=(i%w)/(w-1)-.5,y=Math.floor(i/w)/(h-1)-.46;
    const center=clamp(1-2.6*x*x-2.2*y*y);
    map[i*3]=.08+.9*smooth(.66*cost[i]+.34*center);
  }
  return {map,w,h,quick:true};
}

function surfaces(depth) {
  const {width:w,height:h,data:z}=depth;
  const sorted=z.slice().sort();
  const far=sorted[Math.floor(z.length*.08)], near=sorted[Math.floor(z.length*.7)];
  const band=Math.max(.09,near-far);
  const map=new Float32Array(z.length*3);
  // Estimate the local direction of the surface without treating silhouette jumps as normals.
  const slope=(d,s)=>clamp(d*s/11,-1.2,1.2)*Math.max(0,1-Math.abs(d)/.20);
  for (let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i++) {
    const dx=z[i+Math.min(4,w-1-x)]-z[i-Math.min(4,x)];
    const dy=z[i+w*Math.min(4,h-1-y)]-z[i-w*Math.min(4,y)];
    map[3*i]=smooth(clamp(((z[i]-far)/band-.09)*1.43));
    map[3*i+1]=-slope(dx,w);
    map[3*i+2]=-slope(dy,h);
  }
  // A single depth step can look like a sharp ridge under side light. Smooth
  // the estimated normals within each surface, leaving the photo untouched.
  const tmp=new Float32Array(map.length);
  const radius=Math.max(3,Math.round(Math.max(w,h)/50));
  for(const horizontal of [true,false]){
    const src=horizontal?map:tmp, dst=horizontal?tmp:map;
    const stride=horizontal?1:w, size=horizontal?w:h;
    for(let i=0;i<z.length;i++){
      const pos=horizontal?i%w:Math.floor(i/w);
      let weight=0,nx=0,ny=0,layer=0;
      for(let j=-Math.min(radius,pos);j<=Math.min(radius,size-1-pos);j++){
        const k=i+j*stride;
        const a=(radius+1-Math.abs(j))*Math.max(0,1-Math.abs(z[k]-z[i])/.10);
        weight+=a;
        layer+=a*src[3*k];nx+=a*src[3*k+1];ny+=a*src[3*k+2];
      }
      dst[3*i]=layer/weight;dst[3*i+1]=nx/weight;dst[3*i+2]=ny/weight;
    }
  }
  return {map,w,h};
}

// A pin is the point being lit. The angles locate the light relative to that
// point, with screen right = +x, screen down = +y and toward the camera = +z.
function direction(lamp){
  const a=lamp.azimuth*Math.PI/180, e=lamp.elevation*Math.PI/180;
  return [Math.sin(a)*Math.cos(e),-Math.sin(e),Math.cos(a)*Math.cos(e)];
}

// Accumulate lamps into one RGB field. Depth supplies masks and normals, not
// metric measurements. Work on a local plane at each pin, scaled for a portrait.
function addLight(field,w,h,aspect,normals,lamp){
  const {power,falloff,vertical}=profile(lamp);
  if(!power)return;
  const [red,green,blue]=lightColor(lamp), [sx,sy,sz]=direction(lamp);
  const d=lamp.distance, z=d*sz;
  const xScale=aspect, yScale=1/aspect;
  for(let y=0,i=0;y<h;y++){
    const dy=(lamp.y-y/(h-1))*yScale, vy=dy+sy*d;
    for(let x=0;x<w;x++,i+=3){
      const dx=(lamp.x-x/(w-1))*xScale, vx=dx+sx*d;
      // Project onto the beam axis. Oblique incidence stretches the footprint.
      const offset=dx*sx+dy*sy, axial=d+offset;
      if(axial<=0)continue;
      const perp2=Math.max(0,dx*dx+dy*dy-offset*offset);
      const beam=falloff*(perp2-(1-vertical)*(dy-sy*offset)**2)/(axial*axial);
      if(beam < -15)continue;
      const r2=vx*vx+vy*vy+z*z;
      let incidence=z, layer=1, normal2=1;
      if(normals){
        const fg=normals[i], nx=normals[i+1], ny=normals[i+2];
        incidence+=nx*vx+ny*vy;
        normal2+=nx*nx+ny*ny;
        layer=lamp.background ? 1-.95*fg : .19+.88*fg;
      }
      const cosine=clamp(incidence/Math.sqrt(r2*normal2));
      // Soften the inverse-square approximation at close range. Normalize at 1 m.
      const attenuation=1.04/(r2+.04);
      const light=power*layer*(.08+.92*cosine)*attenuation*Math.exp(beam);
      field[i]+=red*light;field[i+1]+=green*light;field[i+2]+=blue*light;
    }
  }
}

function renderLights(src,dst,geometry,lamps) {
  const W=src.width,H=src.height, P=src.data, Q=dst.data;
  if(!lamps.some(l=>l.on&&(l.bright||l.boost))){Q.set(P);return}
  const w=geometry?.w||Math.max(2,Math.round(300*W/Math.max(W,H)));
  const h=geometry?.h||Math.max(2,Math.round(300*H/Math.max(W,H)));
  const field=new Float32Array(3*w*h);
  for(const lamp of lamps){
    if(lamp.on)addLight(field,w,h,Math.sqrt(W/H),geometry?.map,lamp);
  }
  // Upsample once, regardless of light count, with a soft highlight roll-off.
  const xstep=(w-1)/Math.max(1,W-1),ystep=(h-1)/Math.max(1,H-1);
  let i=0;
  for(let y=0;y<H;y++){
    const fy=y*ystep, row=Math.min(h-2,fy|0), ty=fy-row;
    for(let x=0;x<W;x++,i+=4){
      const fx=x*xstep, col=Math.min(w-2,fx|0), tx=fx-col;
      const k=3*(row*w+col), m=k+3*w;
      for(let c=0;c<3;c++){
        const top=field[k+c]*(1-tx)+field[k+c+3]*tx;
        const bottom=field[m+c]*(1-tx)+field[m+c+3]*tx;
        const value=P[i+c], light=top*(1-ty)+bottom*ty;
        Q[i+c]=255-(255-value)/(1+light*value/255);
      }
      Q[i+3]=P[i+3];
    }
  }
}
