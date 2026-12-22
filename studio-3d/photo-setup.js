// Runs before the photo editor opens its first scene. No file or image data is stored.
(() => {
  const origin = qs.get('from3d');
  if (!['ring','bottle','bust'].includes(origin)) return;
  let carried=false;
  try {
    const plan=JSON.parse(sessionStorage.getItem('harlowe.3d.toPhoto'));
    if(plan?.key===origin && plan.lights.length>0 && plan.lights.length<=6) {
      const aim=scenes[state.job].aim;
      const lamps=plan.lights.map((l,i)=>{
        if(!catalogKeys.includes(l.model))throw Error('Missing fixture');
        if(l.model==='sol5RGB')catalog[l.model].cct=[1700,10000];
        return lamp(l.model,{...aim,mm:l.cm*10,azimuth:l.az,elevation:l.el,bright:l.power,
          temp:l.temp,rgb:l.rgb,hue:l.hue,on:l.on,spread:l.zoom??74,
          role:i===0?'key':Math.abs(l.az)>90?'rim':'fill'});
      });
      state=safePlan({...state,lamps});
      idx=Number.isInteger(plan.active)?clamp(plan.active,0,lamps.length-1):0;
      carried=true;
    }
  } catch { /* A private window may disable session storage. Keep the selected model. */ }
  const strip=document.createElement('div');
  strip.className='wrap';
  strip.style.cssText='display:flex;align-items:center;gap:12px;justify-content:space-between;padding:9px 0 0;font-size:14px';
  const link=document.createElement('a');
  link.textContent='Back to 3D';
  link.href='./?studio='+origin+'&resume=1'+location.hash;
  link.style.cssText='padding-block:10px;color:inherit;text-decoration:underline;text-underline-offset:3px;white-space:nowrap';
  const note=document.createElement('span');
  note.textContent=carried?'3D setup imported · '+state.lamps.length+(state.lamps.length===1?' light':' lights'):'Photo preview';
  note.style.color='#60645b';
  strip.append(link,note);
  document.querySelector('header').after(strip);
})();
