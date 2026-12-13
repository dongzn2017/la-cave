const sectorCopy = {
  fr: { freight: 'Quai de fret', pumps: 'Salle des pompes', dynamo: 'Salle des dynamos', wine: 'Cave à vin', forge: 'Forge', library: 'Bibliothèque', cistern: 'Citerne', crypt: 'Crypte', entry: 'Fosse sud', exit: 'Porte nord', nave: 'Grande nef', relay: 'Relais', connect: 'Rétablir le relais', restored: 'Circuit rétabli · éclairage de secours · +2 fusées', east: 'Aile de service', atlas: 'Plan du sous-sol', grid: 'Circuit de secours', close: 'Fermer', dash: 'Esquive', pulse: 'Écho', ready: 'PRÊT', locked: 'HORS LIGNE', scan: 'Écho de repérage', map: 'Plan', player: 'Position', supply: 'Réserve', network: 'Alimentez les trois relais pour activer l’écho.' },
  zh: { freight: '货运站台', pumps: '排水泵房', dynamo: '发电机房', wine: '酒窖', forge: '锻造间', library: '图书馆', cistern: '蓄水池', crypt: '墓室', entry: '南侧入口', exit: '北侧出口', nave: '中央大厅', relay: '继电器', connect: '接通继电器', restored: '供电恢复 · 应急灯已开启 · 照明弹 +2', east: '东侧设备翼', atlas: '地下测绘图', grid: '备用电网', close: '关闭', dash: '闪避', pulse: '回声', ready: '就绪', locked: '离线', scan: '回声探测', map: '地图', player: '当前位置', supply: '补给', network: '接通三个继电器即可启用回声探测。' },
  en: { freight: 'Freight platform', pumps: 'Pump hall', dynamo: 'Dynamo hall', wine: 'Wine cellar', forge: 'Forge', library: 'Library', cistern: 'Cistern', crypt: 'Crypt', entry: 'South intake', exit: 'North exit', nave: 'Great hall', relay: 'Relay', connect: 'Connect relay', restored: 'Grid restored · emergency lighting · +2 flares', east: 'Service wing', atlas: 'Sublevel survey', grid: 'Emergency grid', close: 'Close', dash: 'Dodge', pulse: 'Echo', ready: 'READY', locked: 'OFFLINE', scan: 'Survey pulse', map: 'Map', player: 'Position', supply: 'Supplies', network: 'Connect all three relays to bring the echo scanner online.' }
};
const sectorText = key => (sectorCopy[settings.lang] || sectorCopy.en)[key];
const serviceSectors = [
  { code: 'E1', room: 'freight', depth: 13.8, color: 0xf2ab58 },
  { code: 'E2', room: 'pumps', depth: 0, color: 0x68dcd6 },
  { code: 'E3', room: 'dynamo', depth: -13.8, color: 0xf0cd69 }
];
const serviceRelays = [], serviceRotors = [];
let serviceLight, serviceArt;
const onlineRelays = () => serviceRelays.filter(relay => relay.online).length;

function cellarRoomKey(x, z) {
  if (x > 20) return z > 5 ? 'freight' : z < -5 ? 'dynamo' : 'pumps';
  if (x < -7.5) return z > -1 ? 'wine' : 'forge';
  if (x > 7.5) return z > 3.5 ? 'library' : z > -5.5 ? 'cistern' : 'crypt';
  return z > 10.5 ? 'entry' : z < -10.5 ? 'exit' : 'nave';
}

function industrialPlate(code, color) {
  const map = makeTex(256, 128, ctx => {
    ctx.fillStyle = '#171d1d'; ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`; ctx.fillRect(7, 7, 242, 114);
    ctx.fillStyle = '#202321'; ctx.font = 'bold 82px Consolas, monospace'; ctx.fillText(code, 18, 87);
    for (let notch = 0; notch < 15; notch++) ctx.fillRect(19 + notch * 15, 103, 8, 7);
    ctx.beginPath(); ctx.moveTo(196, 35); ctx.lineTo(226, 58); ctx.lineTo(196, 81); ctx.fill();
  });
  return new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
}

function buildServiceFixtures() {
  serviceArt = new THREE.Group(); scene.add(serviceArt);
  const iron = useScannedSurface(new THREE.MeshStandardMaterial({ color: 0xbcaca0, roughness: 0.79, metalness: 0.28 }), 'iron');
  const graphite = new THREE.MeshStandardMaterial({ color: 0x465557, roughness: 0.57, metalness: 0.28 });
  const recess = new THREE.MeshStandardMaterial({ color: 0x202c2a, roughness: 0.72, metalness: 0.22 });
  const enamel = new THREE.MeshStandardMaterial({ color: 0x397d78, roughness: 0.44, metalness: 0.25 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xe9a33c, roughness: 0.67 });
  const guide = new THREE.MeshBasicMaterial({ color: 0xa2baa4 });
  const box = new THREE.BoxGeometry(1, 1, 1), drum = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
  const batches = new Map(), stamp = new THREE.Object3D();
  function part(geometry, material, x, y, z, width, height, depth, rotX = 0, rotZ = 0) {
    if (!batches.has(material)) batches.set(material, new Map());
    const byShape = batches.get(material);
    if (!byShape.has(geometry)) byShape.set(geometry, []);
    stamp.position.set(x, y, z); stamp.scale.set(width, height, depth); stamp.rotation.set(rotX, 0, rotZ);
    stamp.updateMatrix(); byShape.get(geometry).push(stamp.matrix.clone());
  }
  function obstacle(x, z, width, depth) {
    colliders.push({ minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 });
  }
  const plateGeo = new THREE.PlaneGeometry(1.65, 0.825);
  function sign(x, y, z, material, rotation = -Math.PI / 2) {
    const label = new THREE.Mesh(plateGeo, material); label.position.set(x, y, z); label.rotation.y = rotation; serviceArt.add(label);
  }
  for (const sector of serviceSectors) {
    const depth = sector.depth, plate = industrialPlate(sector.code, sector.color);
    if (sector.room === 'dynamo') {
      const stencil = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), plate); stencil.position.set(36.5, 3.95, -19.44); serviceArt.add(stencil);
    }
    const lamp = new THREE.MeshBasicMaterial({ color: 0xf39c47 });
    part(box, graphite, 42.8, 1.15, depth, 0.85, 2.3, 1.95); obstacle(42.8, depth, 0.85, 1.95);
    part(box, iron, 42.75, 0.12, depth, 1.15, 0.24, 2.18);
    sign(42.35, 1.82, depth, plate);
    const lever = new THREE.Group(); lever.position.set(42.30, 0.91, depth); serviceArt.add(lever);
    const arm = new THREE.Mesh(box, yellow); arm.scale.set(0.12, 0.44, 0.12); arm.position.y = 0.20; lever.add(arm);
    const grip = new THREE.Mesh(box, lamp); grip.scale.set(0.14, 0.12, 0.46); grip.position.y = 0.4; lever.add(grip);
    part(box, lamp, 42.31, 2.42, depth, 0.12, 0.09, 1.63);
    part(box, lamp, 34, 4.65, depth, 4.8, 0.07, 0.14);
    const position = new THREE.Vector3(42.28, 1.4, depth);
    serviceRelays.push({ sector, pos: position, lamp, lever, online: false });
    for (const lateral of [22.2, 41.8]) part(box, iron, lateral, 4.7, depth, 0.28, 0.47, 9.4);
    part(box, graphite, 32, 4.85, depth, 23.2, 0.34, 0.30);
    if (sector.room !== 'pumps') {
      const portal = sector.room === 'freight' ? 9.5 : -11;
      part(box, iron, 20, 4.25, portal, 0.85, 0.60, 5.2); sign(19.54, 4.16, portal, plate);
      for (const side of [-2.49, 2.49]) part(box, yellow, 20, 1.98, portal + side, 0.82, 3.96, 0.16);
      for (let step = 18; step <= 32; step += 2) part(box, guide, step, 0.038, portal + 1.05, 0.92, 0.025, 0.13);
    }
  }
  for (let depth = -11; depth <= 10; depth += 2) part(box, guide, 33.05, 0.038, depth, 0.13, 0.025, 0.92);

  for (const lateral of [23.8, 40.2]) {
    part(box, iron, lateral, 2.05, 17.4, 0.46, 4.1, 0.5); obstacle(lateral, 17.4, 0.55, 0.6);
  }
  part(box, yellow, 32, 4.20, 17.4, 17.4, 0.46, 0.66);
  for (let lateral = 24; lateral <= 40; lateral += 1.45) part(box, graphite, lateral, 4.20, 17.03, 0.18, 0.48, 0.06, 0, -0.5);
  part(box, graphite, 29, 3.85, 17.4, 2.25, 0.46, 1.08);
  for (const lateral of [28.2, 29.8]) part(box, graphite, lateral, 2.92, 17.4, 0.045, 1.45, 0.045);
  part(box, iron, 29, 1.58, 17.4, 2.48, 1.34, 1.68); obstacle(29, 17.4, 2.48, 1.68);
  for (const lateral of [28.15, 29.85]) part(box, yellow, lateral, 1.58, 17.4, 0.12, 1.42, 1.73);
  for (const depth of [15.9, 18.9]) part(box, graphite, 32, 0.05, depth, 22.5, 0.10, 0.12);

  for (const [lateral, depth] of [[25.5, 2.45], [37.5, -2.85]]) {
    part(box, graphite, lateral, 0.23, depth, 4.0, 0.46, 1.7); obstacle(lateral, depth, 4, 1.7);
    part(drum, enamel, lateral, 1.10, depth, 1.45, 3.45, 1.45, 0, Math.PI / 2);
    for (const end of [-1.57, 1.57]) part(drum, iron, lateral + end, 1.10, depth, 1.62, 0.18, 1.62, 0, Math.PI / 2);
    part(drum, enamel, lateral, 2.4, depth, 0.45, 2.65, 0.45);
    part(drum, graphite, lateral, 3.8, depth, 0.55, 3.65, 0.55, Math.PI / 2);
  }

  const impeller = new THREE.Shape(); impeller.moveTo(-0.09, 0.19); impeller.quadraticCurveTo(-0.39, 0.66, -0.57, 0.91);
  impeller.quadraticCurveTo(-0.37, 1.15, 0.04, 1.12); impeller.quadraticCurveTo(0.20, 0.58, 0.17, 0.23); impeller.closePath();
  const finGeometry = new THREE.ExtrudeGeometry(impeller, { depth: 0.065, bevelEnabled: false, curveSegments: 6 });
  const guard = new THREE.TorusGeometry(1.24, 0.085, 8, 40), guardWire = new THREE.TorusGeometry(0.83, 0.022, 5, 40);
  for (const height of [2.4, 2.82]) {
    part(drum, enamel, 32, height, -19.16, 0.21, 22.4, 0.21, 0, Math.PI / 2);
    for (let lateral = 22; lateral < 44; lateral += 2.8) part(drum, graphite, lateral, height, -19.16, 0.29, 0.17, 0.29, 0, Math.PI / 2);
  }
  for (const lateral of [26.2, 36.5]) {
    const depth = -16.9;
    part(box, graphite, lateral, 0.30, depth, 4.0, 0.6, 2.80); obstacle(lateral, depth, 4, 2.80);
    part(drum, iron, lateral, 1.82, depth, 2.55, 2.1, 2.55, Math.PI / 2);
    for (const offset of [-0.86, -0.56, 0.65]) part(drum, graphite, lateral, 1.82, depth + offset, 2.7, 0.13, 2.7, Math.PI / 2);
    part(drum, recess, lateral, 1.82, depth + 1.07, 2.49, 0.13, 2.49, Math.PI / 2);
    part(guard, iron, lateral, 1.82, depth + 1.18, 1, 1, 1); part(guardWire, graphite, lateral, 1.82, depth + 1.38, 1, 1, 1);
    for (let bolt = 0; bolt < 12; bolt++) {
      const angle = bolt * Math.PI / 6;
      part(drum, graphite, lateral + 1.24 * Math.sin(angle), 1.82 + 1.24 * Math.cos(angle), depth + 1.27, 0.09, 0.065, 0.09, Math.PI / 2);
    }
    for (const offset of [-1.25, 1.25]) {
      part(box, iron, lateral + offset, 0.53, depth, 0.48, 0.60, 2.22, 0, offset * 0.15);
      part(box, recess, lateral + offset, 0.31, depth + 1.42, 0.90, 0.21, 0.08);
    }
    const rotor = new THREE.Group(); rotor.position.set(lateral, 1.82, depth + 1.15); serviceArt.add(rotor);
    for (let blade = 0; blade < 7; blade++) {
      const fin = new THREE.Mesh(finGeometry, yellow); fin.rotation.z = blade * 2 * Math.PI / 7; rotor.add(fin);
    }
    part(drum, graphite, lateral, 1.82, depth + 1.28, 0.60, 0.21, 0.60, Math.PI / 2); serviceRotors.push(rotor);
  }
  for (const [material, shapes] of batches) for (const [geometry, matrices] of shapes) {
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix)); mesh.receiveShadow = true; serviceArt.add(mesh);
  }
  serviceLight = new THREE.PointLight(0xffc478, 0, 22, 1.25); scene.add(serviceLight);
  resetServiceRelays();
}

function resetServiceRelays() {
  for (const relay of serviceRelays) {
    relay.online = false; relay.lamp.color.setHex(0xf39c47); relay.lever.rotation.z = 0.85;
  }
}

function connectServiceRelay(relay) {
  if (relay.online) return;
  relay.online = true; relay.lamp.color.setHex(0x7affe0);
  if (fieldKit.routeRelay === relay) fieldKit.routeRelay = null;
  const count = onlineRelays();
  if (count === serviceSectors.length) { state.flares += 2; audio.playKeyChime(); showToast(sectorText('restored'), 3200); }
  else { audio.playPickup(true); showToast(`${sectorText('relay')} ${relay.sector.code} · ${count}/3`, 1600); }
  updateHUD();
}

function updateServiceWing(dt) {
  const near = camera.position.x > 10;
  if (!near) { serviceLight.intensity = 0; return; }
  const depth = camera.position.z, nearest = serviceRelays.reduce((best, relay) => Math.abs(relay.pos.z - depth) < Math.abs(best.pos.z - depth) ? relay : best);
  serviceLight.position.set(Math.max(23, Math.min(40, camera.position.x + 1)), 3.75, nearest.pos.z);
  serviceLight.color.setHex(nearest.sector.color);
  serviceLight.intensity = nearest.online ? 2.8 : 1.8 * state.lightFactor;
  for (const relay of serviceRelays) relay.lever.rotation.z = THREE.MathUtils.damp(relay.lever.rotation.z, relay.online ? 2.45 : 0.85, 7, dt);
  for (const rotor of serviceRotors) rotor.rotation.z += dt * (serviceRelays[2].online ? 3.8 : 0.22);
}

function prepareServiceMenu() {
  serviceArt.visible = true; serviceLight.position.set(34.5, 3.7, -13); serviceLight.color.setHex(0xffda98); serviceLight.intensity = 2.8;
  ambientLight.color.setHex(0xc3ceca); ambientLight.intensity = 0.65; hemiLight.color.setHex(0xd2e7dc); hemiLight.intensity = 0.72;
  scene.background.setHex(0x27342e); scene.fog.color.setHex(0x27342e); scene.fog.density = 0.021;
  flashlightMain.intensity = flashlightSpill.intensity = muzzleLight.intensity = 0;
  if (duskLight) duskLight.intensity = 0;
  camera.fov = 58; camera.updateProjectionMatrix(); frameServiceMenu(0, 0);
}

function frameServiceMenu(elapsed, dt) {
  const drift = quietMotion.matches ? 0 : Math.sin(elapsed * 0.16);
  const narrow = camera.aspect < 0.9;
  camera.position.set((narrow ? 33.25 : 30.3) + drift * 0.55, narrow ? 1.7 : 2.05, narrow ? -8.45 : -7.3);
  camera.lookAt(narrow ? 36.85 : 32.8, narrow ? 1.38 : 2.05, -16.9);
  if (!quietMotion.matches) for (const rotor of serviceRotors) rotor.rotation.z += dt * 0.48;
}