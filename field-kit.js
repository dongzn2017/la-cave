const fieldKit = { dodgeTime: 0, dodgeWait: 0, dodgeX: 0, dodgeZ: 0, aim: 0, sprint: 0, crouch: 0, lean: 0, kick: 0, echoTime: 0, echoWait: 0, echoTarget: null, touchForward: 0, touchStrafe: 0 };
let echoRing, echoBeacon;
const quietMotion = matchMedia('(prefers-reduced-motion: reduce)');

function buildEchoKit() {
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.02, 16), new THREE.MeshStandardMaterial({ color: 0xa2aaa0, roughness: 0.42 }));
  dial.position.set(0, 0.061, 0.065); leftHandGroup.add(dial);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), new THREE.MeshBasicMaterial({ color: 0x61d9c6 }));
  face.rotation.x = -Math.PI / 2; face.position.y = 0.011; dial.add(face);
  echoRing = new THREE.Mesh(new THREE.RingGeometry(0.974, 1, 80), new THREE.MeshBasicMaterial({ color: 0x78edcd, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  echoRing.rotation.x = -Math.PI / 2; echoRing.visible = false; scene.add(echoRing);
  echoBeacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.glowCyan, color: 0x7affdc, transparent: true, depthWrite: false }));
  echoBeacon.scale.set(1.05, 1.05, 1); echoBeacon.visible = false; scene.add(echoBeacon);
}

function clearFieldInput() {
  for (const code of Object.keys(keys)) delete keys[code];
  fieldKit.touchForward = fieldKit.touchStrafe = 0;
  fieldKit.touchSprint = false; document.getElementById('move-pad').firstElementChild.style.transform = '';
  state.mouseDownLeft = state.aiming = state.isDraggingLook = false;
}

function resetFieldKit() {
  clearFieldInput();
  Object.assign(fieldKit, { dodgeTime: 0, dodgeWait: 0, aim: 0, sprint: 0, crouch: 0, lean: 0, kick: 0, echoTime: 0, echoWait: 0, echoTarget: null, routeRelay: null });
  echoRing.visible = echoBeacon.visible = false;
  state.attackAnim = state.attackCooldown = state.muzzleFlashTimer = 0;
  state.smoothHandYaw = state.smoothHandPitch = camera.rotation.z = 0;
}

function movementAxes() {
  return {
    forward: Number(!!(keys.KeyW || keys.ArrowUp)) - Number(!!(keys.KeyS || keys.ArrowDown)) + fieldKit.touchForward,
    strafe: Number(!!keys.KeyD) - Number(!!keys.KeyA) + fieldKit.touchStrafe
  };
}

function beginDodge() {
  if (state.mode !== 'playing' || state.paused || !state.alive || state.hiddenInWardrobe || state.reloading || fieldKit.dodgeWait > 0 || state.stamina < 24) return false;
  let { forward, strafe } = movementAxes();
  if (!forward && !strafe) forward = 1;
  const length = Math.hypot(forward, strafe), sine = Math.sin(state.yaw), cosine = Math.cos(state.yaw);
  fieldKit.dodgeX = (strafe * cosine - forward * sine) / length;
  fieldKit.dodgeZ = (-forward * cosine - strafe * sine) / length;
  fieldKit.dodgeTime = 0.19; fieldKit.dodgeWait = 1.05; state.stamina -= 24;
  audio.playFootstep(0.16); return true;
}

function useSurveyPulse() {
  if (state.mode !== 'playing' || state.paused || !state.alive || state.hiddenInWardrobe) return false;
  if (onlineRelays() < 3) { showToast(sectorText('network'), 2100); return false; }
  if (fieldKit.echoWait > 0) return false;
  const candidates = containers.filter(container => container.loot);
  const nearest = candidates.reduce((best, item) => !best || item.pos.distanceToSquared(camera.position) < best.pos.distanceToSquared(camera.position) ? item : best, null);
  const target = droppedKey ? droppedKey.group.position : nearest?.pos;
  fieldKit.echoTarget = target ? { x: target.x, z: target.z, icon: '◇' } : null;
  fieldKit.echoTime = 7; fieldKit.echoWait = 16;
  echoRing.position.set(camera.position.x, 0.08, camera.position.z);
  if (target) echoBeacon.position.set(target.x, 1.65, target.z);
  audio.playPickup(true); showToast(sectorText('scan'), 1100); return true;
}

function advanceFieldKit(dt) {
  const step = Math.min(dt, fieldKit.dodgeTime);
  if (step > 0) {
    const distance = 14 * step, slices = Math.ceil(distance / 0.16);
    for (let slice = 0; slice < slices; slice++) {
      const hit = resolveCollision(camera.position.x + fieldKit.dodgeX * distance / slices, camera.position.z + fieldKit.dodgeZ * distance / slices);
      camera.position.x = hit.x; camera.position.z = hit.z;
    }
  }
  fieldKit.dodgeTime = Math.max(0, fieldKit.dodgeTime - dt); fieldKit.dodgeWait = Math.max(0, fieldKit.dodgeWait - dt);
  fieldKit.echoTime = Math.max(0, fieldKit.echoTime - dt); fieldKit.echoWait = Math.max(0, fieldKit.echoWait - dt);
  const pulseAge = 7 - fieldKit.echoTime;
  echoRing.visible = pulseAge < 1.1; echoBeacon.visible = fieldKit.echoTime > 0 && !!fieldKit.echoTarget;
  if (echoRing.visible) { echoRing.scale.setScalar(0.3 + pulseAge * 19); echoRing.material.opacity = 0.85 * (1 - pulseAge / 1.1); }
  if (fieldKit.echoTime === 0) fieldKit.echoTarget = null;
  return step > 0;
}

function poseEquipment(dt, elapsed, moving, sprinting, strafe) {
  const damp = THREE.MathUtils.damp, gun = state.equippedWeapon?.magMax > 0;
  fieldKit.aim = damp(fieldKit.aim, state.aiming && !state.reloading && !fieldKit.dodgeTime ? 1 : 0, 13, dt);
  fieldKit.sprint = damp(fieldKit.sprint, sprinting ? 1 : 0, 8, dt);
  fieldKit.crouch = damp(fieldKit.crouch, keys.KeyC && !state.hiddenInWardrobe ? 1 : 0, 10, dt);
  fieldKit.lean = damp(fieldKit.lean, strafe, 9, dt); fieldKit.kick = damp(fieldKit.kick, 0, 17, dt);
  const comfort = quietMotion.matches ? 0.18 : 1, bob = moving ? comfort * (1 - 0.8 * fieldKit.aim) : 0;
  const sway = Math.cos(state.walkPhase) * 0.018 * bob, rise = Math.abs(Math.sin(state.walkPhase)) * 0.021 * bob;
  const idle = Math.sin(elapsed * 1.8) * 0.004 * comfort, aim = gun ? fieldKit.aim : 0;
  const progress = state.reloading ? THREE.MathUtils.clamp(1 - state.reloadTimer / 1.25, 0, 1) : 0;
  const reload = Math.sin(Math.PI * progress), swing = gun ? 0 : Math.sin(state.attackAnim * Math.PI);
  const dodge = Math.sin(Math.PI * fieldKit.dodgeTime / 0.19), kick = fieldKit.kick;
  camera.position.y = 1.65 - fieldKit.crouch * 0.53 + rise * 0.65 - dodge * 0.07 * comfort;
  camera.rotation.z = (-fieldKit.lean * 0.022 - dodge * 0.023) * comfort;
  const fov = 70 - fieldKit.aim * 14 + (fieldKit.sprint * 4 + dodge * 3) * comfort;
  if (Math.abs(fov - camera.fov) > 0.04) { camera.fov = fov; camera.updateProjectionMatrix(); }
  leftHandGroup.position.set(-0.30 + sway + reload * 0.13, -0.25 - rise + idle - reload * 0.03, -0.42 + reload * 0.12);
  leftHandGroup.rotation.z = -reload * 0.44;
  rightHandGroup.position.set(0.28 - 0.272 * aim - sway - 0.045 * reload, -0.24 + 0.12 * aim - rise - idle - 0.09 * reload - 0.045 * fieldKit.sprint + 0.055 * swing, -0.42 + kick * 0.09 - swing * 0.20 + reload * 0.06);
  const horizontalFit = Math.min(1, camera.aspect * 0.82);
  leftHandGroup.position.x *= horizontalFit; rightHandGroup.position.x *= horizontalFit;
  rightHandGroup.rotation.set(kick * 0.16 - reload * 0.46 - swing * 0.78, fieldKit.sprint * 0.20, reload * 0.63 - fieldKit.sprint * 0.19);
  const model = handWeapons[state.equippedWeapon?.id];
  if (model?.userData.cartridge) { model.userData.cartridge.position.y = -0.16 * reload * reload; model.userData.cartridge.rotation.z = -0.18 * reload; }
  if (model?.userData.lamp) model.userData.lamp.color.setHex(state.reloading || state.equippedWeapon.mag <= 3 ? 0xffae4a : 0x77f0d7);
  dom.crosshair.style.scale = String(1 - fieldKit.aim * 0.4 + kick * 0.55);
}

function setupFieldControls() {
  const usable = () => state.mode === 'playing' && state.alive && !state.paused;
  window.addEventListener('pointerdown', event => { document.body.classList.toggle('touch-input', event.pointerType !== 'mouse'); }, true);
  const click = (id, action) => document.getElementById(id).addEventListener('click', () => { if (usable()) action(); });
  click('slot-weapon', startReload); click('slot-flare', useFlare); click('slot-echo', useSurveyPulse);
  click('slot-torch', () => { state.flashlightOn = !state.flashlightOn; updateTorchLights(); updateHUD(); });
  click('touch-use', () => handleInteractKey(false)); click('touch-dodge', beginDodge);
  click('touch-aim', () => { state.aiming = !state.aiming; updateTorchLights(); });
  const fire = document.getElementById('touch-fire');
  fire.addEventListener('pointerdown', event => { if (!usable()) return; event.preventDefault(); fire.setPointerCapture(event.pointerId); state.mouseDownLeft = true; performAttack(); });
  fire.addEventListener('lostpointercapture', () => { state.mouseDownLeft = false; });
  const pad = document.getElementById('move-pad'), knob = pad.firstElementChild, surface = renderer.domElement;
  let stickId = null, viewId = null, previousX = 0, previousY = 0;
  function steer(event) {
    const bounds = pad.getBoundingClientRect(), max = bounds.width * 0.35;
    const offsetX = (event.clientX - bounds.left - bounds.width / 2) / max, offsetY = (event.clientY - bounds.top - bounds.height / 2) / max;
    const magnitude = Math.hypot(offsetX, offsetY), divisor = Math.max(1, magnitude);
    fieldKit.touchStrafe = offsetX / divisor; fieldKit.touchForward = -offsetY / divisor; fieldKit.touchSprint = magnitude > 1.15;
    knob.style.transform = `translate(${fieldKit.touchStrafe * max}px,${-fieldKit.touchForward * max}px)`;
  }
  pad.addEventListener('pointerdown', event => { if (!usable() || stickId !== null) return; event.preventDefault(); stickId = event.pointerId; pad.setPointerCapture(stickId); steer(event); });
  pad.addEventListener('pointermove', event => { if (usable() && event.pointerId === stickId) steer(event); });
  pad.addEventListener('lostpointercapture', () => { stickId = null; fieldKit.touchForward = fieldKit.touchStrafe = 0; fieldKit.touchSprint = false; knob.style.transform = ''; });
  surface.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !usable() || viewId !== null) return;
    event.preventDefault(); viewId = event.pointerId; surface.setPointerCapture(viewId); previousX = event.clientX; previousY = event.clientY;
  });
  surface.addEventListener('pointermove', event => {
    if (!usable() || event.pointerId !== viewId) return;
    const gain = (state.aiming ? 0.0026 : 0.0040) * settings.sens;
    state.yaw -= (event.clientX - previousX) * gain; state.pitch = THREE.MathUtils.clamp(state.pitch - (event.clientY - previousY) * gain, -1.18, 1.18);
    if (state.hiddenInWardrobe) { const base = state.hiddenInWardrobe.lookYaw; state.yaw = THREE.MathUtils.clamp(state.yaw, base - 0.5, base + 0.5); state.pitch = THREE.MathUtils.clamp(state.pitch, -0.35, 0.35); }
    previousX = event.clientX; previousY = event.clientY;
  });
  surface.addEventListener('lostpointercapture', event => { if (event.pointerId === viewId) viewId = null; });
}