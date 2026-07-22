import assert from 'node:assert/strict';
import {
  createInitialState,
  addEvidence,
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
  evaluateAccusation,
  getItem,
  normalizeState
} from '../core.js';

const act1 = ['body_pattern', 'pocket_watch', 'cordial_glass', 'latch_fragment', 'muddy_print'];
const act2 = ['generator_log', 'switchboard_log', 'trial_memo', 'forged_ledger', 'brass_key', 'medical_vial', 'dust_sample', 'service_bell'];

function seed(priority) {
  const state = createInitialState();
  state.started = true;
  act1.forEach((id) => addEvidence(state, id));
  assert.equal(act1Ready(state), true, 'Act I gate should be reachable');
  lockForensicPriority(state, priority);
  recordSearchPriority(state, priority === 'toxicology' ? 'archive' : 'workshop');
  act2.forEach((id) => addEvidence(state, id));
  return state;
}

function testSloaneBranch() {
  const state = seed('toxicology');
  assert.equal(state.variant, 'sloane');
  assert.match(getItem(state, 'switchboard_log').summary, /continuously/);

  assert.equal(tryConnection(state, 'pocket_watch', 'generator_log').ok, true);
  assert.equal(tryConnection(state, 'cordial_glass', 'lab_toxicology').ok, true);
  assert.equal(tryConnection(state, 'muddy_print', 'dust_sample').ok, true);
  assert.equal(act2Ready(state), true, 'Act II gate should be reachable in toxicology path');

  recordFirstInterview(state, 'mara');
  askQuestion(state, 'mara', 'timeline');
  askQuestion(state, 'mara', 'motive');
  askQuestion(state, 'sloane', 'timeline');
  askQuestion(state, 'sloane', 'findings');
  askQuestion(state, 'sloane', 'trial');
  askQuestion(state, 'cross', 'timeline');
  askQuestion(state, 'cross', 'accounts');
  presentEvidence(state, 'mara', 'muddy_print');
  const contradiction = presentEvidence(state, 'sloane', 'lab_toxicology');
  assert.equal(contradiction.contradiction, true);
  recordConfrontationTone(state, 'measured');
  assert.equal(act3Ready(state), true, 'Act III gate should be reachable in toxicology path');

  const proved = evaluateAccusation(state, 'sloane', ['trial_memo', 'lab_toxicology', 'sloane_contradiction']);
  assert.equal(proved.type, 'correct-sufficient');
  assert.deepEqual(proved.coverage, { motive: true, means: true, opportunity: true, direct: true });

  const lucky = evaluateAccusation(state, 'sloane', ['trust_scrap', 'muddy_print', 'pocket_watch']);
  assert.equal(lucky.type, 'correct-insufficient');
  const wrong = evaluateAccusation(state, 'cross', ['forged_ledger', 'brass_key', 'switchboard_log']);
  assert.equal(wrong.type, 'incorrect');
}

function testCrossBranch() {
  const state = seed('mechanism');
  assert.equal(state.variant, 'cross');
  assert.match(getItem(state, 'switchboard_log').summary, /never connected/);

  assert.equal(tryConnection(state, 'pocket_watch', 'generator_log').ok, true);
  assert.equal(tryConnection(state, 'latch_fragment', 'lab_mechanism').ok, true);
  assert.equal(tryConnection(state, 'brass_key', 'oil_sample').ok, true);
  assert.equal(act2Ready(state), true, 'Act II gate should be reachable in mechanism path');

  recordFirstInterview(state, 'cross');
  askQuestion(state, 'mara', 'timeline');
  askQuestion(state, 'mara', 'motive');
  askQuestion(state, 'sloane', 'timeline');
  askQuestion(state, 'sloane', 'trial');
  askQuestion(state, 'cross', 'timeline');
  askQuestion(state, 'cross', 'clock');
  presentEvidence(state, 'mara', 'muddy_print');
  const contradiction = presentEvidence(state, 'cross', 'switchboard_log');
  assert.equal(contradiction.contradiction, true);
  recordConfrontationTone(state, 'pressure');
  assert.equal(act3Ready(state), true, 'Act III gate should be reachable in mechanism path');

  const proved = evaluateAccusation(state, 'cross', ['forged_ledger', 'lab_mechanism', 'switchboard_log']);
  assert.equal(proved.type, 'correct-sufficient');
  assert.deepEqual(proved.coverage, { motive: true, means: true, opportunity: true, direct: true });

  const lucky = evaluateAccusation(state, 'cross', ['trust_scrap', 'muddy_print', 'pocket_watch']);
  assert.equal(lucky.type, 'correct-insufficient');
  const wrong = evaluateAccusation(state, 'mara', ['trust_scrap', 'muddy_print', 'mara_timeline']);
  assert.equal(wrong.type, 'incorrect');
}

function testRedHerringResolution() {
  const state = seed('toxicology');
  const result = tryConnection(state, 'muddy_print', 'dust_sample');
  assert.equal(result.ok, true);
  assert.equal(result.deduction.id, 'd_mara_print_early');
  askQuestion(state, 'mara', 'conservatory');
  const admission = presentEvidence(state, 'mara', 'muddy_print');
  assert.equal(admission.testimonyId, 'mara_print_admission');
  assert.match(admission.text, /earlier|Eight thirty-four/);
}

function testVariantAwareAccusationMetadata() {
  const sloaneState = seed('toxicology');
  assert.deepEqual(getItem(sloaneState, 'switchboard_log').tags, {});
  assert.deepEqual(getItem(sloaneState, 'switchboard_log').directFor, []);
  assert.deepEqual(getItem(sloaneState, 'brass_key').tags, {});
  assert.deepEqual(getItem(sloaneState, 'medical_vial').tags, { sloane: ['means'] });
  assert.deepEqual(getItem(sloaneState, 'service_bell').tags, { sloane: ['opportunity'] });
  assert.deepEqual(getItem(sloaneState, 'oil_sample').tags, {});
  assert.deepEqual(getItem(sloaneState, 'first_sloane_dosecard').tags, { sloane: ['means'] });
  const falseCrossChain = evaluateAccusation(sloaneState, 'cross', ['forged_ledger', 'brass_key', 'switchboard_log']);
  assert.deepEqual(falseCrossChain.coverage, { motive: true, means: false, opportunity: false, direct: false });

  const crossState = seed('mechanism');
  assert.deepEqual(getItem(crossState, 'switchboard_log').tags, { cross: ['opportunity'] });
  assert.deepEqual(getItem(crossState, 'switchboard_log').directFor, ['cross']);
  assert.deepEqual(getItem(crossState, 'brass_key').tags, { cross: ['means'] });
  assert.deepEqual(getItem(crossState, 'medical_vial').tags, {});
  assert.deepEqual(getItem(crossState, 'medical_vial').directFor, []);
  assert.deepEqual(getItem(crossState, 'service_bell').tags, { cross: ['opportunity'] });
  assert.deepEqual(getItem(crossState, 'oil_sample').tags, { cross: ['means'] });
  assert.deepEqual(getItem(crossState, 'first_sloane_dosecard').tags, {});
}

function testSaveNormalization() {
  const seeded = seed('toxicology');
  const raw = JSON.parse(JSON.stringify(seeded));
  raw.act = 99;
  raw.variant = 'cross';
  raw.searchPriority = '<img src=x onerror=alert(1)>';
  raw.interviewFirst = 'nobody';
  raw.confrontationTone = 'threaten';
  raw.evidence.push('lab_mechanism', 'unknown_item', 'trial_memo');
  raw.inspected = ['body_pattern', 'lab_mechanism', 'unknown_item'];
  raw.choices.push(
    { key: 'forensicPriority', value: 'mechanism' },
    { key: 'forensicPriority', value: 'toxicology' },
    { key: 'unknown', value: '<script>' }
  );
  raw.dialogue.mara.asked = ['timeline', '<svg/onload=alert(1)>'];
  raw.dialogue.mara.presented = ['trial_memo', 'unknown_item'];
  raw.contradictions = ['sloane', '<script>'];
  raw.positions = {
    1: { x: 'NaN', y: 1.6, z: 0, yaw: 0, pitch: 0 },
    4: { x: 999, y: -20, z: -999, yaw: 99, pitch: -99 }
  };
  raw.settings = {
    quality: '<script>alert(1)</script>',
    sensitivity: 'Infinity',
    reduceMotion: true,
    largeText: true
  };
  raw.ending = {
    suspectId: 'sloane',
    selectedIds: ['trial_memo', 'lab_toxicology', 'service_bell', '<img>'],
    title: '<img src=x onerror=alert(1)>',
    text: '<script>alert(1)</script>'
  };

  const normalized = normalizeState(raw);
  assert.equal(normalized.act, 4);
  assert.equal(normalized.variant, 'sloane', 'forensic priority must control the branch');
  assert.equal(normalized.forensicPriority, 'toxicology');
  assert.equal(normalized.searchPriority, null);
  assert.equal(normalized.interviewFirst, null);
  assert.equal(normalized.confrontationTone, null);
  assert.equal(normalized.evidence.includes('lab_mechanism'), false);
  assert.equal(normalized.evidence.includes('unknown_item'), false);
  assert.deepEqual(normalized.inspected, ['body_pattern']);
  assert.deepEqual(normalized.choices, [{ key: 'forensicPriority', value: 'toxicology' }]);
  assert.deepEqual(normalized.dialogue.mara.asked, ['timeline']);
  assert.deepEqual(normalized.dialogue.mara.presented, ['trial_memo']);
  assert.deepEqual(normalized.contradictions, ['sloane']);
  assert.equal(normalized.positions[1], undefined);
  assert.deepEqual(normalized.positions[4], { x: 25, y: 0.8, z: -25, yaw: Math.PI * 4, pitch: -1.45 });
  assert.equal(normalized.settings.quality, 'auto');
  assert.equal(normalized.settings.sensitivity, createInitialState().settings.sensitivity);
  assert.equal(normalized.ending.type, 'correct-sufficient');
  assert.equal(normalized.ending.title, 'CASE PROVED');
  assert.equal(normalized.ending.text.includes('<script>'), false);
}

testSloaneBranch();
testCrossBranch();
testRedHerringResolution();
testVariantAwareAccusationMetadata();
testSaveNormalization();
console.log('All core branch, ending, gate, red-herring, variant-metadata, and save-normalization tests passed.');
