const archiveKinds = Object.keys(specimenCatalog);
const archiveWords = {
  fr:['Archives des créatures','Au repos','En mouvement','Grossissement','Relevé de terrain','Pivoter','Fermer'],
  zh:['怪物图鉴','待机','移动','放大倍率','地窖调查档案','旋转观察','关闭'],
  en:['Creature archive','Idle','In motion','Magnification','Cellar field records','Orbit specimen','Close']
};
const archive = { stage:null, camera:null, cast:new Map(), portraits:new Map(), kind:archiveKinds[0], previous:'intro', phase:0, time:0, yaw:0.54, pitch:0.15, zoom:1, moving:false, target:new THREE.Vector3(), size:new THREE.Vector3() };
const archiveDialog = document.getElementById('specimen-dialog');

function prepareArchiveStage() {
  if (archive.stage) return;
  const stage = new THREE.Scene(); archive.stage = stage; stage.background = new THREE.Color(0x243330); stage.fog = new THREE.FogExp2(0x243330, 0.065);
  archive.camera = new THREE.PerspectiveCamera(33, 1, 0.05, 65);
  stage.add(new THREE.HemisphereLight(0xfff0d7,0x819d98,0.43));
  const key = new THREE.DirectionalLight(0xffe6c6,1.65); key.position.set(-3.4,6.6,4.2); stage.add(key);
  key.castShadow=true; key.shadow.mapSize.set(1024,1024); Object.assign(key.shadow.camera,{left:-4.6,right:4.6,top:4.6,bottom:-4.6,near:0.1,far:18});
  key.shadow.camera.updateProjectionMatrix(); key.shadow.bias=-0.0006; key.shadow.normalBias=0.018;
  const rim = new THREE.DirectionalLight(0x96dacb,1.6); rim.position.set(2.6,3,-4); stage.add(rim);
  const bounce = new THREE.DirectionalLight(0xc0d6ed,0.27); bounce.position.set(4,1.3,1.4); stage.add(bounce);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90,90),new THREE.MeshStandardMaterial({color:new THREE.Color(0x303f37).convertSRGBToLinear(),roughness:1})); ground.rotation.x=-Math.PI/2; ground.position.y=-0.035; stage.add(ground);
  ground.receiveShadow=true;
  const grid = new THREE.GridHelper(50,100,0x75837a,0x65746b); grid.position.y=-0.033; grid.material.transparent=true; grid.material.opacity=0.10; grid.material.depthWrite=false; stage.add(grid);
  const shadowMap=makeTex(128,128,(ctx)=>{const wash=ctx.createRadialGradient(64,64,5,64,64,63);wash.addColorStop(0,'rgba(12,21,18,0.77)');wash.addColorStop(0.55,'rgba(12,21,18,0.44)');wash.addColorStop(1,'rgba(12,21,18,0)');ctx.fillStyle=wash;ctx.fillRect(0,0,128,128);});
  archive.shadow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,opacity:0.65,depthWrite:false}));archive.shadow.rotation.x=-Math.PI/2;archive.shadow.position.y=-0.030;stage.add(archive.shadow);
}

function displayArchiveCast(kind) {
  for(const instance of archive.cast.values()) instance.model.visible=false;
  if(!archive.cast.has(kind)){const instance=makeSpecimen(kind);archive.cast.set(kind,instance);archive.stage.add(instance.model);}
  const instance=archive.cast.get(kind);instance.model.visible=true;
  poseSpecimen(kind,instance.bones,0.8,0.6,false,false);
  const bounds=new THREE.Box3().setFromObject(instance.model);bounds.getCenter(archive.target);bounds.getSize(archive.size);
  archive.shadow.position.x=archive.target.x;archive.shadow.position.z=archive.target.z;
  archive.shadow.scale.set(Math.max(0.82,archive.size.x*0.91),Math.max(0.8,archive.size.z*0.88),1);
  return instance;
}

function frameArchiveCamera(camera, width, height, portrait = false) {
  const aspect=width/height, narrow=width<640 && !portrait, short=height<510 && !portrait;
  const halfSpan=Math.hypot(archive.size.x,archive.size.z)*0.45, halfHeight=archive.size.y*0.50+halfSpan*0.13;
  const coverageX=portrait?0.86:narrow?0.89:0.60, coverageY=portrait?0.90:narrow?0.49:short?0.58:0.71;
  const tangent=Math.tan(camera.fov*Math.PI/360);
  const distance=(Math.max(halfHeight/coverageY,halfSpan/(aspect*coverageX))/tangent+halfSpan*0.53)/(portrait?1:archive.zoom);
  archive.stage.fog.density=0.25/distance;
  const yaw=portrait?0.56:archive.yaw, pitch=portrait?0.17:archive.pitch;
  camera.aspect=aspect;camera.clearViewOffset();
  if(!portrait)camera.setViewOffset(width,height,(narrow?0:-0.13)*width,(narrow?0.07:short?0.045:0.055)*height,width,height);
  camera.position.set(archive.target.x+Math.sin(yaw)*Math.cos(pitch)*distance,archive.target.y+Math.sin(pitch)*distance,archive.target.z+Math.cos(yaw)*Math.cos(pitch)*distance);
  camera.lookAt(archive.target);camera.updateProjectionMatrix();
}

function renderSpecimenPlates(width,height) {
  prepareArchiveStage();const frames=[],target=new THREE.WebGLRenderTarget(width,height); target.texture.encoding=THREE.sRGBEncoding;
  const offscreenCamera=new THREE.PerspectiveCamera(33,width/height,0.05,65), pixels=new Uint8Array(width*height*4), oldTarget=renderer.getRenderTarget();
  for(const kind of archiveKinds){
    const specimen=displayArchiveCast(kind);frameArchiveCamera(offscreenCamera,width,height,true);
    if(width>200){poseSpecimen(kind,specimen.bones,1.35,0.8,kind!=='stalker',false);offscreenCamera.position.sub(archive.target).multiplyScalar(1.09).applyAxisAngle(new THREE.Vector3(0,1,0),kind==='crawler'?0.38:0.15).add(archive.target);offscreenCamera.lookAt(archive.target);}
    renderer.setRenderTarget(target);renderer.render(archive.stage,offscreenCamera);
    renderer.readRenderTargetPixels(target,0,0,width,height,pixels);
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.setAttribute('aria-hidden','true');
    const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,height);
    for(let row=0;row<height;row++){const start=(height-1-row)*width*4;image.data.set(pixels.subarray(start,start+width*4),row*width*4);}
    ctx.putImageData(image,0,0);frames.push({kind,canvas,profile:specimenCatalog[kind]});
  }
  renderer.setRenderTarget(oldTarget);target.dispose();return frames;
}

function archivePortraits() {
  if(archive.portraits.size) return;
  for(const frame of renderSpecimenPlates(154,94)) archive.portraits.set(frame.kind,frame.canvas);
}

function chooseSpecimen(kind) {
  archive.kind=kind;archive.phase=0.8;archive.time=0.6;archive.yaw=kind==='coil'?0.77:0.53;archive.pitch=0.15;archive.zoom=1;
  displayArchiveCast(kind);document.getElementById('archive-zoom').value=100;
  const profile=specimenCatalog[kind],language=specimenLanguage();
  document.getElementById('archive-code').textContent=profile.code;document.getElementById('archive-name').textContent=profile.names[language];document.getElementById('archive-note').textContent=profile.notes[language];
  document.querySelectorAll('#archive-strip button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.kind===kind)));
  const active=document.querySelector('#archive-strip button[aria-pressed=true]');if(active)active.scrollIntoView({block:'nearest',inline:'nearest'});
}

function archiveLocale() {
  const words=archiveWords[settings.lang]||archiveWords.en;
  for(const id of ['menu-archive','pause-archive','archive-title'])document.getElementById(id).textContent=words[0];
  document.getElementById('archive-idle').textContent=words[1];document.getElementById('archive-walk').textContent=words[2];document.getElementById('archive-zoom').setAttribute('aria-label',words[3]);
  document.getElementById('archive-source').textContent=words[4];document.getElementById('archive-drag').setAttribute('aria-label',words[5]);fieldIcon(document.getElementById('archive-close'),'x',words[6]);
}

function openSpecimenArchive() {
  if(state.mode!=='intro' && !(state.mode==='playing'&&state.paused))return;
  archive.previous=state.mode;clearFieldInput();releaseLock();prepareArchiveStage();archivePortraits();
  state.mode='archive';document.body.classList.add('cataloguing');archiveDialog.showModal();archiveLocale();
  const strip=document.getElementById('archive-strip');strip.replaceChildren();
  for(const kind of archiveKinds){const button=document.createElement('button'),code=document.createElement('b'),name=document.createElement('span');button.type='button';button.dataset.kind=kind;code.textContent=specimenCatalog[kind].code;name.textContent=specimenCatalog[kind].names[specimenLanguage()];
    button.append(archive.portraits.get(kind),code,name);button.addEventListener('click',()=>chooseSpecimen(kind));strip.appendChild(button);
  }
  chooseSpecimen(archive.kind);document.getElementById('archive-close').focus({preventScroll:true});renderArchive(0);
}

function closeSpecimenArchive() {
  if(state.mode!=='archive')return;
  archiveDialog.close();document.body.classList.remove('cataloguing');state.mode=archive.previous;clearFieldInput();
  if(location.hash==='#specimens')history.replaceState(null,'',location.pathname+location.search);
  document.getElementById(archive.previous==='intro'?'menu-archive':'pause-archive').focus({preventScroll:true});
}

function renderArchive(dt) {
  const instance=archive.cast.get(archive.kind);archive.time+=dt;archive.phase+=dt*(archive.moving?specimenStride[archive.kind]:2.2);
  poseSpecimen(archive.kind,instance.bones,archive.phase,archive.time,archive.moving,false);
  frameArchiveCamera(archive.camera,innerWidth,innerHeight);renderer.setRenderTarget(null);renderer.render(archive.stage,archive.camera);
}

function setupSpecimenArchive() {
  for(const id of ['menu-archive','pause-archive'])document.getElementById(id).addEventListener('click',openSpecimenArchive);
  document.getElementById('archive-close').addEventListener('click',closeSpecimenArchive);
  archiveDialog.addEventListener('cancel',event=>{event.preventDefault();closeSpecimenArchive();});
  archiveDialog.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeSpecimenArchive();return;}
    if(event.target.id==='archive-zoom'||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();const step=event.key==='ArrowRight'?1:-1;chooseSpecimen(archiveKinds[(archiveKinds.indexOf(archive.kind)+archiveKinds.length+step)%archiveKinds.length]);document.querySelector('#archive-strip button[aria-pressed=true]').focus({preventScroll:true});
  });
  window.addEventListener('hashchange',()=>{if(location.hash==='#specimens')openSpecimenArchive();});
  for(const [id,moving] of [['archive-idle',false],['archive-walk',true]])document.getElementById(id).addEventListener('click',()=>{archive.moving=moving;document.getElementById('archive-idle').setAttribute('aria-pressed',String(!moving));document.getElementById('archive-walk').setAttribute('aria-pressed',String(moving));});
  const slider=document.getElementById('archive-zoom'),surface=document.getElementById('archive-drag');let pointer=null,lastX=0,lastY=0;
  slider.addEventListener('input',()=>{archive.zoom=Number(slider.value)/100;});
  surface.addEventListener('wheel',event=>{event.preventDefault();slider.value=THREE.MathUtils.clamp(Number(slider.value)-Math.sign(event.deltaY)*8,75,165);archive.zoom=Number(slider.value)/100;},{passive:false});
  surface.addEventListener('pointerdown',event=>{if(pointer!==null)return;pointer=event.pointerId;lastX=event.clientX;lastY=event.clientY;surface.setPointerCapture(pointer);});
  surface.addEventListener('pointermove',event=>{if(event.pointerId!==pointer)return;archive.yaw-=(event.clientX-lastX)*0.009;archive.pitch=THREE.MathUtils.clamp(archive.pitch+(event.clientY-lastY)*0.004,-0.12,0.72);lastX=event.clientX;lastY=event.clientY;});
  surface.addEventListener('lostpointercapture',()=>{pointer=null;});
}