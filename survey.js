const surveyNS = 'http://www.w3.org/2000/svg';
const surveyDialog = document.getElementById('survey-dialog');
const surveyDrawing = document.getElementById('survey-drawing');
const stationList = document.getElementById('station-list');
const fieldLexicon = {
  fr: { controls: 'Commandes', crouch: 'S’accroupir', aim: 'Viser', use: 'Interagir', fire: 'Tirer', reload: 'Recharger', empty: 'Main vide', torch: 'Lampe', flare: 'Fusées', day: 'Jour', wave: 'Vague', left: 'Restants', active: 'Actifs', keys: 'Clés', objective: 'Fouillez les réserves éclairées.', track: 'Neutralisez les présences.', collect: 'Ramassez la clé.', escape: 'Rejoignez la porte nord.', break: 'Ravitaillement', clear: 'Secteur libre', wake: 'Réveil', supplies: 'Réserves', key: 'Clé', hide: 'Se cacher', melee: 'Contact' },
  zh: { controls: '操作', crouch: '蹲下', aim: '瞄准', use: '互动', fire: '射击', reload: '换弹', empty: '空手', torch: '手电', flare: '照明弹', day: '天数', wave: '波次', left: '剩余', active: '活动中', keys: '钥匙', objective: '搜索发光的补给箱，找到装备。', track: '清除本区域的异常活动。', collect: '拾取掉落的钥匙。', escape: '前往北侧出口。', break: '补给间歇', clear: '区域已清空', wake: '苏醒倒计时', supplies: '补给箱', key: '钥匙', hide: '藏入衣柜', melee: '近战' },
  en: { controls: 'Controls', crouch: 'Crouch', aim: 'Aim', use: 'Interact', fire: 'Fire', reload: 'Reload', empty: 'Empty hand', torch: 'Torch', flare: 'Flares', day: 'Day', wave: 'Wave', left: 'Remaining', active: 'Active', keys: 'Keys', objective: 'Search the lit caches for equipment.', track: 'Clear the remaining contacts.', collect: 'Collect the dropped key.', escape: 'Reach the north exit.', break: 'Resupply', clear: 'Sector clear', wake: 'Waking in', supplies: 'Supply cache', key: 'Key', hide: 'Hide', melee: 'Melee' }
};
const fieldLex = () => fieldLexicon[settings.lang] || fieldLexicon.en;

function svgPart(parent, tag, attributes) {
  const element = document.createElementNS(surveyNS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.appendChild(element); return element;
}

function fieldIcon(button, name, label) {
  if (button.dataset.icon !== name) {
    button.replaceChildren(); const icon = svgPart(button, 'svg', { class: 'field-icon', 'aria-hidden': 'true', viewBox: '0 0 24 24' });
    svgPart(icon, 'use', { href: `./assets/controls.svg#${name}` }); button.dataset.icon = name;
  }
  button.title = label; button.setAttribute('aria-label', label);
}

function drawSurvey() {
  surveyDrawing.replaceChildren();
  const world = svgPart(surveyDrawing, 'g', { transform: 'translate(218 219) scale(10)' });
  svgPart(world, 'rect', { x: -20, y: -20, width: 40, height: 40, fill: '#23312f' });
  for (const [start, end, color] of [[-20, -5, '#39403a'], [-5, 5, '#224241'], [5, 20, '#414037']]) {
    svgPart(world, 'rect', { x: 20, y: start, width: 24, height: end - start, fill: color });
  }
  svgPart(world, 'rect', { x: -20, y: -20, width: 64, height: 40, fill: 'url(#survey-grid)' });
  for (const item of colliders) {
    if (item.minZ < -21 || item.maxZ > 21 || item.minX < -21 || item.maxX > 45) continue;
    svgPart(world, 'rect', { x: item.minX, y: item.minZ, width: item.maxX - item.minX, height: item.maxZ - item.minZ, fill: item.wall ? '#b5c8b7' : '#697a70' });
  }
  svgPart(world, 'path', { d: 'M 14,9.5 H 32 V -11 H 14', fill: 'none', stroke: '#c4aa6b', 'stroke-width': 0.13, 'stroke-dasharray': '0.55 0.5' });
  const roomLabels = [[-13, 11, 'wine'], [-13, -11, 'forge'], [0, 0.4, 'nave'], [13.5, 13, 'library'], [13.5, 1.4, 'cistern'], [13.5, -13.2, 'crypt']];
  for (const [lateral, depth, key] of roomLabels) {
    svgPart(world, 'text', { x: lateral, y: depth, class: 'plan-room' }).textContent = sectorText(key);
  }
  svgPart(world, 'path', { d: 'M -1.6,-19.2 H 1.6', stroke: '#edbd6c', 'stroke-width': 0.6 });
  for (const relay of serviceRelays) {
    const color = relay.online ? '#8de5c6' : '#f1b668';
    svgPart(world, 'text', { x: 27.1, y: relay.pos.z + 0.5, class: 'plan-code' }).textContent = relay.sector.code;
    svgPart(world, 'rect', { x: relay.pos.x - 0.68, y: relay.pos.z - 0.68, width: 1.36, height: 1.36, fill: relay.online ? color : '#18201f', stroke: color, 'stroke-width': 0.25 });
    if (fieldKit.routeRelay === relay) svgPart(world, 'circle', { cx: relay.pos.x, cy: relay.pos.z, r: 1.35, fill: 'none', stroke: color, 'stroke-width': 0.15 });
  }
  for (const target of [fieldKit.echoTarget, state.poiTarget]) {
    if (target) svgPart(world, 'path', { d: 'M 0,-0.9 L 0.75,0 0,0.9 -0.75,0 Z', transform: `translate(${target.x} ${target.z})`, fill: '#fbce75', stroke: '#202725', 'stroke-width': 0.18 });
  }
  const player = svgPart(world, 'g', { transform: `translate(${camera.position.x} ${camera.position.z}) rotate(${-state.yaw * 180 / Math.PI})` });
  svgPart(player, 'circle', { r: 1.8, fill: 'none', stroke: '#8de5c6', 'stroke-width': 0.1 });
  svgPart(player, 'path', { d: 'M 0,-1.34 L 0.82,0.85 0,0.5 -0.82,0.85 Z', fill: '#a5ffde', stroke: '#142823', 'stroke-width': 0.16 });
  document.getElementById('survey-room').textContent = getCurrentRoomName(camera.position.x, camera.position.z);
  document.getElementById('survey-count').textContent = `${onlineRelays()} / 3`;
  document.getElementById('survey-echo').textContent = `${sectorText('pulse')}  ·  ${onlineRelays() < 3 ? sectorText('locked') : fieldKit.echoWait > 0 ? `${Math.ceil(fieldKit.echoWait)} s` : sectorText('ready')}`;
  stationList.replaceChildren();
  for (const relay of serviceRelays) {
    const row = document.createElement('button'); row.type = 'button'; row.disabled = relay.online;
    row.setAttribute('aria-pressed', String(fieldKit.routeRelay === relay));
    const code = document.createElement('b'), name = document.createElement('span'), status = document.createElement('i');
    code.textContent = relay.sector.code; name.textContent = sectorText(relay.sector.room); status.textContent = relay.online ? '✓' : fieldKit.routeRelay === relay ? '◆' : '◇';
    row.append(code, name, status); row.addEventListener('click', () => {
      fieldKit.routeRelay = fieldKit.routeRelay === relay ? null : relay; drawSurvey(); stationList.children[serviceRelays.indexOf(relay)].focus();
    }); stationList.appendChild(row);
  }
}

function setSurveyOpen(open) {
  if (open) {
    if (state.mode !== 'playing' || !state.alive || state.paused) return;
    clearFieldInput(); state.mode = 'survey'; releaseLock(); drawSurvey(); surveyDialog.showModal(); document.body.classList.add('surveying');
  } else if (state.mode === 'survey') {
    surveyDialog.close(); document.body.classList.remove('surveying'); state.mode = 'playing'; clearFieldInput(); updateHUD(); requestLock();
  }
}

function localizeFieldUI() {
  document.documentElement.lang = settings.lang === 'zh' ? 'zh-CN' : settings.lang;
  document.querySelectorAll('[data-sector-text]').forEach(element => { element.textContent = sectorText(element.dataset.sectorText); });
  fieldIcon(document.getElementById('map-btn'), 'map', `${sectorText('atlas')} [M]`);
  fieldIcon(document.getElementById('map-close'), 'x', sectorText('close'));
  fieldIcon(document.getElementById('pause-btn'), 'pause', t('pauseBtn'));
  fieldIcon(dom.muteBtn, audio.muted ? 'volume-x' : 'volume-2', t(audio.muted ? 'soundOff' : 'soundOn'));
  const words = fieldLex(); document.getElementById('control-title').textContent = words.controls;
  for (const [id, glyph, label] of [['touch-aim', 'focus', words.aim], ['touch-use', 'hand', words.use], ['touch-dodge', 'chevrons-right', sectorText('dash')], ['touch-fire', 'crosshair', words.fire]]) fieldIcon(document.getElementById(id), glyph, label);
  document.querySelectorAll('[data-tool-icon]').forEach(element => fieldIcon(element, element.dataset.toolIcon, ''));
  fieldIcon(dom.slotWeaponIcon, 'rotate-cw', words.reload);
  for (const [id, label] of [['slot-weapon', words.reload], ['slot-torch', words.torch], ['slot-flare', words.flare], ['slot-echo', sectorText('scan')]]) {
    const button = document.getElementById(id); button.title = label; button.setAttribute('aria-label', label);
  }
  document.querySelectorAll('#intro-screen .btn-row button').forEach(button => {
    if (!button.querySelector('svg')) svgPart(svgPart(button, 'svg', { class: 'field-icon', 'aria-hidden': 'true', viewBox: '0 0 24 24' }), 'use', { href: './assets/controls.svg#arrow-right' });
  });
}

function setupSurvey() {
  document.getElementById('map-btn').addEventListener('click', () => setSurveyOpen(true));
  document.getElementById('map-close').addEventListener('click', () => setSurveyOpen(false));
  surveyDialog.addEventListener('cancel', event => { event.preventDefault(); setSurveyOpen(false); });
  window.addEventListener('blur', clearFieldInput);
}