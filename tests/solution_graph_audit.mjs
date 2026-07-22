import assert from 'node:assert/strict';
import {
  ALL_ITEMS,
  ASK_TOPICS,
  SUSPECTS,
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
  advanceAct,
  caseItemIds,
  evaluateAccusation,
  itemAvailableForState,
  getItem,
  hasDeduction
} from '../core.js';

const ACT_1_EVIDENCE = [
  'body_pattern',
  'pocket_watch',
  'cordial_glass',
  'latch_fragment',
  'muddy_print',
  'trust_scrap',
  'chair_alignment'
];

const ACT_2_EVIDENCE = [
  'generator_log',
  'switchboard_log',
  'trial_memo',
  'forged_ledger',
  'brass_key',
  'medical_vial',
  'dust_sample',
  'service_bell'
];

const BRANCHES = {
  toxicology: {
    variant: 'sloane',
    culprit: 'sloane',
    report: 'lab_toxicology',
    unavailable: 'lab_mechanism',
    contradictionEvidence: 'lab_toxicology',
    strongChain: ['trial_memo', 'lab_toxicology', 'sloane_contradiction']
  },
  mechanism: {
    variant: 'cross',
    culprit: 'cross',
    report: 'lab_mechanism',
    unavailable: 'lab_toxicology',
    contradictionEvidence: 'switchboard_log',
    strongChain: ['forged_ledger', 'lab_mechanism', 'switchboard_log']
  }
};

function closeAllAvailableDeductions(state) {
  let changed = true;
  while (changed) {
    changed = false;
    const ids = caseItemIds(state);
    outer: for (let left = 0; left < ids.length; left += 1) {
      for (let right = left + 1; right < ids.length; right += 1) {
        const result = tryConnection(state, ids[left], ids[right]);
        if (result.ok && result.added) {
          changed = true;
          break outer;
        }
      }
    }
  }
}

function combinations(values, size, start = 0, prefix = [], output = []) {
  if (prefix.length === size) {
    output.push([...prefix]);
    return output;
  }
  const remaining = size - prefix.length;
  for (let index = start; index <= values.length - remaining; index += 1) {
    prefix.push(values[index]);
    combinations(values, size, index + 1, prefix, output);
    prefix.pop();
  }
  return output;
}

function buildCompletedState(priority, searchPriority, firstInterview, tone) {
  const branch = BRANCHES[priority];
  const state = createInitialState();
  state.started = true;

  ACT_1_EVIDENCE.forEach((id) => assert.equal(addEvidence(state, id), true));
  assert.equal(act1Ready(state), true, 'Act I must be completable without an optional clue becoming mandatory.');

  assert.equal(lockForensicPriority(state, priority), branch.variant);
  assert.equal(state.variant, branch.variant);
  assert.equal(itemAvailableForState(state, branch.report), true);
  assert.equal(itemAvailableForState(state, branch.unavailable), false, 'Opposite-branch forensic facts must remain unavailable.');
  assert.equal(addEvidence(state, branch.unavailable), false, 'Opposite-branch evidence must not leak into the case file.');
  assert.equal(advanceAct(state, 2), true);

  const priorityLead = recordSearchPriority(state, searchPriority);
  assert.equal(priorityLead, searchPriority === 'archive' ? 'carbon_letter' : 'oil_sample');
  ACT_2_EVIDENCE.forEach((id) => addEvidence(state, id));

  assert.equal(tryConnection(state, 'pocket_watch', 'generator_log').ok, true);
  if (priority === 'toxicology') {
    assert.equal(tryConnection(state, 'cordial_glass', 'lab_toxicology').ok, true);
  } else {
    assert.equal(tryConnection(state, 'latch_fragment', 'lab_mechanism').ok, true);
  }
  assert.equal(act2Ready(state), true, 'Act II must remain reachable on every priority-search path.');
  assert.equal(advanceAct(state, 3), true);

  const firstLead = recordFirstInterview(state, firstInterview);
  assert.ok(firstLead, 'The first interview must grant a concrete lead.');

  for (const [suspectId, topics] of Object.entries(ASK_TOPICS)) {
    for (const topic of topics) askQuestion(state, suspectId, topic.id);
  }

  const maraAdmission = presentEvidence(state, 'mara', 'muddy_print');
  assert.equal(maraAdmission?.contradiction, true);
  const culpritContradiction = presentEvidence(state, branch.culprit, branch.contradictionEvidence);
  assert.equal(culpritContradiction?.contradiction, true);

  const confrontationLead = recordConfrontationTone(state, tone);
  assert.ok(confrontationLead, 'Each confrontation tone must generate a branch-specific keystone item.');
  closeAllAvailableDeductions(state);

  assert.equal(act3Ready(state), true, 'Act III must remain reachable on every first-interview and tone path.');
  assert.equal(advanceAct(state, 4), true);
  return state;
}

function auditStaticGraph() {
  assert.equal(Object.keys(SUSPECTS).length, 3, 'Exactly three independently profiled suspects are required.');
  assert.deepEqual(Object.keys(SUSPECTS).sort(), ['cross', 'mara', 'sloane']);
  assert.ok(Object.keys(ALL_ITEMS).length >= 12, 'The case must expose at least twelve case items.');

  for (const culprit of ['sloane', 'cross']) {
    const tagged = Object.values(ALL_ITEMS).filter((item) => item.tags?.[culprit]);
    const dimensions = new Set(tagged.flatMap((item) => item.tags[culprit]));
    assert.deepEqual([...dimensions].sort(), ['means', 'motive', 'opportunity']);
    assert.ok(tagged.some((item) => item.directFor?.includes(culprit)), `${culprit} requires at least one direct keystone fact.`);
  }

  const maraTagged = Object.values(ALL_ITEMS).filter((item) => item.tags?.mara);
  const maraDimensions = new Set(maraTagged.flatMap((item) => item.tags.mara));
  assert.equal(maraDimensions.has('means'), false, 'Mara must remain a coherent red herring, not a secretly complete solution.');
  assert.equal(Object.values(ALL_ITEMS).some((item) => item.directFor?.includes('mara')), false);

  const redHerrings = ['muddy_print', 'trust_scrap'];
  for (const id of redHerrings) {
    const item = ALL_ITEMS[id];
    assert.match(item.kind, /red herring/i);
    assert.ok(item.summary.length > 30 && item.detail.length > 50, `${id} requires a substantive, internally consistent explanation.`);
  }
}

function auditDecisionMatrix() {
  const observed = {
    variants: new Set(),
    priorityLeads: new Set(),
    firstInterviewLeads: new Set(),
    confrontationLeads: new Set(),
    endingTypes: new Set()
  };

  for (const priority of Object.keys(BRANCHES)) {
    const branch = BRANCHES[priority];
    for (const searchPriority of ['archive', 'workshop']) {
      for (const firstInterview of Object.keys(SUSPECTS)) {
        for (const tone of ['measured', 'pressure']) {
          const state = buildCompletedState(priority, searchPriority, firstInterview, tone);
          observed.variants.add(state.variant);
          observed.priorityLeads.add(searchPriority === 'archive' ? 'carbon_letter' : 'oil_sample');
          observed.firstInterviewLeads.add(
            firstInterview === 'mara'
              ? 'first_mara_negative'
              : firstInterview === 'sloane'
                ? 'first_sloane_dosecard'
                : 'first_cross_invoice'
          );
          observed.confrontationLeads.add(
            `${state.variant}_${tone === 'measured' ? 'measured_slip' : 'pressure_break'}`
          );

          assert.equal(state.choices.length, 4, 'The four branch-affecting decisions must be recorded exactly once.');
          assert.deepEqual(
            state.choices.map((choice) => choice.key),
            ['forensicPriority', 'searchPriority', 'firstInterview', 'confrontationTone']
          );

          const proved = evaluateAccusation(state, branch.culprit, branch.strongChain);
          assert.equal(proved.type, 'correct-sufficient');
          assert.deepEqual(proved.coverage, { motive: true, means: true, opportunity: true, direct: true });
          observed.endingTypes.add(proved.type);

          const lucky = evaluateAccusation(state, branch.culprit, ['trust_scrap', 'muddy_print', 'pocket_watch']);
          assert.equal(lucky.type, 'correct-insufficient');
          observed.endingTypes.add(lucky.type);

          const wrongSuspect = branch.culprit === 'sloane' ? 'cross' : 'sloane';
          const wrong = evaluateAccusation(state, wrongSuspect, caseItemIds(state).slice(0, 5));
          assert.equal(wrong.type, 'incorrect');
          observed.endingTypes.add(wrong.type);

          assert.equal(hasDeduction(state, 'd_mara_print_early'), true);
          assert.equal(hasDeduction(state, 'd_mara_red_herring'), true, 'Mara’s misleading evidence must resolve rather than terminate as a dead end.');
        }
      }
    }
  }

  assert.deepEqual([...observed.variants].sort(), ['cross', 'sloane']);
  assert.deepEqual([...observed.priorityLeads].sort(), ['carbon_letter', 'oil_sample']);
  assert.deepEqual(
    [...observed.firstInterviewLeads].sort(),
    ['first_cross_invoice', 'first_mara_negative', 'first_sloane_dosecard']
  );
  assert.deepEqual(
    [...observed.confrontationLeads].sort(),
    ['cross_measured_slip', 'cross_pressure_break', 'sloane_measured_slip', 'sloane_pressure_break']
  );
  assert.deepEqual(
    [...observed.endingTypes].sort(),
    ['correct-insufficient', 'correct-sufficient', 'incorrect']
  );
}

function auditProofRedundancy() {
  for (const [priority, branch] of Object.entries(BRANCHES)) {
    // Use the least branch-favourable optional route: the opposite search lead and Mara first.
    const state = buildCompletedState(
      priority,
      priority === 'toxicology' ? 'workshop' : 'archive',
      'mara',
      'pressure'
    );
    const items = caseItemIds(state);
    const sufficientTriples = combinations(items, 3).filter(
      (ids) => evaluateAccusation(state, branch.culprit, ids).type === 'correct-sufficient'
    );

    assert.ok(
      sufficientTriples.length >= 50,
      `${branch.culprit} must have substantial proof redundancy even on an unfavourable optional route.`
    );
    const commonToEveryProof = sufficientTriples.reduce(
      (intersection, proof) => intersection.filter((id) => proof.includes(id)),
      [...sufficientTriples[0]]
    );
    assert.deepEqual(commonToEveryProof, [], 'No single collected item may be mandatory across every sufficient accusation.');

    // The canonical chain must also use only facts actually available in this branch.
    for (const id of branch.strongChain) {
      assert.ok(caseItemIds(state).includes(id), `${id} must be discoverable before accusation.`);
      assert.equal(itemAvailableForState(state, id), true);
      assert.ok(getItem(state, id));
    }
  }
}

auditStaticGraph();
auditDecisionMatrix();
auditProofRedundancy();
console.log('Solution-graph audit passed: 24 decision combinations, two culprit variants, three ending classes, red-herring payoff, and redundant proof chains.');
