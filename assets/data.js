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
