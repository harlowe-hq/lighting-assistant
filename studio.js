const $=id=>document.getElementById(id);
const photo=$('photo'), stage=$('stage'), before=$('before'), after=$('after');
const base=before.getContext('2d',{willReadFrequently:true}), ctx=after.getContext('2d');
const requestedVariant=new URLSearchParams(location.search).get('variant');
const initialModel=requestedVariant?Object.keys(catalog).find(id=>catalog[id].variants.includes(requestedVariant)):'mini';
function productLink(id,lamp){
  const m=catalog[id];
  const variant=lamp?.kitIndex!=null?m.variants[lamp.kitIndex]:m.variants.includes(requestedVariant)?requestedVariant:m.variants[0];
  return m.url+'?variant='+variant;
}
function defaults(){
  if(!initialModel)return [];
  const lamp={x:.318,y:.41,bright:54,temp:5000,spread:65,rgb:false,hue:32,
    background:false,distance:1,azimuth:-24,elevation:15};
  setModel(lamp,initialModel);
  if(sceneId!=='upload')Object.assign(lamp,scenes[sceneId].aim);
  else Object.assign(lamp,{x:.5,y:.43});
  return [lamp];
}
const samplesrc='assets/portrait.jpg';
const sampleDepth={width:518,height:350,data:Float32Array.from(atob(sampleMaps.portrait),c=>c.charCodeAt(0)/255)};
let sceneId='portrait', guiding=false, topView=true, editing='power', tipSnapshot;
const scenes={
  portrait:{title:'Studio portrait',src:samplesrc,map:sampleDepth,aim:{x:.305,y:.4}},
  product:{title:'Tabletop product',src:'assets/product.jpg',map:{width:518,height:350,data:Float32Array.from(atob(sampleMaps.product),c=>c.charCodeAt(0)/255)},aim:{x:.69,y:.59}},
  talking:{title:'Talking head',src:'assets/talking.jpg',map:{width:518,height:350,data:Float32Array.from(atob(sampleMaps.talking),c=>c.charCodeAt(0)/255)},aim:{x:.45,y:.30}}
};
let lamps=defaults(), active=0, view='lit', showPins=true, cut=50, peek=false;
let originalPixels, rendered, depth, useDepth=true, requestId=0, generation=0, nextFrame=0, toastTimer;
let autoRefine=false, uploadReveal;
const pressed=(id,value)=>$(id).setAttribute('aria-pressed',String(value));
const sliders=['distance','azimuth','elevation','bright','temp','hue','spread'];
let adding=false;
function nearest(values,target){
  return values.reduce((a,b)=>Math.abs(b-target)<Math.abs(a-target)?b:a);
}
function setModel(l,id){
  const prev=catalog[l.model], m=catalog[id];
  stopBoost(l);
  l.model=id;
  l.kitIndex=Math.max(0,m.variants.indexOf(requestedVariant));
  l.owned=guiding;
  l.on=true;
  l.rgb=!!m.rgb&&l.rgb;
  l.bright=m.levels?nearest(m.levels,l.bright):clamp(l.bright,m.min||0,100);
  l.temp=m.temps?nearest(m.temps,l.temp):clamp(l.temp,...m.cct);
  if(m.zoom)l.spread=prev?.zoom?clamp(l.spread,...m.zoom):m.zoom[1];
  else if(prev?.zoom)l.spread=l.background?56:74;
}
function replaceLamp(id){
  $('picker').close();
  if(lamps[active].model===id)return;
  clearTip();setModel(lamps[active],id);
  change();
}
function addLamp(id){
  $('picker').close();
  // Avoid placing a new pin on top of another, including after a removal.
  clearTip();let x=.50,y=.37;
  for(let k=0;k<=lamps.length*2;k++){
    const angle=.16+k*2.39996, r=.15+.04*Math.sqrt(k);
    x=.5+Math.min(.4,r)*Math.cos(angle);
    y=.38+Math.min(.30,r)*Math.sin(angle);
    if(!lamps.some(l=>Math.hypot(l.x-x,l.y-y)<.095))break;
  }
  if(!lamps.length)({x,y}=scenes[sceneId]?.aim||{x:.5,y:.43});
  const lamp={x,y,bright:50,temp:5000,spread:60,rgb:false,hue:32,background:false,
    distance:1,azimuth:x<.5?-35:35,elevation:10};
  setModel(lamp,id);
  active=lamps.push(lamp)-1;
  showPins=true;
  buildRows();
  change();
}
$('remove').onclick=()=>{
  clearTip();stopBoost(lamps[active]);
  lamps.splice(active,1);
  active=Math.min(active,lamps.length-1);
  buildRows();
  change();
  (lamps.length?$('select'+active):$('add')).focus({preventScroll:true});
};
for(const [id,m] of Object.entries(catalog)){
  const option=document.createElement('button');
  option.dataset.model=id;
  option.innerHTML='<span class="thumb"><img alt=""></span><span class="modelText"><strong></strong><span></span><small></small></span><svg aria-hidden="true"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round"   class="icon icon-tabler icons-tabler-outline icon-tabler-check" >   <path stroke="none" d="M0 0h24v24H0z" fill="none"/>   <path d="M5 12l5 5l10 -10" /> </svg>';
  const img=option.querySelector('img');
  img.fetchPriority='low';
  img.src=m.img;
  img.style.setProperty('--size',m.scale);
  const info=option.querySelector('.modelText');
  info.firstElementChild.textContent=m.name;
  info.children[1].textContent=m.version+(m.version==='Spectra'?' RGB':'')+(m.zoom?' · '+m.zoom.join('–')+'°':'');
  info.lastElementChild.textContent=m.cct.join('–')+' K';
  option.onclick=()=>adding?addLamp(id):replaceLamp(id);
  $('models').append(option);
}
function openPicker(add){
  adding=add;
  $('pickerTitle').textContent=add?'Add a light':'Swap light '+(active+1);
  $('pickerHint').textContent=add?'Choose a model. You can use the same light more than once.':'Keep this light’s aim, distance and angles.';
  for(const option of $('models').children) {
    option.setAttribute('aria-pressed',String(!add&&option.dataset.model===lamps[active].model));
  }
  $('picker').showModal();
  $('picker').scrollTop=0;
}
$('add').onclick=()=>openPicker(true);
$('swap').onclick=()=>openPicker(false);
$('cancel').onclick=()=>$('picker').close();
$('review').onclick=()=>{
  $('shopping').replaceChildren();
  lamps.forEach((lamp,i)=>{
    const m=catalog[lamp.model],row=document.createElement(lamp.owned?'div':'a');
    row.className='shopLine';
    if(!lamp.owned){
      row.href=productLink(lamp.model,lamp);
      row.target='_blank';
      row.rel='noopener noreferrer';
    }
    row.innerHTML='<span class="thumb"><img alt=""></span><span class="modelText"><strong></strong><span></span><small></small></span><svg aria-hidden="true"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round"   class="icon icon-tabler icons-tabler-outline icon-tabler-external-link" >   <path stroke="none" d="M0 0h24v24H0z" fill="none"/>   <path d="M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6" />   <path d="M11 13l9 -9" />   <path d="M15 4h5v5" /> </svg>';
    const img=row.querySelector('img');
    img.src=m.img;
    img.style.setProperty('--size',m.scale);
    const label=row.querySelector('.modelText');
    label.firstElementChild.textContent=(i+1)+'. '+m.name+' · '+m.version;
    const brightness=lamp.boost?'Boost':lamp.bright+'%';
    label.children[1].textContent=(lamp.background?'Background':'Subject')+' · '+lamp.distance.toFixed(1)+' m · '+
      (lamp.on?brightness+' · '+(lamp.rgb?'Hue '+lamp.hue+'°':lamp.temp+' K'):'Off');
    label.lastElementChild.textContent=(lamp.model==='mini'?kitName(lamp)+' · ':'')+(lamp.owned?'Already owned':'View product');
    if(lamp.owned)row.querySelector('.icon').remove();
    $('shopping').append(row);
  });
  $('summary').showModal();
};
$('closeSummary').onclick=()=>$('summary').close();
function stopBoost(l){
  clearTimeout(l.boost);
  l.boost=0;
}
$('boost').onclick=()=>{
  const l=lamps[active];
  if(l.boost)stopBoost(l);
  else {
    l.on=true;
    l.boost=setTimeout(()=>{stopBoost(l);syncControls();queue()},30000);
  }
  change();
};
function toast(text) {
  $('message').hidden=false;
  $('message').textContent=text;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('message').hidden=true,3400);
}
function repaint(){
  nextFrame=0;
  if(!originalPixels) return;
  renderLights(originalPixels,rendered,useDepth?depth:null,lamps);
  ctx.putImageData(rendered,0,0);
}
function queue(){
  if(!nextFrame) nextFrame=requestAnimationFrame(repaint);
}
function fit(){
  const w=Math.max(1,before.width),h=Math.max(1,before.height);
  const scale=Math.min(stage.clientWidth/w,stage.clientHeight/h);
  photo.style.width=(w*scale)+'px';
  photo.style.height=(h*scale)+'px';
  for (let i=0;i<lamps.length;i++) {
    const pin=$('pin'+i),lamp=lamps[i];
    const padX=Math.min(22,w*scale*.18),padY=Math.min(22,h*scale*.18);
    pin.style.left=clamp(w*scale*lamp.x,padX,w*scale-padX)+'px';
    pin.style.top=clamp(h*scale*lamp.y,padY,h*scale-padY)+'px';
  }
}
function setPhotoView(){
  uploadReveal?.cancel();
  const v=peek?'original':view;
  photo.dataset.view=v;
  for (const key of ['original','compare','lit']) pressed(key,key===v);
  pressed('guideCompare',!topView&&v==='compare');
  pressed('onPhoto',!topView&&v!=='compare');
  $('pins').hidden=!showPins||guiding&&$('gear').value!=='model';
  pressed('show',!!lamps.length&&showPins&&v==='lit');
  photo.classList.toggle('no-pins',!showPins||!lamps.length);
  $('hint').lastElementChild.textContent=v==='original'?'Viewing the original photo.':v==='compare'?'Drag the divider to compare.':
    !lamps.length?'Add a light to start.':!showPins?'Select Pins to show aim points.':!lamps.some(l=>l.on)?'All lights are off.':'Drag a pin to aim the light.';
  if(guiding&&topView)$('hint').lastElementChild.textContent=$('gear').value==='model'?'Tap Preview to see the light on your photo.':'Camera at the bottom · Not to scale';
  else if(guiding&&$('gear').value!=='model')$('hint').lastElementChild.textContent='Original photo · Placement only';
}
function chooseView(v){
  if(v==='compare')updateCut(50);
  view=v;peek=false;setPhotoView();
}
for (const v of ['lit','compare','original']) $(v).onclick=()=>chooseView(v);
$('show').onclick=()=>{showPins=view!=='lit'||!showPins;chooseView('lit')};
function buildRows(){
  dragging=null;
  $('fixtures').replaceChildren();
  $('pins').replaceChildren();
  $('count').textContent=lamps.length;
  $('empty').hidden=!!lamps.length;
  $('adjustments').hidden=!lamps.length;
  $('fixtures').hidden=!lamps.length;
  $('show').disabled=!lamps.length;
  lamps.forEach((lamp,i)=>{
    const row=$('row').content.firstElementChild.cloneNode(true);
    row.id='fixture'+i;
    const select=row.querySelector('.select'), toggle=row.querySelector('[role=switch]');
    select.id='select'+i;
    toggle.id='toggle'+i;
    row.querySelector('i').textContent=i+1;
    select.onclick=()=>{
      active=i;
      if(view!=='compare'){showPins=true;view='lit'}
      syncControls();
    };
    toggle.onclick=()=>{
      stopBoost(lamp);
      lamp.on=!lamp.on;
      if(lamp.on)active=i;
      change();
    };
    $('fixtures').append(row);
    const pin=document.createElement('button');
    pin.id='pin'+i;
    pin.dataset.index=i;
    pin.className='pin';
    pin.innerHTML='<b>'+(i+1)+'</b>';
    pin.onclick=e=>{if(e.detail===0){active=i;syncControls()}};
    $('pins').append(pin);
  });
}
function syncControls() {
  updatePanels();
  if(!lamps.length){
    $('limit').textContent='The preview shows your original photo.';
    fit();setPhotoView();return;
  }
  const l=lamps[active], m=catalog[l.model];
  const reveal=!$('fixture'+active).classList.contains('active');
  lamps.forEach((lamp,i)=>{
    const fixture=$('fixture'+i), pin=$('pin'+i);
    if(fixture.dataset.model!==lamp.model){
      const model=catalog[lamp.model], img=fixture.querySelector('img');
      fixture.dataset.model=lamp.model;
      img.src=model.img;
      img.style.setProperty('--size',model.scale);
      fixture.querySelector('strong').textContent=model.name+(['Midnight','Spectra'].includes(model.version)?' '+model.version:'');
      const name='Light '+(i+1)+', '+model.name+' '+model.version;
      $('select'+i).setAttribute('aria-label','Edit '+name);
      $('toggle'+i).setAttribute('aria-label','Power for '+name);
      pin.title='Aim '+name;
      pin.setAttribute('aria-label',pin.title+' with the arrow keys');
    }
    fixture.querySelector('small').textContent=(lamp.background?'Background':'Subject')+' · '+lamp.distance.toFixed(1)+' m';
    fixture.classList.toggle('active',active===i);
    fixture.classList.toggle('off',!lamp.on);
    const tint=lamp.rgb?'hsl('+lamp.hue+' 99% 74%)':'rgb('+lightColor(lamp).map(k=>Math.round(255*Math.sqrt(clamp(k)))).join(' ')+')';
    fixture.style.setProperty('--tone',tint);
    pin.style.setProperty('--tone',tint);
    const [sx,sy]=direction(lamp);
    pin.classList.toggle('angled',!!(lamp.azimuth||lamp.elevation));
    pin.style.setProperty('--angle',Math.atan2(sx,-sy)+'rad');
    pressed('select'+i,active===i);pressed('pin'+i,active===i);
    $('toggle'+i).setAttribute('aria-checked',String(lamp.on));
    pin.hidden=!lamp.on;
  });
  if(reveal){
    const list=$('fixtures'), row=$('fixture'+active);
    const top=row.offsetTop, bottom=top+row.offsetHeight;
    if(top<list.scrollTop)list.scrollTop=top;
    else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;
  }
  $('off').hidden=l.on;
  $('swap').title='Swap light '+(active+1);
  $('remove').title='Remove light '+(active+1);
  $('remove').lastChild.textContent=lamps.length===1?'Remove':'Remove #'+(active+1);
  pressed('subject',!l.background);pressed('background',l.background);
  $('distanceLabel').textContent=l.background?'Distance to backdrop':'Distance to subject';
  $('unit').textContent=m.name+(m.version==='Spectra'?' Spectra':'');
  $('white').hidden=!!m.rgb;
  $('white').textContent=l.model==='mini'?(kitName(l)):m.version;
  $('modes').hidden=!m.rgb;
  pressed('rgb',l.rgb);pressed('cct',!l.rgb);
  $('temperature').hidden=l.rgb;$('spectrum').hidden=!l.rgb;
  $('source').href=productLink(l.model,l);
  if(l.owned)$('source').removeAttribute('href');
  $('source').hidden=lamps.length>1||l.owned;
  $('review').hidden=lamps.length===1;
  $('rating').textContent=l.rgb?'RGB color preview':(l.boost?'Boost · ':'Rated ')+(l.boost?m.boost:m.lm)[6500].toLocaleString('en-US')+' lm at 6500 K';
  $('limit').textContent=l.model==='mini'?'Simulated light. Both kits use the same lamp. The Creator Kit adds a desktop tripod and two mounting adapters.':
    l.model==='flash'?'Continuous LED preview only. Flash exposure is not simulated.':
    l.rgb?'RGB color and brightness are approximate. Results depend on your setup.':
    l.model==='sol5RGB'?'Preview limited to 2700–6500 K where the manual and product page agree.':
    'Approximate preview based on published specs. Actual lighting will vary.';
  $('boost').hidden=!m.boost||l.rgb;
  $('boost').textContent=l.boost?'End Boost':'Boost · 30 s';
  pressed('boost',!!l.boost);
  $('bright').min=m.levels?0:m.min||0;$('bright').max=m.levels?m.levels.length-1:100;
  $('temp').min=m.temps?0:m.cct[0];$('temp').max=m.temps?m.temps.length-1:m.cct[1];
  $('temp').step=m.temps?1:50;
  $('low').textContent=m.cct[0]+' K';$('high').textContent=m.cct[1]+' K';
  $('coverage').textContent=m.zoom?'Beam angle · Zoom lens':'Preview spread';
  $('spread').min=m.zoom?m.zoom[0]:10;$('spread').max=m.zoom?m.zoom[1]:100;
  $('zoom').hidden=!m.zoom;
  if(m.zoom){
    $('zoom').firstElementChild.textContent=m.zoom[0]+'° Spot';
    $('zoom').lastElementChild.textContent=m.zoom[1]+'° Flood';
  }
  for(const key of sliders){
    const el=$(key), value=key==='bright'&&l.boost?100:l[key];
    const values=key==='temp'?m.temps:key==='bright'?m.levels:null;
    el.value=values?values.indexOf(value):value;
    el.style.setProperty('--pct',100*(el.value-el.min)/(el.max-el.min)+'%');
    const unit=key==='temp'?' K':key==='hue'||(key==='spread'&&m.zoom)?'°':'%';
    let label=key==='bright'&&l.boost?(m.levels?'200%':'Boost'):value+unit;
    if(key==='distance')label=value.toFixed(1)+' m · '+(value/0.3048).toFixed(1)+' ft';
    if(key==='azimuth')label=value?Math.abs(value)+'° '+(value<0?'left':'right'):'0° center';
    if(key==='elevation')label=value?Math.abs(value)+'° '+(value<0?'below':'above'):'0° level';
    $(key+'Val').textContent=label;
    el.setAttribute('aria-valuetext',label);
  }
  fit();setPhotoView();
}
function change(){
  if(view==='original'&&(!guiding||$('gear').value==='model'))view='lit';
  if(view==='compare'&&(cut>90||cut<10))updateCut(50);
  syncControls();queue();
}
for(const key of ['subject','background']){
  $(key).onclick=()=>{
    const l=lamps[active];
    l.background=key==='background';
    l.on=true;
    change();
  };
}
for(const key of sliders){
  $(key).oninput=e=>{
    const l=lamps[active], m=catalog[l.model];
    const values=key==='temp'?m.temps:key==='bright'?m.levels:null;
    if(key==='bright')stopBoost(l);
    l[key]=values?values[e.target.value]:Number(e.target.value);
    l.on=true;
    change();
  };
}
for(const key of ['cct','rgb']) $(key).onclick=()=>{
  const l=lamps[active];
  stopBoost(l);
  l.on=true;l.rgb=key==='rgb';change();
};
function updateCut(x){
  cut=clamp(x,0,100);photo.style.setProperty('--cut',cut+'%');
  $('split').setAttribute('aria-valuenow',Math.round(cut));
}
$('reset').onclick=()=>{clearTip();setTab('power');lamps.forEach(stopBoost);lamps=defaults();active=0;buildRows();showPins=true;updateCut(50);chooseView('lit');change()};
let dragging=null;
function position(event){
  if(!dragging || dragging.id!==event.pointerId)return;
  const rect=photo.getBoundingClientRect();
  const x=clamp((event.clientX-rect.left)/rect.width), y=clamp((event.clientY-rect.top)/rect.height);
  if(dragging.kind==='compare') updateCut(x*100);
  else{
    Object.assign(lamps[dragging.index],{x,y,on:true});
    fit();queue();
  }
}
photo.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||peek||view==='original'||(view==='lit'&&(!lamps.length||!showPins)))return;
  const pin=e.target.closest('.pin');
  if(pin) active=Number(pin.dataset.index);
  const tap=!pin&&view==='lit'&&e.pointerType==='touch';
  if(!tap&&view==='lit') lamps[active].on=true;
  dragging={id:e.pointerId,index:active,kind:view,tap};
  photo.setPointerCapture(e.pointerId);
  if(!pin&&!tap)position(e);
  syncControls();queue();
});
photo.addEventListener('pointermove',e=>{if(!dragging?.tap)position(e)});
photo.addEventListener('pointerup',e=>{
  if(dragging?.tap){position(e);syncControls()}
});
photo.addEventListener('lostpointercapture',()=>dragging=null);
photo.addEventListener('keydown',e=>{
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(!d)return;
  e.preventDefault();
  if(e.target.id==='split'){updateCut(cut+2*(d[0]-d[1]));return}
  if(!e.target.closest('.pin'))return;
  active=Number(e.target.closest('.pin').dataset.index);
  const l=lamps[active], step=e.shiftKey ? .05 : .015;
  l.x=clamp(l.x+d[0]*step);l.y=clamp(l.y+d[1]*step);change();
});
addEventListener('keydown',e=>{
  if(e.code!=='Space'||guiding||e.target.closest('button,input,select,summary,dialog,a')||document.querySelector('dialog[open]'))return;
  e.preventDefault();peek=true;setPhotoView();
});
function stopPeek(){if(peek){peek=false;setPhotoView()}}
addEventListener('keyup',e=>{if(e.code==='Space')stopPeek()});
addEventListener('blur',stopPeek);
function layerLabel(){
  if(!useDepth||!depth)return 'Flat view';
  return depth.quick?'Quick preview':'Depth on';
}
function depthControls(){
  const note=$('analysis');
  note.innerHTML='<button type="button" title="Toggle depth-aware lighting"><svg aria-hidden="true"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round"   class="icon icon-tabler icons-tabler-outline icon-tabler-layers-difference" >   <path stroke="none" d="M0 0h24v24H0z" fill="none"/>   <path d="M16 16v2a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-8a2 2 0 0 1 2 -2h2v-2a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-2" />   <path d="M10 8l-2 0l0 2" />   <path d="M8 14l0 2l2 0" />   <path d="M14 8l2 0l0 2" />   <path d="M16 14l0 2l-2 0" /> </svg><span></span></button>';
  const button=note.firstElementChild;
  button.lastElementChild.textContent=layerLabel();
  $('subject').disabled=$('background').disabled=!useDepth;
  $('flatNote').hidden=useDepth;
  $('refinement').hidden=!depth.quick||!useDepth;
  button.setAttribute('aria-pressed',String(useDepth));
  button.onclick=()=>{useDepth=!useDepth;depthControls();queue()};
}
async function refinePhoto(){
  const id=generation, button=$('refineDepth');
  if(!depth?.quick||button.disabled)return;
  button.disabled=true;
  button.textContent=autoRefine?'Refining depth…':'Loading model…';
  try{
    const map=await window.estimateDepth(before);
    if(id!==generation)return;
    depth=surfaces(map);
    autoRefine=true;
    depthControls();queue();
  }catch(error){
    if(id!==generation)return;
    autoRefine=false;
    button.disabled=false;
    button.textContent='Retry refinement';
    toast('Could not refine depth. Quick preview is still available.');
  }
}
$('refineDepth').onclick=refinePhoto;
async function importPhoto(file,scene='portrait'){
  const id=++requestId;
  const image=new Image();
  const src=file?URL.createObjectURL(file):scenes[scene].src;
  try{
    image.src=src;
    await image.decode();
    if(id!==requestId)return;
    const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));
    const w=Math.max(1,Math.round(image.naturalWidth*scale)),h=Math.max(1,Math.round(image.naturalHeight*scale));
    before.width=after.width=w;before.height=after.height=h;
    stage.classList.toggle('tall',h>w);
    base.imageSmoothingQuality='high';
    base.drawImage(image,0,0,w,h);
    originalPixels=base.getImageData(0,0,w,h);
    rendered=ctx.createImageData(w,h);
  }catch(error){
    if(id===requestId)toast('Could not open this photo. Try a JPG, PNG or WebP file.');
    return;
  }finally{if(file)URL.revokeObjectURL(src)}
  generation=id;
  clearTip();
  sceneId=file?'upload':scene;
  if(!file)$('shot').value=scene;
  $('filename').textContent=file?'Your photo':scenes[scene].title;
  const aim=file?{x:.5,y:.43}:scenes[scene].aim;
  lamps.forEach((lamp,i)=>{
    if(lamp.background)return;
    lamp.x=clamp(aim.x+(i?Math.cos(i*2.4)*.12:0),.04,.96);
    lamp.y=clamp(aim.y+(i?Math.sin(i*2.4)*.12:0),.04,.96);
  });
  if(guiding)topView=false;
  $('filename').title=$('filename').textContent;
  depth=file?quickLayers(before):surfaces(scenes[scene].map);
  $('refineDepth').disabled=false;
  $('refineDepth').textContent='Refine depth · 25 MB';
  useDepth=true;
  showPins=true;updateCut(50);chooseView(guiding&&$('gear').value!=='model'?'original':'lit');syncControls();repaint();
  depthControls();
  if(!file)return;
  // The original is clipped only during this wipe. Changing view or
  // adjusting a light cancels it and restores the normal canvas styles.
  if(view==='lit'&&lamps.some(l=>l.on&&(l.bright||l.boost))&&matchMedia('(prefers-reduced-motion: no-preference)').matches){
    uploadReveal=before.animate([
      {display:'block',clipPath:'inset(0 35% 0 0)'},
      {display:'block',clipPath:'inset(0 100% 0 0)'}
    ],{duration:550,easing:'ease-in-out'});
  }
  if(autoRefine)refinePhoto();
}
$('upload').onclick=()=>$('file').click();
$('file').onchange=e=>{const file=e.target.files[0];if(file)importPhoto(file);e.target.value=''};
addEventListener('dragover',e=>{e.preventDefault();stage.classList.add('drag')});
addEventListener('dragleave',e=>{if(!e.relatedTarget)stage.classList.remove('drag')});
addEventListener('drop',e=>{
  e.preventDefault();stage.classList.remove('drag');
  if(e.dataTransfer.files[0])importPhoto(e.dataTransfer.files[0]);
});
$('help').onclick=()=>$('instructions').showModal();
$('close').onclick=()=>$('instructions').close();
$('save').onclick=()=>{
  if(!originalPixels)return;
  if(guiding)return saveGuide();
  if(nextFrame){cancelAnimationFrame(nextFrame);repaint()}
  after.toBlob(blob=>{
    if(!blob){toast('Could not save the image. Please try again.');return}
    const link=document.createElement('a');
    link.download='Harlowe-Light-Studio.png';link.href=URL.createObjectURL(blob);link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),20000);
  },'image/png');
};
if(!initialModel)$('empty').querySelector('p').textContent='This kit has no matching preview yet. Choose Add light to try another model.';
