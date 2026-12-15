const kitName=lamp=>lamp.kitIndex?'Creator Kit':'Standard Kit';
const guideOnly={distance:1,azimuth:-45,elevation:20};
const guideLamp=()=>($('gear').value==='model'?lamps[active]:guideOnly);
function setTab(name){
  editing=name;
  for(const b of $('editTabs').children){
    b.setAttribute('aria-pressed',String(b.dataset.edit===editing));
    $(b.dataset.edit+'Pane').hidden=b.dataset.edit!==editing;
  }
}
for(const b of $('editTabs').children)b.onclick=()=>setTab(b.dataset.edit);
$('kitChoice').onchange=()=>{lamps[active].kitIndex=Number($('kitChoice').value);syncControls()};
$('owned').onchange=()=>{lamps[active].owned=$('owned').checked;syncControls()};

function updatePanels(){
  const l=lamps[active], model=!!l, custom=guiding&&$('gear').value!=='model';
  const drawing=guiding&&topView&&!!guideLamp();
  pressed('try',!guiding);pressed('guide',guiding);
  $('lead').textContent=guiding?'Use the top view to place your light, then compare a test shot.':'Try a tip on your photo, then see where to place the light.';
  $('quickTips').hidden=guiding;
  $('guideViews').hidden=!guiding||!guideLamp();
  $('views').hidden=guiding;
  $('gearHead').hidden=!guiding;
  $('guidePanel').hidden=!guiding||!guideLamp();
  $('mapNote').hidden=!drawing;
  $('lampHeading').hidden=custom;
  $('editRow').hidden=custom||!model;
  $('fixtures').hidden=custom||!model;
  $('empty').hidden=custom||model;
  $('adjustments').hidden=guiding||!model;
  $('buyPanel').hidden=guiding||!model;
  $('photo').hidden=drawing;
  $('diagram').hidden=!drawing;
  $('diagramLabel').hidden=!drawing;
  $('analysis').hidden=drawing||custom;
  $('show').hidden=drawing||custom||!model;
  $('limit').parentElement.hidden=guiding;
  $('save').disabled=guiding&&!guideLamp();
  $('save').title=guiding?'Save the placement guide':'Save the lighting preview as a PNG';
  $('save').setAttribute('aria-label',guiding?'Save guide':'Save image');
  $('save').lastElementChild.textContent=guiding?'Save guide':'Save image';
  stage.classList.toggle('drawing',drawing);
  pressed('fromAbove',drawing);
  $('guideCompare').hidden=custom;
  $('onPhoto').textContent=custom?'Original':'Preview';
  if(guiding&&guideLamp())drawGuide();
  if(!model)return;
  $('owned').checked=!!l.owned;
  $('kit').hidden=l.model!=='mini'||l.owned;
  $('kitChoice').value=String(l.kitIndex);
  const m=catalog[l.model],single=lamps.length===1;
  $('buyName').textContent=single?m.name:lamps.length+' lights';
  $('buyDetail').textContent=single?(l.owned?'Already owned':l.model==='mini'?kitName(l):m.version):
    lamps.filter(l=>!l.owned).length+' to shop · '+lamps.filter(l=>l.owned).length+' owned';
  $('useOwned').hidden=!l.owned||!single;
  $('undoTip').hidden=!tipSnapshot;
}
function switchTask(guide){
  guiding=guide;
  topView=guide;
  document.body.classList.toggle('guiding',guide);
  chooseView(guide&&$('gear').value!=='model'?'original':'lit');
  syncControls();
  if($('tasks').getBoundingClientRect().top<0)$('tasks').scrollIntoView({block:'start'});
}
$('guide').onclick=()=>switchTask(true);
$('try').onclick=()=>switchTask(false);
$('backToLight').onclick=()=>switchTask(false);
$('useOwned').onclick=()=>{$('gear').value='model';switchTask(true)};
$('fromAbove').onclick=()=>{topView=true;syncControls()};
$('onPhoto').onclick=()=>{topView=false;chooseView($('gear').value==='model'?'lit':'original');syncControls()};
$('guideCompare').onclick=()=>{topView=false;chooseView('compare');syncControls()};
$('gear').onchange=()=>switchTask(true);
$('shot').onchange=()=>{topView=true;syncControls()};
$('reflect').onchange=()=>{topView=true;syncControls()};
function suggestPlacement(side,reset){
  const l=guideLamp(),scene=$('shot').value;
  if(!l)return;
  if(reset){
    const [dist,angle,height]=scene==='product'?[.7,55,35]:scene==='talking'?[1,35,15]:[1,45,20];
    Object.assign(l,{distance:dist,azimuth:side*angle,elevation:height});
  }else l.azimuth=side*(Math.abs(l.azimuth)||45);
  if(!l.model)topView=true;
  else {
    l.on=true;
    if(!l.bright)l.bright=50;
  }
  change();
}
$('suggest').onclick=()=>suggestPlacement($('shot').value==='product'?-1:1,true);
$('fromLeft').onclick=()=>suggestPlacement(-1,false);
$('fromRight').onclick=()=>suggestPlacement(1,false);
function drawGuide(){
  const l=guideLamp(), scene=$('shot').value, ambient=$('gear').value==='window',fill=$('reflect').checked;
  const side=l.azimuth<0?'left':'right';
  const direction=l.azimuth?Math.abs(l.azimuth)+'° to camera '+side:'straight ahead, near the camera';
  const height=l.elevation?Math.abs(l.elevation)+'° '+(l.elevation<0?'below':'above'):'level with';
  const label=l.model?catalog[l.model].name:'your light';
  const target=l.background?'your target on the backdrop':scene==='product'?'the product':'eye level';
  pressed('fromLeft',l.azimuth<0);pressed('fromRight',l.azimuth>0);
  $('diagram').innerHTML=placementSVG(l,l.background?'background':scene,fill,ambient);
  $('mapNote').textContent=(l.model?'Light '+(active+1)+' · '+label+(l.on?'':' (off in preview)'):ambient?'Window light':'Continuous light')+' · Placement guide only';
  $('diagramLabel').textContent=l.model?'Light '+(active+1)+(l.on?'':' · OFF'):ambient?'Daylight':'Top view';
  const setup=scene==='product'?'Frame the product and keep the label facing the camera.':scene==='talking'?'Keep your camera at eye level. Dim overhead lights if they change the color of your face.':'Frame the face and leave space between your subject and the wall.';
  const place=ambient?'Turn the setup so daylight comes from '+direction+'. Avoid direct sun.':
    'Place '+label+' '+l.distance.toFixed(1)+' m ('+(l.distance/.3048).toFixed(1)+' ft) away, '+direction+' and '+height+' '+target+'.';
  const finish=l.background?'Aim at the backdrop. Keep spill off your subject.':scene==='product'?'If glare hides the label, move the light sideways or turn the product slightly.':scene==='talking'?'Record a short clip. If glasses reflect the light, move it higher or farther to the side.':'Check the eyes and the shadow under the chin. Lower the light if the eyes go dark.';
  const fillTip=fill&&!l.background?'Place a white card opposite the light to lift shadows. ':'';
  $('steps').replaceChildren(...[setup,place,fillTip+finish].map(t=>{
    const li=document.createElement('li');li.textContent=t;return li;
  }));
}
async function saveGuide(){
  const svg=$('diagram').firstElementChild.cloneNode(true);
  svg.setAttribute('width','960');svg.setAttribute('height','520');svg.removeAttribute('style');
  const image=new Image();
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
  try{await image.decode()}catch{toast('Could not save the guide.');return}
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
  canvas.width=1120;canvas.height=1210;
  c.fillStyle='#fff';c.fillRect(0,0,1120,1210);
  c.fillStyle='#232321';c.font='bold 36px Arial';c.fillText('Harlowe   /   '+$('shot').selectedOptions[0].textContent,80,80);
  c.font='25px Arial';c.fillText($('mapNote').textContent,80,127);
  c.drawImage(image,80,166,960,520);
  let y=753;
  Array.from($('steps').children).forEach((el,i)=>{
    let line=(i+1)+'.';
    for(const word of el.textContent.split(' ')){
      if(c.measureText(line+' '+word).width>965){c.fillText(line,80,y);y+=36;line=''}
      line+=(line?' ':'')+word;
    }
    c.fillText(line,80,y);y+=54;
  });
  const a=document.createElement('a');
  a.href=canvas.toDataURL();a.download='Harlowe-placement-guide.png';a.click();
}
$('retake').onclick=$('retry').onclick=()=>$('testFile').click();
$('closeTest').onclick=()=>$('testDialog').close();
$('testFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;e.target.value='';
  const image=new Image();image.src=URL.createObjectURL(file);
  try{
    await image.decode();
    for(const [id,source] of [['realBefore',before],['realAfter',image]]){
      const el=$(id),scale=Math.min(1,1200/Math.max(source.width,source.height));
      el.width=Math.max(1,Math.round(source.width*scale));el.height=Math.max(1,Math.round(source.height*scale));
      el.getContext('2d').drawImage(source,0,0,el.width,el.height);
    }
    if(!$('testDialog').open)$('testDialog').showModal();
  }catch{toast('Could not read that photo. Try a JPG or PNG.')}
  finally{URL.revokeObjectURL(image.src)}
};
for(const [key,sample] of Object.entries(scenes)){
  const button=document.createElement('button');button.dataset.scene=key;
  button.innerHTML='<img alt=""><strong></strong><svg aria-hidden="true"   xmlns="http://www.w3.org/2000/svg"   width="24"   height="24"   viewBox="0 0 24 24"   fill="none"   stroke="currentColor"   stroke-width="2"   stroke-linecap="round"   stroke-linejoin="round"   class="icon icon-tabler icons-tabler-outline icon-tabler-check" >   <path stroke="none" d="M0 0h24v24H0z" fill="none"/>   <path d="M5 12l5 5l10 -10" /> </svg>';
  button.firstElementChild.src=sample.src;
  button.querySelector('strong').textContent=sample.title;
  button.onclick=()=>{$('scenes').close();importPhoto(null,key)};
  $('sampleOptions').append(button);
}
$('chooseScene').onclick=()=>{
  for(const b of $('sampleOptions').children)b.setAttribute('aria-pressed',String(b.dataset.scene===sceneId));
  $('scenes').showModal();
};
$('closeScenes').onclick=()=>$('scenes').close();
$('ownPhoto').onclick=()=>{$('scenes').close();$('file').click()};

function clearTip(){
  tipSnapshot=null;$('tipResult').hidden=true;$('undoTip').hidden=true;
  document.querySelectorAll('[data-tip]').forEach(b=>b.removeAttribute('aria-pressed'));
}
function aimTip(kind){
  if(guiding)switchTask(false);
  if(!lamps.length){toast('Add a light to try this tip.');openPicker(true);return}
  const l=lamps[active],m=catalog[l.model];
  if(kind==='fill'&&tipSnapshot?.kind==='fill'&&active===lamps.length-1){
    $('undoTip').click();return;
  }
  const backup={active,lamps:lamps.map(a=>({...a,boost:0})),editing,kind};
  let message;
  if(kind==='side'){
    l.azimuth=l.azimuth>0?45:-45;l.elevation=20;
    message='Look for texture on the lit side. Adjust the angle in Position.';
    setTab('position');
  }
  if(kind==='warm'){
    stopBoost(l);l.rgb=false;l.temp=m.temps?nearest(m.temps,4000):4000;
    message='Check the skin or a neutral surface at '+l.temp+' K. Slide right for a cooler look.';
    setTab('color');
  }
  if(kind==='fill'){
    const side=l.azimuth>0?-1:1;
    const fill={...l,x:clamp(l.x+.15*side,.07,.93),y:l.y,azimuth:side*35,elevation:8,
      bright:Math.max(1,Math.round(l.bright*.35)),boost:0,owned:false};
    if(m.levels)fill.bright=nearest(m.levels,fill.bright);
    if(fill.bright>=l.bright)fill.distance=clamp(l.distance*1.5,.3,5);
    setModel(fill,l.model);fill.kitIndex=l.kitIndex;
    active=lamps.push(fill)-1;buildRows();setTab('power');
    message='Light '+(active+1)+' is a second '+m.name+'. Switch it off and on to compare.';
  }
  l.on=true;if(!l.bright)l.bright=50;
  tipSnapshot=backup;$('tipResult').textContent=message;$('tipResult').hidden=false;
  document.querySelectorAll('[data-tip]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tip===kind)));
  chooseView('lit');change();
  if(stage.getBoundingClientRect().bottom<100||$('quickTips').getBoundingClientRect().top<0)$('tasks').scrollIntoView({block:'start'});
}
for(const b of document.querySelectorAll('[data-tip]'))b.onclick=()=>{
  const fromLesson=!!b.closest('article');
  aimTip(b.dataset.tip);if(fromLesson)$('tasks').scrollIntoView({block:'start'});
};
$('undoTip').onclick=()=>{
  if(!tipSnapshot)return;
  lamps.forEach(stopBoost);lamps=tipSnapshot.lamps;active=tipSnapshot.active;
  setTab(tipSnapshot.editing);clearTip();buildRows();change();
};
buildRows();
new ResizeObserver(fit).observe(stage);
importPhoto(null);
