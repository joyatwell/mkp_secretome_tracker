/* MKP Secretome Program Tracker — built-in data.
 * DEFAULT_VENDORS is the frozen Month 5 snapshot. It is the zero-failure
 * fallback whenever no Google Sheet is configured or a sync fails.
 * Column names match the CSV template / Google Sheet headers exactly. */
window.MKP = window.MKP || {};

MKP.COLUMNS = [
  'Vendor', 'VendorType', 'Stage', 'CurrentStep', 'Status',
  'TurnaroundTime', 'NextMilestone', 'ScopeSummary', 'Blocker', 'Mitigation'
];

MKP.DEFAULT_VENDORS = [
  {
    Vendor: 'Culture CDMO', VendorType: 'CDMO', Stage: 'Stage 1',
    CurrentStep: 'Active Execution', Status: 'On Track', TurnaroundTime: '6 wks/lot',
    NextMilestone: 'Lot #2 secretome harvest & QC (Month 6)',
    ScopeSummary: 'Produce 3 research-grade MKP-derived secretome lots for characterization and potency testing.',
    Blocker: 'None',
    Mitigation: 'Tracking lot-to-lot yield consistency ahead of potency readout.'
  },
  {
    Vendor: 'Protein Array Provider', VendorType: 'Specialty Lab', Stage: 'Stage 1',
    CurrentStep: 'Active Execution', Status: 'On Track', TurnaroundTime: '3 wks',
    NextMilestone: 'Growth factor multiplex panel readout (Month 6)',
    ScopeSummary: 'Quantify platelet-derived healing growth factors (PDGF, VEGF, TGF-beta, EGF) across secretome lots.',
    Blocker: 'None',
    Mitigation: 'Lot #1 samples received; aligned on normalization controls.'
  },
  {
    Vendor: 'Functional Assay CRO', VendorType: 'CRO', Stage: 'Stage 1',
    CurrentStep: 'Active Execution', Status: 'On Track', TurnaroundTime: '4 wks',
    NextMilestone: 'Scratch/migration & single-factor neutralization readout (Month 8)',
    ScopeSummary: 'Run in vitro fibroblast/keratinocyte migration assays and single-factor neutralization panel.',
    Blocker: 'None',
    Mitigation: 'Assay qualification complete; ready for Lot #2 confirmation.'
  },
  {
    Vendor: 'Wound-Healing CRO', VendorType: 'Preclinical CRO', Stage: 'Stage 2',
    CurrentStep: 'Study Start-Up', Status: 'At Risk', TurnaroundTime: '6–8 wks animal lead time',
    NextMilestone: 'Lock diabetic animal colony slot & finalize protocol (Month 7)',
    ScopeSummary: 'Execute in vivo diabetic wound-healing efficacy study comparing secretome vs. vehicle/standard of care.',
    Blocker: 'Stuck in study start-up lead time: waiting on specialized diabetic animal colony availability and acclimation (6–8 week vendor quote).',
    Mitigation: 'Because Stage 2 contracting began in parallel at Month 5 (4 months before Stage 1 gate), we caught the animal bottleneck early—placing a refundable colony reservation and qualifying a backup CRO slot so Stage 2 starts on time at Month 10.'
  },
  {
    Vendor: 'Histology Reader', VendorType: 'Specialty Lab', Stage: 'Stage 2',
    CurrentStep: 'MSA/SOW & Protocol', Status: 'On Track', TurnaroundTime: '3 wks post-necropsy',
    NextMilestone: 'Finalize blinded scar-quality & TGF-beta scoring rubric (Month 7)',
    ScopeSummary: 'Perform blinded histopathology, re-epithelialization, and fibrosis/scar-quality scoring on wound tissue.',
    Blocker: 'None',
    Mitigation: 'Parallel contracting on track; aligning slide-shipping logistics with Wound-Healing CRO.'
  },
  {
    Vendor: 'GMP CDMO', VendorType: 'CDMO', Stage: 'Stage 3',
    CurrentStep: 'Queued (RFI Prep)', Status: 'Queued', TurnaroundTime: '9–12 mo tech transfer',
    NextMilestone: 'Issue RFI at Month 15 (mid Stage 2)',
    ScopeSummary: 'Scale secretome production and fill-finish under cGMP for IND-enabling and Phase 1 clinical supply.',
    Blocker: 'None',
    Mitigation: 'RFI requirements drafted; awaiting Stage 1 potency criteria to lock CQAs.'
  },
  {
    Vendor: 'GLP Tox Lab', VendorType: 'Preclinical CRO', Stage: 'Stage 3',
    CurrentStep: 'Queued', Status: 'Queued', TurnaroundTime: '6–9 mo',
    NextMilestone: 'Vendor shortlist & QA audit (Month 18)',
    ScopeSummary: 'Conduct IND-enabling GLP toxicology and local tolerance studies using GMP-representative material.',
    Blocker: 'None',
    Mitigation: 'Dependent on GMP CDMO material availability.'
  },
  {
    Vendor: 'Regulatory Consultant', VendorType: 'Advisory', Stage: 'Stage 3',
    CurrentStep: 'Queued', Status: 'Queued', TurnaroundTime: '8–10 wks pre-IND',
    NextMilestone: 'Pre-IND briefing package kickoff (Month 16)',
    ScopeSummary: 'Guide FDA CBER/CDER classification, CMC comparability strategy, and pre-IND/IND submission.',
    Blocker: 'None',
    Mitigation: 'Early regulatory classification notes captured during Stage 1 planning.'
  },
  {
    Vendor: 'Clinical CRO', VendorType: 'Clinical CRO', Stage: 'Stage 3',
    CurrentStep: 'Queued', Status: 'Queued', TurnaroundTime: '12+ mo startup',
    NextMilestone: 'Phase 1 DFU site feasibility RFI (Month 20)',
    ScopeSummary: 'Manage Phase 1 first-in-human diabetic foot ulcer clinical trial operations and site monitoring.',
    Blocker: 'None',
    Mitigation: 'Queued pending Stage 2 efficacy readout.'
  }
];

/* Step ladder shown in the vendor drawer. */
MKP.STEPS = ['RFI', 'MSA/SOW', 'QA Qual', 'Study Start-Up', 'Active Execution', 'Data QC'];

/* Stage summary + deep-dive content for the dashboard cards. */
MKP.STAGES = [
  {
    id: 1, title: 'In Vitro Proof of Concept', months: 'Months 1–9',
    goal: 'Make the secretome, profile it, and prove it is potent and consistent.',
    objective: 'Produce MKP-derived secretome lots from pooled donors, characterize the growth factor profile on the same array platform as the original dataset, and prove functional potency in primary fibroblast and keratinocyte assays.',
    kill: [
      'Lot-to-lot potency variance exceeds threshold (≥ 2-fold across donor pools).',
      'Single-factor neutralization panel shows the activity is not synergistic or secretome-driven — one antibody abolishes the effect.',
      'Insufficient bioactive growth factor yield to support a dose-ranging in vivo study.'
    ],
    deps: [
      'Culture CDMO secretome lots gate both the Protein Array Provider and the Functional Assay CRO — all three are contracted together, but only culture starts; the other two hold against a defined material delivery date.',
      'Potency assay agreed before contracting: it becomes the release specification, so changing it later invalidates every comparison made against it.'
    ],
    judgment: {
      claude: 'Accelerated literature synthesis on MKP and platelet-derived growth factor biology, and drafted identical-question RFIs for all three vendor types so responses are directly comparable.',
      mine: 'Defined the biological kill criteria and the lot-release acceptance standards — donor pooling written into the SOW, shared lots across assays, raw instrument files as a payment condition, retention samples held at the vendor.'
    }
  },
  {
    id: 2, title: 'In Vivo Efficacy & Mechanism', months: 'Months 10–21',
    goal: 'Show faster, better-quality closure in a diabetic wound model.',
    objective: 'Demonstrate accelerated closure and tissue quality in a diabetic (splinted db/db) wound-healing animal model, versus vehicle and standard of care, with a minimum effective dose defined.',
    kill: [
      'No statistically significant wound-closure acceleration vs. standard of care.',
      'Excessive TGF-beta-driven fibrosis or poor scar quality on blinded histology (picrosirius red scoring).'
    ],
    deps: [
      'Parallel contracting and animal reservation started at Month 5 — four months before the Stage 1 gate — to prevent diabetic colony lead-time delays.',
      'Histology Reader is contracted separately from the Wound-Healing CRO so scoring stays blinded; slide shipping aligned at protocol lock.'
    ],
    judgment: {
      claude: 'Drafted the in vivo protocol outline and the vendor comparison matrix from the development plan, flagging gaps and non-answers in RFI responses.',
      mine: 'Flagged the diabetic animal colony lead time as the true critical path, and designed blinded histology scoring by one named reader — a wound-healing specialist, not a generalist, with historical vehicle-control variance requested before award.'
    }
  },
  {
    id: 3, title: 'Clinical Enablement', months: 'Months 22–45+',
    goal: 'GMP material, IND-enabling tox, FDA alignment, Phase 1 readiness.',
    objective: 'Scale to GMP secretome manufacturing, complete IND-enabling GLP toxicology, align FDA pre-IND/IND strategy, and prepare Phase 1 diabetic foot ulcer clinical execution.',
    kill: [
      'GMP tech transfer fails comparability to research-grade lots.',
      'GLP toxicology or local tolerance safety signal.',
      'Regulatory CMC gap that cannot be closed without re-manufacture.'
    ],
    deps: [
      'GMP material gates GLP Tox — tox must run on GMP-representative material.',
      'GLP Tox + CMC package gate the IND filing; Clinical CRO deferred until Stage 2 reads out.',
      'GMP tech transfer starts during Stage 2: run sequentially, it adds a year to first dosing for no scientific reason.'
    ],
    judgment: {
      claude: 'Produced first-draft regulatory outlines — pre-IND briefing structure, CMC comparability talking points, and classification questions for FDA.',
      mine: 'Separated AI-drafted outlines from real-world CMC/GLP sequencing: what material each study needs, when, and which vendor’s queue becomes the critical path. Stage 3 is deliberately thin — a clinical plan written before Stage 2 data exists would be invented work.'
    }
  }
];

/* Gantt timeline model. Units = months from program start (Month 1 = [0,1)).
 * Each row has contracting ("con") and execution ("exe") windows per mode.
 * The Wound-Healing CRO row also carries the animal lead-time model used by
 * the slip-cascade simulator. */
MKP.TIMELINE = {
  axisMax: 57,
  today: 4.5,             // Month 5
  weeksPerMonth: 4.345,
  rows: [
    { name: 'Culture CDMO', stage: 1,
      par: { con: null, exe: [0, 9] }, seq: { con: null, exe: [0, 9] } },
    { name: 'Protein Array Provider', stage: 1,
      par: { con: null, exe: [2, 8] }, seq: { con: null, exe: [2, 8] } },
    { name: 'Functional Assay CRO', stage: 1,
      par: { con: null, exe: [3, 9] }, seq: { con: null, exe: [3, 9] } },
    { name: 'Wound-Healing CRO', stage: 2, slipDriver: true,
      par: { con: [4, 9], exe: [9, 19] }, seq: { con: [9, 12], exe: [12, 22] } },
    { name: 'Histology Reader', stage: 2,
      par: { con: [4, 8], exe: [13, 21] }, seq: { con: [9, 12], exe: [16, 24] } },
    { name: 'GMP CDMO', stage: 3,
      par: { con: [14, 18], exe: [18, 31] }, seq: { con: [24, 27], exe: [27, 40] } },
    { name: 'GLP Tox Lab', stage: 3,
      par: { con: [17, 21], exe: [30, 38] }, seq: { con: [24, 27], exe: [39, 47] } },
    { name: 'Regulatory Consultant', stage: 3,
      par: { con: [15, 17], exe: [17, 40] }, seq: { con: [24, 27], exe: [27, 50] } },
    { name: 'Clinical CRO', stage: 3, openEnded: true,
      par: { con: [19, 24], exe: [38, 45] }, seq: { con: [24, 27], exe: [47, 54] } }
  ],
  gates: {
    par: [{ at: 9, label: 'In Vitro Go/No-Go' }, { at: 21, label: 'In Vivo Gate' }, { at: 38, label: 'IND' }, { at: 45, label: 'Phase 1' }],
    seq: [{ at: 9, label: 'In Vitro Go/No-Go' }, { at: 24, label: 'In Vivo Gate' }, { at: 47, label: 'IND' }, { at: 54, label: 'Phase 1' }]
  },
  /* Animal lead-time model: colony reservation placed at leadStart; quoted lead
   * time + slip, then ~1 month acclimation/protocol lock before dosing. */
  lead: {
    quotedWeeks: 8,
    acclimMonths: 1,
    par: { leadStart: 4 },   // reservation at Month 5 (parallel contracting)
    seq: { leadStart: 9 }    // reservation only after the Month 9 gate
  }
};

/* Growth factor explainers for the clickable tags on the About tab. */
MKP.GROWTH_FACTORS = {
  PDGF: {
    name: 'Platelet-Derived Growth Factor',
    what: 'A family of growth factors (PDGF-AA, -AB, -BB) stored in platelet α-granules and released within minutes of injury.',
    how: 'Calls fibroblasts, smooth-muscle cells and macrophages into the wound and makes them divide. That starts granulation tissue, the new tissue that fills the wound bed. It also recruits support cells (pericytes) that stabilize new blood vessels.',
    why: 'Recombinant PDGF-BB (becaplermin) is the only FDA-approved growth factor for DFU, so it is the benchmark. Stage 1 neutralizes PDGF on its own to test whether the secretome does more than PDGF alone. Stage 2 requires non-inferiority to recombinant PDGF-BB.'
  },
  VEGF: {
    name: 'Vascular Endothelial Growth Factor',
    what: 'The main signal for building new blood vessels (angiogenesis), mostly as VEGF-A.',
    how: 'Makes the cells that line blood vessels (endothelial cells) multiply and migrate, so new capillaries sprout into the wound. Those vessels deliver the oxygen and nutrients that rebuilding tissue needs.',
    why: 'Impaired angiogenesis is a core defect in diabetic wounds: high glucose blunts VEGF signaling and the wound bed stays poorly perfused. VEGF is aimed directly at that deficit.'
  },
  EGF: {
    name: 'Epidermal Growth Factor',
    what: 'A small growth factor that acts on the cells of the skin surface (keratinocytes).',
    how: 'Drives keratinocyte proliferation and migration across the wound, so the skin surface grows back over it (re-epithelialization). That is the step that visibly closes the wound.',
    why: 'Re-epithelialization is the closure endpoint, scored on blinded histology in Stage 2. Chronic wounds are rich in proteases that break EGF down, which is one reason a sustained multi-factor supply may help.'
  },
  'TGF-β': {
    name: 'Transforming Growth Factor-beta',
    what: 'A multifunctional signal (mainly TGF-β1) that coordinates inflammation and matrix building.',
    how: 'Recruits immune cells, then turns fibroblasts into myofibroblasts that lay down collagen and contract the wound. It sets how strong, and how scarred, the repaired tissue is.',
    why: 'TGF-β is double-edged: too much drives fibrosis and poor scar quality. That is why Stage 2 includes blinded picrosirius-red scar scoring as a kill criterion, before any GMP spend.'
  }
};

/* Risk register (dashboard). Stage = where the control sits. */
MKP.RISKS = [
  { risk: 'Lot-to-lot potency varies more than 2-fold', control: 'Consistency testing in Stage 1, not Stage 3; donor pooling built into the process; blending as fallback.', stage: 1 },
  { risk: 'One factor explains the whole effect', control: 'Single-factor neutralization panel in Stage 1, treated as a real kill criterion.', stage: 1 },
  { risk: 'Culture cannot scale', control: 'Scale demonstrated in Stage 1, not assumed; second culture vendor qualified before Stage 2.', stage: 1 },
  { risk: 'Animal study executed poorly', control: 'Wound-healing specialist, not a generalist; historical vehicle-control variance requested before award; histology scored blind by one named reader.', stage: 2 },
  { risk: 'Closure speed costs scar quality', control: 'The material contains TGF-β; picrosirius red scoring in Stage 2, before any GMP spend.', stage: 2 },
  { risk: 'CMC becomes the critical path', control: 'It almost always does: manufacturing workstream starts during Stage 2, and the potency assay is qualified early.', stage: 3 }
];

/* Assumptions a scope written from outside cannot settle on paper. */
MKP.ASSUMPTIONS = [
  { title: 'Capacity and lead times', body: 'A CDMO with the right capability and a six-month queue changes the sequence more than any decision in this plan.' },
  { title: 'Quotes against budget', body: 'Parallel contracting assumes holding two vendors on standby costs less than the delay it avoids. Real quotes settle that.' },
  { title: 'Appetite for overlap', body: 'Qualifying the next stage early means spending against a program that could still stop. That call belongs above the program lead.' },
  { title: 'Potency assay agreement', body: 'It becomes the release specification, so it is settled with the science lead before Stage 1 contracting, not negotiated afterwards.' }
];

/* Default Google Sheet. Auto-synced on page load; DEFAULT_VENDORS stays the fallback.
 * A /pubhtml link is rewritten to its CSV export automatically. Set to '' to disable. */
MKP.DEFAULT_SHEET_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTMkoZjVyAoGvS1yusKVP1XDvYW-x_LoxrmuRWRWQfFBdaiDJ9ulIHX2yspWH4CFyl_olzi2JmtANBG/pubhtml';

/* Weighted RFI scorecards, keyed by the exact Vendor name in the tracker.
 * Only vendors already awarded a contract have one. Candidates are anonymized
 * (Vendor A/B/C + a descriptive type); scores 1–5; weights sum to 100. */
MKP.SCORECARD_DEFAULT = 'Wound-Healing CRO';
MKP.SCORECARDS = {
  'Culture CDMO': {
    note: 'Weights locked before the Stage 1 RFIs went out (pre-Month 1). Scores 1–5 from identical-question RFIs and capability calls.',
    foot: 'Award follows the pre-agreed weights. Vendor B is qualified as the second culture source before Stage 2, the control for the “culture cannot scale” risk.',
    criteria: [
      { name: 'CD34+ expansion & megakaryocyte culture experience', weight: 25 },
      { name: 'Donor pooling written into the process', weight: 20 },
      { name: 'Lot capacity & scale-up path', weight: 20 },
      { name: 'Raw data, deviation log & retention samples', weight: 15 },
      { name: 'QA / audit readiness', weight: 10 },
      { name: 'Cost vs. budget', weight: 10 }
    ],
    vendors: [
      { name: 'Vendor A', label: 'Cell-therapy CDMO', role: 'Awarded (primary)', scores: [5, 4, 4, 5, 4, 3],
        gaps: ['Six-week slot queue; Lot #1 start date fixed in the SOW.'] },
      { name: 'Vendor B', label: 'Specialist culture CRO', role: 'Second source qualified', scores: [4, 5, 3, 4, 3, 4],
        gaps: ['Maximum 2 lots in parallel; scale-up path not yet demonstrated.'] },
      { name: 'Vendor C', label: 'Full-service CRO (bundled)', role: 'Not selected', scores: [3, 2, 4, 2, 4, 3],
        gaps: ['Proposed bundling culture with assays; culture subcontractor not named.', 'Single-donor lots by default (non-answer on pooling).'] }
    ]
  },
  'Protein Array Provider': {
    note: 'Weights locked before the Stage 1 RFIs went out (pre-Month 1). Platform match is weighted highest so results compare directly with the 2010 dataset.',
    foot: 'Award follows the pre-agreed weights. Staying on the original platform keeps every new lot comparable to the historical data.',
    criteria: [
      { name: 'Same array platform as the 2010 dataset', weight: 30 },
      { name: 'Panel covers PDGF, VEGF, EGF, TGF-β and more', weight: 25 },
      { name: 'Raw files & normalization controls', weight: 20 },
      { name: 'Turnaround per lot', weight: 15 },
      { name: 'Cost vs. budget', weight: 10 }
    ],
    vendors: [
      { name: 'Vendor A', label: 'Multiplex array specialist', role: 'Awarded', scores: [5, 4, 5, 4, 3],
        gaps: ['Standard panel lacks EGF; add-on ELISA written into the SOW.'] },
      { name: 'Vendor B', label: 'Bead-based multiplex lab', role: 'Not selected', scores: [2, 5, 4, 5, 4],
        gaps: ['Different platform: results not directly comparable to the 2010 data.'] },
      { name: 'Vendor C', label: 'Academic proteomics core', role: 'Not selected', scores: [3, 3, 2, 2, 5],
        gaps: ['No commitment to deliver raw instrument files.', 'Queue of 6+ weeks per lot.'] }
    ]
  },
  'Functional Assay CRO': {
    note: 'Weights locked before the Stage 1 RFIs went out (pre-Month 1). The neutralization panel is weighted as heavily as the core assays because it is a kill criterion.',
    foot: 'Award follows the pre-agreed weights. Assay qualification on Vendor A’s platform also seeds the future potency (release) assay.',
    criteria: [
      { name: 'Primary fibroblast & keratinocyte migration assays', weight: 25 },
      { name: 'Single-factor neutralization panel design', weight: 25 },
      { name: 'High-glucose (diabetic) assay condition', weight: 15 },
      { name: 'Assay qualification & potency-assay readiness', weight: 15 },
      { name: 'Raw data terms', weight: 10 },
      { name: 'Cost vs. budget', weight: 10 }
    ],
    vendors: [
      { name: 'Vendor A', label: 'Primary-cell assay CRO', role: 'Awarded', scores: [5, 5, 4, 4, 4, 3],
        gaps: ['Limited keratinocyte donor lot; a second lot reserved in the SOW.'] },
      { name: 'Vendor B', label: 'Contract assay services group', role: 'Not selected', scores: [4, 3, 5, 4, 3, 4],
        gaps: ['Neutralization panel limited to 2 factors.'] },
      { name: 'Vendor C', label: 'Full-service CRO (bundled)', role: 'Not selected', scores: [3, 2, 2, 3, 3, 5],
        gaps: ['No high-glucose assay condition offered.', 'Low price contingent on also taking the culture work.'] }
    ]
  },
  'Wound-Healing CRO': {
    note: 'Weights locked at Month 4, before any RFI response arrived. Scores 1–5 from identical-question RFIs and capability calls.',
    foot: 'Award follows the pre-agreed weights. The runner-up is held as a backup slot, which is the mitigation for the animal-colony risk.',
    criteria: [
      { name: 'Diabetic wound model experience (splinted db/db)', weight: 25 },
      { name: 'Historical vehicle-control variance provided', weight: 20 },
      { name: 'Animal colony availability & lead time', weight: 20 },
      { name: 'Blinded histology hand-off & raw-data terms', weight: 15 },
      { name: 'QA / audit readiness', weight: 10 },
      { name: 'Cost vs. budget', weight: 10 }
    ],
    vendors: [
      { name: 'Vendor A', label: 'Wound-healing specialist CRO', role: 'Awarded (primary)', scores: [5, 4, 3, 5, 4, 3],
        gaps: ['Colony lead time quoted at 6–8 wks; refundable reservation placed at Month 5.'] },
      { name: 'Vendor B', label: 'Large full-service preclinical CRO', role: 'Backup slot held', scores: [4, 3, 5, 3, 4, 4],
        gaps: ['Vehicle-control variance from only 2 historical studies.', 'Raw instrument files not offered by default; added to SOW.'] },
      { name: 'Vendor C', label: 'Generalist in vivo lab', role: 'Not selected', scores: [3, 1, 4, 2, 3, 5],
        gaps: ['Did not provide historical vehicle-control variance (non-answer).', 'Generalist model lab; no blinded external reader workflow.'] }
    ]
  },
  'Histology Reader': {
    note: 'Weights locked at Month 4, alongside the Wound-Healing CRO. Independence from the in vivo vendor is scored explicitly to protect blinding.',
    foot: 'Award follows the pre-agreed weights. MSA/SOW is in progress; the scoring rubric is the next milestone (Month 7).',
    criteria: [
      { name: 'Blinded scoring workflow (one named reader)', weight: 25 },
      { name: 'Picrosirius red & scar-quality scoring experience', weight: 25 },
      { name: 'Independence from the in vivo CRO', weight: 15 },
      { name: 'Digital whole-slide images & raw data', weight: 15 },
      { name: 'Turnaround post-necropsy', weight: 10 },
      { name: 'Cost vs. budget', weight: 10 }
    ],
    vendors: [
      { name: 'Vendor A', label: 'Veterinary pathology group', role: 'Selected (MSA/SOW)', scores: [5, 5, 5, 4, 3, 3],
        gaps: ['Scoring rubric not yet final (milestone Month 7).'] },
      { name: 'Vendor B', label: 'In-house pathology at the in vivo CRO', role: 'Not selected', scores: [2, 4, 1, 4, 5, 5],
        gaps: ['Not independent of the in vivo vendor, so blinding cannot be guaranteed.'] },
      { name: 'Vendor C', label: 'Academic histology core', role: 'Not selected', scores: [3, 3, 5, 2, 2, 4],
        gaps: ['Glass slides only; no digital whole-slide images.'] }
    ]
  }
};
