/*
  The Glass Hour — narrative/state core
  Pure ES module: no DOM or Three.js dependency. This file is unit-testable in Node.
*/

export const GAME_VERSION = 1;
export const STORAGE_KEY = 'the-glass-hour-save-v1';

export const SUSPECTS = {
  mara: {
    name: 'Mara Vale',
    role: 'Architect · daughter of the victim',
    monogram: 'MV',
    profile:
      'Elias Vale’s estranged daughter. She designed the glasshouse he intended to sell, and a torn trust amendment appears to cut her out entirely.'
  },
  sloane: {
    name: 'Dr. Adrian Sloane',
    role: 'Physician · research director',
    monogram: 'AS',
    profile:
      'The Vale family physician and director of a cardiac-research foundation. Controlled, exact, and unusually interested in the first forensic result.'
  },
  cross: {
    name: 'Julian Cross',
    role: 'Master horologist · business partner',
    monogram: 'JC',
    profile:
      'Elias Vale’s partner of twenty years and the only other person licensed to service the Meridian Clock. His accounts do not balance.'
  }
};

const commonEvidence = {
  body_pattern: {
    id: 'body_pattern',
    title: 'Body beneath the Meridian',
    kind: 'Physical evidence',
    act: 1,
    scene: 'Glasshouse',
    summary: 'Elias lies beneath the fallen clock assembly, but the body position does not immediately prove the clock killed him.',
    detail:
      'The shoulders are square to the north window; one hand is clenched around an empty chain. There is surprisingly little impact spatter on the clock housing. The fatal sequence requires laboratory reconstruction.',
    tags: {
      sloane: ['opportunity'],
      cross: ['means']
    }
  },
  pocket_watch: {
    id: 'pocket_watch',
    title: 'Stopped pocket watch — 9:07',
    kind: 'Physical evidence',
    act: 1,
    scene: 'Glasshouse',
    summary: 'The victim’s watch stopped at 9:07 when its crystal struck the tile.',
    detail:
      'The balance staff is broken from a single sharp impact. The watch establishes a narrow event time, provided the house records corroborate it.',
    tags: {
      sloane: ['opportunity'],
      cross: ['opportunity']
    }
  },
  cordial_glass: {
    id: 'cordial_glass',
    title: 'Half-finished juniper cordial',
    kind: 'Physical evidence',
    act: 1,
    scene: 'Glasshouse',
    summary: 'A bitter herbal cordial sits alone on the drinks trolley.',
    detail:
      'The rim carries a faint medicinal film beneath the citrus oil. Elias’s fingerprints are present; the stem has been wiped once with a linen cloth.',
    tags: {
      sloane: ['means']
    }
  },
  latch_fragment: {
    id: 'latch_fragment',
    title: 'Clock-latch fragment',
    kind: 'Physical evidence',
    act: 1,
    scene: 'Glasshouse',
    summary: 'A crescent of brass broke from the Meridian Clock’s retaining latch.',
    detail:
      'One edge is bright and recent; the opposite edge is dark with old machine oil. Whether it failed naturally or was prepared to fail is not visible to the naked eye.',
    tags: {
      cross: ['means']
    }
  },
  muddy_print: {
    id: 'muddy_print',
    title: 'Muddy half-print',
    kind: 'Trace evidence · red herring',
    act: 1,
    scene: 'Glasshouse',
    summary: 'A narrow boot print near the service door matches Mara Vale’s footwear.',
    detail:
      'The print points into the room, not out. Fine pale dust lies across parts of the mud, suggesting it may predate a later disturbance.',
    tags: {
      mara: ['opportunity']
    }
  },
  trust_scrap: {
    id: 'trust_scrap',
    title: 'Torn trust amendment',
    kind: 'Document · red herring',
    act: 1,
    scene: 'Glasshouse',
    summary: 'A torn legal page appears to remove Mara from the Vale trust.',
    detail:
      'The signature block is missing. The tear is ragged and fresh. A pencilled architectural note on the reverse reads: “Mother’s room is not inventory.”',
    tags: {
      mara: ['motive']
    }
  },
  chair_alignment: {
    id: 'chair_alignment',
    title: 'Chair facing the service door',
    kind: 'Environmental evidence',
    act: 1,
    scene: 'Glasshouse',
    summary: 'A toppled chair faces away from the clock and toward the service corridor.',
    detail:
      'Elias was likely waiting for someone entering from the service side. One rear leg carries a fresh scrape from being moved after the rain began.',
    tags: {
      sloane: ['opportunity'],
      cross: ['opportunity']
    }
  },
  lab_toxicology: {
    id: 'lab_toxicology',
    title: 'Priority toxicology report',
    kind: 'Forensic report',
    act: 2,
    scene: 'Laboratory dispatch',
    summary: 'Aconitine in the cordial reached a lethal concentration before the clock assembly struck the floor.',
    detail:
      'The alkaloid concentration is incompatible with Elias’s prescribed medicines. Cardiac tissue shows fatal arrhythmia; impact injuries occurred moments after circulatory collapse. The clock fall was staging, not cause of death.',
    branch: 'sloane',
    tags: {
      sloane: ['means']
    },
    directFor: ['sloane']
  },
  lab_mechanism: {
    id: 'lab_mechanism',
    title: 'Priority mechanism reconstruction',
    kind: 'Forensic report',
    act: 2,
    scene: 'Laboratory dispatch',
    summary: 'The retaining latch was scored to shear under the 9:07 reset pulse.',
    detail:
      'Microscopy shows repeated tool passes, not metal fatigue. The falling counterweight caused the fatal injury. Residue in the cordial is a sub-therapeutic sedative, insufficient to kill.',
    branch: 'cross',
    tags: {
      cross: ['means']
    },
    directFor: ['cross']
  },
  generator_log: {
    id: 'generator_log',
    title: 'Generator service log',
    kind: 'House record',
    act: 2,
    scene: 'Study',
    summary: 'The blackout ran from 9:06:42 to 9:08:13.',
    detail:
      'The outage was not weather-related. A manual test key initiated it from the service corridor. The 9:07 Meridian reset pulse still fired on the backup circuit.',
    tags: {
      sloane: ['opportunity'],
      cross: ['opportunity']
    }
  },
  switchboard_log: {
    id: 'switchboard_log',
    title: 'Switchboard line record',
    kind: 'House record',
    act: 2,
    scene: 'Study',
    summary: 'The telephone exchange either confirms or destroys Julian Cross’s alibi.',
    detail: 'Variant-dependent line data.',
    variants: {
      sloane: {
        summary: 'Cross’s office line was connected continuously from 8:59 to 9:10.',
        detail:
          'The exchange operator initialled two tariff marks during the call. Cross’s phone alibi is independently corroborated in this case variant.',
        tags: {},
        directFor: []
      },
      cross: {
        summary: 'Cross’s office line never connected; the receiver was merely off-hook.',
        detail:
          'The exchange shows no trunk assignment and no operator tariff marks. Cross could leave the receiver open and move through the workshop corridor unseen.',
        tags: { cross: ['opportunity'] },
        directFor: ['cross']
      }
    },
    tags: {
      cross: ['opportunity']
    },
    directFor: ['cross']
  },
  trial_memo: {
    id: 'trial_memo',
    title: 'Cardiac-trial termination memo',
    kind: 'Document',
    act: 2,
    scene: 'Archive',
    summary: 'Elias planned to suspend Dr. Sloane’s research program at midnight.',
    detail:
      'A typed memorandum cites altered adverse-event tables and missing source records. Elias’s handwritten note reads: “Board first. Police if he lies again.”',
    tags: {
      sloane: ['motive']
    }
  },
  forged_ledger: {
    id: 'forged_ledger',
    title: 'Forged workshop ledger',
    kind: 'Document',
    act: 2,
    scene: 'Workshop',
    summary: 'Payments to Cross’s private workshop were routed through fictitious suppliers.',
    detail:
      'Three invoice numbers repeat with altered dates. Elias circled the total and wrote: “J.C. explains tonight or the partnership ends.”',
    tags: {
      cross: ['motive']
    }
  },
  brass_key: {
    id: 'brass_key',
    title: 'Missing brass winding key',
    kind: 'Physical evidence',
    act: 2,
    scene: 'Workshop',
    summary: 'A Meridian master key was hidden behind the lathe housing.',
    detail: 'Variant-dependent tool interpretation.',
    variants: {
      sloane: {
        summary: 'The hidden winding key bears only old service wear.',
        detail:
          'The oil is oxidised and the contact marks predate the murder. Its concealment reflects Cross’s unauthorised servicing, but it does not tie him to the fatal sequence.',
        tags: {},
        directFor: []
      },
      cross: {
        summary: 'Fresh tool marks on the key match the scored clock latch.',
        detail:
          'The key’s shoulder carries bright brass transfer and a burr matching the latch kerf. It was used as a lever during the recent sabotage.',
        tags: { cross: ['means'] },
        directFor: ['cross']
      }
    },
    tags: {
      cross: ['means']
    },
    directFor: ['cross']
  },
  medical_vial: {
    id: 'medical_vial',
    title: 'Unlabelled amber vial',
    kind: 'Physical evidence',
    act: 2,
    scene: 'Medical cabinet',
    summary: 'An unlabelled research vial sits in Sloane’s locked medical case.',
    detail: 'Variant-dependent chemical interpretation.',
    variants: {
      sloane: {
        summary: 'The vial contains the same aconitine derivative found in Elias’s cordial.',
        detail:
          'The stopper carries juniper oil and a linen fibre matching the wiped glass stem. One research ampoule is missing from Sloane’s controlled-drug inventory.',
        tags: { sloane: ['means'] },
        directFor: ['sloane']
      },
      cross: {
        summary: 'The vial contains prescribed chloral at a non-lethal concentration.',
        detail:
          'The lot number appears on Elias’s signed sleep prescription. The cordial residue is consistent with his ordinary dose and cannot explain the fatal injury.',
        tags: {},
        directFor: []
      }
    },
    tags: {
      sloane: ['means']
    },
    directFor: ['sloane']
  },
  dust_sample: {
    id: 'dust_sample',
    title: 'Plaster dust stratigraphy',
    kind: 'Trace evidence',
    act: 2,
    scene: 'Archive',
    summary: 'Pale repair dust lies on top of the muddy shoeprint.',
    detail:
      'The dust fell during an 8:45 ceiling inspection documented by the caretaker. Mara’s print therefore predates the murder window by at least twenty minutes.',
    tags: {}
  },
  service_bell: {
    id: 'service_bell',
    title: 'Glasshouse service-bell register',
    kind: 'House record',
    act: 2,
    scene: 'Service alcove',
    summary: 'A private summons was sent to the glasshouse at 8:57.',
    detail: 'Variant-dependent destination data.',
    variants: {
      sloane: {
        summary: 'Elias summoned the medical library at 8:57; Sloane acknowledged the bell.',
        detail:
          'The brass annunciator flag was reset by hand. Sloane’s initials appear in the duty column, placing him on the service route immediately before the blackout.',
        tags: { sloane: ['opportunity'] }
      },
      cross: {
        summary: 'Elias summoned the workshop at 8:57; no acknowledgement was logged.',
        detail:
          'The annunciator remained raised until after the body was found. Cross claimed he never saw it, but the route from his office to the clock passes the panel.',
        tags: { cross: ['opportunity'] }
      }
    },
    tags: {
      sloane: ['opportunity'],
      cross: ['opportunity']
    }
  },
  carbon_letter: {
    id: 'carbon_letter',
    title: 'Recovered carbon letter',
    kind: 'Priority-search evidence',
    act: 2,
    scene: 'Archive',
    summary: 'Searching the archive first preserved a carbon copy before the room was disturbed.',
    detail:
      'Elias scheduled a midnight confrontation over the falsified cardiac trial and copied the foundation’s external auditor. The wording makes Sloane’s exposure imminent and personal.',
    tags: {
      sloane: ['motive']
    }
  },
  oil_sample: {
    id: 'oil_sample',
    title: 'Fresh lathe-oil sample',
    kind: 'Priority-search evidence',
    act: 2,
    scene: 'Workshop',
    summary: 'Searching the workshop first preserved a fresh oil smear before the bench was handled.',
    detail:
      'The proprietary clove-scented oil appears on Cross’s private lathe, the hidden winding key, and—only in the mechanism variant—the scored latch fragment.',
    variants: {
      sloane: {
        tags: {},
        directFor: []
      },
      cross: {
        tags: { cross: ['means'] }
      }
    },
    tags: {
      cross: ['means']
    }
  },
  first_mara_negative: {
    id: 'first_mara_negative',
    title: 'Mara’s undeveloped terrace negative',
    kind: 'First-interview lead',
    act: 3,
    scene: 'Drawing room',
    summary: 'Because Mara was interviewed before the others, she surrendered an undeveloped plate still in her coat.',
    detail:
      'The plate captures the north-terrace lightning vane at 9:06. Mara’s reflection appears in the glass during the blackout’s first seconds, away from the glasshouse service route.',
    tags: {}
  },
  first_sloane_dosecard: {
    id: 'first_sloane_dosecard',
    title: 'Sloane’s folded dose card',
    kind: 'First-interview lead',
    act: 3,
    scene: 'Drawing room',
    summary: 'Interviewed first, Sloane produced a handwritten medication card before he could compare stories.',
    detail:
      'The card records Elias’s usual chloral dose. In the mechanism variant it clears the cordial residue; in the toxicology variant a blank line exposes an unrecorded research compound.',
    variants: {
      sloane: { tags: { sloane: ['means'] } },
      cross: { tags: {} }
    },
    tags: {
      sloane: ['means']
    }
  },
  first_cross_invoice: {
    id: 'first_cross_invoice',
    title: 'Cross’s pocket service invoice',
    kind: 'First-interview lead',
    act: 3,
    scene: 'Drawing room',
    summary: 'Interviewed first, Cross surrendered a folded service invoice before learning which clock parts were under examination.',
    detail:
      'The invoice lists a retaining-latch replacement that was never installed. It establishes access and a financial reason to conceal unsanctioned work.',
    tags: {
      cross: ['means', 'motive']
    }
  }
};

const testimony = {
  mara_timeline: {
    id: 'mara_timeline',
    title: 'Mara — timeline statement',
    kind: 'Testimony',
    act: 3,
    summary: 'Mara says she was photographing the storm from the north terrace at 9:07.',
    detail:
      'She admits arguing with Elias earlier but insists she left the glasshouse before the ceiling inspection. Her timing can be tested against the muddy print and photographic plate.',
    tags: {
      mara: ['opportunity']
    }
  },
  mara_motive: {
    id: 'mara_motive',
    title: 'Mara — trust dispute',
    kind: 'Testimony',
    act: 3,
    summary: 'Mara admits tearing a copy of the trust amendment.',
    detail:
      'She believed Elias intended to sell the glasshouse and erase her mother’s work. She calls it “a reason to leave, not a reason to kill.”',
    tags: {
      mara: ['motive']
    }
  },
  mara_conservatory: {
    id: 'mara_conservatory',
    title: 'Mara — earlier glasshouse visit',
    kind: 'Testimony',
    act: 3,
    summary: 'Mara initially denies returning to the glasshouse after dinner.',
    detail:
      'Her denial conflicts with the boot print until she is confronted. The falsehood protects a private search for her mother’s letters, not the murder.',
    tags: {
      mara: ['opportunity']
    }
  },
  mara_others: {
    id: 'mara_others',
    title: 'Mara — observations of the others',
    kind: 'Testimony',
    act: 3,
    summary: 'Mara saw Sloane near the service corridor and heard Cross arguing about accounts before dinner.',
    detail:
      'Her observations are broad rather than conclusive, but they identify both men’s points of pressure with Elias.',
    tags: {}
  },
  sloane_timeline: {
    id: 'sloane_timeline',
    title: 'Sloane — timeline statement',
    kind: 'Testimony',
    act: 3,
    summary: 'Sloane claims he remained in the medical library from 8:50 until the body was found.',
    detail:
      'He says he neither prepared Elias’s cordial nor entered the service corridor. The bell register and forensic report can test that denial.',
    tags: {
      sloane: ['opportunity']
    }
  },
  sloane_findings: {
    id: 'sloane_findings',
    title: 'Sloane — medical interpretation',
    kind: 'Testimony',
    act: 3,
    summary: 'Sloane insists the clock impact alone explains the death.',
    detail:
      'Before seeing the priority report, he describes the cordial as “merely bitter” and discourages a full alkaloid screen.',
    tags: {
      sloane: ['means']
    }
  },
  sloane_trial: {
    id: 'sloane_trial',
    title: 'Sloane — trial dispute',
    kind: 'Testimony',
    act: 3,
    summary: 'Sloane calls Elias’s fraud allegations a misunderstanding over incomplete data.',
    detail:
      'He denies knowing the board confrontation was scheduled for midnight, despite the carbon letter and memo circulating through his office.',
    tags: {
      sloane: ['motive']
    }
  },
  sloane_others: {
    id: 'sloane_others',
    title: 'Sloane — observations of the others',
    kind: 'Testimony',
    act: 3,
    summary: 'Sloane points to Mara’s temper and Cross’s access to the clock.',
    detail:
      'Both accusations are plausible, but he volunteers details about the service route that he later claims not to have used.',
    tags: {}
  },
  cross_timeline: {
    id: 'cross_timeline',
    title: 'Cross — telephone alibi',
    kind: 'Testimony',
    act: 3,
    summary: 'Cross claims an investor call kept him in his office from 8:59 through 9:10.',
    detail:
      'The switchboard record either corroborates the call or proves that only the receiver was left off-hook.',
    tags: {
      cross: ['opportunity']
    }
  },
  cross_clock: {
    id: 'cross_clock',
    title: 'Cross — clock-service statement',
    kind: 'Testimony',
    act: 3,
    summary: 'Cross says he had not touched the Meridian Clock for six months.',
    detail:
      'The hidden master key and uninstalled latch invoice contradict that broad denial, though legitimate service work alone does not prove murder.',
    tags: {
      cross: ['means']
    }
  },
  cross_accounts: {
    id: 'cross_accounts',
    title: 'Cross — account dispute',
    kind: 'Testimony',
    act: 3,
    summary: 'Cross admits “temporary borrowing” but denies Elias planned to end the partnership.',
    detail:
      'The forged ledger shows a larger scheme and a confrontation scheduled for the same evening.',
    tags: {
      cross: ['motive']
    }
  },
  cross_others: {
    id: 'cross_others',
    title: 'Cross — observations of the others',
    kind: 'Testimony',
    act: 3,
    summary: 'Cross heard the glasshouse bell and saw Sloane close his medical case at 8:58.',
    detail:
      'In the toxicology variant this supports Sloane’s opportunity; in the mechanism variant it is an attempt to redirect attention.',
    tags: {}
  },
  mara_print_admission: {
    id: 'mara_print_admission',
    title: 'Mara — print admission',
    kind: 'Contradiction resolved',
    act: 3,
    summary: 'Confronted with the print, Mara admits entering at 8:34 to recover her mother’s letters.',
    detail:
      'The repair-dust layer and terrace negative place the visit before the murder. The lie resolves the red herring without clearing her motive.',
    tags: {}
  },
  sloane_contradiction: {
    id: 'sloane_contradiction',
    title: 'Sloane — service-route contradiction',
    kind: 'Contradiction caught',
    act: 3,
    summary: 'Sloane knew the cordial’s unusual bitterness and the service-bell timing despite denying both contact and corridor access.',
    detail:
      'When the toxicology report is presented beside the bell register, his account cannot be true. He had both access to the drink and a route through the blackout.',
    branch: 'sloane',
    tags: {
      sloane: ['means', 'opportunity']
    },
    directFor: ['sloane']
  },
  cross_contradiction: {
    id: 'cross_contradiction',
    title: 'Cross — false-call contradiction',
    kind: 'Contradiction caught',
    act: 3,
    summary: 'Cross described details of a telephone call that the exchange proves never connected.',
    detail:
      'The open receiver created a sound alibi without a caller. His route to the Meridian housing fits entirely within the ninety-second blackout.',
    branch: 'cross',
    tags: {
      cross: ['opportunity']
    },
    directFor: ['cross']
  },
  sloane_measured_slip: {
    id: 'sloane_measured_slip',
    title: 'Measured confrontation — Sloane’s slip',
    kind: 'Confrontation result',
    act: 3,
    summary: 'Allowed to fill the silence, Sloane names the aconitine dose before the report’s quantity is disclosed.',
    detail:
      'Only the person who prepared the mixture could know the concentration. His correction—“I calculated, I mean I inferred”—arrives too late.',
    branch: 'sloane',
    tags: {
      sloane: ['means']
    },
    directFor: ['sloane']
  },
  sloane_pressure_break: {
    id: 'sloane_pressure_break',
    title: 'Pressure confrontation — Sloane’s break',
    kind: 'Confrontation result',
    act: 3,
    summary: 'Under pressure, Sloane grabs the pocket containing the missing ampoule cap.',
    detail:
      'The cap carries the same juniper oil and linen fibre as the cordial glass. His physical reaction exposes the concealed item.',
    branch: 'sloane',
    tags: {
      sloane: ['means', 'opportunity']
    },
    directFor: ['sloane']
  },
  cross_measured_slip: {
    id: 'cross_measured_slip',
    title: 'Measured confrontation — Cross’s slip',
    kind: 'Confrontation result',
    act: 3,
    summary: 'Cross volunteers that the reset pulse reached the latch at 9:07:04, a timing not yet disclosed.',
    detail:
      'The precision reveals advance knowledge of the sabotage sequence rather than an innocent reconstruction after the fact.',
    branch: 'cross',
    tags: {
      cross: ['means', 'opportunity']
    },
    directFor: ['cross']
  },
  cross_pressure_break: {
    id: 'cross_pressure_break',
    title: 'Pressure confrontation — Cross’s break',
    kind: 'Confrontation result',
    act: 3,
    summary: 'Pressed on the false call, Cross produces the snapped auxiliary tooth from the winding key.',
    detail:
      'The tooth seats exactly in the latch scoring. He claims it broke during old service work, but the fracture surface is fresh.',
    branch: 'cross',
    tags: {
      cross: ['means']
    },
    directFor: ['cross']
  }
};

export const DEDUCTIONS = {
  d_blackout_window: {
    id: 'd_blackout_window',
    title: 'The ninety-second window',
    kind: 'Deduction',
    act: 2,
    summary: 'The pocket watch and generator log fix the decisive window at 9:06:42–9:08:13.',
    detail:
      'The fatal event occurred during a deliberately initiated blackout while the Meridian reset circuit remained live.',
    pairs: [['pocket_watch', 'generator_log']],
    tags: {
      sloane: ['opportunity'],
      cross: ['opportunity']
    }
  },
  d_mara_print_early: {
    id: 'd_mara_print_early',
    title: 'The print predates the murder',
    kind: 'Deduction · red herring resolved',
    act: 2,
    summary: 'Repair dust over the mud proves Mara entered before the 8:45 ceiling inspection.',
    detail:
      'The shoeprint is real and Mara lied about it, but it does not place her in the fatal window.',
    pairs: [
      ['muddy_print', 'dust_sample'],
      ['muddy_print', 'first_mara_negative']
    ],
    tags: {}
  },
  d_poisoned_cordial: {
    id: 'd_poisoned_cordial',
    title: 'The cordial carried the poison',
    kind: 'Deduction',
    act: 2,
    branch: 'sloane',
    summary: 'The glass residue and toxicology report identify the delivery vehicle for the lethal aconitine.',
    detail:
      'Elias drank the fatal dose shortly before 9:07. The wiped stem implies deliberate handling after he was served.',
    pairs: [['cordial_glass', 'lab_toxicology']],
    tags: {
      sloane: ['means']
    },
    directFor: ['sloane']
  },
  d_staged_impact: {
    id: 'd_staged_impact',
    title: 'The clock fall was staging',
    kind: 'Deduction',
    act: 2,
    branch: 'sloane',
    summary: 'The body pattern and toxicology show circulatory collapse before the clock assembly struck.',
    detail:
      'Someone used the blackout to release or exploit the weakened latch and disguise a poisoning as a mechanical accident.',
    pairs: [
      ['body_pattern', 'lab_toxicology'],
      ['body_pattern', 'latch_fragment']
    ],
    tags: {
      sloane: ['opportunity']
    }
  },
  d_sloane_access: {
    id: 'd_sloane_access',
    title: 'Sloane had drink access',
    kind: 'Deduction',
    act: 3,
    branch: 'sloane',
    summary: 'The medical vial and bell register place Sloane with the compound and on the service route.',
    detail:
      'His denial of both facts is incompatible with the physical and house records.',
    pairs: [
      ['medical_vial', 'service_bell'],
      ['medical_vial', 'sloane_timeline'],
      ['service_bell', 'sloane_timeline']
    ],
    tags: {
      sloane: ['means', 'opportunity']
    },
    directFor: ['sloane']
  },
  d_sloane_motive: {
    id: 'd_sloane_motive',
    title: 'Exposure at midnight',
    kind: 'Deduction',
    act: 3,
    summary: 'The trial memo and Sloane’s denial establish an imminent exposure he tried to conceal.',
    detail:
      'Elias planned to involve both the foundation board and police. Sloane’s career, licence, and freedom were at risk that night.',
    pairs: [
      ['trial_memo', 'sloane_trial'],
      ['carbon_letter', 'sloane_trial']
    ],
    tags: {
      sloane: ['motive']
    }
  },
  d_false_call: {
    id: 'd_false_call',
    title: 'The telephone alibi is false',
    kind: 'Deduction',
    act: 3,
    branch: 'cross',
    summary: 'Cross described a connected investor call; the exchange shows only an off-hook receiver.',
    detail:
      'He manufactured an audible alibi while retaining freedom to reach the clock during the blackout.',
    pairs: [['switchboard_log', 'cross_timeline']],
    tags: {
      cross: ['opportunity']
    },
    directFor: ['cross']
  },
  d_rigged_clock: {
    id: 'd_rigged_clock',
    title: 'The Meridian was deliberately rigged',
    kind: 'Deduction',
    act: 2,
    branch: 'cross',
    summary: 'The scored latch and mechanism reconstruction prove timed sabotage.',
    detail:
      'The latch was weakened to shear when the 9:07 reset pulse loaded the counterweight.',
    pairs: [
      ['latch_fragment', 'lab_mechanism'],
      ['brass_key', 'lab_mechanism']
    ],
    tags: {
      cross: ['means']
    },
    directFor: ['cross']
  },
  d_cross_toolmatch: {
    id: 'd_cross_toolmatch',
    title: 'Cross’s tool chain matches',
    kind: 'Deduction',
    act: 2,
    branch: 'cross',
    summary: 'Fresh lathe oil and tool transfer link Cross’s hidden key to the scored latch.',
    detail:
      'The proprietary oil appears on the key and lathe. The mechanism report places the same transfer in the sabotage kerf.',
    pairs: [
      ['brass_key', 'oil_sample'],
      ['latch_fragment', 'oil_sample']
    ],
    tags: {
      cross: ['means']
    },
    directFor: ['cross']
  },
  d_cross_motive: {
    id: 'd_cross_motive',
    title: 'The partnership was ending',
    kind: 'Deduction',
    act: 3,
    summary: 'The forged ledger and Cross’s minimisation establish an imminent financial reckoning.',
    detail:
      'Elias intended to end the partnership and expose diverted funds. Cross faced ruin and prosecution.',
    pairs: [
      ['forged_ledger', 'cross_accounts'],
      ['first_cross_invoice', 'cross_accounts']
    ],
    tags: {
      cross: ['motive']
    }
  },
  d_mara_red_herring: {
    id: 'd_mara_red_herring',
    title: 'Mara lied for a private reason',
    kind: 'Deduction · red herring resolved',
    act: 3,
    summary: 'The trust dispute explains Mara’s secret visit, while the timing evidence removes her from the murder window.',
    detail:
      'Her motive is real, her lie is real, and neither supplies the required opportunity.',
    pairs: [
      ['trust_scrap', 'mara_print_admission'],
      ['mara_motive', 'd_mara_print_early']
    ],
    tags: {}
  }
};

export const ALL_ITEMS = {
  ...commonEvidence,
  ...testimony,
  ...DEDUCTIONS
};

export const ASK_TOPICS = {
  mara: [
    { id: 'timeline', label: 'Ask about 9:07' },
    { id: 'motive', label: 'Ask about the trust' },
    { id: 'conservatory', label: 'Ask about the glasshouse' },
    { id: 'others', label: 'Ask about Sloane and Cross' }
  ],
  sloane: [
    { id: 'timeline', label: 'Ask about 9:07' },
    { id: 'findings', label: 'Ask about cause of death' },
    { id: 'trial', label: 'Ask about the cardiac trial' },
    { id: 'others', label: 'Ask about Mara and Cross' }
  ],
  cross: [
    { id: 'timeline', label: 'Ask about the telephone call' },
    { id: 'clock', label: 'Ask about the Meridian Clock' },
    { id: 'accounts', label: 'Ask about the ledgers' },
    { id: 'others', label: 'Ask about Mara and Sloane' }
  ]
};

const ASK_RESPONSES = {
  mara: {
    timeline:
      '“North terrace. I was trying to catch the lightning vane on glass. The power failed; I counted perhaps ninety seconds, then heard something heavy from the conservatory. I did not go back.” She answers quickly, but her eyes move to the service door when she says back.',
    motive:
      '“He intended to sell the glasshouse as scrap architecture. My mother designed its first garden; I rebuilt it after the fire. The trust page was a threat, not a final instrument. Yes, I tore my copy. No, I did not kill him over paper.”',
    conservatory:
      '“I was not in there after dinner.” The denial is too broad. When asked whether her boots ever crossed the service threshold, she repeats the same sentence rather than answering the narrower question.',
    others:
      '“Sloane came out of the medical corridor just before nine, fastening his case. Cross had been shouting about accounts since cocktails. Either man had more to lose tonight than I did.”'
  },
  sloane: {
    timeline:
      '“Medical library, alone, reviewing arrhythmia plates. I heard the generator fail and remained where I was; moving in darkness would have been irresponsible. I did not enter the service corridor and I did not prepare Elias’s drink.”',
    findings:
      '“The clock assembly killed him. Any bitterness in the cordial is botanical—juniper, gentian, perhaps orange peel. A full alkaloid screen would waste precious time.” He names bitterness before you describe the glass residue.',
    trial:
      '“Incomplete adverse-event tables are not fraud. Elias enjoyed turning administrative delay into moral theatre. I knew he was upset; I did not know he intended a midnight board action.”',
    others:
      '“Mara had the temper. Cross had the clock. I had a library full of witnesses in the form of unfinished work.” He later admits no one actually saw him there.'
  },
  cross: {
    timeline:
      '“Investor call. New York trunk, eight fifty-nine until ten past nine. I heard the line hiss when the house went dark, so I stayed put and kept talking.” The exchange record will determine whether there was anyone on the other end.',
    clock:
      '“I have not opened the Meridian housing in six months. Elias refused proper maintenance because he preferred ceremony to engineering. A fatigue break was inevitable.”',
    accounts:
      '“Temporary transfers. Elias knew. He circled numbers when he wanted a performance, not an audit. The partnership was strained, but it was not ending.”',
    others:
      '“Mara stormed out after tearing something. Sloane closed his medical case at eight fifty-eight, and the glasshouse bell rang just afterward. I remember because the sound came through the telephone.”'
  }
};

const TOPIC_TO_TESTIMONY = {
  mara: {
    timeline: 'mara_timeline',
    motive: 'mara_motive',
    conservatory: 'mara_conservatory',
    others: 'mara_others'
  },
  sloane: {
    timeline: 'sloane_timeline',
    findings: 'sloane_findings',
    trial: 'sloane_trial',
    others: 'sloane_others'
  },
  cross: {
    timeline: 'cross_timeline',
    clock: 'cross_clock',
    accounts: 'cross_accounts',
    others: 'cross_others'
  }
};

export function createInitialState() {
  return {
    version: GAME_VERSION,
    started: false,
    act: 1,
    forensicPriority: null,
    variant: null,
    searchPriority: null,
    interviewFirst: null,
    confrontationTone: null,
    evidence: [],
    testimony: [],
    deductions: [],
    dialogue: {
      mara: { asked: [], presented: [] },
      sloane: { asked: [], presented: [] },
      cross: { asked: [], presented: [] }
    },
    contradictions: [],
    inspected: [],
    choices: [],
    ending: null,
    playSeconds: 0,
    settings: {
      quality: 'auto',
      reduceMotion: false,
      largeText: false,
      sensitivity: 0.0022
    },
    positions: {},
    flags: {
      introSeen: false,
      act2Briefed: false,
      act3Briefed: false,
      act4Briefed: false,
      searchPriorityLeadGranted: false,
      firstInterviewLeadGranted: false,
      performanceFallback: false
    }
  };
}

export function normalizeState(raw) {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object' || raw.version !== GAME_VERSION) return base;

  const enumValue = (value, allowed, fallback = null) => (allowed.includes(value) ? value : fallback);
  const finite = (value, fallback, min = -Infinity, max = Infinity) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
  };
  const uniqueKnown = (value, catalogue) =>
    Array.isArray(value) ? [...new Set(value.filter((id) => typeof id === 'string' && catalogue[id]))] : [];

  const forensicPriority = enumValue(raw.forensicPriority, ['toxicology', 'mechanism']);
  const rawVariant = enumValue(raw.variant, ['sloane', 'cross']);
  const variant = forensicPriority === 'toxicology' ? 'sloane' : forensicPriority === 'mechanism' ? 'cross' : rawVariant;
  const resolvedPriority = forensicPriority || (variant === 'sloane' ? 'toxicology' : variant === 'cross' ? 'mechanism' : null);

  const evidence = uniqueKnown(raw.evidence, commonEvidence).filter((id) => {
    const branch = commonEvidence[id].branch;
    return !branch || branch === variant;
  });
  const validEvidence = new Set(evidence);
  const validTestimony = uniqueKnown(raw.testimony, testimony).filter((id) => {
    const branch = testimony[id].branch;
    return !branch || branch === variant;
  });
  const validDeductions = uniqueKnown(raw.deductions, DEDUCTIONS).filter((id) => {
    const branch = DEDUCTIONS[id].branch;
    return !branch || branch === variant;
  });

  const dialogue = {};
  for (const suspectId of Object.keys(SUSPECTS)) {
    const allowedTopics = new Set((ASK_TOPICS[suspectId] || []).map((topic) => topic.id));
    const source = raw.dialogue?.[suspectId] || {};
    dialogue[suspectId] = {
      asked: Array.isArray(source.asked)
        ? [...new Set(source.asked.filter((id) => typeof id === 'string' && allowedTopics.has(id)))]
        : [],
      presented: Array.isArray(source.presented)
        ? [...new Set(source.presented.filter((id) => typeof id === 'string' && validEvidence.has(id)))]
        : []
    };
  }

  const searchPriority = enumValue(raw.searchPriority, ['archive', 'workshop']);
  const interviewFirst = enumValue(raw.interviewFirst, Object.keys(SUSPECTS));
  const confrontationTone = enumValue(raw.confrontationTone, ['measured', 'pressure']);
  const choices = Object.entries({
    forensicPriority: resolvedPriority,
    searchPriority,
    firstInterview: interviewFirst,
    confrontationTone
  })
    .filter(([, value]) => value)
    .map(([key, value]) => ({ key, value }));

  const positions = {};
  if (raw.positions && typeof raw.positions === 'object') {
    for (const act of [1, 2, 3, 4]) {
      const source = raw.positions[act] || raw.positions[String(act)];
      if (!source || typeof source !== 'object') continue;
      const x = finite(source.x, NaN, -25, 25);
      const y = finite(source.y, NaN, 0.8, 3.2);
      const z = finite(source.z, NaN, -25, 25);
      const yaw = finite(source.yaw, NaN, -Math.PI * 4, Math.PI * 4);
      const pitch = finite(source.pitch, NaN, -1.45, 1.45);
      if ([x, y, z, yaw, pitch].every(Number.isFinite)) positions[act] = { x, y, z, yaw, pitch };
    }
  }

  const normalized = {
    ...base,
    version: GAME_VERSION,
    started: Boolean(raw.started),
    act: Math.round(finite(raw.act, 1, 1, 4)),
    forensicPriority: resolvedPriority,
    variant,
    searchPriority,
    interviewFirst,
    confrontationTone,
    evidence,
    testimony: validTestimony,
    deductions: validDeductions,
    dialogue,
    contradictions: Array.isArray(raw.contradictions)
      ? [...new Set(raw.contradictions.filter((id) => typeof id === 'string' && SUSPECTS[id]))]
      : [],
    inspected: uniqueKnown(raw.inspected, commonEvidence).filter((id) => {
      const branch = commonEvidence[id].branch;
      return !branch || branch === variant;
    }),
    choices,
    ending: null,
    playSeconds: finite(raw.playSeconds, 0, 0, 60 * 60 * 48),
    settings: {
      quality: enumValue(raw.settings?.quality, ['auto', 'low', 'balanced', 'high'], 'auto'),
      reduceMotion: Boolean(raw.settings?.reduceMotion),
      largeText: Boolean(raw.settings?.largeText),
      sensitivity: finite(raw.settings?.sensitivity, base.settings.sensitivity, 0.0008, 0.006)
    },
    positions,
    flags: Object.fromEntries(
      Object.keys(base.flags).map((key) => [key, Boolean(raw.flags?.[key])])
    )
  };

  const endingSuspect = enumValue(raw.ending?.suspectId, Object.keys(SUSPECTS));
  const endingIds = Array.isArray(raw.ending?.selectedIds)
    ? [...new Set(raw.ending.selectedIds.filter((id) => hasAnyItem(normalized, id)))].slice(0, 5)
    : [];
  if (endingSuspect && normalized.variant) normalized.ending = evaluateAccusation(normalized, endingSuspect, endingIds);

  return normalized;
}

export function itemAvailableForState(state, id) {
  const item = ALL_ITEMS[id];
  if (!item) return false;
  return !item.branch || item.branch === state.variant;
}

export function getItem(state, id) {
  const source = ALL_ITEMS[id];
  if (!source) return null;
  const variantOverride = source.variants?.[state.variant] || {};
  return { ...source, ...variantOverride };
}

export function hasEvidence(state, id) {
  return state.evidence.includes(id);
}

export function hasTestimony(state, id) {
  return state.testimony.includes(id);
}

export function hasDeduction(state, id) {
  return state.deductions.includes(id);
}

export function hasAnyItem(state, id) {
  return hasEvidence(state, id) || hasTestimony(state, id) || hasDeduction(state, id);
}

export function addEvidence(state, id) {
  if (!commonEvidence[id]) return false;
  if (!itemAvailableForState(state, id)) return false;
  if (state.evidence.includes(id)) return false;
  state.evidence.push(id);
  return true;
}

export function addTestimony(state, id) {
  if (!testimony[id]) return false;
  if (!itemAvailableForState(state, id)) return false;
  if (state.testimony.includes(id)) return false;
  state.testimony.push(id);
  return true;
}

export function addDeduction(state, id) {
  if (!DEDUCTIONS[id]) return false;
  if (!itemAvailableForState(state, id)) return false;
  if (state.deductions.includes(id)) return false;
  state.deductions.push(id);
  return true;
}

export function markInspected(state, id) {
  if (!state.inspected.includes(id)) state.inspected.push(id);
}

export function lockForensicPriority(state, priority) {
  if (state.variant) return null;
  if (!['toxicology', 'mechanism'].includes(priority)) return null;
  state.forensicPriority = priority;
  state.variant = priority === 'toxicology' ? 'sloane' : 'cross';
  state.choices.push({ key: 'forensicPriority', value: priority });
  addEvidence(state, priority === 'toxicology' ? 'lab_toxicology' : 'lab_mechanism');
  return state.variant;
}

export function recordSearchPriority(state, zone) {
  if (state.searchPriority) return null;
  if (!['archive', 'workshop'].includes(zone)) return null;
  state.searchPriority = zone;
  state.choices.push({ key: 'searchPriority', value: zone });
  const lead = zone === 'archive' ? 'carbon_letter' : 'oil_sample';
  addEvidence(state, lead);
  state.flags.searchPriorityLeadGranted = true;
  return lead;
}

export function recordFirstInterview(state, suspectId) {
  if (state.interviewFirst) return null;
  if (!SUSPECTS[suspectId]) return null;
  state.interviewFirst = suspectId;
  state.choices.push({ key: 'firstInterview', value: suspectId });
  const leads = {
    mara: 'first_mara_negative',
    sloane: 'first_sloane_dosecard',
    cross: 'first_cross_invoice'
  };
  const lead = leads[suspectId];
  addEvidence(state, lead);
  state.flags.firstInterviewLeadGranted = true;
  return lead;
}

export function recordConfrontationTone(state, tone) {
  if (state.confrontationTone) return null;
  if (!['measured', 'pressure'].includes(tone) || !state.variant) return null;
  state.confrontationTone = tone;
  state.choices.push({ key: 'confrontationTone', value: tone });
  const itemId =
    state.variant === 'sloane'
      ? tone === 'measured'
        ? 'sloane_measured_slip'
        : 'sloane_pressure_break'
      : tone === 'measured'
        ? 'cross_measured_slip'
        : 'cross_pressure_break';
  addTestimony(state, itemId);
  return itemId;
}

export function askQuestion(state, suspectId, topicId) {
  const suspectTopics = ASK_TOPICS[suspectId] || [];
  if (!suspectTopics.some((topic) => topic.id === topicId)) return null;
  const dialogueState = state.dialogue[suspectId];
  if (!dialogueState.asked.includes(topicId)) dialogueState.asked.push(topicId);
  const testimonyId = TOPIC_TO_TESTIMONY[suspectId][topicId];
  addTestimony(state, testimonyId);
  return {
    text: ASK_RESPONSES[suspectId][topicId],
    testimonyId
  };
}

function rememberPresented(state, suspectId, evidenceId) {
  const presented = state.dialogue[suspectId].presented;
  if (!presented.includes(evidenceId)) presented.push(evidenceId);
}

export function presentEvidence(state, suspectId, evidenceId) {
  if (!SUSPECTS[suspectId] || !hasEvidence(state, evidenceId)) return null;
  rememberPresented(state, suspectId, evidenceId);
  const asked = state.dialogue[suspectId].asked;
  const has = (id) => hasEvidence(state, id) || hasTestimony(state, id) || hasDeduction(state, id);

  if (suspectId === 'mara') {
    if (evidenceId === 'muddy_print') {
      const supported = has('dust_sample') || has('first_mara_negative');
      addTestimony(state, 'mara_print_admission');
      if (!state.contradictions.includes('mara')) state.contradictions.push('mara');
      return {
        tone: supported ? 'resolved' : 'defensive',
        contradiction: true,
        testimonyId: 'mara_print_admission',
        text: supported
          ? 'Mara studies the dust photograph, then exhales. “Eight thirty-four. I went in for my mother’s letters. I lied because Elias would have called it theft. The repair dust proves I left before the murder window—so write the whole ugly truth.”'
          : 'Mara’s jaw tightens. “Yes. The print is mine. I entered earlier for letters that belonged to my mother. You can call it theft. You cannot make twenty minutes disappear.”'
      };
    }
    if (evidenceId === 'trust_scrap') {
      return {
        tone: 'admission',
        text:
          '“I tore my copy, not his original. The amendment was leverage—he wanted me to approve the sale. Search the signature block before you mistake cruelty for a completed legal act.”'
      };
    }
    if (evidenceId === 'first_mara_negative' || evidenceId === 'dust_sample') {
      return {
        tone: 'relieved',
        text:
          '“That is the time I could not prove alone. I was on the terrace when the lights failed. The print is mine, but it is older than the murder.”'
      };
    }
  }

  if (suspectId === 'sloane') {
    if (evidenceId === 'trial_memo' || evidenceId === 'carbon_letter') {
      return {
        tone: has('lab_toxicology') ? 'strained' : 'controlled',
        text: has('lab_toxicology')
          ? 'Sloane reads the line about police twice. “Elias exaggerated. Exposure would have destroyed useful work.” His gaze fixes on the toxicology folder rather than the accusation.'
          : '“A draft memorandum, not a verdict. Elias collected threats the way other men collected clocks.”'
      };
    }
    if (
      state.variant === 'sloane' &&
      ['lab_toxicology', 'medical_vial', 'service_bell', 'cordial_glass'].includes(evidenceId) &&
      (asked.includes('timeline') || asked.includes('findings'))
    ) {
      addTestimony(state, 'sloane_contradiction');
      if (!state.contradictions.includes('sloane')) state.contradictions.push('sloane');
      return {
        tone: 'contradiction',
        contradiction: true,
        needsConfrontationTone: !state.confrontationTone,
        testimonyId: 'sloane_contradiction',
        text:
          'The report, vial, and service record close around his denial. Sloane says the fatal dose would have required “four point two milligrams,” then stops. That quantity was not disclosed. He also cannot explain how he knew the cordial was bitter while claiming never to have touched it.'
      };
    }
    if (state.variant === 'cross' && ['medical_vial', 'lab_mechanism', 'first_sloane_dosecard'].includes(evidenceId)) {
      return {
        tone: 'cleared-in-part',
        text:
          'Sloane points to the signed dose card. “Chloral, ordinary and sub-therapeutic. Your mechanism report says as much. I had motive to fear Elias, perhaps, but this vial did not kill him.”'
      };
    }
  }

  if (suspectId === 'cross') {
    if (evidenceId === 'forged_ledger' || evidenceId === 'first_cross_invoice') {
      return {
        tone: has('lab_mechanism') ? 'angry' : 'dismissive',
        text: has('lab_mechanism')
          ? 'Cross folds the ledger shut. “You have theft, not murder.” His thumb leaves a clove-scented oil smear on the page edge.'
          : '“Bad bookkeeping and an old service invoice. Neither swings a counterweight.”'
      };
    }
    if (
      state.variant === 'cross' &&
      ['switchboard_log', 'lab_mechanism', 'brass_key', 'oil_sample'].includes(evidenceId) &&
      (asked.includes('timeline') || asked.includes('clock'))
    ) {
      addTestimony(state, 'cross_contradiction');
      if (!state.contradictions.includes('cross')) state.contradictions.push('cross');
      return {
        tone: 'contradiction',
        contradiction: true,
        needsConfrontationTone: !state.confrontationTone,
        testimonyId: 'cross_contradiction',
        text:
          'The exchange never connected his call. The scored latch carries fresh transfer from the hidden key. Cross insists the receiver hissed at 9:07:04—down to the second—although that pulse timing has not been disclosed.'
      };
    }
    if (state.variant === 'sloane' && ['switchboard_log', 'brass_key', 'lab_toxicology'].includes(evidenceId)) {
      return {
        tone: 'corroborated-in-part',
        text:
          '“The operator marks prove I was on the line. The key was hidden because Elias forbade unscheduled repairs, not because I used it tonight. Your own toxicology says the clock was staging.”'
      };
    }
  }

  const item = getItem(state, evidenceId);
  return {
    tone: 'generic',
    text: `${SUSPECTS[suspectId].name} studies ${item?.title?.toLowerCase() || 'the evidence'} and offers no useful concession. “That may be relevant to the room. It does not place my hand on the murder.”`
  };
}

function canonicalPair(a, b) {
  return [a, b].sort().join('|');
}

export function availableConnectionItems(state) {
  return [...state.evidence, ...state.testimony, ...state.deductions]
    .filter((id) => getItem(state, id))
    .map((id) => getItem(state, id));
}

export function tryConnection(state, a, b) {
  if (!a || !b || a === b || !hasAnyItem(state, a) || !hasAnyItem(state, b)) {
    return { ok: false, reason: 'Select two different collected case items.' };
  }
  const key = canonicalPair(a, b);
  const match = Object.values(DEDUCTIONS).find((deduction) => {
    if (deduction.branch && deduction.branch !== state.variant) return false;
    return deduction.pairs.some(([x, y]) => canonicalPair(x, y) === key);
  });
  if (!match) {
    return {
      ok: false,
      reason: 'The two items do not yet support a defensible connection.'
    };
  }
  const added = addDeduction(state, match.id);
  return {
    ok: true,
    added,
    deduction: getItem(state, match.id)
  };
}

export function act1Ready(state) {
  const essentials = ['body_pattern', 'pocket_watch', 'cordial_glass', 'latch_fragment'];
  const extras = ['muddy_print', 'trust_scrap', 'chair_alignment'].filter((id) => hasEvidence(state, id));
  return essentials.every((id) => hasEvidence(state, id)) && extras.length >= 1;
}

export function act2Ready(state) {
  const sceneEvidence = [
    'generator_log',
    'switchboard_log',
    'trial_memo',
    'forged_ledger',
    'brass_key',
    'medical_vial',
    'dust_sample',
    'service_bell'
  ];
  const collected = sceneEvidence.filter((id) => hasEvidence(state, id)).length;
  return collected >= 6 && state.deductions.length >= 2;
}

export function act3Ready(state) {
  const questionedEachTwice = Object.values(state.dialogue).every((entry) => entry.asked.length >= 2);
  return questionedEachTwice && state.contradictions.length >= 1;
}

export function getObjective(state) {
  if (!state.started) return 'Begin a new case or continue the saved investigation.';
  if (state.ending) return 'Case closed. Review the resolution or begin a new case.';
  if (state.act === 1) {
    if (act1Ready(state)) return 'Use the dispatch radio to choose the first forensic priority.';
    const essentialCount = ['body_pattern', 'pocket_watch', 'cordial_glass', 'latch_fragment'].filter((id) =>
      hasEvidence(state, id)
    ).length;
    return `Document the scene: ${essentialCount}/4 core observations, plus one contextual clue.`;
  }
  if (state.act === 2) {
    const sceneEvidence = [
      'generator_log',
      'switchboard_log',
      'trial_memo',
      'forged_ledger',
      'brass_key',
      'medical_vial',
      'dust_sample',
      'service_bell'
    ].filter((id) => hasEvidence(state, id)).length;
    if (act2Ready(state)) return 'Use the drawing-room door to summon the suspects.';
    return `Search records and tools (${sceneEvidence}/6 minimum) and form two defensible connections (${state.deductions.length}/2).`;
  }
  if (state.act === 3) {
    const interviewed = Object.values(state.dialogue).filter((entry) => entry.asked.length >= 1).length;
    const questions = Object.values(state.dialogue).reduce((sum, entry) => sum + Math.min(2, entry.asked.length), 0);
    if (act3Ready(state)) return 'The accusation lectern is unlocked. Accuse when the case is ready.';
    return `Question each suspect on two subjects (${questions}/6; ${interviewed}/3 suspects reached) and catch at least one contradiction (${state.contradictions.length}/1).`;
  }
  if (state.act === 4) return 'Select a suspect and cite evidence for motive, means, and opportunity.';
  return 'Continue the investigation.';
}

export function advanceAct(state, nextAct) {
  if (nextAct !== state.act + 1) return false;
  if (state.act === 1 && !state.variant) return false;
  if (state.act === 2 && !act2Ready(state)) return false;
  if (state.act === 3 && !act3Ready(state)) return false;
  state.act = nextAct;
  return true;
}

export function accusationCoverage(state, suspectId, selectedIds) {
  const coverage = new Set();
  let direct = false;
  for (const id of selectedIds) {
    const item = getItem(state, id);
    if (!item) continue;
    for (const tag of item.tags?.[suspectId] || []) coverage.add(tag);
    if (item.directFor?.includes(suspectId)) direct = true;
  }
  return {
    motive: coverage.has('motive'),
    means: coverage.has('means'),
    opportunity: coverage.has('opportunity'),
    direct
  };
}

export function evaluateAccusation(state, suspectId, selectedIds) {
  const unique = [...new Set(selectedIds)].filter((id) => hasAnyItem(state, id));
  const culprit = state.variant === 'sloane' ? 'sloane' : 'cross';
  const coverage = accusationCoverage(state, suspectId, unique);
  const sufficient =
    unique.length >= 3 &&
    coverage.motive &&
    coverage.means &&
    coverage.opportunity &&
    coverage.direct;
  let type;
  if (suspectId !== culprit) type = 'incorrect';
  else if (sufficient) type = 'correct-sufficient';
  else type = 'correct-insufficient';
  return {
    type,
    suspectId,
    culprit,
    selectedIds: unique,
    coverage,
    sufficient,
    title: endingTitle(type),
    text: endingText(state, type, suspectId, coverage)
  };
}

function endingTitle(type) {
  if (type === 'correct-sufficient') return 'CASE PROVED';
  if (type === 'correct-insufficient') return 'RIGHT NAME, WEAK CASE';
  return 'THE WRONG DOOR CLOSES';
}

function endingText(state, type, suspectId, coverage) {
  const culpritName = SUSPECTS[state.variant === 'sloane' ? 'sloane' : 'cross'].name;
  if (type === 'incorrect') {
    const accused = SUSPECTS[suspectId]?.name || 'the accused';
    return `${accused} is taken from Vale House, but the case fractures before dawn. The cited facts do not complete motive, means, and opportunity. ${culpritName} leaves through the service entrance while the police are still cataloguing your mistake. Weeks later, one preserved report exposes the error—but not in time to restore the ruined accusation.`;
  }
  if (type === 'correct-insufficient') {
    const missing = ['motive', 'means', 'opportunity'].filter((key) => !coverage[key]);
    const missingText = missing.length ? ` The file never firmly established ${missing.join(' and ')}.` : ' The file lacked a direct keystone fact.';
    return `You name ${culpritName}, and the name is right. The room reacts before the evidence does.${missingText} The arrest survives only because a later search recovers what your accusation did not cite. The superintendent records the result as intuition, not proof: a solved case with a dangerous hole at its centre.`;
  }
  if (state.variant === 'sloane') {
    const toneLine =
      state.confrontationTone === 'pressure'
        ? 'The snapped composure and hidden ampoule cap make the final denial physically impossible.'
        : 'His knowledge of the undisclosed dose makes the final denial intellectually impossible.';
    return `You reconstruct the sequence: Sloane faced exposure over falsified cardiac data, carried the aconitine derivative, answered Elias’s private bell, and used the blackout to stage a clock accident after the poison stopped the heart. ${toneLine} At dawn the Meridian Clock remains frozen at 9:07 while Sloane is led past the medical library he used as an alibi.`;
  }
  const toneLine =
    state.confrontationTone === 'pressure'
      ? 'The fresh key tooth seats into the sabotage mark before everyone in the room.'
      : 'His knowledge of the undisclosed reset second collapses the false-call alibi.';
  return `You reconstruct the sequence: Cross faced ruin over forged accounts, scored the retaining latch with his hidden master key, left a receiver off-hook as an alibi, and crossed the workshop corridor during the ninety-second blackout. The 9:07 reset pulse dropped the counterweight exactly as planned. ${toneLine} At dawn the partnership ledger closes beside the silent Meridian Clock.`;
}

export function endingScenePalette(type) {
  if (type === 'correct-sufficient') return { label: 'PROVED', symbol: '◆' };
  if (type === 'correct-insufficient') return { label: 'LUCKY', symbol: '◇' };
  return { label: 'FAILED', symbol: '×' };
}

export function caseItemIds(state) {
  return [...state.evidence, ...state.testimony, ...state.deductions];
}

export function completionStats(state) {
  return {
    evidence: state.evidence.length,
    testimony: state.testimony.length,
    deductions: state.deductions.length,
    choices: state.choices.length,
    playMinutes: Math.max(1, Math.round(state.playSeconds / 60))
  };
}
