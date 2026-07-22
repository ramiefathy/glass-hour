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
  getItem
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

testSloaneBranch();
testCrossBranch();
testRedHerringResolution();
console.log('All core branch, ending, gate, and red-herring tests passed.');
