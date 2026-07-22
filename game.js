import {
  STORAGE_KEY,
  SUSPECTS,
  ASK_TOPICS,
  DEDUCTIONS,
  createInitialState,
  normalizeState,
  getItem,
  hasEvidence,
  hasAnyItem,
  addEvidence,
  markInspected,
  lockForensicPriority,
  recordSearchPriority,
  recordFirstInterview,
  recordConfrontationTone,
  askQuestion,
  presentEvidence,
  tryConnection,
  act1Ready,
  act2Ready,
  act3Ready,
  getObjective,
  advanceAct,
  accusationCoverage,
  evaluateAccusation,
  endingScenePalette,
  caseItemIds,
  completionStats
} from './core.js';

const THREE_SOURCES = ['./vendor/three.module.min.js'];
const QA_MODE = Boolean(globalThis.__GLASS_HOUR_QA__ || new URLSearchParams(location.search).has('qa'));

const $ = (selector) => document.querySelector(selector);
const dom = {
  canvas: $('#game-canvas'),
  loading: $('#loading-screen'),
  loadingCopy: $('#loading-copy'),
  fatal: $('#fatal-screen'),
  fatalCopy: $('#fatal-copy'),
  fatalReload: $('#fatal-reload'),
  title: $('#title-screen'),
  newCase: $('#new-case-btn'),
  continueCase: $('#continue-btn'),
  titleSettings: $('#title-settings-btn'),
  hud: $('#hud'),
  actLabel: $('#act-label'),
  sceneTitle: $('#scene-title'),
  objective: $('#objective-copy'),
  notebook: $('#notebook-btn'),
  controls: $('#controls-btn'),
  settings: $('#settings-btn'),
  reticle: $('#reticle'),
  prompt: $('#interaction-prompt'),
  focusHint: $('#focus-hint'),
  telemetry: $('#telemetry'),
  qualityLabel: $('#quality-label'),
  fpsLabel: $('#fps-label'),
  toast: $('#toast'),
  modalBackdrop: $('#modal-backdrop'),
  modal: $('#modal'),
  modalKicker: $('#modal-kicker'),
  modalTitle: $('#modal-title'),
  modalBody: $('#modal-body'),
  modalClose: $('#modal-close'),
  srStatus: $('#screen-reader-status')
};

let THREE;
let state = loadState();
let scene;
let camera;
let renderer;
let world;
let raycaster;
let clock;
let activeHotspot = null;
let interactableMeshes = [];
let hotspots = [];
let colliders = [];
let sceneBounds = { minX: -7, maxX: 7, minZ: -5, maxZ: 5 };
let shadowLights = [];
let animatedSystems = [];
let suspectModels = new Map();
let markerPulse = 0;
let yaw = 0;
let pitch = 0;
let modalOpen = false;
let modalClosable = true;
let lastFocusedElement = null;
let modalOnClose = null;
let toastTimer = null;
let selectedConnectionIds = [];
let activeNotebookTab = 'evidence';
let activeDialogue = null;
let accusationDraft = { suspectId: null, selectedIds: [] };
let effectiveQuality = 'balanced';
let lastFrame = performance.now();
let fpsWindow = [];
let fpsDisplayTimer = 0;
let autosaveTimer = 0;
let bootTime = performance.now();
let autoQualityAssessed = false;
let autoQualityStableSeconds = 0;
let autoQualityRecoverySeconds = 0;
let titleCameraPhase = 0;
let worldElapsed = 0;
let focusedSuspectId = null;
let cameraDirector = null;
let endingDirector = null;
let interrogationFillLight = null;
let performanceScratch = null;
let hotspotScaleScratch = null;
const keys = new Set();
const movement = { x: 0, y: 0, z: 0 };

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeState(JSON.parse(raw)) : createInitialState();
  } catch {
    return createInitialState();
  }
}

function saveState() {
  if (!state) return;
  try {
    if (camera && state.started && !state.ending && !cameraDirector) {
      state.positions[state.act] = {
        x: Number(camera.position.x.toFixed(3)),
        y: Number(camera.position.y.toFixed(3)),
        z: Number(camera.position.z.toFixed(3)),
        yaw: Number(yaw.toFixed(4)),
        pitch: Number(pitch.toFixed(4))
      };
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The game remains playable if storage is unavailable.
  }
}

function clearSave() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

async function loadThree() {
  let lastError;
  for (const source of THREE_SOURCES) {
    try {
      dom.loadingCopy.textContent = 'Loading the WebGL renderer…';
      return await import(source);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('Unable to load Three.js');
}

async function bootstrap() {
  try {
    THREE = await loadThree();
    initRenderer();
    bindGlobalEvents();
    applyAccessibilitySettings();
    buildAct(state.act || 1, { preview: !state.started });
    await nextPaint();
    dom.loading.classList.add('hidden');
    dom.title.classList.remove('hidden');
    updateContinueButton();
    updateHUD();
    renderer.setAnimationLoop(animate);
  } catch (error) {
    console.error(error);
    dom.loading.classList.add('hidden');
    dom.fatal.classList.remove('hidden');
    dom.fatalCopy.textContent =
      'The renderer could not be initialized. Use the self-contained index.html release, or serve the complete source folder from a local web server and reload.';
  }
}

function nextPaint() {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

function initRenderer() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x071116);
  scene.fog = new THREE.FogExp2(0x071116, 0.045);

  camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.06, 80);
  camera.rotation.order = 'YXZ';

  renderer = new THREE.WebGLRenderer({
    canvas: dom.canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  });
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;

  raycaster = new THREE.Raycaster();
  raycaster.far = 4.4;
  clock = new THREE.Clock();
  const cameraLookObject = new THREE.Object3D();
  cameraLookObject.isCamera = true;
  performanceScratch = {
    v1: new THREE.Vector3(),
    v2: new THREE.Vector3(),
    v3: new THREE.Vector3(),
    q1: new THREE.Quaternion(),
    lookObject: cameraLookObject
  };
  hotspotScaleScratch = new THREE.Vector3(1, 1, 1);
  world = new THREE.Group();
  world.name = 'World';
  scene.add(world);

  applyQuality(state.settings.quality, { persist: false });
}

function bindGlobalEvents() {
  dom.fatalReload.addEventListener('click', () => location.reload());
  dom.newCase.addEventListener('click', handleNewCase);
  dom.continueCase.addEventListener('click', continueSavedCase);
  dom.titleSettings.addEventListener('click', openSettings);
  dom.notebook.addEventListener('click', () => openNotebook('evidence'));
  dom.controls.addEventListener('click', openControls);
  dom.settings.addEventListener('click', openSettings);
  dom.modalClose.addEventListener('click', closeModal);
  dom.modalBackdrop.addEventListener('mousedown', (event) => {
    if (event.target === dom.modalBackdrop && modalClosable) closeModal();
  });
  dom.focusHint.addEventListener('click', requestMouseLook);
  dom.canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0 || !state.started || modalOpen || !dom.title.classList.contains('hidden')) return;
    if (document.pointerLockElement === dom.canvas) interactWithFocus();
    else requestMouseLook();
  });
  window.addEventListener('resize', onResize);
  document.addEventListener('pointerlockchange', onPointerLockChange);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveState();
  });
  window.addEventListener('beforeunload', saveState);
}

function onResize() {
  if (!camera || !renderer) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}

function onPointerLockChange() {
  const locked = document.pointerLockElement === dom.canvas;
  dom.reticle.classList.toggle('hidden', !locked || !state.started || modalOpen);
  const shouldHint = state.started && !locked && !modalOpen && dom.title.classList.contains('hidden') && !state.ending;
  dom.focusHint.classList.toggle('hidden', !shouldHint);
}

function requestMouseLook() {
  if (!state.started || modalOpen || state.ending) return;
  dom.canvas.focus({ preventScroll: true });
  // In-memory Playwright documents are not valid Pointer Lock roots. QA mode
  // deliberately exercises movement and interactions without requesting it.
  if (QA_MODE) return;
  try {
    const request = dom.canvas.requestPointerLock?.();
    request?.catch?.(() => onPointerLockChange());
  } catch {
    onPointerLockChange();
  }
}

function releaseMouseLook() {
  if (document.pointerLockElement === dom.canvas) document.exitPointerLock?.();
}

function onMouseMove(event) {
  if (document.pointerLockElement !== dom.canvas || modalOpen) return;
  const sensitivity = Number(state.settings.sensitivity || 0.0022);
  yaw -= event.movementX * sensitivity;
  pitch -= event.movementY * sensitivity;
  pitch = THREE.MathUtils.clamp(pitch, -1.32, 1.32);
  camera.rotation.set(pitch, yaw, 0);
}

function onKeyDown(event) {
  if (event.code === 'KeyF' && !event.repeat) {
    event.preventDefault();
    toggleFullscreen();
    return;
  }
  if (modalOpen) {
    if (event.code === 'Escape' && modalClosable) {
      event.preventDefault();
      closeModal();
    }
    if (event.code === 'Tab') trapModalFocus(event);
    return;
  }

  if (!state.started || !dom.title.classList.contains('hidden')) return;
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight'].includes(event.code)) {
    keys.add(event.code);
    event.preventDefault();
  }
  if (event.code === 'KeyE') {
    event.preventDefault();
    interactWithFocus();
  }
  if (event.code === 'KeyN') {
    event.preventDefault();
    openNotebook('evidence');
  }
  if (event.code === 'KeyC') {
    event.preventDefault();
    openControls();
  }
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen?.();
    else await document.documentElement.requestFullscreen?.();
    onResize();
  } catch {
    showToast('<strong>Fullscreen unavailable.</strong> Your browser or document policy blocked the request.', 3200);
  }
}

function trapModalFocus(event) {
  const focusable = [...dom.modal.querySelectorAll(
    'button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
  )].filter((element) => element.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function updateContinueButton() {
  const hasSave = Boolean(state.started);
  dom.continueCase.classList.toggle('hidden', !hasSave);
  dom.continueCase.textContent = state.ending ? 'Review closed case' : 'Continue saved case';
}

function handleNewCase() {
  if (state.started) {
    openConfirmNewCase();
    return;
  }
  beginNewCase();
}

function openConfirmNewCase() {
  openModal({
    kicker: 'NEW CASE',
    title: 'Erase the current investigation?',
    className: 'compact',
    html: `
      <p class="lead">Beginning again replaces the local autosave, including the current case variant and collected evidence.</p>
      <div class="modal-actions">
        <button id="cancel-new-case" class="btn secondary" type="button">Keep current case</button>
        <button id="confirm-new-case" class="btn danger" type="button">Erase and restart</button>
      </div>
    `
  });
  $('#cancel-new-case').addEventListener('click', closeModal);
  $('#confirm-new-case').addEventListener('click', () => {
    closeModal({ restoreFocus: false });
    beginNewCase();
  });
}

function beginNewCase() {
  clearSave();
  state = createInitialState();
  accusationDraft = { suspectId: null, selectedIds: [] };
  state.started = true;
  state.flags.introSeen = true;
  saveState();
  dom.title.classList.add('hidden');
  dom.hud.classList.remove('hidden');
  dom.telemetry.classList.remove('hidden');
  buildAct(1);
  updateHUD();
  showIntroBriefing();
}

function continueSavedCase() {
  dom.title.classList.add('hidden');
  dom.hud.classList.remove('hidden');
  dom.telemetry.classList.remove('hidden');
  buildAct(state.act || 1);
  updateHUD();
  if (state.ending) {
    showEnding(state.ending);
  } else {
    showToast(`<strong>Case restored.</strong> ${getObjective(state)}`);
    requestAnimationFrame(requestMouseLook);
  }
}

function showTitle() {
  releaseMouseLook();
  dom.title.classList.remove('hidden');
  dom.hud.classList.add('hidden');
  dom.telemetry.classList.add('hidden');
  dom.reticle.classList.add('hidden');
  dom.focusHint.classList.add('hidden');
  updateContinueButton();
}

function showIntroBriefing() {
  openModal({
    kicker: 'ACT I · ARRIVAL',
    title: 'The body under the Meridian',
    className: 'compact',
    closable: false,
    html: `
      <p class="lead">Vale House, 9:18 p.m. A ninety-second blackout interrupted a private anniversary dinner. Industrialist Elias Vale is dead beneath the glasshouse clock.</p>
      <p>The room has already begun telling several stories. Preserve the physical sequence before the suspects decide which story they share.</p>
      <div class="rule"></div>
      <div class="controls-grid" aria-label="Essential controls">
        <div class="control-row"><span>Move</span><span><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd></span></div>
        <div class="control-row"><span>Look</span><span>Mouse</span></div>
        <div class="control-row"><span>Inspect</span><span><kbd>E</kbd> or click</span></div>
        <div class="control-row"><span>Case file</span><span><kbd>N</kbd></span></div>
      </div>
      <div class="modal-actions"><button id="enter-scene" class="btn primary" type="button">Enter the glasshouse</button></div>
    `
  });
  $('#enter-scene').addEventListener('click', () => {
    closeModal({ restoreFocus: false });
    requestMouseLook();
  });
}

function openModal({ kicker = 'CASE FILE', title, html = '', className = '', closable = true, onClose = null }) {
  releaseMouseLook();
  lastFocusedElement = document.activeElement;
  modalOpen = true;
  modalClosable = closable;
  modalOnClose = onClose;
  dom.modalKicker.textContent = kicker;
  dom.modalTitle.textContent = title;
  dom.modalBody.innerHTML = html;
  dom.modal.className = `modal ${className}`.trim();
  ['interrogation-backdrop', 'accusation-backdrop', 'ending-backdrop'].forEach((name) => dom.modalBackdrop.classList.remove(name));
  if (className.includes('interrogation')) dom.modalBackdrop.classList.add('interrogation-backdrop');
  if (className.includes('accusation-cinematic')) dom.modalBackdrop.classList.add('accusation-backdrop');
  if (className.includes('ending-cinematic')) dom.modalBackdrop.classList.add('ending-backdrop');
  dom.modalClose.classList.toggle('hidden', !closable);
  dom.modalBackdrop.classList.remove('hidden');
  dom.modalBackdrop.setAttribute('aria-hidden', 'false');
  dom.reticle.classList.add('hidden');
  dom.focusHint.classList.add('hidden');
  requestAnimationFrame(() => {
    const first = dom.modal.querySelector('button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]');
    (first || dom.modalClose).focus({ preventScroll: true });
  });
}

function closeModal({ restoreFocus = true } = {}) {
  if (!modalOpen) return;
  if (!modalClosable && restoreFocus) return;
  const callback = modalOnClose;
  modalOpen = false;
  modalOnClose = null;
  dom.modalBackdrop.classList.add('hidden');
  dom.modalBackdrop.classList.remove('interrogation-backdrop', 'accusation-backdrop', 'ending-backdrop');
  dom.modalBackdrop.setAttribute('aria-hidden', 'true');
  dom.modalBody.innerHTML = '';
  dom.modal.className = 'modal';
  if (callback) callback();
  if (restoreFocus && lastFocusedElement?.focus) lastFocusedElement.focus({ preventScroll: true });
  onPointerLockChange();
}


function startCinematicCamera(mode, focusId = null) {
  const previous = cameraDirector;
  cameraDirector = {
    mode,
    focusId,
    returnPosition: previous?.returnPosition || camera.position.clone(),
    returnQuaternion: previous?.returnQuaternion || camera.quaternion.clone(),
    returnYaw: previous?.returnYaw ?? yaw,
    returnPitch: previous?.returnPitch ?? pitch
  };
}

function stopCinematicCamera({ restore = true } = {}) {
  if (!cameraDirector) return;
  if (restore) {
    camera.position.copy(cameraDirector.returnPosition);
    camera.quaternion.copy(cameraDirector.returnQuaternion);
    yaw = cameraDirector.returnYaw;
    pitch = cameraDirector.returnPitch;
    camera.rotation.set(pitch, yaw, 0);
  }
  cameraDirector = null;
}

function updateCinematicCamera(delta) {
  if (!cameraDirector || !performanceScratch) return;
  const targetPosition = performanceScratch.v2;
  const lookTarget = performanceScratch.v3;
  if (cameraDirector.mode === 'dialogue') {
    const rig = suspectModels.get(cameraDirector.focusId);
    if (!rig) return;
    const localShot = performanceScratch.v1.set(
      rig.profile.shotSide * 1.18,
      rig.seated ? 2.16 : 2.34,
      rig.seated ? 2.08 : 2.28
    );
    targetPosition.copy(localShot);
    rig.root.localToWorld(targetPosition);
    rig.head.getWorldPosition(lookTarget);
    const shotDx = lookTarget.x - targetPosition.x;
    const shotDz = lookTarget.z - targetPosition.z;
    const shotLength = Math.hypot(shotDx, shotDz) || 1;
    // Aim to the subject's screen-right so the articulated performance remains
    // visible in the open third of the viewport beside the transcript panel.
    lookTarget.x -= (shotDz / shotLength) * 1.02;
    lookTarget.z -= (-shotDx / shotLength) * 1.02;
    lookTarget.y += 0.04;
  } else if (cameraDirector.mode === 'accusation') {
    const rig = suspectModels.get(accusationDraft.suspectId);
    if (rig) {
      targetPosition.set(rig.profile.shotSide * 1.55, 2.32, 3.28);
      rig.root.localToWorld(targetPosition);
      rig.head.getWorldPosition(lookTarget);
      const shotDx = lookTarget.x - targetPosition.x;
      const shotDz = lookTarget.z - targetPosition.z;
      const shotLength = Math.hypot(shotDx, shotDz) || 1;
      lookTarget.x -= (shotDz / shotLength) * 2.05;
      lookTarget.z -= (-shotDx / shotLength) * 2.05;
      lookTarget.y -= 0.03;
    } else {
      targetPosition.set(0, 2.16, 3.72);
      lookTarget.set(0.7, 1.58, -3.65);
    }
  } else {
    return;
  }
  performanceScratch.lookObject.position.copy(targetPosition);
  performanceScratch.lookObject.lookAt(lookTarget);
  performanceScratch.q1.copy(performanceScratch.lookObject.quaternion);
  const alpha = 1 - Math.exp(-delta * (cameraDirector.mode === 'dialogue' ? 4.8 : 3.8));
  camera.position.lerp(targetPosition, alpha);
  camera.quaternion.slerp(performanceScratch.q1, alpha);
}

function announce(text) {
  dom.srStatus.textContent = '';
  requestAnimationFrame(() => {
    dom.srStatus.textContent = text;
  });
}

function showToast(html, duration = 3600) {
  clearTimeout(toastTimer);
  dom.toast.innerHTML = html;
  dom.toast.classList.remove('hidden');
  announce(dom.toast.textContent);
  toastTimer = setTimeout(() => dom.toast.classList.add('hidden'), duration);
}

function updateHUD() {
  const metadata = {
    1: ['ACT I · ARRIVAL', 'The Glasshouse'],
    2: ['ACT II · INVESTIGATION', 'Archive & Clock Workshop'],
    3: ['ACT III · CONFRONTATION', 'The Drawing Room'],
    4: ['ACT IV · ACCUSATION', 'Meridian Hall']
  }[state.act] || ['CASE FILE', 'Vale House'];
  dom.actLabel.textContent = metadata[0];
  dom.sceneTitle.textContent = metadata[1];
  dom.objective.textContent = getObjective(state);
}

function applyAccessibilitySettings() {
  document.body.classList.toggle('reduce-motion', Boolean(state.settings.reduceMotion));
  document.body.classList.toggle('large-text', Boolean(state.settings.largeText));
}

function applyQuality(mode, { persist = true } = {}) {
  const requested = mode || 'auto';
  let resolved = requested;
  if (requested === 'auto') {
    const lowHardware =
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
      (navigator.deviceMemory && navigator.deviceMemory <= 4);
    resolved = state.flags.performanceFallback || lowHardware ? 'low' : 'balanced';
  }
  effectiveQuality = resolved;
  const dpr = window.devicePixelRatio || 1;
  const settings = {
    low: { pixelRatio: 1, shadows: false, shadowSize: 256, antialiasLabel: 'LOW' },
    balanced: { pixelRatio: Math.min(dpr, 1.35), shadows: true, shadowSize: 512, antialiasLabel: 'BALANCED' },
    high: { pixelRatio: Math.min(dpr, 1.8), shadows: true, shadowSize: 1024, antialiasLabel: 'HIGH' }
  }[resolved];

  if (renderer) {
    renderer.setPixelRatio(settings.pixelRatio);
    renderer.shadowMap.enabled = settings.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    shadowLights.forEach((light) => {
      light.castShadow = settings.shadows;
      if (light.shadow?.mapSize) {
        const sizeChanged = light.shadow.mapSize.x !== settings.shadowSize || light.shadow.mapSize.y !== settings.shadowSize;
        if (sizeChanged && light.shadow.map) {
          light.shadow.map.dispose();
          light.shadow.map = null;
        }
        light.shadow.mapSize.set(settings.shadowSize, settings.shadowSize);
        light.shadow.needsUpdate = true;
      }
    });
  }
  dom.qualityLabel.textContent = requested === 'auto' ? `AUTO · ${settings.antialiasLabel}` : settings.antialiasLabel;
  if (persist) {
    state.settings.quality = requested;
    saveState();
  }
}

function mat(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: options.roughness ?? 0.72,
    metalness: options.metalness ?? 0.05,
    transparent: Boolean(options.transparent),
    opacity: options.opacity ?? 1,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    side: options.side ?? THREE.FrontSide,
    depthWrite: options.depthWrite ?? true
  });
}

const materials = {};
function getMaterials() {
  if (materials.floor) return materials;
  materials.floor = mat(0x10191a, { roughness: 0.92 });
  materials.wall = mat(0x172225, { roughness: 0.88 });
  materials.wallDark = mat(0x0c1517, { roughness: 0.9 });
  materials.wood = mat(0x3a2c23, { roughness: 0.78 });
  materials.woodDark = mat(0x211a17, { roughness: 0.88 });
  materials.brass = mat(0xc9a45e, { roughness: 0.34, metalness: 0.72 });
  materials.brassDark = mat(0x675027, { roughness: 0.48, metalness: 0.58 });
  materials.steel = mat(0x66757a, { roughness: 0.42, metalness: 0.72 });
  materials.paper = mat(0xd8d0b7, { roughness: 0.9 });
  materials.ink = mat(0x090d0e, { roughness: 0.95 });
  materials.glass = mat(0x6da4aa, {
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  materials.plant = mat(0x263b31, { roughness: 0.9 });
  materials.plantDark = mat(0x17271f, { roughness: 0.95 });
  materials.fabric = mat(0x26353a, { roughness: 0.95 });
  materials.fabricWarm = mat(0x4b3930, { roughness: 0.95 });
  materials.skin = mat(0x8e796b, { roughness: 0.9 });
  materials.cyanGlow = mat(0x75c6d0, {
    roughness: 0.35,
    emissive: 0x4da6b4,
    emissiveIntensity: 1.4
  });
  return materials;
}

function addMesh(geometry, material, position, rotation = {}, parent = world, options = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position.x || 0, position.y || 0, position.z || 0);
  mesh.rotation.set(rotation.x || 0, rotation.y || 0, rotation.z || 0);
  mesh.castShadow = options.castShadow ?? true;
  mesh.receiveShadow = options.receiveShadow ?? true;
  parent.add(mesh);
  return mesh;
}

function box(w, h, d, x, y, z, material, rotation = {}, parent = world, options = {}) {
  return addMesh(new THREE.BoxGeometry(w, h, d), material, { x, y, z }, rotation, parent, options);
}

function cylinder(rTop, rBottom, h, segments, x, y, z, material, rotation = {}, parent = world, options = {}) {
  return addMesh(
    new THREE.CylinderGeometry(rTop, rBottom, h, segments),
    material,
    { x, y, z },
    rotation,
    parent,
    options
  );
}

function sphere(radius, x, y, z, material, parent = world, options = {}) {
  return addMesh(new THREE.SphereGeometry(radius, 20, 14), material, { x, y, z }, {}, parent, options);
}

function plane(w, h, x, y, z, material, rotation = {}, parent = world, options = {}) {
  return addMesh(new THREE.PlaneGeometry(w, h), material, { x, y, z }, rotation, parent, options);
}

function registerCollider(x, z, width, depth) {
  colliders.push({
    minX: x - width / 2,
    maxX: x + width / 2,
    minZ: z - depth / 2,
    maxZ: z + depth / 2
  });
}

function addFloor(width, depth, material = getMaterials().floor) {
  const floor = plane(width, depth, 0, 0, 0, material, { x: -Math.PI / 2 }, world, {
    castShadow: false,
    receiveShadow: true
  });
  const grid = new THREE.GridHelper(Math.max(width, depth), Math.round(Math.max(width, depth)), 0x665338, 0x1c3438);
  grid.position.y = 0.006;
  grid.material.transparent = true;
  grid.material.opacity = 0.22;
  world.add(grid);
  return floor;
}

function addWallRoom(width, depth, height, { backMaterial, sideMaterial, openFront = true } = {}) {
  const m = getMaterials();
  const wallMat = backMaterial || m.wall;
  const sideMat = sideMaterial || m.wallDark;
  box(width, height, 0.22, 0, height / 2, -depth / 2, wallMat, {}, world, { castShadow: false });
  box(0.22, height, depth, -width / 2, height / 2, 0, sideMat, {}, world, { castShadow: false });
  box(0.22, height, depth, width / 2, height / 2, 0, sideMat, {}, world, { castShadow: false });
  if (!openFront) box(width, height, 0.22, 0, height / 2, depth / 2, sideMat, {}, world, { castShadow: false });
  box(width + 0.1, 0.18, depth + 0.1, 0, height, 0, m.wallDark, {}, world, {
    castShadow: false,
    receiveShadow: false
  });
}

function addBaseTrim(width, depth, height = 0.16) {
  const m = getMaterials();
  box(width, height, 0.13, 0, height / 2, -depth / 2 + 0.12, m.brassDark, {}, world, { castShadow: false });
  box(0.13, height, depth, -width / 2 + 0.12, height / 2, 0, m.brassDark, {}, world, { castShadow: false });
  box(0.13, height, depth, width / 2 - 0.12, height / 2, 0, m.brassDark, {}, world, { castShadow: false });
}

function addAmbientRig({
  hemiSky = 0x5d7f86,
  hemiGround = 0x0a0b09,
  hemiIntensity = 0.55,
  fillColor = 0x203136,
  fillIntensity = 0.52
} = {}) {
  const hemi = new THREE.HemisphereLight(hemiSky, hemiGround, hemiIntensity * 1.35);
  scene.add(hemi);
  const fill = new THREE.AmbientLight(fillColor, fillIntensity);
  scene.add(fill);
}

function addShadowSpot(color, intensity, position, targetPosition, angle = Math.PI / 5, distance = 24) {
  const light = new THREE.SpotLight(color, intensity * 18, distance, angle, 0.5, 1.25);
  light.position.set(position.x, position.y, position.z);
  light.target.position.set(targetPosition.x, targetPosition.y, targetPosition.z);
  light.userData.baseIntensity = light.intensity;
  light.castShadow = renderer.shadowMap.enabled;
  light.shadow.bias = -0.0008;
  light.shadow.normalBias = 0.02;
  light.shadow.camera.near = 0.2;
  light.shadow.camera.far = distance;
  const size = effectiveQuality === 'high' ? 1024 : effectiveQuality === 'balanced' ? 512 : 256;
  light.shadow.mapSize.set(size, size);
  scene.add(light, light.target);
  shadowLights.push(light);
  return light;
}

function addPoint(color, intensity, distance, x, y, z) {
  const light = new THREE.PointLight(color, intensity * 16, distance, 2);
  light.position.set(x, y, z);
  light.castShadow = false;
  light.userData.baseIntensity = light.intensity;
  scene.add(light);
  return light;
}

function makeTextSprite(text, { width = 2.8, height = 0.56, fontSize = 44, border = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(5, 15, 18, 0.88)';
  ctx.fillRect(8, 8, canvas.width - 16, canvas.height - 16);
  if (border) {
    ctx.strokeStyle = 'rgba(215, 179, 106, 0.88)';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  }
  ctx.font = `700 ${fontSize}px Trebuchet MS, Arial, sans-serif`;
  ctx.fillStyle = '#f1ead8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.toUpperCase(), canvas.width / 2, canvas.height / 2 + 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: true }));
  sprite.scale.set(width, height, 1);
  return sprite;
}

function addLabel(text, x, y, z, options = {}) {
  const sprite = makeTextSprite(text, options);
  sprite.position.set(x, y, z);
  world.add(sprite);
  return sprite;
}

function addHotspot({ id, label, x, y, z, action, range = 3.4, persistent = false }) {
  if (!persistent && hasEvidence(state, id)) return null;
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.name = `Hotspot:${id}`;

  const ringMaterial = new THREE.MeshBasicMaterial({
    color: 0x83d5df,
    transparent: true,
    opacity: 0.76,
    depthWrite: false
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 8, 24), ringMaterial);
  const center = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.055, 0),
    new THREE.MeshBasicMaterial({ color: 0xf0d28e, transparent: true, opacity: 0.96, depthWrite: false })
  );
  const hitArea = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 10, 8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitArea.castShadow = false;
  hitArea.receiveShadow = false;
  group.add(ring, center, hitArea);
  world.add(group);

  const hotspot = { id, label, group, ring, center, hitArea, action, range, active: true, baseY: y };
  ring.userData.hotspot = hotspot;
  center.userData.hotspot = hotspot;
  hitArea.userData.hotspot = hotspot;
  interactableMeshes.push(ring, center, hitArea);
  hotspots.push(hotspot);
  return hotspot;
}

function removeHotspot(id) {
  const hotspot = hotspots.find((entry) => entry.id === id && entry.active);
  if (!hotspot) return;
  hotspot.active = false;
  world.remove(hotspot.group);
  interactableMeshes = interactableMeshes.filter((mesh) => mesh.userData.hotspot !== hotspot);
  if (activeHotspot === hotspot) activeHotspot = null;
}

function clearScene() {
  releaseMouseLook();
  const sharedMaterials = new Set(Object.values(materials));
  const disposedGeometries = new Set();
  const disposedMaterials = new Set();
  const disposedTextures = new Set();
  scene.traverse((object) => {
    if (object.geometry && !disposedGeometries.has(object.geometry)) {
      disposedGeometries.add(object.geometry);
      object.geometry.dispose?.();
    }
    const objectMaterials = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
    objectMaterials.forEach((material) => {
      if (material.map && !disposedTextures.has(material.map)) {
        disposedTextures.add(material.map);
        material.map.dispose?.();
      }
      if (!sharedMaterials.has(material) && !disposedMaterials.has(material)) {
        disposedMaterials.add(material);
        material.dispose?.();
      }
    });
  });
  scene.clear();
  world = new THREE.Group();
  world.name = 'World';
  scene.add(world);
  interactableMeshes = [];
  hotspots = [];
  colliders = [];
  shadowLights = [];
  animatedSystems = [];
  suspectModels = new Map();
  activeHotspot = null;
  focusedSuspectId = null;
  cameraDirector = null;
  endingDirector = null;
  interrogationFillLight = null;
  endingSceneGroup = null;
}

function setSpawn(defaultPosition, defaultYaw = 0, defaultPitch = 0) {
  const saved = state.positions[state.act];
  const validSaved =
    saved && [saved.x, saved.y, saved.z, saved.yaw, saved.pitch].every((value) => Number.isFinite(Number(value)));
  const source = validSaved ? saved : defaultPosition;
  camera.position.set(Number(source.x), Number(source.y ?? 1.65), Number(source.z));
  yaw = validSaved ? Number(saved.yaw) : defaultYaw;
  pitch = validSaved ? Number(saved.pitch) : defaultPitch;
  camera.rotation.set(pitch, yaw, 0);
}

function buildAct(act, { preview = false } = {}) {
  clearScene();
  getMaterials();
  if (act === 1) buildGlasshouse(preview);
  else if (act === 2) buildInvestigationRooms();
  else if (act === 3) buildDrawingRoom();
  else buildMeridianHall();
  applyQuality(state.settings.quality, { persist: false });
  updateHUD();
}

function createRain({ width, depth, height, count = 420, centerZ = -5 } = {}) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * width;
    positions[i * 3 + 1] = Math.random() * height;
    positions[i * 3 + 2] = centerZ + (Math.random() - 0.5) * depth;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0x8abcc6,
    size: 0.035,
    transparent: true,
    opacity: 0.48,
    depthWrite: false
  });
  const points = new THREE.Points(geometry, material);
  world.add(points);
  animatedSystems.push({
    type: 'rain',
    object: points,
    height,
    speed: 5.5
  });
}

function createDust({ width, depth, height, count = 140 } = {}) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * width;
    positions[i * 3 + 1] = 0.35 + Math.random() * height;
    positions[i * 3 + 2] = (Math.random() - 0.5) * depth;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xd8cda9,
    size: 0.025,
    transparent: true,
    opacity: 0.32,
    depthWrite: false
  });
  const points = new THREE.Points(geometry, material);
  world.add(points);
  animatedSystems.push({ type: 'dust', object: points, speed: 0.05 });
}

function buildMeridianClock(x, y, z, scale = 1, { broken = false, parent = world } = {}) {
  const m = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.scale.setScalar(scale);
  parent.add(group);

  cylinder(1.55, 1.55, 0.18, 48, 0, 0, 0, m.brassDark, { x: Math.PI / 2 }, group);
  cylinder(1.39, 1.39, 0.12, 48, 0, 0, 0.08, mat(0xd6cfb8, { roughness: 0.78 }), { x: Math.PI / 2 }, group);
  const rim = addMesh(new THREE.TorusGeometry(1.48, 0.07, 10, 64), m.brass, { x: 0, y: 0, z: 0.18 }, {}, group);
  rim.castShadow = true;
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const tick = box(0.05, i % 3 === 0 ? 0.3 : 0.19, 0.045, Math.sin(angle) * 1.16, Math.cos(angle) * 1.16, 0.17, m.ink, { z: -angle }, group);
    tick.castShadow = false;
  }
  box(0.08, 0.88, 0.06, -0.16, 0.35, 0.22, m.ink, { z: -0.36 }, group);
  box(0.07, 1.12, 0.06, 0.4, -0.05, 0.23, m.brassDark, { z: 1.18 }, group);
  sphere(0.09, 0, 0, 0.27, m.brass, group);

  box(2.6, 0.22, 0.35, 0, -1.78, 0, m.brassDark, {}, group);
  box(0.18, 2.25, 0.22, -0.65, -2.95, 0, m.brass, {}, group);
  cylinder(0.27, 0.34, 0.62, 20, -0.65, -4.15, 0, m.brass, {}, group);
  if (!broken) {
    box(0.18, 2.05, 0.22, 0.65, -2.85, 0, m.brass, {}, group);
    cylinder(0.27, 0.34, 0.62, 20, 0.65, -3.95, 0, m.brass, {}, group);
  } else {
    box(0.18, 1.05, 0.22, 0.65, -2.36, 0, m.brass, { z: 0.14 }, group);
    cylinder(0.27, 0.34, 0.62, 20, 1.23, -4.35, 0.45, m.brass, { z: Math.PI / 2.8 }, group);
    box(0.55, 0.12, 0.2, 0.75, -1.78, 0.2, m.brassDark, { z: -0.3 }, group);
  }
  return group;
}

function createPlant(x, z, scale = 1) {
  const m = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.scale.setScalar(scale);
  world.add(group);
  cylinder(0.33, 0.42, 0.55, 16, 0, 0.28, 0, m.woodDark, {}, group);
  cylinder(0.05, 0.07, 1.15, 10, 0, 1.0, 0, m.plantDark, {}, group);
  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2;
    const leaf = sphere(0.25, Math.sin(angle) * 0.32, 1.25 + (i % 2) * 0.22, Math.cos(angle) * 0.32, m.plant, group);
    leaf.scale.set(0.65, 1.6, 0.3);
    leaf.rotation.z = -Math.sin(angle) * 0.55;
  }
  registerCollider(x, z, 0.8 * scale, 0.8 * scale);
  return group;
}

function createChair(x, z, rotationY = 0, { fallen = false, material = null } = {}) {
  const m = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, fallen ? 0.42 : 0, z);
  group.rotation.y = rotationY;
  if (fallen) group.rotation.z = Math.PI / 2.7;
  world.add(group);
  const chairMat = material || m.wood;
  box(0.85, 0.13, 0.8, 0, 0.76, 0, chairMat, {}, group);
  box(0.85, 0.92, 0.13, 0, 1.2, -0.35, chairMat, {}, group);
  [-0.34, 0.34].forEach((sx) => {
    [-0.3, 0.3].forEach((sz) => box(0.11, 0.75, 0.11, sx, 0.38, sz, chairMat, {}, group));
  });
  if (!fallen) registerCollider(x, z, 0.95, 0.95);
  return group;
}

function createBody() {
  const m = getMaterials();
  const group = new THREE.Group();
  group.position.set(0.65, 0.13, -2.45);
  group.rotation.y = -0.22;
  world.add(group);
  const coat = box(0.9, 0.34, 1.55, 0, 0.2, 0, m.fabricWarm, { x: 0.08 }, group);
  coat.rotation.z = 0.04;
  sphere(0.28, 0.05, 0.23, -1.02, m.skin, group);
  box(0.25, 0.22, 1.1, -0.63, 0.22, -0.05, m.fabricWarm, { y: -0.55, z: 0.12 }, group);
  box(0.25, 0.22, 1.15, 0.62, 0.2, 0.08, m.fabricWarm, { y: 0.48, z: -0.08 }, group);
  box(0.34, 0.28, 1.18, -0.24, 0.2, 1.18, m.ink, { y: -0.05 }, group);
  box(0.34, 0.28, 1.18, 0.28, 0.2, 1.17, m.ink, { y: 0.08 }, group);
  registerCollider(0.65, -2.45, 1.9, 2.9);
  return group;
}

function createDrinksCart() {
  const m = getMaterials();
  const group = new THREE.Group();
  group.position.set(4.15, 0, -0.7);
  world.add(group);
  box(1.55, 0.12, 0.78, 0, 0.88, 0, m.brassDark, {}, group);
  box(1.45, 0.08, 0.72, 0, 0.28, 0, m.woodDark, {}, group);
  [-0.66, 0.66].forEach((sx) => {
    [-0.27, 0.27].forEach((sz) => cylinder(0.035, 0.035, 0.82, 8, sx, 0.48, sz, m.brass, {}, group));
  });
  [-0.63, 0.63].forEach((sx) => cylinder(0.11, 0.11, 0.08, 12, sx, 0.06, 0, m.ink, { z: Math.PI / 2 }, group));
  cylinder(0.09, 0.09, 0.38, 14, 0.18, 1.12, 0.03, m.glass, {}, group, { castShadow: false });
  cylinder(0.19, 0.23, 0.55, 16, -0.28, 1.16, 0, m.glass, {}, group, { castShadow: false });
  registerCollider(4.15, -0.7, 1.8, 1.05);
  return group;
}

function createDesk(x, z, width = 3.4, depth = 1.5, rotationY = 0) {
  const m = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotationY;
  world.add(group);
  box(width, 0.16, depth, 0, 0.92, 0, m.wood, {}, group);
  [-width / 2 + 0.2, width / 2 - 0.2].forEach((sx) => {
    [-depth / 2 + 0.18, depth / 2 - 0.18].forEach((sz) => box(0.18, 0.9, 0.18, sx, 0.45, sz, m.woodDark, {}, group));
  });
  registerCollider(x, z, rotationY === 0 ? width : depth, rotationY === 0 ? depth : width);
  return group;
}

function createBookcase(x, z, width = 2.5, height = 3.2, rotationY = 0) {
  const m = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotationY;
  world.add(group);
  box(width, height, 0.38, 0, height / 2, 0, m.woodDark, {}, group);
  for (let shelf = 0; shelf < 4; shelf += 1) {
    box(width - 0.12, 0.1, 0.48, 0, 0.48 + shelf * 0.78, 0.08, m.wood, {}, group);
    for (let i = 0; i < 9; i += 1) {
      const bookMat = i % 3 === 0 ? m.fabricWarm : i % 3 === 1 ? m.fabric : m.brassDark;
      box(0.16 + (i % 2) * 0.04, 0.48 + (i % 3) * 0.05, 0.26, -width / 2 + 0.22 + i * ((width - 0.44) / 9), 0.75 + shelf * 0.78, -0.24, bookMat, { z: (i % 4 === 0 ? 0.06 : 0) }, group);
    }
  }
  const footprintW = rotationY === 0 ? width : 0.55;
  const footprintD = rotationY === 0 ? 0.55 : width;
  registerCollider(x, z, footprintW, footprintD);
  return group;
}

function createLathe(x, z) {
  const m = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  world.add(group);
  box(3.2, 0.2, 1.1, 0, 0.85, 0, m.woodDark, {}, group);
  box(0.25, 1.1, 0.9, -1.15, 1.37, 0, m.steel, {}, group);
  cylinder(0.35, 0.35, 1.6, 20, 0, 1.35, 0, m.brassDark, { z: Math.PI / 2 }, group);
  cylinder(0.23, 0.23, 0.8, 20, 0.95, 1.35, 0, m.steel, { z: Math.PI / 2 }, group);
  box(2.9, 0.14, 0.18, 0, 1.05, 0.35, m.brass, {}, group);
  registerCollider(x, z, 3.45, 1.35);
  return group;
}

function createSwitchboard(x, z) {
  const m = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  world.add(group);
  box(2.0, 2.5, 0.5, 0, 1.4, 0, m.woodDark, {}, group);
  box(1.75, 1.9, 0.08, 0, 1.48, -0.29, m.fabricWarm, {}, group);
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      cylinder(0.055, 0.055, 0.08, 10, -0.65 + col * 0.33, 0.9 + row * 0.37, -0.38, col % 2 ? m.brass : m.cyanGlow, { x: Math.PI / 2 }, group);
    }
  }
  registerCollider(x, z, 2.25, 0.85);
  return group;
}

function createEvidenceBoard(x, z) {
  const m = getMaterials();
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  world.add(group);
  box(7.5, 3.2, 0.16, 0, 2.0, 0, m.woodDark, {}, group);
  box(7.15, 2.85, 0.07, 0, 2.0, -0.11, m.fabricWarm, {}, group);
  const paperPositions = [
    [-2.5, 2.35, 0.4],
    [-1.35, 1.45, -0.2],
    [0.1, 2.3, 0.1],
    [1.5, 1.55, -0.35],
    [2.7, 2.2, 0.2]
  ];
  paperPositions.forEach(([px, py, rz], index) => {
    box(0.85 + (index % 2) * 0.25, 0.62, 0.025, px, py, -0.22, m.paper, { z: rz }, group, { castShadow: false });
  });
  const lineMat = new THREE.LineBasicMaterial({ color: 0xb99b62, transparent: true, opacity: 0.6 });
  const points = [
    new THREE.Vector3(-2.2, 2.1, -0.25),
    new THREE.Vector3(-1.2, 1.65, -0.25),
    new THREE.Vector3(0.2, 2.2, -0.25),
    new THREE.Vector3(1.5, 1.65, -0.25),
    new THREE.Vector3(2.6, 2.15, -0.25)
  ];
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), lineMat));
  return group;
}

function buildGlasshouse(preview = false) {
  const m = getMaterials();
  scene.background = new THREE.Color(0x071318);
  scene.fog = new THREE.FogExp2(0x071318, 0.043);
  addAmbientRig({ hemiSky: 0x658d96, hemiGround: 0x090b09, hemiIntensity: 0.62 });
  addFloor(16, 12, mat(0x101a1b, { roughness: 0.88 }));
  sceneBounds = { minX: -7.45, maxX: 7.45, minZ: -5.45, maxZ: 5.45 };

  // Art-deco glasshouse shell: dark masonry base, brass ribs, rain-washed panes.
  box(16, 1.15, 0.24, 0, 0.58, -5.9, m.wallDark, {}, world, { castShadow: false });
  box(0.25, 5.4, 12, -7.9, 2.7, 0, m.wallDark, {}, world, { castShadow: false });
  box(0.25, 5.4, 12, 7.9, 2.7, 0, m.wallDark, {}, world, { castShadow: false });
  box(16.1, 0.22, 12.1, 0, 5.38, 0, m.wallDark, {}, world, { castShadow: false });
  addBaseTrim(16, 12);

  for (let i = 0; i < 5; i += 1) {
    const x = -6.4 + i * 3.2;
    plane(3.0, 4.05, x, 3.15, -5.76, m.glass, {}, world, { castShadow: false, receiveShadow: false });
    box(0.08, 4.25, 0.12, x - 1.55, 3.15, -5.64, m.brassDark, {}, world, { castShadow: false });
  }
  box(0.08, 4.25, 0.12, 7.75, 3.15, -5.64, m.brassDark, {}, world, { castShadow: false });
  for (let row = 0; row < 3; row += 1) {
    box(15.5, 0.06, 0.1, 0, 1.35 + row * 1.25, -5.64, m.brassDark, {}, world, { castShadow: false });
  }
  for (let i = 0; i < 7; i += 1) {
    const z = -5.2 + i * 1.75;
    box(0.1, 0.12, 11.5, -6.75 + i * 2.25, 5.25, 0, m.brassDark, { z: i % 2 ? 0.015 : -0.015 }, world, { castShadow: false });
    if (z < 5.2) box(16, 0.08, 0.08, 0, 5.25, z, m.brassDark, {}, world, { castShadow: false });
  }

  // Service door and rain-blackened threshold.
  box(0.18, 3.0, 2.0, -7.72, 1.5, 1.5, m.woodDark, {}, world);
  box(0.06, 0.12, 1.75, -7.57, 1.6, 1.5, m.brass, { z: Math.PI / 2 }, world);
  box(1.0, 0.04, 2.4, -7.15, 0.025, 1.5, mat(0x101416, { roughness: 0.98 }), {}, world, { castShadow: false });

  buildMeridianClock(0, 4.05, -5.52, 0.82, { broken: true });
  createBody();
  createDrinksCart();
  createChair(-1.7, -0.9, -0.8, { fallen: true });
  createChair(-3.5, 3.45, Math.PI / 2);
  box(3.25, 0.18, 0.9, -3.8, 0.72, 3.45, m.wood, {}, world);
  registerCollider(-3.8, 3.45, 3.4, 1.05);
  box(0.72, 0.018, 0.48, -3.28, 0.84, 3.18, m.paper, { y: -0.08, z: 0.11 }, world, { castShadow: false });

  createPlant(-5.6, -3.8, 1.1);
  createPlant(5.75, -3.9, 1.0);
  createPlant(-5.1, 4.25, 0.9);
  createPlant(5.5, 3.7, 1.15);
  createPlant(2.9, 3.95, 0.76);

  // Environmental storytelling without popups: an extinguished celebration table, cut flowers, and a blind lowered only over the service path.
  const table = new THREE.Group();
  table.position.set(2.2, 0, 2.5);
  world.add(table);
  cylinder(1.05, 1.05, 0.12, 28, 0, 0.86, 0, m.wood, {}, table);
  cylinder(0.14, 0.28, 0.8, 16, 0, 0.42, 0, m.brassDark, {}, table);
  cylinder(0.12, 0.09, 0.35, 12, -0.4, 1.08, 0.1, m.glass, {}, table, { castShadow: false });
  box(0.8, 0.025, 0.52, 0.3, 0.98, -0.2, m.paper, { y: 0.2, z: -0.08 }, table, { castShadow: false });
  registerCollider(2.2, 2.5, 2.25, 2.25);
  for (let i = 0; i < 5; i += 1) {
    cylinder(0.012, 0.018, 0.55, 6, 5.2 + i * 0.08, 0.32, 2.4 + i * 0.05, m.plantDark, { z: 1.2 }, world, { castShadow: false });
    sphere(0.07, 4.96 + i * 0.08, 0.38, 2.52 + i * 0.05, i % 2 ? m.paper : m.plant, world, { castShadow: false });
  }
  plane(2.2, 3.8, -7.56, 3.2, -1.4, mat(0x252c2d, { roughness: 0.95 }), { y: Math.PI / 2 }, world, { castShadow: false });

  // Dispatch radio becomes the act gate.
  const radio = new THREE.Group();
  radio.position.set(6.55, 0, 4.15);
  world.add(radio);
  box(1.05, 0.68, 0.54, 0, 1.08, 0, m.woodDark, {}, radio);
  box(0.44, 0.35, 0.04, -0.18, 1.08, -0.29, m.fabric, {}, radio);
  cylinder(0.1, 0.1, 0.08, 16, 0.31, 1.12, -0.32, m.brass, { x: Math.PI / 2 }, radio);
  box(0.04, 0.72, 0.04, 0.38, 1.72, 0, m.brassDark, { z: -0.22 }, radio);
  registerCollider(6.55, 4.15, 1.2, 0.75);

  addShadowSpot(0x8ccbd2, 4.0, { x: -2, y: 7, z: -8 }, { x: 0, y: 0, z: -1 }, Math.PI / 3.2, 28);
  addShadowSpot(0xf0b865, 3.5, { x: 4.5, y: 4.6, z: 1.4 }, { x: 1, y: 0, z: -2 }, Math.PI / 4.5, 18);
  addPoint(0xe5a85d, 1.5, 7, -5.2, 1.3, 3.2);
  addPoint(0x77b9c5, 1.0, 9, 5.8, 2.4, -4.8);
  createRain({ width: 19, depth: 2.2, height: 7, count: effectiveQuality === 'low' ? 220 : 460, centerZ: -6.6 });

  if (!preview) {
    addHotspot({ id: 'body_pattern', label: 'Examine the body position', x: 0.62, y: 0.78, z: -2.6, action: () => inspectSceneEvidence('body_pattern') });
    addHotspot({ id: 'pocket_watch', label: 'Inspect the stopped pocket watch', x: 0.02, y: 0.55, z: -1.95, action: () => inspectSceneEvidence('pocket_watch') });
    addHotspot({ id: 'cordial_glass', label: 'Inspect the cordial glass', x: 4.28, y: 1.45, z: -0.67, action: () => inspectSceneEvidence('cordial_glass') });
    addHotspot({ id: 'latch_fragment', label: 'Inspect the broken clock latch', x: 1.23, y: 0.42, z: -4.33, action: () => inspectSceneEvidence('latch_fragment') });
    addHotspot({ id: 'muddy_print', label: 'Inspect the muddy half-print', x: -6.74, y: 0.28, z: 1.45, action: () => inspectSceneEvidence('muddy_print') });
    addHotspot({ id: 'trust_scrap', label: 'Inspect the torn trust page', x: -3.25, y: 1.04, z: 3.12, action: () => inspectSceneEvidence('trust_scrap') });
    addHotspot({ id: 'chair_alignment', label: 'Study the toppled chair', x: -1.75, y: 0.95, z: -0.95, action: () => inspectSceneEvidence('chair_alignment') });
    addHotspot({ id: 'dispatch_radio', label: 'Use the forensic dispatch radio', x: 6.55, y: 1.48, z: 4.0, action: openForensicPriority, persistent: true, range: 3.2 });
  }

  setSpawn({ x: 0, y: 1.65, z: 4.65 }, 0, -0.04);
}

function buildInvestigationRooms() {
  const m = getMaterials();
  scene.background = new THREE.Color(0x091216);
  scene.fog = new THREE.FogExp2(0x091216, 0.035);
  addAmbientRig({ hemiSky: 0x627b80, hemiGround: 0x0b0908, hemiIntensity: 0.68, fillIntensity: 0.76 });
  scene.add(new THREE.AmbientLight(0x4c6268, 0.42));
  addFloor(20, 13, mat(0x151514, { roughness: 0.92 }));
  addWallRoom(20, 13, 4.8, { backMaterial: m.wall, sideMaterial: m.wallDark });
  addBaseTrim(20, 13);
  sceneBounds = { minX: -9.45, maxX: 9.45, minZ: -5.95, maxZ: 5.9 };

  // Central art-deco divider makes the archive and workshop read as distinct search priorities.
  box(0.34, 4.8, 4.15, 0, 2.4, -4.35, m.wallDark, {}, world, { castShadow: false });
  box(0.34, 4.8, 3.2, 0, 2.4, 4.8, m.wallDark, {}, world, { castShadow: false });
  box(0.34, 1.2, 2.65, 0, 4.2, 0, m.wallDark, {}, world, { castShadow: false });
  registerCollider(0, -4.35, 0.58, 4.15);
  registerCollider(0, 4.8, 0.58, 3.2);
  box(0.5, 4.35, 0.5, 0, 2.18, -1.55, m.brassDark, {}, world);
  box(0.5, 4.35, 0.5, 0, 2.18, 1.55, m.brassDark, {}, world);
  addLabel('ARCHIVE', -5.2, 4.18, -6.1, { width: 2.6, height: 0.5, fontSize: 38 });
  addLabel('WORKSHOP', 5.2, 4.18, -6.1, { width: 2.8, height: 0.5, fontSize: 38 });

  // Archive: desk, switchboard, records, safe, plaster repair.
  createDesk(-5.35, 1.85, 3.5, 1.45, 0.05);
  createBookcase(-7.8, -4.85, 3.0, 3.45, 0);
  createBookcase(-4.55, -5.15, 2.7, 3.45, 0);
  createBookcase(-9.55, -1.1, 2.5, 3.3, Math.PI / 2);
  createSwitchboard(-7.6, 4.85);
  box(1.5, 2.0, 0.62, -2.15, 1.15, -5.42, m.steel, {}, world);
  box(0.8, 0.85, 0.05, -2.15, 1.35, -5.78, m.brassDark, {}, world);
  cylinder(0.12, 0.12, 0.08, 18, -2.15, 1.35, -5.84, m.brass, { x: Math.PI / 2 }, world);
  registerCollider(-2.15, -5.42, 1.7, 0.85);
  box(2.6, 0.08, 1.2, -3.3, 0.05, -1.8, mat(0xbcb49d, { roughness: 0.95 }), { z: 0.04 }, world, { castShadow: false });
  for (let i = 0; i < 6; i += 1) {
    box(0.18, 0.03, 0.52, -4.0 + i * 0.28, 0.09, -1.8 + Math.sin(i) * 0.15, m.paper, { y: i * 0.18, z: -0.04 }, world, { castShadow: false });
  }

  // Workshop: lathe, running clocks, service bench, medical evidence cabinet.
  createLathe(5.3, 1.65);
  createDesk(6.2, -3.7, 3.7, 1.4, -0.05);
  box(7.0, 2.4, 0.42, 5.1, 2.65, -5.45, m.woodDark, {}, world);
  registerCollider(5.1, -5.45, 7.2, 0.75);
  for (let i = 0; i < 7; i += 1) {
    const px = 2.25 + i * 0.95;
    cylinder(0.32 + (i % 2) * 0.08, 0.32 + (i % 2) * 0.08, 0.08, 28, px, 2.7 + (i % 3) * 0.58, -5.78, i % 2 ? m.brass : m.steel, { x: Math.PI / 2 }, world);
  }
  box(1.45, 2.2, 0.58, 9.35, 1.25, -1.8, m.wallDark, {}, world);
  box(1.16, 1.62, 0.05, 9.04, 1.45, -1.8, m.glass, { y: Math.PI / 2 }, world, { castShadow: false });
  registerCollider(9.35, -1.8, 0.8, 1.65);
  box(1.25, 1.7, 0.4, 1.1, 1.05, 3.65, m.woodDark, {}, world);
  for (let row = 0; row < 4; row += 1) {
    box(0.08, 0.2, 0.08, 0.72 + row * 0.25, 1.25 + row * 0.15, 3.42, row % 2 ? m.brass : m.cyanGlow, {}, world);
  }
  registerCollider(1.1, 3.65, 1.5, 0.65);

  // Drawing-room door / act gate.
  box(3.1, 3.25, 0.2, 0, 1.63, 6.33, m.woodDark, {}, world);
  box(2.62, 2.8, 0.07, 0, 1.47, 6.18, m.fabricWarm, {}, world);
  cylinder(0.08, 0.08, 0.08, 14, 0.92, 1.45, 6.08, m.brass, { x: Math.PI / 2 }, world);

  addShadowSpot(0xe5b86c, 3.7, { x: -5.5, y: 4.6, z: 1.6 }, { x: -5.1, y: 0, z: 0.2 }, Math.PI / 4.5, 17);
  addShadowSpot(0xc99355, 4.2, { x: 5.2, y: 4.7, z: 1.2 }, { x: 5.2, y: 0.5, z: 1.2 }, Math.PI / 4.2, 17);
  addShadowSpot(0x78b8c6, 2.0, { x: 0, y: 4.2, z: -3.8 }, { x: 0, y: 0, z: 0 }, Math.PI / 4, 18);
  addPoint(0xe1a75f, 1.15, 6, -8.4, 2.5, 3.0);
  addPoint(0x78b8c6, 0.8, 7, 8.3, 2.7, -3.0);
  addPoint(0x86b3bc, 1.35, 12, 0, 3.4, 3.0);
  addPoint(0xd5b278, 0.7, 10, -1.0, 2.6, 5.0);
  createDust({ width: 18, depth: 11, height: 3.9, count: effectiveQuality === 'low' ? 70 : 155 });

  addHotspot({ id: 'generator_log', label: 'Inspect the generator log', x: -5.1, y: 1.35, z: 1.55, action: () => inspectSceneEvidence('generator_log', 'archive') });
  addHotspot({ id: 'switchboard_log', label: 'Inspect the switchboard record', x: -7.6, y: 2.0, z: 4.45, action: () => inspectSceneEvidence('switchboard_log', 'archive') });
  addHotspot({ id: 'trial_memo', label: 'Inspect the cardiac-trial memo', x: -2.15, y: 1.78, z: -5.05, action: () => inspectSceneEvidence('trial_memo', 'archive') });
  addHotspot({ id: 'dust_sample', label: 'Collect the plaster-dust sample', x: -3.35, y: 0.38, z: -1.8, action: () => inspectSceneEvidence('dust_sample', 'archive') });
  addHotspot({ id: 'forged_ledger', label: 'Inspect the forged workshop ledger', x: 6.25, y: 1.32, z: -3.55, action: () => inspectSceneEvidence('forged_ledger', 'workshop') });
  addHotspot({ id: 'brass_key', label: 'Inspect the hidden winding key', x: 5.15, y: 1.46, z: 1.25, action: () => inspectSceneEvidence('brass_key', 'workshop') });
  addHotspot({ id: 'medical_vial', label: 'Inspect the amber medical vial', x: 9.05, y: 1.65, z: -1.8, action: () => inspectSceneEvidence('medical_vial', 'workshop') });
  addHotspot({ id: 'service_bell', label: 'Inspect the service-bell register', x: 1.1, y: 1.78, z: 3.4, action: () => inspectSceneEvidence('service_bell', 'workshop') });
  addHotspot({ id: 'drawing_room_door', label: 'Summon the suspects', x: -0.3, y: 1.65, z: 5.18, action: tryAdvanceToInterrogation, persistent: true, range: 3.6 });

  setSpawn({ x: -3.0, y: 1.65, z: 4.6 }, 0.4, -0.03);
}

const TAU = Math.PI * 2;
const SUSPECT_PERFORMANCE_PROFILES = {
  mara: {
    coat: 0x28414a,
    trim: 0x9fb6b8,
    breathRate: 0.92,
    breathAmount: 0.012,
    blinkMin: 2.8,
    blinkRange: 3.8,
    bodyTurn: 0.28,
    headTurn: 0.48,
    fidgetRate: 0.72,
    shotSide: -1,
    posture: -0.025
  },
  sloane: {
    coat: 0x4d5555,
    trim: 0xc3c9c4,
    breathRate: 0.78,
    breathAmount: 0.009,
    blinkMin: 3.8,
    blinkRange: 4.8,
    bodyTurn: 0.2,
    headTurn: 0.42,
    fidgetRate: 0.48,
    shotSide: 1,
    posture: 0.018
  },
  cross: {
    coat: 0x514035,
    trim: 0xc6a76c,
    breathRate: 1.04,
    breathAmount: 0.014,
    blinkMin: 2.4,
    blinkRange: 3.5,
    bodyTurn: 0.32,
    headTurn: 0.52,
    fidgetRate: 1.08,
    shotSide: 1,
    posture: 0.008
  }
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function dampValue(current, target, speed, delta) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-speed * delta));
}

function normalizeAngle(value) {
  return Math.atan2(Math.sin(value), Math.cos(value));
}

function dampAngle(current, target, speed, delta) {
  return current + normalizeAngle(target - current) * (1 - Math.exp(-speed * delta));
}

function setRestRotation(object, x = 0, y = 0, z = 0) {
  object.rotation.set(x, y, z);
  object.userData.restRotation = { x, y, z };
}

function createLimb(parent, length, radius, material, segments = 10) {
  const pivot = new THREE.Group();
  parent.add(pivot);
  const mesh = cylinder(radius * 0.86, radius, length, segments, 0, -length / 2, 0, material, {}, pivot);
  const end = new THREE.Group();
  end.position.y = -length;
  pivot.add(end);
  return { pivot, mesh, end, length };
}

function createEye(head, x, skinMaterial) {
  const m = getMaterials();
  const eye = new THREE.Group();
  eye.position.set(x, 0.23, 0.255);
  head.add(eye);
  const whiteMaterial = mat(0xd9d5c8, { roughness: 0.58, emissive: 0x21272a, emissiveIntensity: 0.22 });
  const white = sphere(0.052, 0, 0, 0, whiteMaterial, eye, { castShadow: false, receiveShadow: false });
  white.scale.set(1.22, 0.7, 0.42);
  const pupil = sphere(0.026, 0, -0.001, 0.046, m.ink, eye, { castShadow: false, receiveShadow: false });
  pupil.scale.set(0.76, 0.9, 0.45);
  const lid = box(0.13, 0.012, 0.018, 0, 0.046, 0.048, skinMaterial, {}, eye, {
    castShadow: false,
    receiveShadow: false
  });
  return { eye, pupil, lid };
}

function createSuspectModel(suspectId, x, z, rotationY = 0, { seated = true } = {}) {
  const m = getMaterials();
  const profile = SUSPECT_PERFORMANCE_PROFILES[suspectId];
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.rotation.y = rotationY;
  root.userData.suspectId = suspectId;
  world.add(root);

  const performance = new THREE.Group();
  root.add(performance);
  const coatMaterial = mat(profile.coat, { roughness: 0.9 });
  const trimMaterial = mat(profile.trim, { roughness: 0.62, metalness: suspectId === 'cross' ? 0.18 : 0.04 });
  const shirtMaterial = suspectId === 'mara' ? mat(0x172b31, { roughness: 0.9 }) : mat(0xd0cab8, { roughness: 0.9 });

  const pelvis = new THREE.Group();
  pelvis.position.y = seated ? 0.83 : 0.98;
  performance.add(pelvis);
  cylinder(0.31, 0.37, 0.34, 12, 0, 0, 0, coatMaterial, {}, pelvis);

  const spine = new THREE.Group();
  spine.position.y = 0.19;
  pelvis.add(spine);
  setRestRotation(spine, profile.posture, 0, 0);

  const chest = new THREE.Group();
  chest.position.y = 0.16;
  spine.add(chest);
  cylinder(0.32, 0.4, 0.74, 14, 0, 0.28, 0, coatMaterial, {}, chest);
  box(0.19, 0.42, 0.025, 0, 0.3, 0.37, shirtMaterial, {}, chest, { castShadow: false });
  const leftLapel = box(0.12, 0.44, 0.035, -0.13, 0.34, 0.39, trimMaterial, { z: -0.28 }, chest, { castShadow: false });
  const rightLapel = box(0.12, 0.44, 0.035, 0.13, 0.34, 0.39, trimMaterial, { z: 0.28 }, chest, { castShadow: false });
  leftLapel.scale.y = rightLapel.scale.y = 0.82;

  const neck = new THREE.Group();
  neck.position.set(0, 0.67, 0);
  chest.add(neck);
  cylinder(0.105, 0.115, 0.2, 10, 0, 0.06, 0, m.skin, {}, neck);

  const head = new THREE.Group();
  head.position.y = 0.14;
  neck.add(head);
  sphere(0.29, 0, 0.18, 0, m.skin, head);
  const jaw = sphere(0.245, 0, 0.08, 0.035, m.skin, head);
  jaw.scale.set(0.9, 0.72, 0.92);

  const hairMaterial = suspectId === 'sloane' ? m.steel : m.ink;
  const hair = sphere(0.302, 0, 0.36, -0.015, hairMaterial, head);
  hair.scale.set(1.02, suspectId === 'sloane' ? 0.42 : 0.54, 0.94);
  if (suspectId === 'mara') {
    const sideA = sphere(0.13, -0.22, 0.2, -0.035, hairMaterial, head);
    const sideB = sphere(0.13, 0.22, 0.2, -0.035, hairMaterial, head);
    sideA.scale.set(0.62, 1.45, 0.62);
    sideB.scale.copy(sideA.scale);
  } else if (suspectId === 'sloane') {
    const sideA = sphere(0.09, -0.225, 0.2, -0.02, hairMaterial, head);
    const sideB = sphere(0.09, 0.225, 0.2, -0.02, hairMaterial, head);
    sideA.scale.set(0.6, 1.25, 0.7);
    sideB.scale.copy(sideA.scale);
  }

  const leftEye = createEye(head, -0.105, m.skin);
  const rightEye = createEye(head, 0.105, m.skin);
  const nose = sphere(0.052, 0, 0.135, 0.276, m.skin, head, { castShadow: false });
  nose.scale.set(0.62, 0.9, 1.2);
  const mouth = box(0.14, 0.018, 0.018, 0, 0.055, 0.285, m.ink, {}, head, {
    castShadow: false,
    receiveShadow: false
  });
  const leftBrow = box(0.105, 0.018, 0.018, -0.105, 0.305, 0.277, hairMaterial, { z: -0.08 }, head, {
    castShadow: false,
    receiveShadow: false
  });
  const rightBrow = box(0.105, 0.018, 0.018, 0.105, 0.305, 0.277, hairMaterial, { z: 0.08 }, head, {
    castShadow: false,
    receiveShadow: false
  });

  if (suspectId === 'sloane') {
    const lensMaterial = mat(0x7e9da2, { roughness: 0.2, metalness: 0.35, transparent: true, opacity: 0.54 });
    [-0.105, 0.105].forEach((ex) => {
      const lens = addMesh(new THREE.TorusGeometry(0.082, 0.012, 6, 16), lensMaterial, { x: ex, y: 0.225, z: 0.302 }, {}, head, {
        castShadow: false,
        receiveShadow: false
      });
      lens.scale.y = 0.82;
    });
    box(0.09, 0.012, 0.012, 0, 0.225, 0.302, lensMaterial, {}, head, { castShadow: false });
    box(0.055, 0.31, 0.025, 0, 0.22, 0.395, mat(0x26363a, { roughness: 0.8 }), { z: 0.02 }, chest, {
      castShadow: false
    });
  } else if (suspectId === 'cross') {
    box(0.105, 0.026, 0.018, -0.055, 0.095, 0.292, hairMaterial, { z: -0.16 }, head, { castShadow: false });
    box(0.105, 0.026, 0.018, 0.055, 0.095, 0.292, hairMaterial, { z: 0.16 }, head, { castShadow: false });
    addMesh(new THREE.TorusGeometry(0.18, 0.011, 5, 20, Math.PI), m.brass, { x: 0.03, y: 0.25, z: 0.41 }, { z: Math.PI / 2 }, chest, {
      castShadow: false,
      receiveShadow: false
    });
  } else {
    sphere(0.047, -0.19, 0.42, 0.407, m.brass, chest, { castShadow: false });
  }

  const leftUpper = createLimb(chest, 0.52, 0.105, coatMaterial);
  leftUpper.pivot.position.set(-0.39, 0.55, 0);
  const leftFore = createLimb(leftUpper.end, 0.47, 0.088, coatMaterial);
  const leftHand = sphere(0.105, 0, -0.49, 0, m.skin, leftFore.pivot);

  const rightUpper = createLimb(chest, 0.52, 0.105, coatMaterial);
  rightUpper.pivot.position.set(0.39, 0.55, 0);
  const rightFore = createLimb(rightUpper.end, 0.47, 0.088, coatMaterial);
  const rightHand = sphere(0.105, 0, -0.49, 0, m.skin, rightFore.pivot);

  if (seated) {
    setRestRotation(leftUpper.pivot, -0.16, 0, -0.12);
    setRestRotation(rightUpper.pivot, -0.16, 0, 0.12);
    setRestRotation(leftFore.pivot, -1.08, suspectId === 'mara' ? -0.16 : 0, suspectId === 'mara' ? 0.2 : 0);
    setRestRotation(rightFore.pivot, -1.08, suspectId === 'mara' ? 0.16 : 0, suspectId === 'mara' ? -0.2 : 0);
  } else {
    setRestRotation(leftUpper.pivot, -0.04, 0, -0.07);
    setRestRotation(rightUpper.pivot, -0.04, 0, 0.07);
    setRestRotation(leftFore.pivot, -0.08, 0, 0);
    setRestRotation(rightFore.pivot, -0.08, 0, 0);
  }

  const legs = [];
  for (const side of [-1, 1]) {
    const upper = createLimb(pelvis, seated ? 0.67 : 0.84, 0.12, m.ink, 10);
    upper.pivot.position.set(side * 0.205, -0.08, 0);
    const lower = createLimb(upper.end, seated ? 0.64 : 0.82, 0.105, m.ink, 10);
    if (seated) {
      setRestRotation(upper.pivot, -1.18, 0, side * 0.045);
      setRestRotation(lower.pivot, 1.13, 0, 0);
    } else {
      setRestRotation(upper.pivot, 0, 0, side * 0.02);
      setRestRotation(lower.pivot, 0, 0, 0);
    }
    box(0.2, 0.11, 0.39, 0, -lower.length - 0.03, 0.11, m.ink, {}, lower.pivot);
    legs.push({ upper, lower });
  }

  if (seated) {
    box(0.9, 0.14, 0.82, 0, 0.65, 0.32, m.woodDark, {}, root);
    box(0.9, 0.96, 0.14, 0, 1.12, 0.71, m.woodDark, {}, root);
    [-0.36, 0.36].forEach((sx) => {
      [-0.02, 0.67].forEach((sz) => box(0.1, 0.66, 0.1, sx, 0.33, sz, m.woodDark, {}, root));
    });
  }

  const basePosition = root.position.clone();
  const rig = {
    id: suspectId,
    root,
    performance,
    pelvis,
    spine,
    chest,
    neck,
    head,
    eyes: [leftEye, rightEye],
    mouth,
    brows: [leftBrow, rightBrow],
    arms: {
      leftUpper: leftUpper.pivot,
      leftFore: leftFore.pivot,
      rightUpper: rightUpper.pivot,
      rightFore: rightFore.pivot,
      leftHand,
      rightHand
    },
    legs,
    profile,
    seated,
    basePosition,
    baseRotation: rotationY,
    nextBlink: profile.blinkMin + Math.random() * profile.blinkRange,
    blinkPhase: 0,
    nextGlance: 2 + Math.random() * 3,
    glanceYaw: 0,
    glanceTimer: 0,
    reaction: null,
    speakingUntil: 0,
    stress: 0,
    focusWeight: 0,
    hoverWeight: 0,
    keyLight: null,
    label: null,
    hitMeshes: []
  };

  root.traverse((object) => {
    if (!object.isMesh) return;
    object.userData.suspectId = suspectId;
    rig.hitMeshes.push(object);
  });

  registerCollider(x, z, seated ? 1.25 : 0.85, seated ? 1.3 : 0.8);
  suspectModels.set(suspectId, rig);
  animatedSystems.push({ type: 'suspect', rig });
  return rig;
}

function bindHotspotToSuspect(hotspot, rig) {
  if (!hotspot || !rig) return;
  // The body itself is the interaction target; hiding the generic billboard
  // prevents a gamey marker from masking facial performance.
  hotspot.group.visible = false;
  rig.hitMeshes.forEach((mesh) => {
    mesh.userData.hotspot = hotspot;
    if (!interactableMeshes.includes(mesh)) interactableMeshes.push(mesh);
  });
}

function attachSuspectLabel(rig, text, y, options = {}) {
  const label = makeTextSprite(text, options);
  label.position.set(0, y, 0);
  rig.root.add(label);
  rig.label = label;
  return label;
}

function suspectStress(rig) {
  const dialogueState = state.dialogue?.[rig.id] || { asked: [], presented: [] };
  const culpritPressure = state.variant === rig.id ? 0.08 : 0;
  const contradiction = state.contradictions?.includes(rig.id) ? 0.48 : 0;
  const confrontation = state.confrontationTone && state.variant === rig.id ? 0.18 : 0;
  return clamp(
    culpritPressure + contradiction + confrontation + dialogueState.asked.length * 0.035 + dialogueState.presented.length * 0.045,
    0,
    1
  );
}

function reactionEnvelope(reaction) {
  if (!reaction) return { progress: 1, envelope: 0 };
  const progress = clamp((worldElapsed - reaction.startedAt) / reaction.duration, 0, 1);
  const attack = Math.min(1, progress / 0.18);
  const release = Math.min(1, (1 - progress) / 0.56);
  return { progress, envelope: Math.sin(Math.min(1, attack) * Math.PI * 0.5) * Math.sin(Math.min(1, release) * Math.PI * 0.5) };
}

function triggerSuspectReaction(suspectId, type, intensity = 1, { speaking = true } = {}) {
  const rig = suspectModels.get(suspectId);
  if (!rig) return;
  const durations = {
    answer: 1.35,
    guarded: 1.8,
    defensive: 2.0,
    anger: 2.1,
    contradiction: 2.7,
    resolved: 1.9,
    relief: 1.8,
    slip: 2.35,
    break: 2.8,
    accused: 2.4,
    consider: 1.35
  };
  rig.reaction = {
    type,
    intensity: clamp(intensity, 0.2, 1.4),
    startedAt: worldElapsed,
    duration: durations[type] || 1.6
  };
  if (speaking) rig.speakingUntil = worldElapsed + Math.min(4.2, Math.max(1.3, rig.reaction.duration + 0.55));
  if (type === 'contradiction' || type === 'break' || type === 'accused') {
    suspectModels.forEach((other) => {
      if (other.id !== suspectId) {
        other.glanceYaw = normalizeAngle(Math.atan2(rig.root.position.x - other.root.position.x, rig.root.position.z - other.root.position.z) - other.root.rotation.y);
        other.glanceTimer = 1.8;
      }
    });
  }
}

function behavioralRead(suspectId, cue = 'neutral', detail = '') {
  const reads = {
    mara: {
      neutral: 'Mara keeps her shoulders squared, but her attention repeatedly returns to the rain-dark service door.',
      timeline: 'Her answer is immediate. Her eyes reach the service door a fraction before the words do.',
      motive: 'She presses one thumb into the opposite palm and holds eye contact through the accusation.',
      conservatory: 'The denial tightens her posture; the narrower the question, the less still her hands become.',
      others: 'She looks toward the other pools of light without turning her chair.',
      contradiction: 'Her breath catches. She looks down once, then meets your gaze with the composure of someone choosing what to admit.',
      resolved: 'The tension leaves her shoulders in a controlled exhale, not relief so much as vindication.',
      defensive: 'She folds inward by a few centimetres, guarding the space between the evidence and herself.',
      generic: 'She reads the item carefully and gives you no involuntary answer.'
    },
    sloane: {
      neutral: 'Sloane sits with clinical stillness, blinking less often whenever the forensic file is mentioned.',
      timeline: 'He answers like dictation, each clause measured to the same length.',
      findings: 'His gaze fixes on the report before you finish naming it; one finger rises toward his spectacles, then stops.',
      trial: 'He adjusts a cuff that is already straight and recovers his professional cadence.',
      others: 'He watches your face rather than the suspects he is describing.',
      contradiction: 'The mask fails at the eyes first. His pupils break toward the medical corridor; the rest of him remains almost perfectly still.',
      resolved: 'His shoulders settle and the physician’s distance returns.',
      defensive: 'He leans back by degrees, turning the exchange into a consultation he believes he can control.',
      anger: 'His jaw fixes while his voice remains low—the anger is disciplined, not absent.',
      generic: 'He studies the chain as though grading someone else’s work.'
    },
    cross: {
      neutral: 'Cross’s right hand keeps a private rhythm against his knee: four beats, a pause, then four again.',
      timeline: 'The tapping stops exactly when he reaches 9:07.',
      clock: 'He leans forward despite himself, attention narrowing to the mechanism rather than the accusation.',
      accounts: 'His mouth hardens before the ledger is fully opened.',
      others: 'He glances toward the Meridian as though checking a witness only he can hear.',
      contradiction: 'The rhythm vanishes. He turns toward the clock before he turns back to you.',
      resolved: 'His fingers resume their measured beat, slower than before.',
      defensive: 'He angles one shoulder away and makes the evidence argue across his body.',
      anger: 'He comes forward over the chair arms, the first movement that is not timed.',
      generic: 'He weighs the item in silence, thumb moving over an imaginary winding key.'
    }
  };
  const key = reads[suspectId]?.[cue] ? cue : 'generic';
  return `${reads[suspectId]?.[key] || ''}${detail ? ` ${detail}` : ''}`.trim();
}

function updateSuspectPerformance(rig, delta) {
  const reduced = Boolean(state.settings.reduceMotion);
  rig.stress = dampValue(rig.stress, suspectStress(rig), 2.4, delta);
  const isDialogueFocus = activeDialogue?.suspectId === rig.id;
  const isAccusedFocus = cameraDirector?.mode === 'accusation' && accusationDraft.suspectId === rig.id;
  const isHovered = focusedSuspectId === rig.id;
  const distance = camera.position.distanceTo(rig.root.position);
  const nearPlayer = distance < 5.8 && state.act >= 3;
  const targetFocus = isDialogueFocus ? 1 : isAccusedFocus ? 0.92 : isHovered ? 0.76 : nearPlayer ? 0.32 : 0;
  rig.focusWeight = dampValue(rig.focusWeight, targetFocus, isDialogueFocus ? 6.5 : 3.4, delta);

  if (!reduced) {
    rig.nextBlink -= delta;
    if (rig.nextBlink <= 0 && rig.blinkPhase <= 0) {
      rig.blinkPhase = 0.15;
      rig.nextBlink = rig.profile.blinkMin + Math.random() * rig.profile.blinkRange * (1 - rig.stress * 0.22);
    }
    if (rig.blinkPhase > 0) rig.blinkPhase = Math.max(0, rig.blinkPhase - delta);
    rig.nextGlance -= delta;
    if (rig.nextGlance <= 0 && rig.glanceTimer <= 0 && !isDialogueFocus) {
      rig.glanceYaw = (Math.random() - 0.5) * (0.3 + rig.stress * 0.38);
      rig.glanceTimer = 0.65 + Math.random() * 0.75;
      rig.nextGlance = 2.8 + Math.random() * (4.5 - rig.stress * 1.8);
    }
  } else {
    rig.blinkPhase = 0;
    rig.glanceTimer = 0;
  }
  if (rig.glanceTimer > 0) rig.glanceTimer -= delta;

  let targetX = camera.position.x;
  let targetY = camera.position.y;
  let targetZ = camera.position.z;
  if (rig.glanceTimer > 0 && !isDialogueFocus && !isAccusedFocus) {
    targetX = rig.root.position.x + Math.sin(rig.root.rotation.y + rig.glanceYaw) * 4;
    targetZ = rig.root.position.z + Math.cos(rig.root.rotation.y + rig.glanceYaw) * 4;
    targetY = rig.seated ? 1.9 : 2.05;
  }

  const desiredWorldYaw = Math.atan2(targetX - rig.root.position.x, targetZ - rig.root.position.z);
  const maxBodyTurn = rig.profile.bodyTurn * (0.35 + rig.focusWeight * 0.9);
  let bodyOffset = clamp(normalizeAngle(desiredWorldYaw - rig.baseRotation), -maxBodyTurn, maxBodyTurn);
  if (state.ending) bodyOffset = 0;
  if (!state.ending) rig.root.rotation.y = dampAngle(rig.root.rotation.y, rig.baseRotation + bodyOffset, 3.4 + rig.focusWeight * 3.2, delta);

  const headWorld = performanceScratch.v1;
  rig.head.getWorldPosition(headWorld);
  const horizontal = Math.hypot(targetX - headWorld.x, targetZ - headWorld.z) || 1;
  const desiredHeadYaw = clamp(normalizeAngle(desiredWorldYaw - rig.root.rotation.y), -rig.profile.headTurn, rig.profile.headTurn);
  const desiredHeadPitch = clamp(-Math.atan2(targetY - headWorld.y, horizontal), -0.22, 0.24);

  const reaction = rig.reaction;
  const { progress, envelope } = reactionEnvelope(reaction);
  if (reaction && progress >= 1) rig.reaction = null;
  const reactionStrength = envelope * (reaction?.intensity || 0);
  let lean = 0;
  let recoil = 0;
  let headYawAdd = 0;
  let headPitchAdd = 0;
  let browAdd = 0;
  let armGuard = 0;
  let shoulderLift = 0;
  if (reactionStrength > 0) {
    if (reaction.type === 'contradiction') {
      recoil = -0.09 * reactionStrength;
      lean = -0.08 * reactionStrength;
      headYawAdd = (rig.id === 'mara' ? -1 : 1) * 0.18 * reactionStrength;
      browAdd = 0.055 * reactionStrength;
      shoulderLift = 0.05 * reactionStrength;
    } else if (reaction.type === 'break') {
      recoil = -0.13 * reactionStrength;
      lean = -0.12 * reactionStrength;
      headPitchAdd = 0.14 * reactionStrength;
      armGuard = 0.28 * reactionStrength;
      shoulderLift = 0.07 * reactionStrength;
    } else if (reaction.type === 'slip') {
      headYawAdd = (rig.id === 'cross' ? -1 : 1) * 0.28 * reactionStrength;
      headPitchAdd = 0.08 * reactionStrength;
      lean = -0.035 * reactionStrength;
    } else if (reaction.type === 'anger') {
      lean = 0.12 * reactionStrength;
      recoil = 0.06 * reactionStrength;
      headPitchAdd = 0.08 * reactionStrength;
      browAdd = -0.035 * reactionStrength;
    } else if (reaction.type === 'defensive' || reaction.type === 'guarded') {
      lean = -0.065 * reactionStrength;
      armGuard = 0.18 * reactionStrength;
      shoulderLift = 0.03 * reactionStrength;
    } else if (reaction.type === 'resolved' || reaction.type === 'relief') {
      lean = 0.035 * reactionStrength;
      shoulderLift = -0.045 * reactionStrength;
      headPitchAdd = -0.035 * reactionStrength;
    } else if (reaction.type === 'accused') {
      recoil = -0.1 * reactionStrength;
      lean = rig.id === state.variant ? -0.08 * reactionStrength : 0.045 * reactionStrength;
      headYawAdd = (rig.id === 'mara' ? -1 : 1) * 0.22 * reactionStrength;
      shoulderLift = 0.06 * reactionStrength;
    } else if (reaction.type === 'consider') {
      headPitchAdd = 0.055 * reactionStrength;
      headYawAdd = Math.sin(progress * Math.PI) * 0.04;
    } else {
      lean = 0.025 * reactionStrength;
      headPitchAdd = Math.sin(progress * Math.PI * 2) * 0.022 * reactionStrength;
    }
  }

  const breathRate = rig.profile.breathRate * (1 + rig.stress * 0.42);
  const breath = reduced ? 0 : Math.sin(worldElapsed * breathRate * TAU + rig.id.length) * rig.profile.breathAmount * (1 + rig.stress * 0.5);
  rig.chest.scale.set(1 + breath * 0.35, 1 + breath * 0.72, 1 + breath);
  rig.performance.position.z = dampValue(rig.performance.position.z, recoil, 8, delta);
  rig.spine.rotation.x = dampValue(rig.spine.rotation.x, rig.profile.posture + lean, 6.5, delta);
  rig.chest.position.y = 0.16 + shoulderLift;

  const idleHead = reduced ? 0 : Math.sin(worldElapsed * 0.42 + rig.id.length * 1.7) * 0.018 * (1 - rig.focusWeight * 0.5);
  rig.head.rotation.y = dampAngle(rig.head.rotation.y, desiredHeadYaw * rig.focusWeight + headYawAdd + idleHead, 7.2, delta);
  rig.head.rotation.x = dampValue(rig.head.rotation.x, desiredHeadPitch * rig.focusWeight + headPitchAdd, 7.2, delta);
  rig.head.rotation.z = dampValue(rig.head.rotation.z, idleHead * 0.55, 4.2, delta);

  const blink = rig.blinkPhase > 0 ? Math.sin((rig.blinkPhase / 0.15) * Math.PI) : 0;
  const eyeScaleY = Math.max(0.08, 1 - blink * 0.95 + (reaction?.type === 'contradiction' ? reactionStrength * 0.16 : 0));
  const pupilX = clamp(desiredHeadYaw / Math.max(0.1, rig.profile.headTurn), -1, 1) * 0.018 * rig.focusWeight;
  const pupilY = clamp(-desiredHeadPitch / 0.24, -1, 1) * 0.01 * rig.focusWeight;
  rig.eyes.forEach(({ eye, pupil, lid }) => {
    eye.scale.y = eyeScaleY;
    pupil.position.x = dampValue(pupil.position.x, pupilX, 11, delta);
    pupil.position.y = dampValue(pupil.position.y, pupilY, 11, delta);
    lid.position.y = 0.046 - blink * 0.035;
  });
  rig.brows[0].position.y = 0.305 + browAdd;
  rig.brows[1].position.y = 0.305 + browAdd;

  const speaking = rig.speakingUntil > worldElapsed && !reduced;
  const speechOpen = speaking ? Math.abs(Math.sin(worldElapsed * 10.5 + rig.id.length)) : 0;
  rig.mouth.scale.y = dampValue(rig.mouth.scale.y, 1 + speechOpen * 2.4, 14, delta);
  if (speaking) rig.head.rotation.x += Math.sin(worldElapsed * 4.8) * 0.007;

  const leftUpperRest = rig.arms.leftUpper.userData.restRotation;
  const rightUpperRest = rig.arms.rightUpper.userData.restRotation;
  const leftForeRest = rig.arms.leftFore.userData.restRotation;
  const rightForeRest = rig.arms.rightFore.userData.restRotation;
  const fidgetPulse = reduced
    ? 0
    : Math.pow(Math.max(0, Math.sin(worldElapsed * rig.profile.fidgetRate + rig.id.length * 2.3)), 8) * (0.15 + rig.stress * 0.7);

  rig.arms.leftUpper.rotation.x = dampValue(rig.arms.leftUpper.rotation.x, leftUpperRest.x - armGuard * 0.12, 7, delta);
  rig.arms.rightUpper.rotation.x = dampValue(rig.arms.rightUpper.rotation.x, rightUpperRest.x - armGuard * 0.12, 7, delta);
  rig.arms.leftUpper.rotation.z = dampValue(rig.arms.leftUpper.rotation.z, leftUpperRest.z + armGuard * 0.16, 7, delta);
  rig.arms.rightUpper.rotation.z = dampValue(rig.arms.rightUpper.rotation.z, rightUpperRest.z - armGuard * 0.16, 7, delta);

  let leftFidget = 0;
  let rightFidget = 0;
  if (rig.id === 'mara') leftFidget = -0.12 * fidgetPulse;
  if (rig.id === 'sloane') rightFidget = -0.2 * fidgetPulse;
  if (rig.id === 'cross') rightFidget = 0.17 * Math.sin(worldElapsed * 7.5) * fidgetPulse;
  rig.arms.leftFore.rotation.x = dampValue(rig.arms.leftFore.rotation.x, leftForeRest.x + leftFidget - armGuard * 0.45, 8, delta);
  rig.arms.rightFore.rotation.x = dampValue(rig.arms.rightFore.rotation.x, rightForeRest.x + rightFidget - armGuard * 0.45, 8, delta);
  rig.arms.leftFore.rotation.z = dampValue(rig.arms.leftFore.rotation.z, leftForeRest.z + armGuard * 0.16, 8, delta);
  rig.arms.rightFore.rotation.z = dampValue(rig.arms.rightFore.rotation.z, rightForeRest.z - armGuard * 0.16, 8, delta);

  if (rig.keyLight) {
    const baseIntensity = rig.keyLight.userData.baseIntensity || rig.keyLight.intensity;
    const targetIntensity = baseIntensity * (activeDialogue ? (isDialogueFocus ? 1.24 : 0.64) : isAccusedFocus ? 1.32 : 1);
    rig.keyLight.intensity = dampValue(rig.keyLight.intensity, targetIntensity, 3.4, delta);
  }
  if (rig.label?.material) {
    const targetOpacity = activeDialogue ? (isDialogueFocus ? 0.22 : 0.08) : 1;
    rig.label.material.opacity = dampValue(rig.label.material.opacity, targetOpacity, 5, delta);
  }
}

function buildDrawingRoom() {
  const m = getMaterials();
  scene.background = new THREE.Color(0x071013);
  scene.fog = new THREE.FogExp2(0x071013, 0.038);
  addAmbientRig({ hemiSky: 0x607d84, hemiGround: 0x090807, hemiIntensity: 0.58, fillIntensity: 0.72 });
  addFloor(16, 12, mat(0x181514, { roughness: 0.92 }));
  addWallRoom(16, 12, 4.9, { backMaterial: m.wallDark, sideMaterial: m.wallDark, openFront: false });
  addBaseTrim(16, 12);
  sceneBounds = { minX: -7.4, maxX: 7.4, minZ: -5.4, maxZ: 5.4 };

  createEvidenceBoard(0, -5.72);
  addLabel('STATEMENTS UNDER OATH', 0, 4.32, -5.56, { width: 4.2, height: 0.52, fontSize: 34 });

  // Three isolated pools of light and chairs angled away from each other.
  const maraRig = createSuspectModel('mara', -4.1, -0.9, 0.28, { seated: true });
  const sloaneRig = createSuspectModel('sloane', 0, -2.05, 0, { seated: true });
  const crossRig = createSuspectModel('cross', 4.1, -0.9, -0.28, { seated: true });
  attachSuspectLabel(maraRig, 'MARA VALE', 3.12, { width: 2.5, height: 0.48, fontSize: 34 });
  attachSuspectLabel(sloaneRig, 'DR. SLOANE', 3.12, { width: 2.5, height: 0.48, fontSize: 34 });
  attachSuspectLabel(crossRig, 'JULIAN CROSS', 3.12, { width: 2.7, height: 0.48, fontSize: 34 });

  // Empty portrait frame and extinguished fourth chair represent the victim.
  box(2.5, 3.2, 0.18, -6.45, 2.65, -5.42, m.brassDark, {}, world);
  box(2.12, 2.82, 0.05, -6.45, 2.65, -5.54, m.ink, {}, world);
  createChair(-6.05, 3.75, 0.6, { fallen: false });
  box(0.3, 0.08, 0.3, -6.05, 1.1, 3.75, m.paper, {}, world, { castShadow: false });

  // Accusation lectern remains visible but locked until questioning requirements are met.
  const lectern = new THREE.Group();
  lectern.position.set(0, 0, 3.05);
  world.add(lectern);
  box(1.55, 0.12, 0.8, 0, 1.1, 0, m.brassDark, { x: -0.18 }, lectern);
  box(0.2, 1.05, 0.25, 0, 0.55, 0, m.woodDark, {}, lectern);
  box(0.85, 0.12, 0.65, 0, 0.08, 0, m.woodDark, {}, lectern);
  registerCollider(0, 3.05, 1.7, 1.0);

  maraRig.keyLight = addShadowSpot(0xd9a85e, 3.8, { x: -4.1, y: 4.65, z: -0.6 }, { x: -4.1, y: 1.1, z: -0.9 }, Math.PI / 7, 10);
  sloaneRig.keyLight = addShadowSpot(0x90b8be, 3.3, { x: 0, y: 4.65, z: -1.8 }, { x: 0, y: 1.1, z: -2.05 }, Math.PI / 7, 10);
  crossRig.keyLight = addShadowSpot(0xc8925d, 3.8, { x: 4.1, y: 4.65, z: -0.6 }, { x: 4.1, y: 1.1, z: -0.9 }, Math.PI / 7, 10);
  addPoint(0x6b9aa4, 0.8, 8, 0, 3.0, 4.8);
  addPoint(0xd6b779, 0.55, 10, 0, 2.35, 4.7);
  interrogationFillLight = addPoint(0x9bc6cf, 0.16, 5.5, 0, 2.0, 0);
  interrogationFillLight.userData.baseIntensity = interrogationFillLight.intensity;

  const maraHotspot = addHotspot({ id: 'suspect_mara', label: 'Question Mara Vale', x: -4.1, y: 2.1, z: -0.65, action: () => openDialogue('mara'), persistent: true, range: 4.0 });
  const sloaneHotspot = addHotspot({ id: 'suspect_sloane', label: 'Question Dr. Adrian Sloane', x: 0, y: 2.1, z: -1.8, action: () => openDialogue('sloane'), persistent: true, range: 4.0 });
  const crossHotspot = addHotspot({ id: 'suspect_cross', label: 'Question Julian Cross', x: 4.1, y: 2.1, z: -0.65, action: () => openDialogue('cross'), persistent: true, range: 4.0 });
  bindHotspotToSuspect(maraHotspot, maraRig);
  bindHotspotToSuspect(sloaneHotspot, sloaneRig);
  bindHotspotToSuspect(crossHotspot, crossRig);
  addHotspot({ id: 'accusation_lectern', label: 'Proceed to accusation', x: 0, y: 1.65, z: 2.72, action: tryAdvanceToAccusation, persistent: true, range: 3.5 });

  setSpawn({ x: -1.15, y: 1.65, z: 5.05 }, -0.18, -0.02);
}

function buildMeridianHall() {
  const m = getMaterials();
  scene.background = new THREE.Color(0x071013);
  scene.fog = new THREE.FogExp2(0x071013, 0.031);
  addAmbientRig({ hemiSky: 0x66858b, hemiGround: 0x090807, hemiIntensity: 0.54, fillIntensity: 0.68 });
  addFloor(18, 14, mat(0x121717, { roughness: 0.88 }));
  addWallRoom(18, 14, 5.4, { backMaterial: m.wallDark, sideMaterial: m.wallDark, openFront: false });
  addBaseTrim(18, 14);
  sceneBounds = { minX: -8.45, maxX: 8.45, minZ: -6.4, maxZ: 6.4 };

  // Geometric tribunal: clock hands inlaid in the floor, brass columns, suspects facing a single lectern.
  cylinder(4.1, 4.1, 0.05, 64, 0, 0.035, 0, mat(0x0b1011, { roughness: 0.9 }), {}, world, { castShadow: false });
  addMesh(new THREE.TorusGeometry(3.95, 0.055, 10, 72), m.brassDark, { x: 0, y: 0.08, z: 0 }, { x: Math.PI / 2 }, world, { castShadow: false });
  box(0.12, 0.03, 3.1, 0, 0.1, -1.25, m.brass, { y: -0.24 }, world, { castShadow: false });
  box(0.1, 0.03, 2.4, 0.82, 0.11, 0.85, m.cyanGlow, { y: 1.2 }, world, { castShadow: false });
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const x = Math.sin(angle) * 7.2;
    const z = Math.cos(angle) * 5.6;
    cylinder(0.18, 0.24, 4.55, 16, x, 2.28, z, i % 2 ? m.brassDark : m.steel, {}, world);
  }

  const maraRig = createSuspectModel('mara', -3.7, -3.55, 0, { seated: false });
  const sloaneRig = createSuspectModel('sloane', 0, -4.25, 0, { seated: false });
  const crossRig = createSuspectModel('cross', 3.7, -3.55, 0, { seated: false });
  attachSuspectLabel(maraRig, 'MARA', 3.45, { width: 1.7, height: 0.42, fontSize: 34 });
  attachSuspectLabel(sloaneRig, 'SLOANE', 3.45, { width: 1.8, height: 0.42, fontSize: 34 });
  attachSuspectLabel(crossRig, 'CROSS', 3.45, { width: 1.7, height: 0.42, fontSize: 34 });

  const lectern = new THREE.Group();
  lectern.position.set(0, 0, 1.55);
  world.add(lectern);
  box(2.1, 0.15, 1.05, 0, 1.28, 0, m.brassDark, { x: -0.16 }, lectern);
  box(0.28, 1.25, 0.35, 0, 0.62, 0, m.woodDark, {}, lectern);
  box(1.1, 0.12, 0.8, 0, 0.08, 0, m.woodDark, {}, lectern);
  registerCollider(0, 1.55, 2.3, 1.25);

  addShadowSpot(0xe2b466, 4.5, { x: 0, y: 5.1, z: 1.0 }, { x: 0, y: 0.4, z: 0 }, Math.PI / 4.2, 18);
  addShadowSpot(0x7fb8c5, 2.0, { x: -5.2, y: 4.8, z: -5.6 }, { x: 0, y: 1.0, z: -3.6 }, Math.PI / 4.5, 18);
  addPoint(0xd6a35c, 0.9, 7, 5.8, 2.7, 4.8);
  addPoint(0x6d9da6, 0.9, 7, -5.8, 2.7, 4.8);
  addPoint(0xd4b16f, 0.52, 11, 0, 2.6, 5.1);
  maraRig.keyLight = addPoint(0xe0b56c, 0.22, 5.5, -3.7, 2.35, -2.65);
  sloaneRig.keyLight = addPoint(0x8fc1ca, 0.2, 5.5, 0, 2.4, -3.2);
  crossRig.keyLight = addPoint(0xd3a06a, 0.22, 5.5, 3.7, 2.35, -2.65);

  addHotspot({ id: 'final_lectern', label: state.ending ? 'Review the resolution' : 'Make the accusation', x: 0, y: 1.8, z: 1.18, action: () => (state.ending ? showEnding(state.ending) : openAccusation()), persistent: true, range: 3.6 });
  setSpawn({ x: -2.0, y: 1.65, z: 5.55 }, -0.31, -0.02);
  if (state.ending) applyEndingScene(state.ending, { immediate: true });
}

function inspectSceneEvidence(id, zone = null) {
  const alreadyCollected = hasEvidence(state, id);
  let priorityLead = null;
  if (!alreadyCollected && state.act === 2 && zone && !state.searchPriority) {
    priorityLead = recordSearchPriority(state, zone);
  }
  if (!alreadyCollected) {
    addEvidence(state, id);
    markInspected(state, id);
    removeHotspot(id);
    saveState();
    updateHUD();
  }
  showEvidenceDetail(id, { newlyCollected: !alreadyCollected, priorityLead });
}

function showEvidenceDetail(id, { newlyCollected = false, priorityLead = null } = {}) {
  const item = getItem(state, id);
  if (!item) return;
  const lead = priorityLead ? getItem(state, priorityLead) : null;
  openModal({
    kicker: newlyCollected ? 'EVIDENCE LOGGED' : item.kind,
    title: item.title,
    className: 'compact',
    html: `
      <p class="lead">${item.summary}</p>
      <div class="rule"></div>
      <p>${item.detail}</p>
      ${lead ? `
        <div class="connection-result">
          <strong>Search-priority consequence:</strong> ${lead.title} was preserved before the other side of the room was disturbed. It has been added to the case file.
        </div>
      ` : ''}
      <div class="modal-actions">
        <button id="evidence-notebook" class="btn secondary" type="button">Open case file</button>
        <button id="return-to-scene" class="btn primary" type="button">Return to scene</button>
      </div>
    `
  });
  $('#evidence-notebook').addEventListener('click', () => openNotebook('evidence'));
  $('#return-to-scene').addEventListener('click', () => {
    closeModal({ restoreFocus: false });
    requestMouseLook();
  });
  if (newlyCollected) showToast(`<strong>Logged:</strong> ${item.title}`);
}

function openForensicPriority() {
  if (!act1Ready(state)) {
    showToast(`<strong>Dispatch is waiting.</strong> ${getObjective(state)}`);
    return;
  }
  if (state.variant) {
    showToast('<strong>Priority already transmitted.</strong> Continue the investigation in the archive and workshop.');
    return;
  }
  openModal({
    kicker: 'BRANCH DECISION · FORENSIC PRIORITY',
    title: 'Only one sample can receive immediate analysis',
    className: 'compact',
    closable: true,
    html: `
      <p class="lead">Floodwater is compromising the glass residue while the fractured latch is oxidising. The laboratory can preserve one chain of analysis first. The other remains usable, but less conclusive.</p>
      <div class="choice-stack">
        <button id="choose-toxicology" class="choice-button" type="button">
          <span class="choice-symbol" aria-hidden="true">⌁</span>
          <span><strong>Preserve the cordial · priority toxicology</strong><small>Establish whether Elias collapsed before the clock struck him.</small></span>
        </button>
        <button id="choose-mechanism" class="choice-button" type="button">
          <span class="choice-symbol" aria-hidden="true">⚙</span>
          <span><strong>Preserve the latch · priority mechanism reconstruction</strong><small>Establish whether the Meridian Clock was deliberately prepared to fail.</small></span>
        </button>
      </div>
      <p class="title-note">This decision changes the authored case path and the evidence that can be proved conclusively.</p>
    `
  });
  $('#choose-toxicology').addEventListener('click', () => chooseForensicPriority('toxicology'));
  $('#choose-mechanism').addEventListener('click', () => chooseForensicPriority('mechanism'));
}

function chooseForensicPriority(priority) {
  const variant = lockForensicPriority(state, priority);
  if (!variant) return;
  advanceAct(state, 2);
  saveState();
  closeModal({ restoreFocus: false });
  buildAct(2);
  showAct2Briefing();
}

function showAct2Briefing() {
  state.flags.act2Briefed = true;
  saveState();
  const report = getItem(state, state.variant === 'sloane' ? 'lab_toxicology' : 'lab_mechanism');
  openModal({
    kicker: 'ACT II · INVESTIGATION',
    title: report.title,
    className: 'compact',
    closable: false,
    html: `
      <p class="lead">${report.summary}</p>
      <p>${report.detail}</p>
      <div class="rule"></div>
      <p>Search the archive and workshop. The first side you disturb yields one priority-only lead; the other remains searchable through redundant evidence paths.</p>
      <p>Open the case file and connect pairs of facts into defensible deductions. Two deductions are required before the suspects can be summoned.</p>
      <div class="modal-actions"><button id="enter-investigation" class="btn primary" type="button">Search the rooms</button></div>
    `
  });
  $('#enter-investigation').addEventListener('click', () => {
    closeModal({ restoreFocus: false });
    requestMouseLook();
  });
}

function tryAdvanceToInterrogation() {
  if (!act2Ready(state)) {
    showToast(`<strong>The suspects are not ready to be contained.</strong> ${getObjective(state)}`, 4500);
    return;
  }
  if (!advanceAct(state, 3)) return;
  state.flags.act3Briefed = true;
  saveState();
  buildAct(3);
  showAct3Briefing();
}

function showAct3Briefing() {
  openModal({
    kicker: 'ACT III · CONFRONTATION',
    title: 'Separate questions. Shared pressure.',
    className: 'compact',
    closable: false,
    html: `
      <p class="lead">The three suspects have been kept apart. Whoever you question first will surrender a lead before comparing stories with the others.</p>
      <p>Use <strong>Ask</strong> to establish testimony. Use <strong>Present evidence</strong> to test a statement. Reactions change when corroborating evidence is already in your file.</p>
      <div class="rule"></div>
      <p>Speak to all three and catch at least one contradiction. A contradiction can expose guilt or resolve a red herring; the distinction is yours to prove.</p>
      <div class="modal-actions"><button id="begin-interrogations" class="btn primary" type="button">Begin questioning</button></div>
    `
  });
  $('#begin-interrogations').addEventListener('click', () => {
    closeModal({ restoreFocus: false });
    requestMouseLook();
  });
}

function tryAdvanceToAccusation() {
  if (!act3Ready(state)) {
    showToast(`<strong>The accusation lectern remains sealed.</strong> ${getObjective(state)}`, 4500);
    return;
  }
  if (!advanceAct(state, 4)) return;
  state.flags.act4Briefed = true;
  saveState();
  buildAct(4);
  showAct4Briefing();
}

function showAct4Briefing() {
  openModal({
    kicker: 'ACT IV · ACCUSATION',
    title: 'Name the killer. Prove the sequence.',
    className: 'compact',
    closable: false,
    html: `
      <p class="lead">Select one suspect and cite three to five collected case items. A proved accusation must establish motive, means, and opportunity, plus at least one direct keystone fact.</p>
      <p>A correct name without a sufficient chain is recorded as a lucky result. A wrong accusation closes the wrong door while the real culprit leaves Vale House.</p>
      <div class="modal-actions">
        <button id="review-before-accusing" class="btn secondary" type="button">Review case file</button>
        <button id="open-accusation" class="btn primary" type="button">Build accusation</button>
      </div>
    `
  });
  $('#review-before-accusing').addEventListener('click', () => openNotebook('connections'));
  $('#open-accusation').addEventListener('click', openAccusation);
}

let connectionMessage = '';

const FOCUS_DATA_ATTRIBUTES = [
  'data-tab',
  'data-case-id',
  'data-connect-id',
  'data-ask-topic',
  'data-present-evidence',
  'data-accuse-suspect',
  'data-citation-id'
];

function captureRenderFocus(root) {
  const active = document.activeElement;
  if (!active || !root?.contains(active)) return null;
  if (active.id) return { id: active.id };
  for (const attribute of FOCUS_DATA_ATTRIBUTES) {
    if (active.hasAttribute?.(attribute)) return { attribute, value: active.getAttribute(attribute) };
  }
  return null;
}

function restoreRenderFocus(root, descriptor) {
  if (!root || !descriptor) return;
  requestAnimationFrame(() => {
    let target = null;
    if (descriptor.id) {
      const candidate = document.getElementById(descriptor.id);
      if (candidate && root.contains(candidate)) target = candidate;
    } else if (descriptor.attribute) {
      target = [...root.querySelectorAll(`[${descriptor.attribute}]`)].find(
        (element) => element.getAttribute(descriptor.attribute) === descriptor.value
      );
    }
    target?.focus?.({ preventScroll: true });
  });
}

function openNotebook(tab = 'evidence') {
  activeNotebookTab = tab;
  selectedConnectionIds = selectedConnectionIds.filter((id) => hasAnyItem(state, id));
  openModal({
    kicker: 'DETECTIVE’S CASE FILE',
    title: 'Vale House · Elias Vale homicide',
    className: 'wide',
    html: '<div id="notebook-root"></div>'
  });
  renderNotebook();
}

function renderNotebook() {
  const root = $('#notebook-root');
  if (!root) return;
  const focusDescriptor = captureRenderFocus(root);
  root.innerHTML = `
    <div class="tabbar" role="tablist" aria-label="Case file sections">
      ${[
        ['evidence', `Evidence (${state.evidence.length})`],
        ['testimony', `Testimony (${state.testimony.length})`],
        ['connections', `Connections (${state.deductions.length})`],
        ['objectives', 'Objectives']
      ]
        .map(
          ([id, label]) => `<button class="tab-button" type="button" role="tab" data-tab="${id}" aria-selected="${activeNotebookTab === id}">${label}</button>`
        )
        .join('')}
    </div>
    <section id="notebook-panel" role="tabpanel"></section>
  `;
  root.querySelectorAll('[data-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      activeNotebookTab = button.dataset.tab;
      connectionMessage = '';
      renderNotebook();
    });
  });
  renderNotebookPanel();
  restoreRenderFocus(root, focusDescriptor);
}

function renderNotebookPanel() {
  const panel = $('#notebook-panel');
  if (!panel) return;
  if (activeNotebookTab === 'evidence') {
    panel.innerHTML = renderCaseList(state.evidence, 'No physical or documentary evidence has been logged yet.');
    bindCaseEntryButtons(panel);
    return;
  }
  if (activeNotebookTab === 'testimony') {
    panel.innerHTML = renderCaseList(state.testimony, 'No testimony has been recorded yet. Question the suspects in Act III.');
    bindCaseEntryButtons(panel);
    return;
  }
  if (activeNotebookTab === 'connections') {
    panel.innerHTML = renderConnectionsPanel();
    bindConnectionsPanel(panel);
    return;
  }
  panel.innerHTML = renderObjectivesPanel();
}

function renderCaseList(ids, emptyText) {
  if (!ids.length) return `<div class="empty-state">${emptyText}</div>`;
  return `
    <ul class="case-list">
      ${ids
        .map((id) => {
          const item = getItem(state, id);
          if (!item) return '';
          return `
            <li class="case-entry">
              <div>
                <p class="entry-kind">${item.kind}</p>
                <h3>${item.title}</h3>
                <button class="btn text-btn case-detail-button" type="button" data-case-id="${id}">Read full note</button>
              </div>
              <p>${item.summary}</p>
            </li>
          `;
        })
        .join('')}
    </ul>
  `;
}

function bindCaseEntryButtons(panel) {
  panel.querySelectorAll('[data-case-id]').forEach((button) => {
    button.addEventListener('click', () => {
      const item = getItem(state, button.dataset.caseId);
      if (!item) return;
      const parent = button.closest('.case-entry');
      const detail = parent.querySelector('.case-entry-detail');
      if (detail) {
        detail.remove();
        button.textContent = 'Read full note';
      } else {
        const paragraph = document.createElement('p');
        paragraph.className = 'case-entry-detail';
        paragraph.textContent = item.detail;
        parent.lastElementChild.insertAdjacentElement('afterend', paragraph);
        paragraph.style.gridColumn = '1 / -1';
        paragraph.style.padding = '0.55rem 0 0';
        paragraph.style.color = 'var(--paper)';
        button.textContent = 'Hide full note';
      }
    });
  });
}

function renderConnectionsPanel() {
  const allIds = caseItemIds(state);
  const selectable = allIds
    .map((id) => getItem(state, id))
    .filter(Boolean)
    .sort((a, b) => (a.act - b.act) || a.title.localeCompare(b.title));
  const deductions = state.deductions.map((id) => getItem(state, id)).filter(Boolean);
  const failures = Number(state.flags.connectionFailures || 0);
  const hint = failures >= 2
    ? `<div class="connection-result"><strong>Notebook hint:</strong> Pair the stopped watch with a house-system time record. Your priority report also belongs beside the object it analysed.</div>`
    : '';
  return `
    <div class="connection-layout">
      <div>
        <p class="lead">Select two collected case items. A valid connection must support a conclusion that would survive challenge, not merely suggest the same person.</p>
        <div class="connection-picker" aria-label="Collected case items">
          ${selectable
            .map(
              (item) => `<button class="connection-item" type="button" data-connection-id="${item.id}" aria-pressed="${selectedConnectionIds.includes(item.id)}">
                <span class="selection-mark" aria-hidden="true">${selectedConnectionIds.includes(item.id) ? '◆' : '◇'}</span>
                <span><strong>${item.title}</strong><br><small>${item.kind}</small></span>
              </button>`
            )
            .join('')}
        </div>
        <div class="modal-actions">
          <button id="clear-connection" class="btn secondary" type="button" ${selectedConnectionIds.length ? '' : 'disabled'}>Clear</button>
          <button id="make-connection" class="btn primary" type="button" ${selectedConnectionIds.length === 2 ? '' : 'disabled'}>Connect selected facts</button>
        </div>
        ${connectionMessage ? `<div class="connection-result" role="status">${connectionMessage}</div>` : ''}
        ${hint}
      </div>
      <div>
        <p class="eyebrow">DEDUCTIONS ON RECORD</p>
        ${deductions.length ? renderCaseList(state.deductions, '') : '<div class="empty-state">No defensible connections have been recorded.</div>'}
      </div>
    </div>
  `;
}

function bindConnectionsPanel(panel) {
  panel.querySelectorAll('[data-connection-id]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.dataset.connectionId;
      if (selectedConnectionIds.includes(id)) {
        selectedConnectionIds = selectedConnectionIds.filter((value) => value !== id);
      } else if (selectedConnectionIds.length < 2) {
        selectedConnectionIds.push(id);
      } else {
        selectedConnectionIds = [selectedConnectionIds[1], id];
      }
      connectionMessage = '';
      renderNotebook();
    });
  });
  $('#clear-connection')?.addEventListener('click', () => {
    selectedConnectionIds = [];
    connectionMessage = '';
    renderNotebook();
  });
  $('#make-connection')?.addEventListener('click', () => {
    const [a, b] = selectedConnectionIds;
    const result = tryConnection(state, a, b);
    if (result.ok) {
      connectionMessage = result.added
        ? `<strong>Deduction recorded:</strong> ${result.deduction.title}. ${result.deduction.summary}`
        : `<strong>Already recorded:</strong> ${result.deduction.title}.`;
      selectedConnectionIds = [];
      state.flags.connectionFailures = 0;
      saveState();
      updateHUD();
      showToast(`<strong>Connection made:</strong> ${result.deduction.title}`);
    } else {
      state.flags.connectionFailures = Number(state.flags.connectionFailures || 0) + 1;
      connectionMessage = `<strong>No defensible link:</strong> ${result.reason}`;
      saveState();
    }
    renderNotebook();
  });
  bindCaseEntryButtons(panel);
}

function renderObjectivesPanel() {
  const act1Done = Boolean(state.variant);
  const act2Done = state.act >= 3;
  const act3Done = state.act >= 4;
  const act4Done = Boolean(state.ending);
  const choices = [
    state.forensicPriority ? `Forensic priority: ${state.forensicPriority === 'toxicology' ? 'cordial toxicology' : 'clock mechanism'}` : null,
    state.searchPriority ? `First search: ${state.searchPriority}` : null,
    state.interviewFirst ? `First interview: ${SUSPECTS[state.interviewFirst].name}` : null,
    state.confrontationTone ? `Confrontation approach: ${state.confrontationTone}` : null
  ].filter(Boolean);
  return `
    <div class="objective-sheet">
      ${[
        [act1Done, 'Act I · Preserve the scene', act1Done ? 'Core physical sequence documented and forensic priority transmitted.' : getObjective(state)],
        [act2Done, 'Act II · Build the evidence chain', act2Done ? 'Records, tools, and two or more deductions established.' : state.act === 2 ? getObjective(state) : 'Locked until the forensic priority is chosen.'],
        [act3Done, 'Act III · Test the stories', act3Done ? 'All suspects questioned and at least one contradiction caught.' : state.act === 3 ? getObjective(state) : 'Locked until the investigation rooms are cleared.'],
        [act4Done, 'Act IV · Accuse with proof', act4Done ? state.ending.title : state.act === 4 ? getObjective(state) : 'Locked until interrogation requirements are met.']
      ]
        .map(
          ([complete, title, copy]) => `<div class="objective-row ${complete ? 'complete' : ''}">
            <span class="objective-icon" aria-hidden="true">${complete ? '◆' : '◇'}</span>
            <div><h3>${title}</h3><p>${copy}</p></div>
          </div>`
        )
        .join('')}
      <div class="rule"></div>
      <p class="eyebrow">BRANCH-AFFECTING DECISIONS</p>
      ${choices.length ? `<ul>${choices.map((choice) => `<li>${choice}</li>`).join('')}</ul>` : '<p>No branch decision has been recorded yet.</p>'}
      <p class="title-note">Current file: ${state.evidence.length} evidence items · ${state.testimony.length} testimony entries · ${state.deductions.length} deductions.</p>
    </div>
  `;
}

function openDialogue(suspectId) {
  const firstLead = recordFirstInterview(state, suspectId);
  if (firstLead) {
    const lead = getItem(state, firstLead);
    showToast(`<strong>First-interview lead:</strong> ${lead.title}`, 4200);
  }
  saveState();
  updateHUD();
  activeDialogue = {
    suspectId,
    mode: 'ask',
    tone: 'neutral',
    pendingTone: false,
    performanceRead: behavioralRead(suspectId, 'neutral'),
    response: firstLead
      ? `${SUSPECTS[suspectId].name} was questioned before the others could compare stories. ${getItem(state, firstLead).summary}`
      : `${SUSPECTS[suspectId].name} waits under a separate pool of light. Establish a statement with Ask, then test it with Present evidence.`
  };
  openModal({
    kicker: 'INTERROGATION',
    title: SUSPECTS[suspectId].name,
    className: 'interrogation',
    html: '<div id="dialogue-root"></div>',
    onClose: () => {
      stopCinematicCamera({ restore: true });
      activeDialogue = null;
    }
  });
  startCinematicCamera('dialogue', suspectId);
  triggerSuspectReaction(suspectId, firstLead ? 'guarded' : 'answer', 0.55, { speaking: false });
  renderDialogue();
}

function renderDialogue() {
  const root = $('#dialogue-root');
  if (!root || !activeDialogue) return;
  const focusDescriptor = captureRenderFocus(root);
  const suspectId = activeDialogue.suspectId;
  const suspect = SUSPECTS[suspectId];
  const dialogueState = state.dialogue[suspectId];
  const evidenceItems = state.evidence.map((id) => getItem(state, id)).filter(Boolean);
  root.innerHTML = `
    <div class="dialogue-layout">
      <aside class="suspect-file">
        <div class="suspect-monogram" aria-hidden="true">${suspect.monogram}</div>
        <div>
          <h3>${suspect.name}</h3>
          <p class="suspect-role">${suspect.role}</p>
          <p>${suspect.profile}</p>
          <p class="title-note">Asked: ${dialogueState.asked.length}/4 · Evidence presented: ${dialogueState.presented.length}</p>
        </div>
      </aside>
      <section class="dialogue-pane">
        <div class="performance-read" aria-label="Observed behaviour">
          <span>OBSERVED</span>
          <p>${activeDialogue.performanceRead}</p>
        </div>
        <div class="dialogue-response" data-tone="${activeDialogue.tone}" role="status" aria-live="polite">
          ${activeDialogue.response}
          ${activeDialogue.pendingTone ? renderToneChoice() : ''}
        </div>
        <div class="tabbar" role="tablist" aria-label="Interrogation mode">
          <button id="dialogue-ask-tab" class="tab-button" type="button" role="tab" aria-selected="${activeDialogue.mode === 'ask'}">Ask</button>
          <button id="dialogue-present-tab" class="tab-button" type="button" role="tab" aria-selected="${activeDialogue.mode === 'present'}">Present evidence</button>
        </div>
        <div class="dialogue-controls">
          ${activeDialogue.mode === 'ask'
            ? ASK_TOPICS[suspectId]
                .map(
                  (topic) => `<button class="dialogue-option ${dialogueState.asked.includes(topic.id) ? 'seen' : ''}" type="button" data-ask-topic="${topic.id}">${topic.label}</button>`
                )
                .join('')
            : `<div class="evidence-present-list">
                ${evidenceItems
                  .map(
                    (item) => `<button class="dialogue-option" type="button" data-present-evidence="${item.id}">
                      <strong>${item.title}</strong><br><small>${item.kind}</small>
                    </button>`
                  )
                  .join('')}
              </div>`}
        </div>
        <div class="modal-actions"><button id="close-interview" class="btn secondary" type="button">End this interview</button></div>
      </section>
    </div>
  `;

  $('#dialogue-ask-tab').addEventListener('click', () => {
    activeDialogue.mode = 'ask';
    renderDialogue();
  });
  $('#dialogue-present-tab').addEventListener('click', () => {
    activeDialogue.mode = 'present';
    renderDialogue();
  });
  root.querySelectorAll('[data-ask-topic]').forEach((button) => {
    button.addEventListener('click', () => handleAsk(suspectId, button.dataset.askTopic));
  });
  root.querySelectorAll('[data-present-evidence]').forEach((button) => {
    button.addEventListener('click', () => handlePresent(suspectId, button.dataset.presentEvidence));
  });
  $('#tone-measured')?.addEventListener('click', () => chooseConfrontationTone('measured'));
  $('#tone-pressure')?.addEventListener('click', () => chooseConfrontationTone('pressure'));
  $('#close-interview').addEventListener('click', () => {
    closeModal({ restoreFocus: false });
    requestMouseLook();
  });
  restoreRenderFocus(root, focusDescriptor);
}

function renderToneChoice() {
  return `
    <div class="rule"></div>
    <p class="eyebrow">CHOOSE THE CONFRONTATION APPROACH</p>
    <div class="choice-stack">
      <button id="tone-measured" class="choice-button" type="button">
        <span class="choice-symbol" aria-hidden="true">…</span>
        <span><strong>Measured · let the silence work</strong><small>Invite a precise correction and test what the suspect knows too early.</small></span>
      </button>
      <button id="tone-pressure" class="choice-button" type="button">
        <span class="choice-symbol" aria-hidden="true">!</span>
        <span><strong>Pressure · collapse the alibi now</strong><small>Force a physical reaction before the suspect can regain control.</small></span>
      </button>
    </div>
  `;
}

function handleAsk(suspectId, topicId) {
  const result = askQuestion(state, suspectId, topicId);
  if (!result) return;
  activeDialogue.response = result.text;
  activeDialogue.performanceRead = behavioralRead(suspectId, topicId);
  activeDialogue.tone = 'asked';
  activeDialogue.pendingTone = false;
  const guardedTopics = new Set(['motive', 'trial', 'accounts', 'conservatory']);
  triggerSuspectReaction(suspectId, guardedTopics.has(topicId) ? 'guarded' : 'answer', 0.78);
  saveState();
  updateHUD();
  renderDialogue();
}

function handlePresent(suspectId, evidenceId) {
  const result = presentEvidence(state, suspectId, evidenceId);
  if (!result) return;
  activeDialogue.response = result.text;
  activeDialogue.tone = result.tone || 'neutral';
  activeDialogue.pendingTone = Boolean(result.needsConfrontationTone);
  const reactionMap = {
    contradiction: 'contradiction',
    resolved: 'resolved',
    defensive: 'defensive',
    angry: 'anger',
    dismissive: 'defensive',
    'cleared-in-part': 'relief',
    'corroborated-in-part': 'resolved',
    generic: 'consider'
  };
  const readCue = result.contradiction
    ? 'contradiction'
    : result.tone === 'resolved' || result.tone === 'cleared-in-part' || result.tone === 'corroborated-in-part'
      ? 'resolved'
      : result.tone === 'angry'
        ? 'anger'
        : result.tone === 'defensive' || result.tone === 'dismissive'
          ? 'defensive'
          : 'generic';
  activeDialogue.performanceRead = behavioralRead(suspectId, readCue);
  triggerSuspectReaction(suspectId, reactionMap[result.tone] || 'consider', result.contradiction ? 1.15 : 0.86);
  saveState();
  updateHUD();
  if (result.contradiction) {
    const item = result.testimonyId ? getItem(state, result.testimonyId) : null;
    if (suspectId === 'mara' && !state.contradictions.includes(state.variant)) {
      showToast(`<strong>Contradiction caught · red herring resolved:</strong> ${item?.title || SUSPECTS[suspectId].name}. The lectern is open, but this does not prove the killer’s chain.`, 5400);
    } else {
      showToast(`<strong>Contradiction caught:</strong> ${item?.title || SUSPECTS[suspectId].name}`, 4500);
    }
  }
  renderDialogue();
}

function chooseConfrontationTone(tone) {
  const itemId = recordConfrontationTone(state, tone);
  if (!itemId) return;
  const item = getItem(state, itemId);
  activeDialogue.pendingTone = false;
  activeDialogue.tone = 'contradiction';
  activeDialogue.response += `<br><br><strong>${item.title}.</strong> ${item.summary}`;
  activeDialogue.performanceRead = behavioralRead(activeDialogue.suspectId, 'contradiction');
  triggerSuspectReaction(activeDialogue.suspectId, tone === 'measured' ? 'slip' : 'break', tone === 'measured' ? 1 : 1.2);
  saveState();
  updateHUD();
  showToast(`<strong>Confrontation result:</strong> ${item.title}`, 4300);
  renderDialogue();
}

function openAccusation() {
  if (state.act !== 4 || state.ending) {
    if (state.ending) showEnding(state.ending);
    return;
  }
  openModal({
    kicker: 'FINAL ACCUSATION',
    title: 'Motive · Means · Opportunity',
    className: 'wide accusation-cinematic',
    html: '<div id="accusation-root"></div>',
    onClose: () => stopCinematicCamera({ restore: true })
  });
  startCinematicCamera('accusation', accusationDraft.suspectId);
  if (accusationDraft.suspectId) triggerSuspectReaction(accusationDraft.suspectId, 'guarded', 0.5, { speaking: false });
  renderAccusation();
}

function renderAccusation() {
  const root = $('#accusation-root');
  if (!root) return;
  const focusDescriptor = captureRenderFocus(root);
  accusationDraft.selectedIds = accusationDraft.selectedIds.filter((id) => hasAnyItem(state, id)).slice(0, 5);
  const selectedSuspect = accusationDraft.suspectId;
  const coverage = selectedSuspect
    ? accusationCoverage(state, selectedSuspect, accusationDraft.selectedIds)
    : { motive: false, means: false, opportunity: false, direct: false };
  const items = caseItemIds(state)
    .map((id) => getItem(state, id))
    .filter(Boolean)
    .sort((a, b) => (a.act - b.act) || a.kind.localeCompare(b.kind) || a.title.localeCompare(b.title));
  root.innerHTML = `
    <p class="lead">Choose one suspect, then cite three to five case items. The lectern evaluates only the facts you cite—not everything you happened to collect.</p>
    <div class="accusation-layout">
      <div>
        <p class="eyebrow">ACCUSED</p>
        <div class="suspect-selector">
          ${Object.entries(SUSPECTS)
            .map(
              ([id, suspect]) => `<button class="suspect-choice" type="button" data-accuse-suspect="${id}" aria-pressed="${selectedSuspect === id}">
                <strong>${suspect.name}</strong><br><small>${suspect.role}</small>
              </button>`
            )
            .join('')}
        </div>
        <div class="rule"></div>
        <p class="eyebrow">CITED CHAIN</p>
        <div class="coverage-strip" aria-label="Accusation coverage">
          ${renderCoverageChip('Motive', coverage.motive)}
          ${renderCoverageChip('Means', coverage.means)}
          ${renderCoverageChip('Opportunity', coverage.opportunity)}
          ${renderCoverageChip('Direct fact', coverage.direct)}
        </div>
        <p class="title-note">${accusationDraft.selectedIds.length}/5 citations selected. At least 3 are required.</p>
        ${selectedSuspect ? `<div class="tribunal-read"><span>ROOM READ</span><p>${behavioralRead(selectedSuspect, accusationDraft.selectedIds.length ? 'defensive' : 'neutral')}</p></div>` : ''}
      </div>
      <div>
        <p class="eyebrow">SUPPORTING EVIDENCE</p>
        <div class="citation-list" aria-label="Citable case items">
          ${items
            .map((item) => {
              const checked = accusationDraft.selectedIds.includes(item.id);
              const disabled = !checked && accusationDraft.selectedIds.length >= 5;
              return `<label class="citation-row">
                <input type="checkbox" data-citation-id="${item.id}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} />
                <span><strong>${item.title}</strong><small>${item.kind} · Act ${item.act}</small></span>
              </label>`;
            })
            .join('')}
        </div>
      </div>
    </div>
    <div class="modal-actions">
      <button id="accusation-review-file" class="btn secondary" type="button">Review case file</button>
      <button id="submit-accusation" class="btn primary" type="button" ${selectedSuspect && accusationDraft.selectedIds.length >= 3 ? '' : 'disabled'}>Submit accusation</button>
    </div>
  `;
  root.querySelectorAll('[data-accuse-suspect]').forEach((button) => {
    button.addEventListener('click', () => {
      accusationDraft.suspectId = button.dataset.accuseSuspect;
      if (cameraDirector?.mode === 'accusation') cameraDirector.focusId = accusationDraft.suspectId;
      suspectModels.forEach((rig, id) => {
        triggerSuspectReaction(id, id === accusationDraft.suspectId ? 'accused' : 'consider', id === accusationDraft.suspectId ? 0.82 : 0.3, { speaking: false });
      });
      renderAccusation();
    });
  });
  root.querySelectorAll('[data-citation-id]').forEach((checkbox) => {
    checkbox.addEventListener('change', () => {
      const id = checkbox.dataset.citationId;
      if (checkbox.checked) {
        if (accusationDraft.selectedIds.length < 5) accusationDraft.selectedIds.push(id);
      } else {
        accusationDraft.selectedIds = accusationDraft.selectedIds.filter((value) => value !== id);
      }
      if (accusationDraft.suspectId) triggerSuspectReaction(accusationDraft.suspectId, checkbox.checked ? 'defensive' : 'consider', 0.42, { speaking: false });
      renderAccusation();
    });
  });
  $('#accusation-review-file').addEventListener('click', () => {
    stopCinematicCamera({ restore: true });
    openNotebook('connections');
  });
  $('#submit-accusation').addEventListener('click', openAccusationConfirmation);
  restoreRenderFocus(root, focusDescriptor);
}

function renderCoverageChip(label, met) {
  return `<span class="coverage-chip ${met ? 'met' : ''}">${met ? '◆' : '◇'} ${label}</span>`;
}

function openAccusationConfirmation() {
  const suspect = SUSPECTS[accusationDraft.suspectId];
  if (!suspect || accusationDraft.selectedIds.length < 3) return;
  const cited = accusationDraft.selectedIds.map((id) => getItem(state, id)).filter(Boolean);
  triggerSuspectReaction(accusationDraft.suspectId, 'accused', 1, { speaking: false });
  openModal({
    kicker: 'FINAL CHECK',
    title: `Accuse ${suspect.name}?`,
    className: 'compact accusation-cinematic accusation-confirmation',
    onClose: () => stopCinematicCamera({ restore: true }),
    html: `
      <p class="lead">This closes the case. The accusation will be judged only on the following cited chain:</p>
      <ul>${cited.map((item) => `<li><strong>${item.title}</strong> — ${item.summary}</li>`).join('')}</ul>
      <div class="modal-actions">
        <button id="return-to-accusation" class="btn secondary" type="button">Revise citations</button>
        <button id="confirm-accusation" class="btn danger" type="button">Make final accusation</button>
      </div>
    `
  });
  $('#return-to-accusation').addEventListener('click', openAccusation);
  $('#confirm-accusation').addEventListener('click', commitAccusation);
}

function updateFinalLecternHotspot() {
  const lectern = hotspots.find((entry) => entry.id === 'final_lectern');
  if (lectern) lectern.label = state.ending ? 'Review the resolution' : 'Make the accusation';
}

function commitAccusation() {
  const result = evaluateAccusation(state, accusationDraft.suspectId, accusationDraft.selectedIds);
  state.ending = result;
  saveState();
  stopCinematicCamera({ restore: false });
  updateFinalLecternHotspot();
  applyEndingScene(result, { immediate: false });
  showEnding(result);
  updateHUD();
}

function showEnding(result) {
  if (!result) return;
  const palette = endingScenePalette(result.type);
  const stats = completionStats(state);
  const cited = (result.selectedIds || []).map((id) => getItem(state, id)).filter(Boolean);
  openModal({
    kicker: `${palette.symbol} ${palette.label}`,
    title: result.title,
    className: 'wide ending-cinematic',
    closable: true,
    html: `
      <div class="ending-panel">
        <div class="ending-symbol" aria-hidden="true"><span>${palette.symbol}</span></div>
        <p class="eyebrow">${palette.label}</p>
        <h3>${result.title}</h3>
        <p class="ending-copy">${result.text}</p>
        <div class="stats-line">
          <span>${stats.evidence} evidence</span>
          <span>${stats.testimony} testimony</span>
          <span>${stats.deductions} deductions</span>
          <span>${stats.choices} branch choices</span>
          <span>${stats.playMinutes} min recorded</span>
        </div>
        <div class="rule"></div>
        <p class="eyebrow">CITED AT THE LECTERN</p>
        <p>${cited.length ? cited.map((item) => item.title).join(' · ') : 'No valid citations were recorded.'}</p>
        <div class="modal-actions">
          <button id="ending-case-file" class="btn secondary" type="button">Review full case file</button>
          <button id="ending-title" class="btn secondary" type="button">Return to title</button>
          <button id="ending-new-case" class="btn primary" type="button">Begin new case</button>
        </div>
      </div>
    `
  });
  $('#ending-case-file').addEventListener('click', () => openNotebook('objectives'));
  $('#ending-title').addEventListener('click', () => {
    closeModal({ restoreFocus: false });
    endingDirector = null;
    showTitle();
  });
  $('#ending-new-case').addEventListener('click', () => {
    closeModal({ restoreFocus: false });
    beginNewCase();
  });
}

let endingSceneGroup = null;

function resetSuspectStaging() {
  suspectModels.forEach((rig) => {
    rig.root.position.copy(rig.basePosition);
    rig.root.rotation.set(0, rig.baseRotation, 0);
    rig.root.scale.setScalar(1);
    rig.performance.position.set(0, 0, 0);
    rig.performance.rotation.set(0, 0, 0);
    rig.performance.scale.setScalar(1);
    rig.reaction = null;
    rig.speakingUntil = 0;
    rig.legs.forEach(({ upper, lower }) => {
      const upperRest = upper.pivot.userData.restRotation;
      const lowerRest = lower.pivot.userData.restRotation;
      if (upperRest) upper.pivot.rotation.set(upperRest.x, upperRest.y, upperRest.z);
      if (lowerRest) lower.pivot.rotation.set(lowerRest.x, lowerRest.y, lowerRest.z);
    });
  });
}

function disposeEndingSceneGroup() {
  if (!endingSceneGroup) return;
  endingSceneGroup.traverse((object) => {
    object.geometry?.dispose?.();
    const objectMaterials = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
    objectMaterials.forEach((material) => {
      material.map?.dispose?.();
      material.dispose?.();
    });
  });
  world.remove(endingSceneGroup);
  endingSceneGroup = null;
}

function applyEndingScene(result, { immediate = false } = {}) {
  if (!scene || !result) return;
  disposeEndingSceneGroup();
  resetSuspectStaging();
  endingSceneGroup = new THREE.Group();
  endingSceneGroup.name = 'Ending tableau';
  world.add(endingSceneGroup);
  const actualCulprit = result.culprit;
  const accused = result.suspectId;
  const culpritRig = suspectModels.get(actualCulprit);
  const accusedRig = suspectModels.get(accused);

  if (result.type === 'correct-sufficient') {
    scene.background.set(0x102126);
    scene.fog.color.set(0x102126);
    scene.fog.density = 0.024;
    const light = new THREE.SpotLight(0xf0c778, 8, 15, Math.PI / 8, 0.42, 1.3);
    const target = culpritRig?.basePosition || performanceScratch.v1.set(0, 0, -4);
    light.position.set(target.x, 5.2, target.z + 1.2);
    light.target.position.set(target.x, 1.4, target.z);
    endingSceneGroup.add(light, light.target);
    const label = makeTextSprite('CASE PROVED', { width: 4.2, height: 0.65, fontSize: 42 });
    label.position.set(0, 4.7, -5.8);
    endingSceneGroup.add(label);
  } else if (result.type === 'correct-insufficient') {
    scene.background.set(0x0c171a);
    scene.fog.color.set(0x0c171a);
    scene.fog.density = 0.036;
    const lightA = new THREE.PointLight(0xd6aa68, 2.2, 9);
    lightA.position.set(-2.2, 3.6, -1.5);
    const lightB = new THREE.PointLight(0x77aeb8, 2.2, 9);
    lightB.position.set(2.2, 3.6, -1.5);
    endingSceneGroup.add(lightA, lightB);
    const label = makeTextSprite('RIGHT NAME · WEAK CHAIN', { width: 5.3, height: 0.65, fontSize: 34 });
    label.position.set(0, 4.7, -5.8);
    endingSceneGroup.add(label);
  } else {
    scene.background.set(0x030709);
    scene.fog.color.set(0x030709);
    scene.fog.density = 0.055;
    const falseLight = new THREE.SpotLight(0xa7b9bc, 3.0, 12, Math.PI / 7, 0.55, 1.4);
    falseLight.position.set(0, 4.6, -0.8);
    falseLight.target.position.set(accusedRig?.basePosition.x || 0, 1.1, -3.0);
    const exitLight = new THREE.PointLight(0xd6a35c, 3.8, 8);
    exitLight.position.set(7.2, 2.0, -5.2);
    endingSceneGroup.add(falseLight, falseLight.target, exitLight);
    const label = makeTextSprite('THE WRONG DOOR CLOSES', { width: 5.1, height: 0.65, fontSize: 34 });
    label.position.set(0, 4.7, -5.8);
    endingSceneGroup.add(label);
  }

  endingDirector = {
    result,
    elapsed: immediate ? 99 : 0,
    duration: result.type === 'incorrect' ? 5.4 : 4.2,
    cameraStart: camera.position.clone(),
    cameraStartQuaternion: camera.quaternion.clone(),
    targetCamera: new THREE.Vector3(0, 2.08, 3.85),
    targetLook: new THREE.Vector3(0, 1.62, -3.75),
    culpritRig,
    accusedRig,
    settled: false
  };
  triggerSuspectReaction(accused, 'accused', result.type === 'incorrect' ? 1.1 : 0.86, { speaking: false });
  if (actualCulprit !== accused) triggerSuspectReaction(actualCulprit, 'slip', 1.05, { speaking: false });
  if (immediate) updateEndingDirector(0);
}

function smoothStep01(value) {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

function updateEndingDirector(delta) {
  if (!endingDirector) return;
  const director = endingDirector;
  director.elapsed += delta;
  const t = director.elapsed >= 90 ? 1 : clamp(director.elapsed / director.duration, 0, 1);
  const reveal = smoothStep01(clamp((t - 0.08) / 0.62, 0, 1));
  // The dossier appears immediately, so establish its matching portrait within
  // roughly one second rather than tying the camera move to the full tableau.
  const cameraEase = smoothStep01(clamp(director.elapsed / 0.92, 0, 1));
  const { result, culpritRig, accusedRig } = director;

  suspectModels.forEach((rig, id) => {
    const base = rig.basePosition;
    let targetX = base.x;
    let targetZ = base.z;
    let targetScale = 1;
    let targetRotation = rig.baseRotation;
    if (result.type === 'correct-sufficient') {
      if (id === result.culprit) {
        targetZ = base.z + 0.72;
        targetScale = 1.075;
      } else {
        targetScale = 0.94;
        targetRotation = normalizeAngle(rig.baseRotation + Math.sign(base.x || 1) * 0.08);
      }
    } else if (result.type === 'correct-insufficient') {
      if (id === result.culprit) {
        targetX = base.x + (base.x >= 0 ? 0.58 : -0.58);
        targetZ = base.z + 0.18;
      } else {
        targetScale = 0.965;
      }
    } else {
      if (id === result.suspectId) {
        targetX = base.x * 0.36;
        targetZ = -3.0;
        targetScale = 1.04;
      }
      if (id === result.culprit) {
        targetX = 6.55;
        targetZ = -5.05;
        targetRotation = Math.PI / 2;
        targetScale = 0.93;
      }
    }
    rig.root.position.set(
      THREE.MathUtils.lerp(base.x, targetX, reveal),
      base.y,
      THREE.MathUtils.lerp(base.z, targetZ, reveal)
    );
    rig.root.scale.setScalar(THREE.MathUtils.lerp(1, targetScale, reveal));
    rig.root.rotation.y = dampAngle(rig.root.rotation.y, targetRotation, director.elapsed >= 90 ? 100 : 4.2, Math.max(delta, 0.016));

    if (!rig.seated && !state.settings.reduceMotion) {
      const travel = Math.hypot(targetX - base.x, targetZ - base.z);
      const walkEnvelope = Math.sin(clamp(reveal, 0, 1) * Math.PI) * Math.min(1, travel / 2.5);
      const stride = Math.sin(reveal * Math.PI * 7) * 0.23 * walkEnvelope;
      rig.legs[0].upper.pivot.rotation.x = (rig.legs[0].upper.pivot.userData.restRotation?.x || 0) + stride;
      rig.legs[1].upper.pivot.rotation.x = (rig.legs[1].upper.pivot.userData.restRotation?.x || 0) - stride;
      rig.legs[0].lower.pivot.rotation.x = Math.max(0, -stride) * 0.5;
      rig.legs[1].lower.pivot.rotation.x = Math.max(0, stride) * 0.5;
      rig.performance.position.y = Math.abs(Math.sin(reveal * Math.PI * 7)) * 0.022 * walkEnvelope;
    }
  });

  let focusRig = culpritRig;
  if (result.type === 'incorrect') focusRig = t < 0.64 ? accusedRig : culpritRig;
  if (focusRig) {
    // Reuse the proven interrogation portrait geometry: a close, actor-relative
    // lens keeps the subject in the open left third beside the ending dossier.
    director.targetCamera.set(
      focusRig.root.position.x + focusRig.profile.shotSide * 1.18,
      focusRig.root.position.y + 2.34,
      focusRig.root.position.z + 2.34
    );
    focusRig.head.getWorldPosition(director.targetLook);
    const shotDx = director.targetLook.x - director.targetCamera.x;
    const shotDz = director.targetLook.z - director.targetCamera.z;
    const shotLength = Math.hypot(shotDx, shotDz) || 1;
    const frameAmount = result.type === 'incorrect' && t >= 0.64 ? 1.15 : 1.08;
    director.targetLook.x -= (shotDz / shotLength) * frameAmount;
    director.targetLook.z -= (-shotDx / shotLength) * frameAmount;
    director.targetLook.y += 0.02;
  }
  performanceScratch.lookObject.position.copy(director.targetCamera);
  performanceScratch.lookObject.lookAt(director.targetLook);
  performanceScratch.q1.copy(performanceScratch.lookObject.quaternion);
  if (director.elapsed >= 90) {
    camera.position.copy(director.targetCamera);
    camera.quaternion.copy(performanceScratch.q1);
  } else if (cameraEase < 0.995) {
    camera.position.lerpVectors(director.cameraStart, director.targetCamera, cameraEase);
    camera.quaternion.copy(director.cameraStartQuaternion).slerp(performanceScratch.q1, cameraEase);
  } else {
    const cameraAlpha = 1 - Math.exp(-Math.max(delta, 0.016) * 2.8);
    camera.position.lerp(director.targetCamera, cameraAlpha);
    camera.quaternion.slerp(performanceScratch.q1, cameraAlpha);
  }

  if (t >= 1 && !director.settled) {
    director.settled = true;
    suspectModels.forEach((rig) => {
      rig.performance.position.y = 0;
      rig.legs.forEach(({ upper, lower }) => {
        const upperRest = upper.pivot.userData.restRotation;
        const lowerRest = lower.pivot.userData.restRotation;
        if (upperRest) upper.pivot.rotation.set(upperRest.x, upperRest.y, upperRest.z);
        if (lowerRest) lower.pivot.rotation.set(lowerRest.x, lowerRest.y, lowerRest.z);
      });
    });
  }
}

function openSettings() {
  openModal({
    kicker: 'DISPLAY & ACCESSIBILITY',
    title: 'Scene settings',
    className: 'compact',
    html: `
      <div class="settings-grid">
        <div class="setting-row">
          <div><label for="quality-select">Rendering quality</label><p>Auto begins balanced and drops resolution or shadows if sustained frame rate is low.</p></div>
          <div class="setting-control">
            <select id="quality-select">
              <option value="auto" ${state.settings.quality === 'auto' ? 'selected' : ''}>Auto</option>
              <option value="high" ${state.settings.quality === 'high' ? 'selected' : ''}>High</option>
              <option value="balanced" ${state.settings.quality === 'balanced' ? 'selected' : ''}>Balanced</option>
              <option value="low" ${state.settings.quality === 'low' ? 'selected' : ''}>Low</option>
            </select>
          </div>
        </div>
        <div class="setting-row">
          <div><span class="setting-label">Reduced motion</span><p>Disables decorative pulse and title-camera motion. First-person head bob is never used.</p></div>
          <div class="setting-control"><label class="toggle"><input id="reduce-motion" type="checkbox" ${state.settings.reduceMotion ? 'checked' : ''} /> <span>Reduce motion</span></label></div>
        </div>
        <div class="setting-row">
          <div><span class="setting-label">Larger interface text</span><p>Increases notebook, dialogue, and control text while preserving the 3D field of view.</p></div>
          <div class="setting-control"><label class="toggle"><input id="large-text" type="checkbox" ${state.settings.largeText ? 'checked' : ''} /> <span>Large text</span></label></div>
        </div>
        <div class="setting-row">
          <div><label for="sensitivity-range">Mouse sensitivity</label><p>Adjusts first-person look speed.</p></div>
          <div class="setting-control"><input id="sensitivity-range" type="range" min="0.001" max="0.0045" step="0.0001" value="${state.settings.sensitivity}" /></div>
        </div>
      </div>
      <div class="modal-actions">
        ${state.started && dom.title.classList.contains('hidden') ? '<button id="settings-title" class="btn secondary" type="button">Return to title</button>' : ''}
        ${state.started ? '<button id="settings-reset" class="btn danger" type="button">Erase case save</button>' : ''}
        <button id="settings-done" class="btn primary" type="button">Apply and close</button>
      </div>
    `
  });
  $('#quality-select').addEventListener('change', (event) => applyQuality(event.target.value));
  $('#reduce-motion').addEventListener('change', (event) => {
    state.settings.reduceMotion = event.target.checked;
    applyAccessibilitySettings();
    saveState();
  });
  $('#large-text').addEventListener('change', (event) => {
    state.settings.largeText = event.target.checked;
    applyAccessibilitySettings();
    saveState();
  });
  $('#sensitivity-range').addEventListener('input', (event) => {
    state.settings.sensitivity = Number(event.target.value);
    saveState();
  });
  $('#settings-title')?.addEventListener('click', () => {
    closeModal({ restoreFocus: false });
    showTitle();
  });
  $('#settings-reset')?.addEventListener('click', openResetConfirmation);
  $('#settings-done').addEventListener('click', () => {
    closeModal({ restoreFocus: false });
    if (state.started && dom.title.classList.contains('hidden') && !state.ending) requestMouseLook();
  });
}

function openResetConfirmation() {
  openModal({
    kicker: 'ERASE LOCAL SAVE',
    title: 'Remove all case progress?',
    className: 'compact',
    html: `
      <p class="lead">This deletes the local autosave, including branch choices, evidence, dialogue, and ending state.</p>
      <div class="modal-actions">
        <button id="reset-cancel" class="btn secondary" type="button">Cancel</button>
        <button id="reset-confirm" class="btn danger" type="button">Erase save</button>
      </div>
    `
  });
  $('#reset-cancel').addEventListener('click', openSettings);
  $('#reset-confirm').addEventListener('click', () => {
    clearSave();
    state = createInitialState();
    accusationDraft = { suspectId: null, selectedIds: [] };
    closeModal({ restoreFocus: false });
    buildAct(1, { preview: true });
    showTitle();
    showToast('<strong>Local case save erased.</strong>');
  });
}

function openControls() {
  openModal({
    kicker: 'CONTROLS',
    title: 'Investigation controls',
    className: 'compact',
    html: `
      <div class="controls-grid">
        <div class="control-row"><span>Move</span><span><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd></span></div>
        <div class="control-row"><span>Move faster</span><span><kbd>Shift</kbd></span></div>
        <div class="control-row"><span>Look</span><span>Mouse</span></div>
        <div class="control-row"><span>Inspect focused hotspot</span><span><kbd>E</kbd> or click</span></div>
        <div class="control-row"><span>Open case file</span><span><kbd>N</kbd></span></div>
        <div class="control-row"><span>Open controls</span><span><kbd>C</kbd></span></div>
        <div class="control-row"><span>Toggle fullscreen</span><span><kbd>F</kbd></span></div>
        <div class="control-row"><span>Release mouse / close UI</span><span><kbd>Esc</kbd></span></div>
        <div class="control-row"><span>Navigate all UI</span><span><kbd>Tab</kbd> / <kbd>Enter</kbd></span></div>
      </div>
      <div class="rule"></div>
      <p>Evidence and exits use a diamond marker and text prompt. Suspects are directly interactable: focus the person and press <kbd>E</kbd> or click. Clue state is never communicated by colour alone. The case file, dialogue tree, settings, and accusation interface are fully keyboard-operable.</p>
      <div class="modal-actions"><button id="controls-done" class="btn primary" type="button">Return</button></div>
    `
  });
  $('#controls-done').addEventListener('click', () => {
    closeModal({ restoreFocus: false });
    if (state.started && dom.title.classList.contains('hidden') && !state.ending) requestMouseLook();
  });
}

function updatePlayerMovement(delta) {
  if (
    !state.started ||
    state.ending ||
    modalOpen ||
    (document.pointerLockElement !== dom.canvas && !QA_MODE) ||
    !dom.title.classList.contains('hidden')
  ) {
    return;
  }
  let forwardInput = 0;
  let sideInput = 0;
  if (keys.has('KeyW')) forwardInput += 1;
  if (keys.has('KeyS')) forwardInput -= 1;
  if (keys.has('KeyD')) sideInput += 1;
  if (keys.has('KeyA')) sideInput -= 1;
  if (!forwardInput && !sideInput) return;

  const length = Math.hypot(forwardInput, sideInput) || 1;
  forwardInput /= length;
  sideInput /= length;
  const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 4.35 : 2.85;
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  movement.x = (forwardX * forwardInput + rightX * sideInput) * speed * delta;
  movement.z = (forwardZ * forwardInput + rightZ * sideInput) * speed * delta;

  const nextX = camera.position.x + movement.x;
  const nextZ = camera.position.z + movement.z;
  if (!isBlocked(nextX, camera.position.z)) camera.position.x = nextX;
  if (!isBlocked(camera.position.x, nextZ)) camera.position.z = nextZ;
  camera.position.y = 1.65;
}

function isBlocked(x, z) {
  const radius = 0.33;
  if (
    x < sceneBounds.minX + radius ||
    x > sceneBounds.maxX - radius ||
    z < sceneBounds.minZ + radius ||
    z > sceneBounds.maxZ - radius
  ) {
    return true;
  }
  return colliders.some(
    (collider) =>
      x > collider.minX - radius &&
      x < collider.maxX + radius &&
      z > collider.minZ - radius &&
      z < collider.maxZ + radius
  );
}

function updateHotspots(elapsed) {
  markerPulse += elapsed;
  const animateMarkers = !state.settings.reduceMotion;
  hotspots.forEach((hotspot, index) => {
    if (!hotspot.active) return;
    hotspot.group.quaternion.copy(camera.quaternion);
    const targetScale = activeHotspot === hotspot ? 1.25 : 1;
    if (animateMarkers) {
      hotspot.group.position.y = hotspot.baseY + Math.sin(markerPulse * 2.1 + index) * 0.035;
      hotspotScaleScratch.setScalar(targetScale);
      hotspot.group.scale.lerp(hotspotScaleScratch, Math.min(1, elapsed * 12));
    } else {
      hotspot.group.position.y = hotspot.baseY;
      hotspot.group.scale.setScalar(targetScale);
    }
  });
}

function updateActiveHotspot() {
  if (
    !state.started ||
    modalOpen ||
    (document.pointerLockElement !== dom.canvas && !QA_MODE) ||
    !dom.title.classList.contains('hidden') ||
    state.ending
  ) {
    setActiveHotspot(null);
    return;
  }
  raycaster.setFromCamera({ x: 0, y: 0 }, camera);
  const hits = raycaster.intersectObjects(interactableMeshes, false);
  let candidate = null;
  for (const hit of hits) {
    const hotspot = hit.object.userData.hotspot;
    if (!hotspot?.active) continue;
    const distance = camera.position.distanceTo(hotspot.group.position);
    if (distance <= hotspot.range + 0.9) {
      candidate = hotspot;
      candidate.distance = distance;
      break;
    }
  }
  setActiveHotspot(candidate);
}

function setActiveHotspot(hotspot) {
  activeHotspot = hotspot;
  focusedSuspectId = hotspot?.id?.startsWith('suspect_') ? hotspot.id.slice('suspect_'.length) : null;
  dom.reticle.classList.toggle('active', Boolean(hotspot));
  if (!hotspot) {
    dom.prompt.classList.add('hidden');
    dom.prompt.textContent = '';
    return;
  }
  const closeEnough = hotspot.distance <= hotspot.range;
  dom.prompt.innerHTML = closeEnough
    ? `<strong>E</strong> · ${hotspot.label}`
    : `<strong>Move closer</strong> · ${hotspot.label}`;
  dom.prompt.classList.remove('hidden');
}

function interactWithFocus() {
  if (!activeHotspot?.active) return;
  const distance = camera.position.distanceTo(activeHotspot.group.position);
  if (distance > activeHotspot.range) {
    showToast('<strong>Move closer.</strong> The detail is outside inspection range.', 2200);
    return;
  }
  activeHotspot.action();
}

function updateAnimatedSystems(delta) {
  animatedSystems.forEach((system) => {
    if (system.type === 'rain' && !state.settings.reduceMotion) {
      const attribute = system.object.geometry.attributes.position;
      const array = attribute.array;
      for (let i = 0; i < array.length; i += 3) {
        array[i + 1] -= system.speed * delta;
        if (array[i + 1] < 0) array[i + 1] = system.height;
      }
      attribute.needsUpdate = true;
    } else if (system.type === 'dust' && !state.settings.reduceMotion) {
      system.object.rotation.y += delta * system.speed;
    } else if (system.type === 'suspect') {
      updateSuspectPerformance(system.rig, delta);
    }
  });

  if (interrogationFillLight) {
    const focusedRig = activeDialogue ? suspectModels.get(activeDialogue.suspectId) : null;
    const baseIntensity = interrogationFillLight.userData.baseIntensity || interrogationFillLight.intensity;
    const targetIntensity = focusedRig ? baseIntensity * 2.1 : baseIntensity;
    interrogationFillLight.intensity = dampValue(interrogationFillLight.intensity, targetIntensity, 4, delta);
    if (focusedRig) {
      focusedRig.head.getWorldPosition(performanceScratch.v1);
      performanceScratch.v2.copy(performanceScratch.v1).add(performanceScratch.v3.set(-focusedRig.profile.shotSide * 0.8, 0.65, 1.1));
      interrogationFillLight.position.lerp(performanceScratch.v2, 1 - Math.exp(-delta * 4.2));
    }
  }
}

function updateTitleCamera(delta) {
  if (dom.title.classList.contains('hidden') || state.settings.reduceMotion || cameraDirector || endingDirector) return;
  titleCameraPhase += delta * 0.12;
  const radius = state.act === 1 ? 4.8 : 5.6;
  camera.position.x = Math.sin(titleCameraPhase) * 0.7;
  camera.position.y = 1.85 + Math.sin(titleCameraPhase * 0.7) * 0.06;
  camera.position.z = radius;
  camera.lookAt(0, 1.5, state.act === 1 ? -2.6 : -2.0);
  yaw = camera.rotation.y;
  pitch = camera.rotation.x;
}

function updatePerformance(delta) {
  const fps = 1 / Math.max(delta, 0.0001);
  fpsWindow.push(fps);
  if (fpsWindow.length > 120) fpsWindow.shift();
  fpsDisplayTimer += delta;
  if (fpsDisplayTimer < 0.5) return;

  const sampleSeconds = fpsDisplayTimer;
  const average = fpsWindow.reduce((sum, value) => sum + value, 0) / Math.max(1, fpsWindow.length);
  dom.fpsLabel.textContent = `${Math.round(average)} FPS`;
  fpsDisplayTimer = 0;

  if (state.settings.quality !== 'auto' || performance.now() - bootTime <= 8000 || fpsWindow.length < 90) {
    autoQualityStableSeconds = 0;
    autoQualityRecoverySeconds = 0;
    return;
  }

  autoQualityAssessed = true;
  if (!state.flags.performanceFallback) {
    autoQualityStableSeconds = average < 48 ? autoQualityStableSeconds + sampleSeconds : Math.max(0, autoQualityStableSeconds - sampleSeconds * 1.5);
    if (autoQualityStableSeconds >= 5) {
      state.flags.performanceFallback = true;
      autoQualityStableSeconds = 0;
      autoQualityRecoverySeconds = 0;
      applyQuality('auto', { persist: false });
      saveState();
      showToast('<strong>Performance fallback enabled.</strong> Pixel ratio and shadows were reduced to protect frame rate.', 5000);
    }
  } else {
    autoQualityRecoverySeconds = average >= 58 ? autoQualityRecoverySeconds + sampleSeconds : Math.max(0, autoQualityRecoverySeconds - sampleSeconds * 1.25);
    if (autoQualityRecoverySeconds >= 18) {
      state.flags.performanceFallback = false;
      autoQualityRecoverySeconds = 0;
      autoQualityStableSeconds = 0;
      applyQuality('auto', { persist: false });
      saveState();
      if (effectiveQuality !== 'low') showToast('<strong>Rendering quality restored.</strong> Auto mode detected sustained frame-rate headroom.', 4200);
    }
  }
}

function advanceFrame(delta) {
  worldElapsed += delta;
  if (state.started && !state.ending && dom.title.classList.contains('hidden') && !modalOpen) {
    state.playSeconds += delta;
    autosaveTimer += delta;
    if (autosaveTimer >= 10) {
      autosaveTimer = 0;
      saveState();
    }
  }
  updateTitleCamera(delta);
  updatePlayerMovement(delta);
  if (endingDirector) updateEndingDirector(delta);
  else updateCinematicCamera(delta);
  updateAnimatedSystems(delta);
  updateHotspots(delta);
  updateActiveHotspot();
  updatePerformance(delta);
  renderer.render(scene, camera);
}

function animate() {
  advanceFrame(Math.min(clock.getDelta(), 0.05));
}

window.render_game_to_text = () => JSON.stringify({
  coordinateSystem: 'Right-handed Three.js world; +x right, +y up, camera yaw 0 faces -z.',
  mode: !dom.title.classList.contains('hidden')
    ? 'title'
    : state.ending
      ? 'ending'
      : modalOpen
        ? activeDialogue
          ? 'dialogue'
          : 'case-ui'
        : 'exploration',
  act: state.act,
  scene: dom.sceneTitle.textContent,
  objective: getObjective(state),
  player: camera ? {
    x: Number(camera.position.x.toFixed(3)),
    y: Number(camera.position.y.toFixed(3)),
    z: Number(camera.position.z.toFixed(3)),
    yaw: Number(yaw.toFixed(4)),
    pitch: Number(pitch.toFixed(4))
  } : null,
  interaction: activeHotspot ? {
    id: activeHotspot.id,
    label: activeHotspot.label,
    inRange: activeHotspot.distance <= activeHotspot.range
  } : null,
  modal: modalOpen ? dom.modalTitle.textContent : null,
  dialogueSuspect: activeDialogue?.suspectId || null,
  evidenceCount: state.evidence.length,
  testimonyCount: state.testimony.length,
  deductionCount: state.deductions.length,
  endingType: state.ending?.type || null
});

window.advanceTime = (milliseconds = 1000 / 60) => {
  const total = clamp(Number(milliseconds) || 0, 0, 10_000);
  const steps = Math.max(1, Math.ceil(total / (1000 / 60)));
  const delta = total / steps / 1000;
  for (let index = 0; index < steps; index += 1) advanceFrame(delta);
  return window.render_game_to_text();
};

// Exposed only in explicit QA mode (`?qa` or a pre-set global flag).
if (QA_MODE) {
window.__GLASS_HOUR_TEST__ = {
  getState: () => JSON.parse(JSON.stringify(state)),
  reset: () => {
    state = createInitialState();
    state.started = true;
    return state;
  },
  coreBranch: (priority) => {
    state = createInitialState();
    state.started = true;
    ['body_pattern', 'pocket_watch', 'cordial_glass', 'latch_fragment', 'muddy_print'].forEach((id) => addEvidence(state, id));
    lockForensicPriority(state, priority);
    return state.variant;
  },
  seedReadyForAccusation: (priority) => {
    state = createInitialState();
    state.started = true;
    ['body_pattern', 'pocket_watch', 'cordial_glass', 'latch_fragment', 'muddy_print', 'trust_scrap'].forEach((id) => addEvidence(state, id));
    lockForensicPriority(state, priority);
    state.act = 2;
    recordSearchPriority(state, priority === 'toxicology' ? 'archive' : 'workshop');
    ['generator_log', 'switchboard_log', 'trial_memo', 'forged_ledger', 'brass_key', 'medical_vial', 'dust_sample', 'service_bell'].forEach((id) => addEvidence(state, id));
    tryConnection(state, 'pocket_watch', 'generator_log');
    tryConnection(state, priority === 'toxicology' ? 'cordial_glass' : 'latch_fragment', priority === 'toxicology' ? 'lab_toxicology' : 'lab_mechanism');
    state.act = 3;
    askQuestion(state, 'mara', 'timeline');
    askQuestion(state, 'mara', 'motive');
    askQuestion(state, 'sloane', 'timeline');
    askQuestion(state, 'sloane', 'trial');
    askQuestion(state, 'cross', 'timeline');
    askQuestion(state, 'cross', 'accounts');
    if (priority === 'toxicology') {
      askQuestion(state, 'sloane', 'findings');
      presentEvidence(state, 'sloane', 'lab_toxicology');
    } else {
      askQuestion(state, 'cross', 'clock');
      presentEvidence(state, 'cross', 'switchboard_log');
    }
    recordConfrontationTone(state, 'measured');
    state.act = 4;
    dom.title.classList.add('hidden');
    dom.hud.classList.remove('hidden');
    dom.telemetry.classList.remove('hidden');
    buildAct(4);
    updateHUD();
    saveState();
    return JSON.parse(JSON.stringify(state));
  },
  renderAct: (act) => {
    const target = Math.max(1, Math.min(4, Number(act) || 1));
    state.started = true;
    state.act = target;
    dom.title.classList.add('hidden');
    dom.hud.classList.remove('hidden');
    dom.telemetry.classList.remove('hidden');
    buildAct(target);
    updateHUD();
    return { act: target, objective: getObjective(state) };
  },
  openDialogue: (suspectId) => openDialogue(suspectId),
  renderStats: () => renderer ? {
    revision: THREE?.REVISION || null,
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    lines: renderer.info.render.lines,
    points: renderer.info.render.points,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    quality: effectiveQuality,
    pixelRatio: renderer.getPixelRatio(),
    shadows: renderer.shadowMap.enabled
  } : null,
  shadowSnapshot: () => shadowLights.map((light) => ({
    size: [light.shadow?.mapSize?.x || 0, light.shadow?.mapSize?.y || 0],
    allocatedSize: [light.shadow?.map?.width || 0, light.shadow?.map?.height || 0],
    hasMap: Boolean(light.shadow?.map),
    mapId: light.shadow?.map?.texture?.uuid || light.shadow?.map?.uuid || null,
    castShadow: Boolean(light.castShadow)
  })),
  qualityResizeProbe: () => {
    const snapshot = () => shadowLights.map((light) => ({
      size: [light.shadow?.mapSize?.x || 0, light.shadow?.mapSize?.y || 0],
      allocatedSize: [light.shadow?.map?.width || 0, light.shadow?.map?.height || 0],
      hasMap: Boolean(light.shadow?.map),
      mapId: light.shadow?.map?.texture?.uuid || light.shadow?.map?.uuid || null
    }));
    const before = snapshot();
    applyQuality('high', { persist: false });
    const afterHigh = snapshot();
    applyQuality('balanced', { persist: false });
    return { before, afterHigh, afterBalanced: snapshot() };
  },
  openAccusation: () => openAccusation(),
  forceEnding: (suspectId, selectedIds) => {
    const result = evaluateAccusation(state, suspectId, selectedIds);
    state.ending = result;
    saveState();
    updateFinalLecternHotspot();
    applyEndingScene(result);
    showEnding(result);
    return result;
  },
  evaluate: (suspectId, selectedIds) => evaluateAccusation(state, suspectId, selectedIds),
  npcSnapshot: () => Object.fromEntries([...suspectModels.entries()].map(([id, rig]) => [id, {
    position: rig.root.position.toArray(),
    rotationY: rig.root.rotation.y,
    headRotation: [rig.head.rotation.x, rig.head.rotation.y, rig.head.rotation.z],
    mouthScaleY: rig.mouth.scale.y,
    reaction: rig.reaction?.type || null,
    stress: rig.stress,
    articulatedMeshes: rig.hitMeshes.length,
    screen: (() => {
      const point = rig.head.getWorldPosition(new THREE.Vector3()).project(camera);
      return [point.x, point.y, point.z];
    })()
  }])),
  triggerReaction: (suspectId, type = 'contradiction') => {
    triggerSuspectReaction(suspectId, type, 1.1);
    return true;
  },
  endingSnapshot: () => endingDirector ? {
    type: endingDirector.result.type,
    elapsed: endingDirector.elapsed,
    duration: endingDirector.duration,
    settled: endingDirector.settled
  } : null,
  setEndingProgress: (progress = 1) => {
    if (!endingDirector) return null;
    const normalizedProgress = clamp(Number(progress) || 0, 0, 1);
    endingDirector.elapsed = normalizedProgress >= 1 ? 99 : endingDirector.duration * normalizedProgress;
    updateEndingDirector(0);
    return {
      type: endingDirector.result.type,
      elapsed: endingDirector.elapsed,
      duration: endingDirector.duration,
      settled: endingDirector.settled
    };
  },
  getHotspotLabel: (id) => hotspots.find((entry) => entry.id === id)?.label || null,
  getAccusationDraft: () => JSON.parse(JSON.stringify(accusationDraft)),
  beginNewCase: () => {
    beginNewCase();
    return JSON.parse(JSON.stringify(accusationDraft));
  },
  cameraSnapshot: () => ({
    position: camera.position.toArray(),
    quaternion: [camera.quaternion.x, camera.quaternion.y, camera.quaternion.z, camera.quaternion.w],
    director: cameraDirector ? { mode: cameraDirector.mode, focusId: cameraDirector.focusId } : null
  }),
  pressedKeys: () => [...keys]
};
}

bootstrap();
