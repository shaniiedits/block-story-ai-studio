// Runtime smoke test: executes the real studio module against stubbed
// THREE/DOM implementations and drives the main user flows (startup, sample
// story, every action/angle, preview, captions, render, project export).
// It cannot verify pixels — that needs a real browser — but it catches the
// runtime errors and broken wiring that syntax checks cannot.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let failures = 0;
const check = (ok, message) => {
  if (ok) console.log('  ok -', message);
  else { failures++; console.error('  FAIL -', message); }
};

// ---------- THREE stubs ----------
class V3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  clone() { return new V3(this.x, this.y, this.z); }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  applyAxisAngle() { return this; }
  length() { return Math.hypot(this.x, this.y, this.z); }
  distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  normalize() { const l = this.length() || 1; this.x /= l; this.y /= l; this.z /= l; return this; }
  lerp(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
}
class ColorStub {
  constructor(c) { this.set(c); }
  set(c) {
    if (typeof c === 'string') this.hex = parseInt(c.replace('#', ''), 16) || 0;
    else if (typeof c === 'number') this.hex = c;
    return this;
  }
  copy(other) { this.hex = other.hex; return this; }
  multiplyScalar() { return this; }
  getHex() { return this.hex || 0; }
  getHexString() { return (this.hex || 0).toString(16).padStart(6, '0'); }
}
class Obj {
  constructor() {
    this.children = []; this.position = new V3();
    this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    this.scale = { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    this.userData = {}; this.visible = true; this.name = '';
    this.castShadow = false; this.receiveShadow = false;
  }
  add(child) { this.children.push(child); child.parent = this; return this; }
  attach(child) { if (child.parent) child.parent.remove(child); return this.add(child); }
  remove(child) { this.children = this.children.filter((c) => c !== child); }
  traverse(cb) { cb(this); this.children.forEach((c) => c.traverse && c.traverse(cb)); }
  getObjectByName(name) {
    let found = null;
    this.traverse((o) => { if (!found && o.name === name) found = o; });
    return found;
  }
  clone() {
    const copy = new this.constructor(this.geometry, this.material);
    copy.position = this.position.clone();
    copy.rotation = { ...this.rotation, set: this.rotation.set };
    copy.scale = { ...this.scale, set: this.scale.set };
    copy.userData = { ...this.userData }; copy.name = this.name;
    copy.visible = this.visible; copy.isMesh = this.isMesh;
    this.children.forEach((c) => copy.add(c.clone()));
    return copy;
  }
}
class Mesh extends Obj {
  constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; this.isMesh = true; }
}
class Material {
  constructor(opts = {}) { Object.assign(this, opts); this.color = new ColorStub(); }
  clone() { return new Material(); }
  dispose() {}
}
const THREE = {
  Scene: class extends Obj { constructor() { super(); this.background = new ColorStub(); this.fog = { color: new ColorStub() }; } },
  Group: Obj, Mesh, Sprite: class extends Obj { constructor(material) { super(); this.material = material; } },
  PerspectiveCamera: class extends Obj { constructor() { super(); this.aspect = 1; } updateProjectionMatrix() {} lookAt() {} },
  WebGLRenderer: class {
    constructor() {
      this.domElement = makeCanvas(); this.shadowMap = {};
    }
    setPixelRatio() {} setSize() {} getPixelRatio() { return 1; }
    getSize(v) { v.x = 400; v.y = 300; return v; }
    render() {}
  },
  HemisphereLight: class extends Obj { constructor() { super(); this.color = new ColorStub(); this.intensity = 1; } },
  DirectionalLight: class extends Obj { constructor() { super(); this.color = new ColorStub(); this.intensity = 1; } },
  MeshStandardMaterial: Material, SpriteMaterial: Material, MeshBasicMaterial: Material,
  BoxGeometry: class { dispose() {} },
  BufferGeometry: class { setAttribute(name, attr) { this.attributes = { [name]: attr }; } },
  BufferAttribute: class { constructor(array) { this.array = array; this.needsUpdate = false; } },
  PointsMaterial: Material,
  Points: class extends Obj { constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; } },
  SphereGeometry: class { dispose() {} },
  PlaneGeometry: class { dispose() {} },
  CylinderGeometry: class { dispose() {} },
  Plane: class { constructor(normal, constant) { this.normal = normal; this.constant = constant; } },
  Raycaster: class {
    setFromCamera() {}
    intersectObjects() { return []; }
    get ray() { return { intersectPlane: () => null }; }
  },
  BoxHelper: class extends Obj { constructor(object) { super(); this.object = object; } update() {} },
  CanvasTexture: class { constructor() { this.repeat = { set() {} }; } dispose() {} },
  Color: ColorStub,
  Fog: class { constructor() { this.color = new ColorStub(); } },
  Clock: class { getDelta() { return 0.016; } },
  Vector2: V3, Vector3: V3,
  MathUtils: { clamp: (v, lo, hi) => Math.min(hi, Math.max(lo, v)) },
};
class OrbitControls {
  constructor() { this.target = new V3(); }
  update() {}
}

// ---------- DOM stubs ----------
function makeCtx(record) {
  return new Proxy({}, {
    get(target, prop) {
      if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (prop === 'measureText') return (t) => ({ width: String(t).length * 10 });
      if (prop === 'fillText' || prop === 'strokeText') {
        return (t) => { if (record) record.push(String(t)); };
      }
      if (prop in target) return target[prop];
      return () => {};
    },
    set(target, prop, value) { target[prop] = value; return true; },
  });
}
class El {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase(); this.children = []; this.style = {};
    this.dataset = {}; this.value = ''; this.textContent = ''; this.disabled = false;
    this.files = []; this.options = []; this.listeners = {}; this._innerHTML = '';
    this.clientWidth = 400; this.clientHeight = 300; this.width = 0; this.height = 0;
    this._classes = new Set();
    this.classList = {
      toggle: (name, force) => { if (force) this._classes.add(name); else this._classes.delete(name); },
      add: (name) => this._classes.add(name),
      remove: (name) => this._classes.delete(name),
      contains: (name) => this._classes.has(name),
    };
  }
  set innerHTML(value) {
    this._innerHTML = value; this.children = [];
    this.options = [...String(value).matchAll(/<option value="([^"]*)"/g)]
      .map((m) => ({ value: m[1] }));
  }
  get innerHTML() { return this._innerHTML; }
  appendChild(child) { this.children.push(child); return child; }
  remove() {}
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  click() {
    if (this.onclick) this.onclick({ target: this, preventDefault() {} });
    (this.listeners.click || []).forEach((fn) => fn({ target: this, preventDefault() {} }));
  }
  setPointerCapture() {}
  scrollIntoView() {}
  getContext() { return makeCtx(this._record); }
  captureStream() { return { getTracks: () => [{ stop() {} }], addTrack() {} }; }
}
function makeCanvas() { return new El('canvas'); }

const elements = new Map();
for (const match of html.matchAll(/\bid="([^"]+)"/g)) {
  if (!elements.has(match[1])) elements.set(match[1], new El());
}
// Seed select/input defaults from the markup.
for (const match of html.matchAll(/<select id="([^"]+)">([\s\S]*?)<\/select>/g)) {
  const el = elements.get(match[1]);
  const options = [...match[2].matchAll(/<option value="([^"]*)"([^>]*)>/g)];
  el.options = options.map((o) => ({ value: o[1] }));
  const selected = options.find((o) => o[2].includes('selected'));
  el.value = selected ? selected[1] : (options[0]?.[1] ?? '');
}
for (const match of html.matchAll(/<input id="([^"]+)"[^>]*value="([^"]*)"/g)) {
  elements.get(match[1]).value = match[2];
}
elements.get('stage').appendChild = El.prototype.appendChild;

const storage = new Map();
let rafQueue = [];
const intervals = new Map();
let intervalId = 0;
const spoken = [];
class MediaRecorderStub {
  static isTypeSupported() { return true; }
  constructor(stream, opts) { this.mimeType = opts.mimeType; this.state = 'inactive'; }
  start() { this.state = 'recording'; }
  stop() {
    this.state = 'inactive';
    if (this.ondataavailable) this.ondataavailable({ data: new Blob(['x'.repeat(2048)]) });
    if (this.onstop) this.onstop();
  }
}
const sandbox = {
  console, performance, Blob, URL, Date, Math, JSON, Number, String, Array, Object,
  THREE, OrbitControls,
  document: {
    body: new El('body'),
    querySelectorAll: (selector) => {
      if (selector !== '[data-prop]') return [];
      return [...html.matchAll(/data-prop="([^"]+)"/g)].map((m) => {
        const button = new El('button'); button.dataset.prop = m[1]; return button;
      });
    },
    getElementById: (id) => elements.get(id) || null,
    createElement: (tag) => new El(tag),
  },
  window: {
    addEventListener() {},
    speechSynthesis: { cancel() {}, speak(u) { spoken.push(u.text); } },
    MediaRecorder: MediaRecorderStub,
  },
  localStorage: {
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, String(v)),
  },
  MediaRecorder: MediaRecorderStub,
  SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
  ResizeObserver: class { observe() {} },
  requestAnimationFrame: (cb) => { rafQueue.push(cb); return rafQueue.length; },
  cancelAnimationFrame: () => {},
  setInterval: (cb) => { const id = ++intervalId; intervals.set(id, cb); return id; },
  clearInterval: (id) => intervals.delete(id),
  setTimeout: () => 0,
  devicePixelRatio: 2,
};
sandbox.globalThis = sandbox;
sandbox.window.speechSynthesis = sandbox.window.speechSynthesis;

const startMarker = '<script type="module">';
const moduleCode = html.slice(
  html.indexOf(startMarker) + startMarker.length,
  html.indexOf('</script>', html.indexOf(startMarker)),
).replace(/^import .*$/gm, '');
const hooks = `
globalThis.__studio = {
  applyTimelineShot, storyTimeline, avatar, sanitizeShot,
  getCast: () => sceneCharacters,
  drawBurnedCaptions, applyActionPose, rigFor, locations, currentCharacterStyle,
  parseScriptLines, getNPCs: () => npcs, setWeather, setTimeOfDay,
  getWeather: () => weatherMode, getTime: () => timeOfDay,
  insertProp, serializeProps, getProps: () => customProps, selectObject,
  deleteSelectedProp, duplicateSelectedProp, restoreProps,
  setCaption: (s) => { renderCaptionState = s; },
  getCinematic: () => ({ action: cinematicAction, active: cinematicActive, angle: cinematicAngle, move: cinematicMove }),
};`;
vm.createContext(sandbox);
vm.runInContext(moduleCode + hooks, sandbox, { filename: 'studio-module.js' });
const studio = sandbox.__studio;
const el = (id) => elements.get(id);
const flushFrames = (n) => { for (let i = 0; i < n && rafQueue.length; i++) { const queue = rafQueue; rafQueue = []; queue.forEach((cb) => cb()); } };

console.log('startup');
flushFrames(3);
check(!!studio.avatar, 'avatar created');
check(el('environmentStatus').textContent.length > 0, 'town built and status set');

console.log('sample story');
el('loadSample').click();
flushFrames(3);
check(studio.storyTimeline.length === 6, 'sample has 6 shots');
check(studio.getCast().length === 3, 'sample cast is Ryan, Jessica, Father');
check(storage.has('blockStoryCast'), 'cast persisted to localStorage');
check(storage.has('blockStoryTimeline'), 'timeline persisted to localStorage');
studio.storyTimeline.forEach((shot, i) => {
  studio.applyTimelineShot(shot);
  flushFrames(2);
  const visible = [studio.avatar, ...studio.getCast()].filter((g) => g.visible).length;
  check(visible === (shot.partner === 'none' ? 1 : 2),
    `shot ${i + 1} (${shot.location}) shows only its cast (${visible} visible)`);
  check(studio.getCinematic().active, `shot ${i + 1} camera is cinematic (${shot.angle}/${shot.move})`);
});

console.log('every action / angle / move');
const actions = [...html.matchAll(/<select id="shotAction">([\s\S]*?)<\/select>/g)][0][1]
  .match(/value="([^"]+)"/g).map((s) => s.slice(7, -1));
for (const action of actions) {
  studio.applyTimelineShot(studio.sanitizeShot({
    location: 'park', shot: 'medium', character: 'main', partner: '0',
    partnerAction: action === 'fall' ? 'laugh' : action, action,
    angle: 'front', move: 'push', speaker: 'Alex', dialogue: 'Testing ' + action, seconds: 3,
  }));
  flushFrames(4);
}
check(true, `all ${actions.length} actions animate without error`);
for (const angle of ['front', 'three-quarter', 'side', 'over-shoulder', 'drone']) {
  for (const move of ['push', 'static', 'pull', 'pan', 'track']) {
    studio.applyTimelineShot(studio.sanitizeShot({
      location: 'market', shot: 'wide', character: 'main', partner: '1',
      partnerAction: 'talk', action: 'walk', angle, move,
      speaker: 'Jessica', dialogue: 'Camera test', seconds: 4,
    }));
    flushFrames(3);
  }
}
check(true, 'all 25 angle/move combinations run');
const walkStart = studio.avatar.position.z;
flushFrames(30);
check(studio.avatar.position.z > walkStart, 'walk shot really travels forward');

console.log('preview with voices');
el('previewStory').click();
[...intervals.values()].forEach((cb) => cb());
flushFrames(3);
check(spoken.length >= 1, 'preview speaks the first line');
el('stopPreview').click();
check([studio.avatar, ...studio.getCast()].every((g) => g.visible),
  'stopping preview restores full cast visibility');

console.log('burned captions');
for (const style of ['one-word', 'karaoke', 'none']) {
  el('captionStyle').value = style;
  studio.setCaption({ speaker: 'Alex', dialogue: 'I will never give up on my dream', seconds: 5, startedAt: performance.now() - 2000 });
  const drawn = [];
  studio.drawBurnedCaptions(makeCtx(drawn), 720, 1280);
  check(style === 'none' ? drawn.length === 0 : drawn.length >= 1,
    `${style} captions ${style === 'none' ? 'draw nothing' : 'draw text'}`);
}

console.log('render (vertical, captions on)');
el('captionStyle').value = 'one-word';
el('renderAspect').value = 'vertical';
await el('record').onclick();
flushFrames(3);
[...intervals.values()].forEach((cb) => cb());
el('stopRecord').click();
check(el('msg').textContent.includes('Render complete'), 'render completes: ' + el('msg').textContent);
check(el('msg').textContent.includes('720×1280'), 'vertical render is 720x1280');
check([studio.avatar, ...studio.getCast()].every((g) => g.visible),
  'cast visibility restored after render');

console.log('interiors, NPCs, weather, script import');
check(studio.getNPCs().length === 8, '8 ambient townspeople walking');
for (const loc of ['homeInterior', 'classroom', 'burgerInterior', 'marketInterior']) {
  studio.applyTimelineShot(studio.sanitizeShot({
    location: loc, shot: 'medium', character: 'main', partner: '0',
    partnerAction: 'talk', action: 'talk', angle: 'front', move: 'push',
    speaker: 'Alex', dialogue: 'Inside scene test', seconds: 3,
  }));
  flushFrames(3);
  check(Math.abs(studio.avatar.position.y) < 0.2 && studio.avatar.position.x > 100, loc + ' stages characters on the interior floor');
}
studio.applyTimelineShot(studio.sanitizeShot({
  location: 'park', shot: 'wide', character: 'main', partner: 'none',
  action: 'walk', angle: 'front', move: 'track', time: 'night', weather: 'snow',
  speaker: 'Alex', dialogue: 'Snow is falling tonight', seconds: 4,
}));
flushFrames(5);
check(studio.getWeather() === 'snow' && studio.getTime() === 'night', 'night + snow shot applies');
check(Math.abs(studio.avatar.position.y) < 0.2, 'back on the surface after interior');
const parsed = studio.parseScriptLines([
  'Home | Father | talk | Alex, never give up on your dream.',
  'School | Ryan | point | You really think you can do it?',
  'Jessica: I believe in you, Alex.',
  'Classroom | Alex | sad | I failed the test today.',
].join('\n'));
check(parsed.shots.length === 4, 'script import parses 4 lines in mixed formats');
check(parsed.shots[3].location === 'classroom', 'script location alias resolves to classroom');
check(parsed.shots.every((s) => s.seconds >= 2 && s.seconds <= 10), 'script shot lengths estimated from dialogue');

console.log('studio editor (toolbox / explorer / properties)');
const before = studio.getProps().length;
const part = studio.insertProp('part', {});
const treeProp = studio.insertProp('tree', { x: 4, z: 4 });
const signProp = studio.insertProp('sign', { x: -4, z: 4, text: 'MY TOWN' });
flushFrames(3);
check(studio.getProps().length === before + 3, 'toolbox inserts part, tree and sign');
check(studio.serializeProps().some((p) => p.type === 'sign' && p.text === 'MY TOWN'), 'props serialize with sign text');
check(storage.has('blockStoryProps'), 'props saved to localStorage');
studio.selectObject(part);
studio.duplicateSelectedProp();
check(studio.getProps().length === before + 4, 'duplicate works');
studio.deleteSelectedProp();
check(studio.getProps().length === before + 3, 'delete works');
el('undoEdit').click();
check(studio.getProps().length === before + 4, 'undo restores deleted prop');
el('modePlay').click();
check(sandbox.document.body.classList.contains('play-mode'), 'playtest mode toggles');
el('modeEdit').click();
check(!sandbox.document.body.classList.contains('play-mode'), 'edit mode restores');
const savedProps = studio.serializeProps();
studio.restoreProps([]);
check(studio.getProps().length === 0, 'restoreProps can clear');
studio.restoreProps(savedProps);
check(studio.getProps().length === savedProps.length, 'restoreProps rebuilds saved props');

console.log('stage 4: outfits, interiors, part size, voice guard');
for (const loc of ['officeInterior', 'hospitalInterior', 'jailInterior']) {
  studio.applyTimelineShot(studio.sanitizeShot({
    location: loc, shot: 'medium', character: 'main', partner: '0',
    partnerAction: 'read', action: 'phone', angle: 'front', move: 'push',
    transition: 'fade', speaker: 'Alex', dialogue: 'Interior two test', seconds: 3,
  }));
  flushFrames(3);
  check(Math.abs(studio.avatar.position.y) < 0.2 && studio.avatar.position.x > 100, loc + ' stages on interior floor');
}
check(studio.sanitizeShot({ location: 'home', transition: 'fade' }).transition === 'fade', 'fade transition survives sanitize');
el('outfit').value = 'suit'; el('charHeight').value = '1.2';
el('applyCharacter').click();
check(Math.abs(studio.avatar.scale.y - 1.2) < 0.001, 'character height applies');
el('outfit').value = 'hoodie'; el('charHeight').value = '1';
el('applyCharacter').click();
const sized = studio.insertProp('part', { sx: 3, sy: 0.5, sz: 2 });
check(studio.serializeProps().some((p) => p.sx === 3 && p.sy === 0.5), 'part size XYZ serializes');
el('recordVoice').click();
check(el('voiceStatus').textContent.length > 0, 'voice record guards unsupported browser');

console.log('project export');
el('exportProject').click();
check(el('msg').textContent.includes('Project exported'), 'project export runs');

if (failures) { console.error(`\nSmoke test FAILED (${failures})`); process.exit(1); }
console.log('\nSmoke test passed.');
