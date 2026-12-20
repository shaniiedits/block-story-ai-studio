// Static validation for the single-file studio.
// Catches the failures that used to reach the phone: broken module syntax,
// duplicate/missing element ids, and UI options the engine does not handle.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const failures = [];
const check = (ok, message) => { if (!ok) failures.push(message); };

// 1. Module syntax.
const startMarker = '<script type="module">';
const start = html.indexOf(startMarker);
const end = html.indexOf('</script>', start);
check(start >= 0 && end > start, 'module script block not found');
if (start >= 0 && end > start) {
  const dir = mkdtempSync(join(tmpdir(), 'block-story-'));
  const file = join(dir, 'studio.mjs');
  writeFileSync(file, html.slice(start + startMarker.length, end));
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (error) {
    failures.push('module syntax check failed:\n' + error.stderr.toString());
  }
}

// 2. Element ids: unique, and every getElementById target exists.
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const duplicates = ids.filter((id, i) => ids.indexOf(id) !== i);
check(duplicates.length === 0, 'duplicate element ids: ' + [...new Set(duplicates)].join(', '));
const idSet = new Set(ids);
const dynamicIds = new Set(['startupError']); // created by the error handler
for (const match of html.matchAll(/getElementById\('([^']+)'\)/g)) {
  check(idSet.has(match[1]) || dynamicIds.has(match[1]),
    `getElementById('${match[1]}') has no matching element`);
}

// 3. Every selectable option must be handled by the engine lists.
function handledList(name) {
  const match = html.match(new RegExp(`const ${name}=\\[([^\\]]+)\\]`));
  if (!match) { failures.push(`${name} list not found`); return new Set(); }
  return new Set([...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]));
}
function selectValues(id) {
  const match = html.match(new RegExp(`<select id="${id}">([\\s\\S]*?)</select>`));
  if (!match) { failures.push(`select #${id} not found`); return []; }
  return [...match[1].matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);
}
const shotActions = handledList('SHOT_ACTIONS');
const partnerActions = handledList('PARTNER_ACTIONS');
const shotAngles = handledList('SHOT_ANGLES');
const cameraMoves = handledList('CAMERA_MOVES');
for (const value of selectValues('shotAction')) {
  check(shotActions.has(value), `shot action "${value}" is not in SHOT_ACTIONS`);
  check(html.includes(`action==='${value}'`) || ['idle', 'walk', 'run'].includes(value),
    `shot action "${value}" has no pose/animation branch`);
}
for (const value of selectValues('partnerAction')) {
  check(partnerActions.has(value), `partner action "${value}" is not in PARTNER_ACTIONS`);
}
for (const value of selectValues('shotAngle')) {
  check(shotAngles.has(value), `camera angle "${value}" is not in SHOT_ANGLES`);
}
for (const value of selectValues('cameraMove')) {
  check(cameraMoves.has(value), `camera move "${value}" is not in CAMERA_MOVES`);
}

// 4. Render shapes and caption styles the exporter implements.
for (const value of selectValues('renderAspect')) {
  check(['vertical', 'landscape', 'square'].includes(value), `unknown render aspect "${value}"`);
}
for (const value of selectValues('captionStyle')) {
  check(['one-word', 'karaoke', 'none'].includes(value), `unknown caption style "${value}"`);
}

// 5. Sample story sanity: partner indices must exist in the 4-character cast
//    (main + Ryan/Jessica/Father at indices 0..2).
for (const match of html.matchAll(/partner:'(\d+)'/g)) {
  check(Number(match[1]) <= 2, `sample partner index ${match[1]} has no character`);
}

if (failures.length) {
  console.error('Validation failed:\n- ' + failures.join('\n- '));
  process.exit(1);
}
console.log(`Validation passed: syntax, ${ids.length} element ids, ` +
  `${shotActions.size} actions, ${shotAngles.size} camera angles, ${cameraMoves.size} camera moves.`);
