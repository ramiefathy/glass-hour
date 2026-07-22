# The Glass Hour — Design Document

> **Complete spoilers below.** This document defines the canonical solution graph, case variants, act structure, branch map, evidence logic, endings, visual direction, progression rules, and implementation constraints.

## 1. Design premise

**Format:** single-player browser investigation, first-person movement, four compact procedural environments, approximately 20–40 minutes at an intended first-play pace.

**Design priority:** depth of interaction and narrative coherence over content breadth. The case is deliberately small enough that every placed object can carry either evidentiary, atmospheric, or navigational meaning.

**Named visual style:** **geometric noir — brass, rain, and institutional paper**.

The visual language combines desaturated blue-green darkness, warm brass focal lighting, hard geometric silhouettes, 1930s administrative typography, clock-face motifs, rain, dust, and paper records. It avoids the generic “low-poly neon” look: there are no purple gradients, stock card-grid menus, or externally sourced stylized models. Characters are articulated procedural figures whose breathing, blinking, gaze, fidgets, reaction poses, and cinematic staging support—but never replace—the evidence and text systems.

## 2. Canonical case frame

Industrialist and philanthropist **Elias Vale** is found beneath the fallen counterweight assembly of the Meridian Clock in his glasshouse at 9:07 p.m. A manually initiated ninety-second blackout covers the fatal window. Three people remain inside Vale House:

- **Mara Vale**, Elias’s estranged daughter and architect of the glasshouse.
- **Dr. Adrian Sloane**, family physician and director of Elias’s cardiac-research foundation.
- **Julian Cross**, Elias’s horological partner and the only other licensed Meridian Clock servicer.

The shared opening facts are intentionally compatible with two complete case variants. The player’s first forensic-priority decision locks one variant before any variant-exclusive result enters the case file.

## 3. Pre-authored solution graph

### 3.1 Shared motive / means / opportunity matrix

| Suspect | Motive | Potential means | Apparent opportunity | Graph role |
|---|---|---|---|---|
| Mara Vale | Elias threatened to sell the glasshouse and appeared to remove her from the trust. | No unique access to either the research compound or the clock mechanism. | Her boot print is inside the service threshold, and she lies about entering. | Primary red herring. Her motive and lie are real; timing evidence removes her from the fatal window and she never acquires a complete means node. |
| Dr. Adrian Sloane | Elias planned a midnight board action and possible police referral over falsified cardiac-trial data. | Controlled access to an aconitine research derivative and to Elias’s medicines/drinks. | A private 8:57 service bell, medical-corridor access, and the blackout route can place him near the glasshouse. | Culprit in the toxicology variant; motivated but chemically cleared in the mechanism variant. |
| Julian Cross | Elias discovered diverted partnership funds and intended to end the partnership that night. | Exclusive clock expertise, a hidden Meridian master key, and proprietary workshop oil. | Workshop access, the service corridor, and a claimed telephone call during the blackout. | Culprit in the mechanism variant; financially compromised but physically cleared in the toxicology variant. |

### 3.2 Variant A — toxicology priority / Sloane culprit

**Cause of death:** lethal aconitine-induced arrhythmia before the clock assembly struck the body.

**Sequence:**

1. Elias prepares to expose Sloane’s altered adverse-event data at midnight.
2. Elias privately rings the medical library at 8:57; Sloane acknowledges the summons.
3. Sloane carries an unrecorded aconitine derivative from his controlled research stock.
4. He doses the juniper cordial, serves or leaves it for Elias, and wipes the stem.
5. Elias collapses during the manually initiated 9:06:42–9:08:13 blackout.
6. Sloane releases or exploits the already weakened latch so the falling assembly suggests a mechanical death.
7. During interrogation, Sloane reveals knowledge of the undisclosed fatal dose and the cordial’s bitterness.

**Required logical dimensions:**

| Dimension | Canonical evidence | Redundant alternatives |
|---|---|---|
| Motive | Cardiac-trial termination memo | Recovered carbon letter; Sloane’s trial testimony; “Exposure at midnight” deduction |
| Means | Priority toxicology report | Unlabelled vial; poisoned-cordial deduction; dose card; confrontation result |
| Opportunity | Service-bell register + blackout window | Pocket watch; generator log; chair alignment; Sloane timeline; Sloane-access deduction |
| Direct keystone | Toxicology report or Sloane contradiction | Vial match; Sloane-access deduction; either confrontation result |

**Innocent resolutions:**

- Cross’s 8:59–9:10 telephone call is continuously confirmed by operator tariff marks.
- Cross’s hidden key has only oxidised, old service wear.
- Mara’s print lies beneath 8:45 repair dust and therefore predates the murder window.

### 3.3 Variant B — mechanism priority / Cross culprit

**Cause of death:** the Meridian retaining latch was deliberately scored so the 9:07 reset pulse would drop the counterweight.

**Sequence:**

1. Elias discovers Cross’s fictitious supplier invoices and plans to end the partnership that night.
2. Cross uses the hidden master key and proprietary lathe oil while scoring the retaining latch.
3. He leaves his office receiver off-hook to create the sound of an occupied telephone line.
4. The exchange never connects an investor call.
5. During the ninety-second blackout, Cross reaches the mechanism corridor while the backup reset circuit remains live.
6. The 9:07 pulse loads the weakened latch and releases the fatal counterweight.
7. During interrogation, Cross claims to remember the receiver hiss at the exact undisclosed reset second.

**Required logical dimensions:**

| Dimension | Canonical evidence | Redundant alternatives |
|---|---|---|
| Motive | Forged workshop ledger | Cross’s accounts testimony; first-interview invoice; “Partnership was ending” deduction |
| Means | Priority mechanism reconstruction | Brass key; oil sample; rigged-clock deduction; tool-match deduction; confrontation result |
| Opportunity | Switchboard line record | Pocket watch; generator log; Cross timeline; false-call deduction; Cross contradiction |
| Direct keystone | Mechanism report or switchboard record | Brass-key match; rigged-clock/tool-match deduction; Cross contradiction; either confrontation result |

**Innocent resolutions:**

- Sloane’s vial contains prescribed, sub-therapeutic chloral and has a signed dose trail.
- The mechanism report establishes impact as the fatal injury and excludes the cordial as a lethal cause.
- Mara’s print predates the fatal window, as in Variant A.

### 3.4 Why the shared opening does not contradict either variant

Before the forensic priority is chosen, the body pattern, stopped watch, cordial residue, broken latch, blackout, and suspect motives are all ambiguous. The laboratory report resolves cause of death; variant-specific interpretations of the switchboard, vial, key, and bell then remain internally aligned with that cause. The opposite branch’s exclusive report cannot be collected or cited.

## 4. Red herrings and payoff

### 4.1 Muddy half-print

**Why it misleads:** it matches Mara’s boots, points into the room, and contradicts her blanket denial that she entered the glasshouse.

**True explanation:** Mara entered at approximately 8:34 to retrieve her late mother’s letters. Repair dust from a documented 8:45 ceiling inspection lies on top of the mud, proving the print is too early. If confronted, Mara admits the private visit. The clue therefore produces testimony and a resolved deduction rather than a dead end.

### 4.2 Torn trust amendment

**Why it misleads:** it appears to disinherit Mara, is freshly torn, and is found near the crime scene.

**True explanation:** the page is Mara’s unsigned copy; its signature block is absent. Elias used it to pressure her into approving the glasshouse sale. It establishes a genuine family conflict, explains the torn paper and secret visit, but never supplies a fatal means or opportunity.

### 4.3 Secondary suspect decoys

- In the Sloane branch, Cross’s hidden key and financial fraud are real misconduct, but the key’s wear is old and his call is independently connected.
- In the Cross branch, Sloane’s research misconduct and vial are real concerns, but the compound in this case is prescribed chloral at a non-lethal concentration.

These decoys preserve motive while failing on a branch-specific physical node, making them plausible without corrupting the solution graph.

## 5. Act structure

### Act I — Arrival / The Glasshouse

**Purpose:** teach movement and evidence inspection, establish the shared graph, and force the first consequential forensic decision.

**Core evidence:** body pattern, stopped pocket watch, cordial glass, latch fragment.

**Context evidence:** muddy print, trust amendment, chair alignment.

**Environmental storytelling without popups:**

1. The victim is aligned beneath a visibly broken clock assembly, but the sparse impact staging undermines the obvious accident narrative.
2. The drinks cart stands apart with a single half-finished cordial and wiped stem.
3. The chair faces the service door rather than the clock, implying an expected visitor.
4. Rain, wet tile, glass walls, service-door placement, and the layered shoeprint establish routes and timing visually.
5. The clock is frozen at 9:07, a motif repeated in the HUD and later tribunal floor.

**Gate:** inspect all four core observations plus at least one contextual clue. The dispatch radio then asks the player to prioritise either toxicology or mechanism reconstruction.

### Act II — Investigation / Archive and Clock Workshop

**Purpose:** provide a denser free-search environment, introduce the notebook connection system, and let search order affect a preserved lead.

**Direct evidence:** generator log, switchboard record, trial memo, forged ledger, brass key, medical vial, dust sample, service-bell register, plus the chosen forensic report.

**Search-priority branch:** the first side entered or searched grants one fragile lead before the room is disturbed:

- Archive first → recovered carbon letter supporting Sloane’s motive.
- Workshop first → fresh lathe-oil sample supporting Cross’s means.

**Environmental storytelling:**

1. The archive is ordered and institutional—bookcases, typed memoranda, switchboard, generator records—while the workshop is dense with proprietary tools, oil, and an exposed lathe.
2. A central architectural divide makes the first search direction legible and consequential.
3. Repeated brass/cyan practical lights distinguish the warm workshop from the colder administrative archive without using color as the only interaction signal.
4. The drawing-room door remains visible as a spatial goal while its objective text explains the evidence and deduction gate.

**Gate:** collect at least six of the eight room evidence items and form at least two valid notebook connections. No specific optional room item is required.

### Act III — Confrontation / Drawing Room

**Purpose:** integrate testimony, evidence presentation, contradiction catching, and the final branch-affecting interrogation decision.

**Ask mode:** four topics per suspect. Each answer becomes persistent testimony.

**Present-evidence mode:** the player selects a collected physical/documentary item and receives a response conditioned on branch facts, previously asked questions, and other evidence already held.

**First-interview branch:** the first suspect questioned surrenders a unique lead before stories can be coordinated:

- Mara → undeveloped terrace negative supporting her location.
- Sloane → folded dose card, interpreted differently by branch.
- Cross → pocket service invoice supporting access and financial concealment.

**Contradictions:**

- Sloane: denies drink/service access but states an undisclosed fatal quantity and knows the cordial was bitter.
- Cross: claims a connected call and exact 9:07 receiver behavior despite an exchange record showing no connection.
- Mara: denies entering, then admits the earlier letter-retrieval visit when shown the print; this resolves a lie but not murder.

**Confrontation-tone branch:** after catching the culprit’s contradiction, choose:

- Measured silence → a precise knowledge slip.
- Pressure → a physical break or produced object.

Both routes grant a distinct direct keystone item and support a sufficient ending; neither is a trap.

**Environmental storytelling:**

1. The three suspects sit under isolated pools of light with chairs angled away from one another.
2. An empty fourth chair and dark portrait frame represent the victim’s absent authority.
3. The evidence board occupies the back wall, making the interrogation feel anchored to collected facts rather than free-floating dialogue.
4. The accusation lectern is visible from the spawn but remains narratively locked.

**Gate:** ask every suspect about at least two subjects and catch at least one contradiction. This ensures all three profiles are materially explored.

### Act IV — Resolution / Meridian Hall

**Purpose:** require an explicit theory rather than a blind suspect selection.

The player must select one suspect and cite three to five collected case items. The interface continuously reports whether the cited set currently covers motive, means, opportunity, and a direct keystone fact; status uses text, icons, and `aria-pressed`, not color alone.

**Environmental storytelling:**

1. Clock hands and a circular dial are inlaid into the tribunal floor.
2. Alternating brass and steel columns form a severe geometric hearing chamber.
3. All suspects stand opposite one lectern, converting the house’s private architecture into a formal reckoning.
4. The ending modifies the chamber with a distinct symbol/label and resolution treatment.

## 6. Branch map

```text
ACT I: shared glasshouse investigation
    |
    +-- First forensic priority: TOXICOLOGY
    |       -> Sloane culprit / poison primary / clock fall staged
    |
    +-- First forensic priority: MECHANISM
            -> Cross culprit / clock sabotage primary / cordial non-lethal

ACT II: first search side
    +-- Archive first  -> carbon-letter motive lead
    +-- Workshop first -> fresh-oil means lead

ACT III: first interview
    +-- Mara   -> terrace negative
    +-- Sloane -> dose card
    +-- Cross  -> service invoice

ACT III: culprit contradiction response
    +-- Measured -> knowledge-slip keystone
    +-- Pressure -> physical-break keystone

ACT IV: suspect + 3–5 cited items
    +-- Correct culprit + M/M/O + direct fact -> CASE PROVED
    +-- Correct culprit, incomplete graph      -> RIGHT NAME, WEAK CASE
    +-- Wrong culprit                          -> THE WRONG DOOR CLOSES
```

The four recorded decisions are `forensicPriority`, `searchPriority`, `firstInterview`, and `confrontationTone`. Automated audit covers all 2 × 2 × 3 × 2 = 24 combinations.

## 7. Deduction graph

Notebook connections are explicit unordered pairs. Invalid pairs return a reason and do not consume either item.

| Deduction | Valid source pair(s) | Branch | Function |
|---|---|---|---|
| The ninety-second window | Pocket watch + generator log | Shared | Opportunity timing |
| The print predates the murder | Muddy print + dust sample or Mara’s terrace negative | Shared | Resolves primary red herring |
| The cordial carried the poison | Cordial glass + toxicology report | Sloane | Direct means |
| The clock fall was staging | Body pattern + toxicology report or latch fragment | Sloane | Sequence/opportunity |
| Sloane had drink access | Vial + bell; vial + timeline; or bell + timeline | Sloane | Direct means/opportunity |
| Exposure at midnight | Trial memo/carbon letter + Sloane trial testimony | Shared facts, Sloane theory | Motive |
| The telephone alibi is false | Switchboard record + Cross timeline | Cross | Direct opportunity |
| The Meridian was deliberately rigged | Latch/key + mechanism report | Cross | Direct means |
| Cross’s tool chain matches | Key/latch + oil sample | Cross | Direct means |
| The partnership was ending | Ledger/invoice + Cross accounts testimony | Shared facts, Cross theory | Motive |
| Mara lied for a private reason | Trust scrap + admission, or Mara motive + early-print deduction | Shared | Red-herring payoff |

## 8. Accusation evaluation

A cited item may contribute one or more tags for the selected suspect: `motive`, `means`, or `opportunity`. Some items additionally carry `directFor` for a suspect.

A **sufficient** accusation requires:

1. the selected suspect is the active branch culprit;
2. three to five unique, actually collected items are cited;
3. the cited set covers motive, means, and opportunity; and
4. at least one cited item is a direct keystone fact for that suspect.

The logic is deliberately redundant. In exhaustive completed states, hundreds of three-item sufficient combinations exist for Sloane and more than two hundred for Cross; the intersection of all sufficient triples is empty. Thus no single collected clue is mandatory for proof.

## 9. End states

### CASE PROVED — correct and sufficient

The resolution reconstructs the complete branch-specific sequence, incorporates the selected confrontation tone, and closes on the frozen Meridian Clock.

### RIGHT NAME, WEAK CASE — correct but insufficient

The culprit is named correctly, but the cited graph lacks a dimension or direct keystone. A later search supplies the missing fact; the superintendent records the result as intuition rather than proof.

### THE WRONG DOOR CLOSES — incorrect accusation

The accused is removed, the evidentiary graph fractures, and the actual culprit leaves while police catalogue the mistake. A preserved report later exposes the error too late.

Each end state has unique title, resolution text, and tribunal treatment.

## 10. Content and pacing budget

An exhaustive single branch can place approximately:

- 18 directly discovered or decision-granted evidence items;
- 12 topic-based testimony entries;
- contradiction/admission and confrontation testimony;
- 7–8 valid deductions; and
- four logged branch decisions.

This produces roughly 40 case-file entries on a thorough branch. Progress gates intentionally require fewer than all available items to prevent soft locks and permit a faster replay. The 20–40 minute target is a design estimate based on traversal, reading, interrogation, notebook reasoning, and accusation assembly; automated QA cannot substitute for timed human playtesting.

## 11. Accessibility design

- WCAG AA target for normal UI text; semantic palette pairs are calculation-audited at 4.5:1 or greater.
- Evidence state uses text, shapes, icons, borders, and ARIA state; it never relies on red/green distinction alone.
- Persistent skip link to case controls.
- Modal focus containment and `Escape` closure.
- Native buttons, selects, checkboxes, and tab semantics for notebook, dialogue, settings, and accusation.
- `aria-live` regions for prompts, status, dialogue responses, and collected clues.
- Larger-interface-text option.
- Reduced-motion option.
- 3D canvas has an explicit accessible label and keyboard focus target, while keyboard-only completion is guaranteed for UI layers rather than free-look navigation.

## 12. Rendering and performance plan

- Primitive-composed meshes only; no texture/model downloads.
- Four scenes are rebuilt between acts and previous geometries are disposed.
- Bounded spaces and simple collider rectangles avoid physics-engine overhead.
- Fog and lighting carry depth without post-processing passes.
- A small, bounded spotlight set supplies composed shadows under constrained map sizes; point, ambient, and hemisphere fills remain shadow-free.
- Quality presets cap device pixel ratio and shadow resolution:
  - Low: DPR 1, shadows disabled.
  - Balanced: DPR up to 1.35, 512 px shadows.
  - High: DPR up to 1.8, 1024 px shadows.
- Auto mode begins conservatively on low-memory/low-core devices and can fall back after sustained low frame rate.
- In-game telemetry reports effective quality and rolling FPS.
- The measured maximum delivery scene was 161 draw calls and 14,504 triangles at 1440×900 in the automated WebGL pass.

## 13. Save and dead-end policy

The game autosaves branch state, collected items, deductions, dialogue history, choices, settings, act, and camera positions to local storage. State normalization rejects incompatible save versions and tolerates storage denial.

No evidence is consumed. Optional leads improve proof but do not gate the only valid ending. Act gates use counts plus categories rather than one missable object. Every decision branch supplies a usable clue, every culprit branch has alternative proof chains, and reload restoration returns to the saved act rather than restarting the case.
