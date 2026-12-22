'use strict';
const $ = id => document.getElementById(id);
const clamp = (v,a=0,b=1) => Math.min(b,Math.max(a,v));
let toastTimer;
function toast(text) {
  $('toast').textContent=text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2700);
}

(() => {
  const L=studioLights, scenes=studioShapes.scenes;
  const args=new URLSearchParams(location.search);
  const canvas=$('shot'), diagram=$('rig'), base=$('baseline');
  const pressed=(element,value)=>element.setAttribute('aria-pressed',String(value));
  const icon=id=>`<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const wrap=v=>v>180?v-360:v< -180?v+360:v;
  const copy=lights=>lights.map(l=>({...l}));
  const productURL=id=>catalog[id].url+'?variant='+catalog[id].variants[0];
  const photoFor=id=>window.studioAsset?window.studioAsset(catalog[id].img):catalog[id].img;
  const packshot=id=>`<span class="packshot" style="--crop:${catalog[id].scale}"><img alt="" src="${photoFor(id)}"></span>`;
  const photoLink=$('photo').getAttribute('href').split('?')[0];
  const angle=v=>v===0?'Front':Math.abs(v)===180?'Rear':Math.abs(v)+'° '+(v<0?'L':'R');
  const tint=l=>l.rgb?'Hue '+l.hue+'°':l.temp+' K';
  const summary=l=>l.on?l.power+'% · '+tint(l):'Off';
  const settings=l=>[summary(l),l.cm+' cm',angle(l.az),l.el+'° up',l.zoom?l.zoom+'° beam':''].filter(Boolean).join('  ·  ');
  const litCount=()=>lights.filter(l=>l.on).length;
  const pictureName=ls=>{
    const enabled=ls.filter(l=>l.on);
    return enabled.length===0?'Room light':enabled.length===1?L.title(enabled[0].model):enabled.length+' lights';
  };
  let shot,rig,marble,scene,key,rotation,lights,active,plan;
  let yaw=25,top=false,comparing=false,reference=null,pinned=false,baselineKey='',lastFrame='';
  let frame=0,settleTimer,interactive=false,loading=0,playTimer=0,playState=null;
  let sweepFrame=0,playAngle=null;
  const plans={};
  const initial=Object.hasOwn(scenes,args.get('studio'))?args.get('studio'):'ring';

  // Keep the 3D plan in this tab when switching to a photo. Never carry photo data.
  $('photo').addEventListener('click',()=>{
    if(!scene)return;
    stopPlay();
    try {
      const plan={key,lights,rotation,active};
      sessionStorage.setItem('harlowe.3d.toPhoto',JSON.stringify(plan));
      history.replaceState({plan},'');
    } catch { /* The photo URL also includes the selected product. */ }
  });
  try {
    const saved=history.state?.plan || (args.get('resume')==='1' && JSON.parse(sessionStorage.getItem('harlowe.3d.toPhoto')));
    if(saved?.key===initial && saved.lights.length && saved.lights.length<=L.limit) {
      const [low,high]=scenes[initial].distance;
      const valid=saved.lights.every(l=>L.models.includes(l.model)&&[l.az,l.el,l.cm,l.power,l.temp,l.hue].every(Number.isFinite)
        &&Math.abs(l.az)<=180 && l.el>=0 && l.el<=75 && l.cm>=low && l.cm<=high && typeof l.on==='boolean'
        && (l.zoom===null||Number.isFinite(l.zoom)));
      if(valid && Number.isInteger(saved.active) && saved.lights[saved.active] && Number.isFinite(saved.rotation)){
        plans[initial]={active:saved.active,rotation:saved.rotation,lights:saved.lights.map(l=>L.changeModel(l,l.model))};
      }
    }
  }catch { /* The current scene still works with storage turned off. */ }

  function unavailable() {
    stopPlay();
    $('workspace').hidden=true;
    $('notice').hidden=false;
    $('notice').innerHTML='3D needs WebGL 2. You can still try lights on a photo. <a href="photo.html?scene=portrait&amp;lang=en">Open photo mode</a>';
    $('save').disabled=$('feedback').disabled=true;
  }
  for(const el of [canvas,diagram]) {
    el.addEventListener('webglcontextlost',e=>{e.preventDefault();unavailable()});
    el.addEventListener('webglcontextrestored',()=>location.reload());
  }
  function markers() {
    const box=$('diagram'),w=box.clientWidth,h=box.clientHeight,placed=[];
    const markers=$('pins').children, bounds=box.getBoundingClientRect();
    const reserved=Array.from(box.querySelectorAll('.planHead > *, #moveHint'),el=>el.getBoundingClientRect()).filter(r=>r.width);
    plan.marks.forEach(({screen},i)=>{
      const ax=screen[0]*w,ay=screen[1]*h;
      const button=markers[2*i+1],leader=markers[2*i];
      const left=ax<w*.5, offset=left?-1:1;
      let best=-Infinity,x=0,y=0;
      // Keep handles inside the frame and separate even if two fixtures coincide.
      function tryPosition(a,b) {
        const dist=Math.hypot(a-ax,b-ay);
        const collision=placed.some(p=>Math.hypot(p[0]-a,p[1]-b)<43);
        const overlap=plan.marks.some(({screen:s})=>Math.hypot(s[0]*w-a,s[1]*h-b)<35);
        const edge=reserved.some(r=>a+24>r.left-bounds.left && a-24<r.right-bounds.left &&
          b+24>r.top-bounds.top && b-24<r.bottom-bounds.top);
        const subject=Math.hypot(a-plan.origin[0]*w,b-plan.origin[1]*h)<40;
        const score=-(collision?800:0)-(edge?400:0)-(overlap?150:0)-(subject?80:0)
          -((a-ax)*offset<0?16:0)-Math.abs(dist-52)-Math.abs(b-ay)*.12;
        if(score>best){best=score;x=a;y=b}
      }
      for(const [dx,dy] of [[52,0],[50,17],[43,30],[45,-31],[0,54],[0,-55],[-50,0],[75,13],[-65,38],[77,57],[-79,-18],[0,89]]) {
        tryPosition(clamp(ax+dx*offset,22,w-22),clamp(ay+dy,22,h-23));
      }
      // A crowded phone layout may need a longer leader to clear the controls.
      if(best<=-400) {
        for(let b=23;b<=h-22;b+=12)for(let a=23;a<=w-22;a+=12)tryPosition(a,b);
      }
      placed.push([x,y]);
      button.style.left=x+'px';button.style.top=y+'px';
      const length=Math.hypot(x-ax,y-ay);
      leader.style.left=(ax+(x-ax)*.22)+'px';leader.style.top=(ay+(y-ay)*.22)+'px';
      leader.style.width=Math.max(0,length*.78-14)+'px';
      leader.style.transform='rotate('+Math.atan2(y-ay,x-ax)+'rad)';
    });
  }
  function dimensions(el,limit) {
    const ratio=Math.min(interactive?1:window.devicePixelRatio||1,2,limit/Math.max(1,el.clientWidth,el.clientHeight));
    return [Math.max(2,Math.round(el.clientWidth*ratio)),Math.max(2,Math.round(el.clientHeight*ratio))];
  }
  function draw() {
    frame=0;
    if(!scene || $('workspace').hidden) return;
    const [w,h]=dimensions(canvas,interactive?490:1280), [rw,rh]=dimensions(diagram,interactive?485:1040);
    const mobileHeight=canvas.clientHeight<450?canvas.clientHeight:0;
    const view=[key,rotation,w,h,mobileHeight].join(',');
    const previous=view+JSON.stringify(reference);
    const live=playAngle===null?lights:[{...lights[0],az:playAngle},...lights.slice(1)];
    const current=view+JSON.stringify(live);
    if(comparing&&baselineKey!==previous) {
      shot.draw(key,rotation,reference||[],w,h,mobileHeight);
      base.width=w;base.height=h;
      base.getContext('2d').drawImage(canvas,0,0);
      baselineKey=previous;lastFrame='';
    }
    if(lastFrame!==current) {
      shot.draw(key,rotation,live,w,h,mobileHeight);lastFrame=current;
    }
    plan=rig.draw(key,rotation,live,rw,rh,active,yaw,top?87:24);
    markers();
    canvas.setAttribute('aria-valuenow',rotation);
    diagram.setAttribute('aria-valuenow',yaw);
  }
  function requestDraw(quick=false) {
    interactive=quick;
    clearTimeout(settleTimer);
    if(quick) settleTimer=setTimeout(()=>requestDraw(),135);
    if(!frame) frame=requestAnimationFrame(draw);
  }
  function flush() {
    if(frame)cancelAnimationFrame(frame);
    interactive=false;clearTimeout(settleTimer);draw();
  }
  function compareLabels() {
    const changes=reference?.map((l,i)=>l.model!==lights[i]?.model?i:-1).filter(i=>i!==-1);
    if(reference && changes.length===1 && reference.length===lights.length && reference[changes[0]].on && lights[changes[0]].on) {
      $('refText').textContent='A · '+L.title(reference[changes[0]].model);
      $('liveText').textContent='B · '+L.title(lights[changes[0]].model);
    }else{
      $('refText').textContent=reference?'A · '+pictureName(reference):'Room light';
      $('liveText').textContent=(reference?'B · ':'')+pictureName(lights);
    }
  }
  function compare(on) {
    comparing=on;
    pressed($('compare'),on);
    $('compare').querySelector('span').textContent=on?'Done':reference?'Compare A/B':'Compare';
    $('split').hidden=base.hidden=$('ab').hidden=!on;
    $('heroTools').hidden=on;
    $('unpin').hidden=!reference;
    $('pin').textContent=reference?'Replace A':'Set current as A';
    compareLabels();
    if(on){$('divider').value=50;$('hero').style.setProperty('--split','50%')}
    requestDraw();
  }
  $('divider').oninput=e=>$('hero').style.setProperty('--split',e.target.value+'%');
  $('compare').onclick=()=>{stopPlay();compare(!comparing)};
  $('pin').onclick=()=>{
    reference=copy(lights);pinned=true;compare(false);
    toast('A saved. Change a light, then choose Compare A/B.');
  };
  $('unpin').onclick=()=>{reference=null;pinned=false;compare(true)};

  function lesson() {
    const n=litCount();
    const copy={
      ring:['Follow the reflection.','Move a light around the ring and watch the bright band travel.'],
      bottle:['Look at the shadow.','Move the light closer to see the edge of the shadow soften.'],
      bust:['Read the face.','Raise the light and follow the shadow under the nose.']
    }[key];
    if(!n) {
      copy[0]='Room light only.';
      copy[1]='Switch on one light to see what it adds at the same exposure.';
    }else if(n===1 && !lights[0].on) {
      copy[0]='Light '+(lights.findIndex(l=>l.on)+1)+' only.';
      copy[1]='Switch on light 1 to see what the main light adds.';
    }else if(n===1 && lights.length>1) {
      copy[0]='One light is on.';
      copy[1]=key==='ring'?'Try the second light and watch the inner edge.':key==='bottle'?'Add the second light to lift the shadow side.':'Add the second light to separate the face from the background.';
    }
    $('lessonLead').textContent=copy[0];$('lessonBody').textContent=copy[1];
  }
  function updateLightState() {
    const n=litCount(), selected=lights[active];
    for (const [i,l] of lights.entries()) {
      const card=$('cards').children[i], pin=$('pins').children[2*i+1];
      pressed(card,i===active);pressed(pin,i===active);
      card.classList.toggle('off',!l.on);pin.classList.toggle('off',!l.on);
      card.querySelector('small').textContent=(i+1)+' · '+(l.on?l.power+'%':'Off');
      card.setAttribute('aria-label',`Light ${i+1}, ${L.title(l.model)}, ${summary(l)}`);
      pin.setAttribute('aria-label',`Move light ${i+1}, ${L.title(l.model)}, ${angle(l.az)}`);
    }
    $('toggle').setAttribute('aria-checked',selected.on);
    $('toggle').setAttribute('aria-label','Light '+(active+1)+' power');
    $('toggle').querySelector('span').textContent=selected.on?'On':'Off';
    $('swap').setAttribute('aria-label','Change light '+(active+1)+', '+L.title(selected.model));
    $('remove').disabled=lights.length===1;
    $('add').disabled=lights.length===L.limit;
    $('add').title=$('add').disabled?'Up to six lights':'Add light';
    for(const button of $('steps').children){
      const count=+button.dataset.count;
      pressed(button,n===count && lights.every((l,i)=>l.on===(i<count)));
    }
    const id=selected.model;
    $('product').href=productURL(id);
    $('product').textContent='Explore '+L.title(id);
    $('photo').href=photoLink+'?lang=en&scene='+(key==='bust'?'portrait':'product')+'&variant='+catalog[id].variants[0]+'&from3d='+key+location.hash;
    compareLabels();
    lesson();
  }
  function cards() {
    $('pins').innerHTML=lights.map((l,i)=>`<i class="leader"></i><button class="pin" data-lamp="${i}"><i>${i+1}</i></button>`).join('');
    $('cards').classList.toggle('many',lights.length>2);
    $('cards').innerHTML=lights.map((l,i)=>`<button data-lamp="${i}" title="${L.title(l.model)}">${packshot(l.model)}<span class="info"><span>${L.title(l.model)}</span><small></small></span></button>`).join('');
    $('steps').innerHTML=([...new Set([0,1,lights.length])]).map(n=>`<button data-count="${n}">${n===0?'Room light':n===1?'1 light':n+' lights'}</button>`).join('');
    controls();select(active);
  }
  function select(i) {
    const changed=active!==i;
    active=i;
    if(changed) controls();
    updateLightState();
    const row=$('cards'),btn=row.children[i],a=btn.getBoundingClientRect(),b=row.getBoundingClientRect();
    if(a.right>b.right-2)row.scrollLeft+=a.right-b.right+3;
    else if(a.left<b.left+2)row.scrollLeft+=a.left-b.left-3;
    requestDraw();
  }
  function setCount(count) {
    lights.forEach((l,i)=>l.on=i<count);
    updateLightState();requestDraw();
  }
  function stopPlay() {
    if(!playState)return;
    clearTimeout(playTimer);cancelAnimationFrame(sweepFrame);
    playAngle=null;
    $('shotName').textContent=scene.object;
    if(active===0)showAngle(lights[0].az);
    lights.forEach((l,i)=>l.on=playState[i]);
    playState=null;
    for(const id of ['play','playMobile']) $(id).querySelector('span').textContent='Play setup';
    updateLightState();requestDraw();
  }
  function showAngle(az) {
    $('az').value=az;$('out-az').textContent=angle(az);
    $('az').setAttribute('aria-valuetext',angle(az));
    $('az').style.setProperty('--val',100*(az+180)/360+'%');
  }
  function sweepKey() {
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const goal=lights[0].az, offset=goal<0?39:-39;
    const start=performance.now();
    function step(now) {
      const t=clamp((now-start)/1140);
      playAngle=Math.round(goal+offset*(1-t*t*(3-2*t)));
      if(active===0)showAngle(playAngle);
      if(t<1)sweepFrame=requestAnimationFrame(step);
      else playAngle=null;
      requestDraw(t<1);
    }
    step(start);
  }
  function play(){
    if(playState){stopPlay();return}
    compare(false);
    playState=lights.map(l=>l.on);
    for(const id of ['play','playMobile']) $(id).querySelector('span').textContent='Stop';
    let n=0;
    function advance(){
      if(n>lights.length){stopPlay();return}
      if(n>1){
        cancelAnimationFrame(sweepFrame);playAngle=null;
        if(active===0)showAngle(lights[0].az);
      }
      setCount(n);
      $('shotName').textContent=n?n+' · '+L.title(lights[n-1].model):'Room light';
      if(n===1)sweepKey();
      if(n>0) {
        const l=lights[n-1];
        $('lessonLead').textContent='Light '+n+' · '+L.title(l.model);
        $('lessonBody').textContent=n===1?(matchMedia('(prefers-reduced-motion: reduce)').matches?'Look for the strongest highlight and shadow.':'Watch how the highlight and shadow move together.'):settings(l);
      }
      playTimer=setTimeout(advance,n===1?1980:1510);n++;
    }
    advance();
  }
  $('play').onclick=$('playMobile').onclick=play;
  $('steps').onclick=e=>{
    const btn=e.target.closest('[data-count]');if(!btn)return;
    stopPlay();setCount(+btn.dataset.count);
  };
  $('cards').onclick=e=>{
    const btn=e.target.closest('[data-lamp]');if(!btn)return;
    stopPlay();select(+btn.dataset.lamp);
  };
  function controls() {
    const light=lights[active],id=light.model,m=catalog[id];
    const choices={power:m.levels,temp:m.temps};
    const fields=[
      ['az','Direction',-180,180,1,angle],
      ['cm','Distance',...scene.distance,1,v=>v+' cm'],
      ['el','Elevation',0,75,1,v=>v+'°'],
      ['power','Power',m.min||1,100,1,v=>v+'%'],
      light.rgb?['hue','Hue',0,359,1,v=>v+'°']:['temp','Color temp.',...L.range(id),100,v=>v+' K']
    ];
    if(m.zoom) fields.push(['zoom','Beam angle',...m.zoom,1,v=>v+'°']);
    $('controls').innerHTML=fields.map(([key,name,min,max,step])=>{
      const options=choices[key];
      return `<div class="fader"><label for="${key}">${name}<output id="out-${key}" for="${key}"></output></label><input id="${key}" type="range" aria-label="${name}" min="${options?0:min}" max="${options?options.length-1:max}" step="${options?1:step}"></div>`;
    }).join('')+(m.rgb?`<div id="mode" role="group" aria-label="Color mode"><button aria-pressed="${!light.rgb}">White</button><button aria-pressed="${light.rgb}">RGB</button></div>`:'');
    for (const [field,,,,,format] of fields) {
      const slider=$(field), options=choices[field];
      slider.value=options?options.indexOf(light[field]):light[field];
      function update() {
        const value=format(light[field]);
        slider.setAttribute('aria-valuetext',value);
        $('out-'+field).textContent=value;
        slider.style.setProperty('--val',100*(slider.valueAsNumber-slider.min)/(slider.max-slider.min)+'%');
      }
      slider.oninput=()=>{
        const next=slider.valueAsNumber;
        stopPlay();
        slider.value=next;
        light[field]=options?options[next]:next;
        if(!light.on){light.on=true;toast('Light '+(active+1)+' switched on.')}
        update();updateLightState();requestDraw(true);
      };
      slider.onchange=()=>requestDraw();
      update();
    }
    if(m.rgb)Array.from($('mode').children).forEach((btn,i)=>{
      btn.onclick=()=>{
        stopPlay();light.rgb=!!i;light.on=true;
        controls();updateLightState();requestDraw();
        $('mode').children[i].focus({preventScroll:true});
      };
    });
  }
  $('toggle').onclick=()=>{
    stopPlay();lights[active].on=!lights[active].on;updateLightState();requestDraw();
  };
  $('remove').onclick=()=>{
    if(lights.length===1)return;
    stopPlay();
    const name=L.title(lights[active].model);
    lights.splice(active,1);active=Math.min(active,lights.length-1);
    cards();toast(name+' removed.');
  };
  function sheet(title,markup) {
    $('sheetTitle').textContent=title;
    $('contents').innerHTML=markup;
    $('sheet').showModal();
    $('sheet').scrollTop=0;
  }
  $('dismiss').onclick=()=>$('sheet').close();
  $('sheet').addEventListener('click',e=>{
    if(e.target!==$('sheet'))return;
    const b=$('sheet').getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)$('sheet').close();
  });
  function choose(add) {
    stopPlay();
    if(add&&lights.length>=L.limit)return;
    const info=add?'Choose another light for this setup.':'Choose a light to compare at the same position and exposure. The new light uses its closest available settings.';
    sheet(add?'Add a light':'Change light '+(active+1),
      '<p class="guidance">'+info+'</p><div id="gallery">'+L.models.map(id=>
        `<button data-model="${id}" aria-pressed="${!add&&id===lights[active].model}">
          ${packshot(id)}<span>${L.title(id)}<small>${L.emitters[id][3]}</small></span>
        </button>`).join('')+'</div>');
    $('gallery').onclick=e=>{
      const btn=e.target.closest('[data-model]');
      if(!btn)return;
      const id=btn.dataset.model;
      let compareSwap=false;
      if(add) {
        const az=[65,-137,113,30,-28,154,-70,6].sort((a,b)=>{
          const gap=x=>Math.min(...lights.map(l=>Math.abs(wrap(l.az-x))));
          return gap(b)-gap(a);
        })[0];
        const d=id.startsWith('max')?Math.min(scene.distance[1],key==='bust'?150:90):scene.start()[1].cm;
        const power=id.startsWith('max')?6:id==='mini'?18:65;
        lights.push(L.lamp(id,az,29,d,power,5100));
        active=lights.length-1;
      }else{
        const previous=lights[active];
        if(id===previous.model){$('sheet').close();return}
        compareSwap=previous.on;
        if(compareSwap&&!pinned)reference=copy(lights);
        lights[active]=L.changeModel({...previous,on:true},id);
        if(previous.power!==lights[active].power||previous.temp!==lights[active].temp)toast('Matched the nearest supported power and color settings.');
      }
      $('sheet').close();cards();
      if(compareSwap)compare(true);
    };
  }
  $('swap').onclick=()=>choose(false);
  $('add').onclick=()=>choose(true);
  $('overhead').onclick=()=>{
    top=!top;pressed($('overhead'),top);
    $('overhead').querySelector('span').textContent=top?'Angle view':'Top view';
    requestDraw();
  };

  function setAngle(field,value){
    const slider=$(field);
    slider.value=wrap(Math.round(value));
    slider.dispatchEvent(new Event('input'));
  }
  function keyboardMove(el,move) {
    el.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();stopPlay();
      move((e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:1)*(e.shiftKey?15:5),e);
    });
  }
  function drag(el,onStart) {
    el.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary||!plan)return;
      const action=onStart(e);if(!action)return;
      const node=e.target.closest('.pin')||el;
      const x=e.clientX,y=e.clientY;
      node.setPointerCapture(e.pointerId);
      node.classList.add('dragging');
      function move(a){
        if(a.pointerId!==e.pointerId)return;
        action(a.clientX-x,a.clientY-y);
      }
      function end(a){
        if(a.pointerId!==e.pointerId)return;
        node.classList.remove('dragging');
        node.removeEventListener('pointermove',move);
        node.removeEventListener('lostpointercapture',end);requestDraw();
      }
      node.addEventListener('pointermove',move);
      node.addEventListener('lostpointercapture',end);
    });
  }
  function rotateSubject(v) {rotation=wrap(Math.round(v));requestDraw(true)}
  function rotateView(v) {yaw=wrap(Math.round(v));requestDraw(true)}
  keyboardMove(canvas,d=>rotateSubject(rotation+d));
  keyboardMove(diagram,d=>rotateView(yaw+d));
  drag(canvas,()=>{
    if(comparing)return;
    stopPlay();const start=rotation;
    return dx=>rotateSubject(start+dx*240/canvas.clientWidth);
  });
  function dragLamp(i) {
    stopPlay();select(i);
    const {screen,pivot,squash}=plan.marks[i];
    const x=(screen[0]-pivot[0])*diagram.clientWidth;
    const y=(screen[1]-pivot[1])*diagram.clientHeight;
    return (dx,dy)=>{
      const right=x+dx,front=(y+dy)/squash;
      if(Math.hypot(right,front)>8)setAngle('az',yaw+Math.atan2(right,front)*180/Math.PI);
    };
  }
  drag($('pins'),e=>{
    const btn=e.target.closest('[data-lamp]');
    if(btn)return dragLamp(+btn.dataset.lamp);
  });
  $('pins').onclick=e=>{
    const btn=e.target.closest('[data-lamp]');
    if(btn){stopPlay();select(+btn.dataset.lamp)}
  };
  keyboardMove($('pins'),(d,e)=>{
    const i=+e.target.closest('[data-lamp]').dataset.lamp;
    select(i);setAngle('az',lights[i].az+d);
  });
  drag(diagram,e=>{
    const b=diagram.getBoundingClientRect(), x=e.clientX-b.left,y=e.clientY-b.top;
    const hit=plan.marks.findIndex(({screen:s})=>Math.hypot(s[0]*b.width-x,s[1]*b.height-y)<23);
    if(hit!==-1)return dragLamp(hit);
    const start=yaw;
    return dx=>rotateView(start-dx*270/diagram.clientWidth);
  });
  function spec(id){
    const m=catalog[id];
    const beam=m.zoom ? m.zoom.join('–')+'°' : id==='sol'?'160 mm panel':L.emitters[id][3];
    return beam+' · '+m.lm[6500].toLocaleString('en-US')+' lm at 6500 K';
  }
  function showKit() {
    stopPlay();
    const chosen=new Map();
    for(const l of lights) if(l.on)chosen.set(l.model,(chosen.get(l.model)||0)+1);
    const items=Array.from(chosen,([id,n])=>`<a class="gearLink" href="${productURL(id)}" target="_blank" rel="noopener noreferrer">${packshot(id)}<span>${n} × ${L.title(id)}<small>${spec(id)}</small></span>${icon('next')}</a>`).join('');
    sheet('Your lighting setup',
      '<p class="guidance">'+(chosen.size?'Only lights that are on appear in this kit. Check kit contents and mounts on each product page.':'All lights are off. Switch one on to see the kit.')+'</p>'+items+
      '<p>Measure from each light to the subject. Start at the camera and move left or right, then raise the light and aim it at the center.</p>'+
      lights.map((l,i)=>`<div class="settings"><strong>${i+1} · ${L.title(l.model)}</strong><p>${settings(l)}</p></div>`).join('')+
      '<button id="kitSave" class="primary">Save setup image</button>');
    $('kitSave').onclick=()=>{$('sheet').close();save()};
  }
  $('kit').onclick=showKit;
  $('help').onclick=$('details').onclick=()=>sheet('How to try a light',
    '<p><strong>Start with the shot.</strong> Compare room light, the first light and the full setup. Drag the subject to turn it.</p>'+
    '<p><strong>Choose a light.</strong> Tap its number or name, then choose Change light. Drag a numbered handle around the subject. Use Top view to line up the lights. Drag the floor to look around.</p>'+
    '<p><strong>Compare two setups.</strong> Choose Compare, then Set current as A. Change a light and choose Compare A/B. Slide to compare under one camera angle and exposure.</p>'+
    '<p><strong>Take it on set.</strong> Save the setup image and follow the distances and angles. The diagram enlarges small objects and compresses distances.</p>'+
    '<p><strong>What is estimated?</strong> Published output and available beam readings guide the preview. Beam spread, shadows, color and reflections are approximate. The marble head shows shadow placement. Skin reflects light differently. Confirm the result on set.</p>'+
    '<p>Pocket Flash uses continuous LED mode. Photo mode applies a separate estimate to a photo on this device.</p>');

  function setupImage() {
    const out=document.createElement('canvas');
    out.width=1520;out.height=985+lights.length*91;
    const ctx=out.getContext('2d');
    const text=(value,x,y,size=25,weight=500,color='#272a23')=>{
      ctx.font=weight+' '+size+'px Source, sans-serif';ctx.fillStyle=color;ctx.fillText(value,x,y);
    };
    ctx.fillStyle='#f8f6f1';ctx.fillRect(0,0,out.width,out.height);
    ctx.fillStyle='#19251f';ctx.fillRect(0,0,out.width,110);
    ctx.drawImage(document.querySelector('.identity img'),44,18,118,73);
    text('3D LIGHTING STUDIO',204,69,29,610,'#f7eedc');
    ctx.textAlign='right';text(scene.object+'   /   '+pictureName(lights),1468,69,31,520,'#fff');ctx.textAlign='left';
    const w=724,h=591,rx=783,rh=369;
    shot.draw(key,rotation,lights,w*2,h*2);
    ctx.drawImage(canvas,38,145,w,h);
    const map=rig.draw(key,rotation,lights,1376,738,active,0,87);
    ctx.drawImage(diagram,rx,145,688,rh);
    const occupied=[];
    for(const [i,{screen}] of map.marks.entries()){
      const x=rx+screen[0]*688,y=145+screen[1]*rh;
      const dir=x<rx+344?-1:1;
      const [a,b]=[0,43,-43,86,-86,129].map(d=>[x+dir*50,clamp(y+d,167,493)])
        .find(([a,b])=>!occupied.some(([p,q])=>Math.hypot(p-a,q-b)<41))||[x,y];
      occupied.push([a,b]);
      ctx.strokeStyle='#f0cc8f';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
      ctx.beginPath();ctx.arc(a,b,18,0,Math.PI*2);ctx.fillStyle=lights[i].on?'#f2d399':'#bcbeb2';ctx.fill();
      ctx.textAlign='center';text(String(i+1),a,b+8,24,640);ctx.textAlign='left';
    }
    lastFrame='';flush();
    text('Camera at bottom  ·  Top view',rx,564,32,610);
    text('Measure each distance to the center of the subject.',rx,614);
    text('Turn left or right from the camera, then raise the light.',rx,653);
    text('Subject rotation  '+rotation+'°     /     Camera tilt  '+scene.tilt+'°',rx,705,25,560,'#7b4e2b');
    for(const [i,l] of lights.entries()){
      const y=775+i*91;
      ctx.fillStyle='#e2ded2';ctx.fillRect(38,y,1434,2);
      text((i+1)+'   '+L.title(l.model),49,y+55,28,610);
      text(settings(l),466,y+55,27,450);
    }
    const bottom=out.height;
    ctx.fillStyle='#e2ded2';ctx.fillRect(38,bottom-210,1434,2);
    text('Light positions are shown from behind the camera. Aim each light at the subject.',44,bottom-144,27,510);
    text('Simulated light and shadows. The diagram is not to scale. Verify exposure and color on set.',44,bottom-100,25,420,'#62685e');
    text('Harlowe  ·  Lighting Assistant',44,bottom-45,24,610,'#78502c');
    return out.toDataURL('image/png');
  }
  function save() {
    stopPlay();flush();
    const png=setupImage();
    sheet('Save your setup','<p class="guidance">The image includes your current shot, overhead diagram and settings. On a phone, touch and hold the image to save it.</p><img class="setup-card" alt="Harlowe lighting plan"><a class="primary" id="download">Download PNG</a>');
    $('contents').querySelector('img').src=png;
    $('download').href=png;
    $('download').download='Harlowe-'+key+'-lighting-setup.png';
  }
  $('save').onclick=save;
  window.studioReview=target=>{
    stopPlay();flush();
    const w=target.width=Math.min(canvas.width,860),h=target.height=Math.round(w*canvas.height/canvas.width);
    const ctx=target.getContext('2d');
    ctx.drawImage(canvas,0,0,w,h);
    if(comparing) {
      const f=$('divider').value/100;
      ctx.drawImage(base,0,0,base.width*f,base.height,0,0,w*f,h);
      ctx.fillStyle='white';ctx.fillRect(w*f-1,0,2,h);
    }
    const context=['3D Lighting Studio',scene.object,rotation+'°',comparing?'Compare':'Camera'].join(' · ');
    const rows=items=>items.map((l,i)=>(i+1)+'. '+L.title(l.model)+' · '+settings(l));
    const setup=[context,...rows(lights)];
    if(comparing)setup.push('Left '+$('divider').value+'% · '+(reference?'Reference':'Room light'),...rows(reference||[]));
    return {context,setup:setup.join('\n')};
  };

  async function loadScene(id,reset=false) {
    stopPlay();
    const ticket=++loading;
    $('loading').hidden=false;$('notice').hidden=true;
    if (key && !reset) plans[key]={lights,rotation,active,reference,pinned};
    try {
      if(id==='bust'&&!marble) marble=await studioGPU.marbleAsset();
      if(ticket!==loading)return;
      shot.prepare(id,marble);rig.prepare(id,marble);
      scene=scenes[id];key=id;
      const restore=!reset&&plans[id];
      lights=restore?restore.lights:scene.start();
      rotation=restore?restore.rotation:scene.turn;
      active=restore?restore.active:0;
      reference=restore?restore.reference:null;
      pinned=restore?restore.pinned:false;
      yaw=25;top=false;
      pressed($('overhead'),false);
      $('overhead').querySelector('span').textContent='Top view';
      $('shotName').textContent=scene.object;
      for(const el of $('scenes').children)pressed(el,el.dataset.scene===key);
      $('save').disabled=$('feedback').disabled=false;
      cards();compare(false);flush();
      if(location.protocol!=='file:'){
        const url=new URL(location.href);
        url.searchParams.delete('scene');url.searchParams.delete('resume');url.searchParams.set('studio',key);
        history.replaceState(null,'',url);
      }
    }catch(error) {
      if(ticket!==loading)return;
      if(!scene&&id==='bust'){await loadScene('ring')}
      $('notice').hidden=false;
      $('notice').innerHTML='Could not load this study. <button id="retry">Try again</button>';
      $('retry').onclick=()=>loadScene(id);
      console.error(error);
    }finally{
      if(ticket===loading)$('loading').hidden=true;
    }
  }
  $('scenes').onclick=e=>{
    const id=e.target.closest('[data-scene]')?.dataset.scene;
    if(id)loadScene(id);
  };
  $('reset').onclick=()=>{loadScene(key,true);toast('Scene reset.')};
  try {
    shot=studioGPU.shot(canvas);rig=studioRig(diagram);
    loadScene(initial);
    const resize=new ResizeObserver(()=>requestDraw());
    resize.observe(canvas);resize.observe(diagram);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlay()});
  }catch(error){unavailable();console.error(error)}
})();
