import {
  PpmMeetingItem,
  PpmChecklistItem,
  PpmAttendee,
  PpmActionItem,
  PpmPhotoAttachment,
  PpmChecklistCategory,
} from '@/lib/types/modules';

export interface ChecklistCategoryMeta {
  key: PpmChecklistCategory;
  title: string;
  shortLabel: string;
  description: string;
  color: string;
}

export const PPM_CHECKLIST_CATEGORIES: ChecklistCategoryMeta[] = [
  {
    key: 'approved_samples',
    title: 'Approved Samples & Comments',
    shortLabel: 'Approved Samples',
    description: 'Fit, Size Set, Pre-Production (PP) sample approval status and golden seal comments from buyer.',
    color: 'blue',
  },
  {
    key: 'tech_pack',
    title: 'Tech Pack & Construction',
    shortLabel: 'Tech Pack',
    description: 'Latest buyer tech pack revision, bill of operations, stitch per inch (SPI), and seam construction.',
    color: 'indigo',
  },
  {
    key: 'measurement_chart',
    title: 'Measurement Chart & Specs',
    shortLabel: 'Measurement Spec',
    description: 'Graded spec chart, critical points of measure (POM), wash shrinkage allowances, and tolerances.',
    color: 'sky',
  },
  {
    key: 'bom',
    title: 'BOM & Trims Availability',
    shortLabel: 'BOM & Trims',
    description: 'Bill of Materials complete verification, thread color matching, zippers, buttons, labels, and polybags.',
    color: 'violet',
  },
  {
    key: 'fabric_trims',
    title: 'Fabric & Trims Quality',
    shortLabel: 'Fabric & Trims',
    description: 'ASTM 4-Point fabric inspection score, shade band approvals, lab dips, GSM, and trim pull test results.',
    color: 'emerald',
  },
  {
    key: 'testing_reports',
    title: 'Lab Testing & Safety Reports',
    shortLabel: 'Testing Reports',
    description: 'Wash fastness, rubbing, dimensional stability, fiber composition, nickel-free, and OEKO-TEX compliance.',
    color: 'teal',
  },
  {
    key: 'workmanship',
    title: 'Workmanship & Critical Operations',
    shortLabel: 'Workmanship',
    description: 'Critical sewing operations, defect prevention mockups, seam puckering remedies, and operator skill matrix.',
    color: 'amber',
  },
  {
    key: 'risk_assessment',
    title: 'Risk Assessment & FMEA',
    shortLabel: 'Risk Assessment',
    description: 'High-risk operations identification, bottleneck operations, failure modes, and mitigation contingency plans.',
    color: 'rose',
  },
  {
    key: 'quality_standards',
    title: 'Quality Standards & AQL',
    shortLabel: 'Quality & AQL',
    description: 'Buyer quality manual requirements, AQL 1.5/2.5 inspection criteria, 100% check stations, and traffic light QC.',
    color: 'cyan',
  },
  {
    key: 'machine_requirements',
    title: 'Machine Requirements & Folders',
    shortLabel: 'Machine & Folders',
    description: 'Special machinery, feed-off-the-arm, flatlock, computer pattern sewers, guides, folders, and needle gauges.',
    color: 'orange',
  },
  {
    key: 'packing_instructions',
    title: 'Packing Instructions & Presentation',
    shortLabel: 'Packing Instructions',
    description: 'Folding methods, carton dimensions, ratio/solid packing, barcode/UPC sticker verification, and needle detection.',
    color: 'purple',
  },
];

export const DEFAULT_PPM_CHECKLIST_TEMPLATE: PpmChecklistItem[] = [
  // 1. Approved Samples
  {
    id: 'chk-sample-01',
    category: 'approved_samples',
    categoryTitle: 'Approved Samples & Comments',
    itemTitle: 'PP Sample Buyer Approval & Comments',
    description: 'Approved Pre-Production (PP) sample available with stamped seal and buyer comment sheet signed off.',
    status: 'APPROVED',
    verifiedBy: 'Sultana Razia (Lead Merchandiser)',
    observations: 'Approved PP sample received on Oct 10 with minor comment on neck rib tension.',
    buyerComments: 'Approved to proceed with bulk cutting under strict in-line rib stretch inspection.',
    isMandatory: true,
  },
  {
    id: 'chk-sample-02',
    category: 'approved_samples',
    categoryTitle: 'Approved Samples & Comments',
    itemTitle: 'Size Set Sample & Grading Verification',
    description: 'All sizes (XS, S, M, L, XL, XXL) sewn and verified for pattern balance and grade rules.',
    status: 'APPROVED',
    verifiedBy: 'Tanvir Hossain (Pattern & Tech Master)',
    observations: 'All 6 sizes graded and verified against buyer measurement spec chart.',
    buyerComments: 'Grading approved without deviations.',
    isMandatory: true,
  },
  {
    id: 'chk-sample-03',
    category: 'approved_samples',
    categoryTitle: 'Approved Samples & Comments',
    itemTitle: 'Golden Seal / Reference Garment on Floor',
    description: 'Sealed golden sample displayed at line supervisor workstation for direct operator comparison.',
    status: 'VERIFIED',
    verifiedBy: 'Farhana Akhter (Quality QA Manager)',
    observations: 'Golden sample hung in acrylic display case at Line 04 pilot workstation.',
    isMandatory: true,
  },

  // 2. Tech Pack
  {
    id: 'chk-tech-01',
    category: 'tech_pack',
    categoryTitle: 'Tech Pack & Construction',
    itemTitle: 'Latest Tech Pack Version & Revision Sign-off',
    description: 'Confirm factory floor is using the latest approved tech pack revision and all old versions destroyed.',
    status: 'APPROVED',
    verifiedBy: 'Sultana Razia (Lead Merchandiser)',
    observations: 'Revision 3.2 dated Oct 08 is distributed and stamped "CONTROLLED COPY".',
    isMandatory: true,
  },
  {
    id: 'chk-tech-02',
    category: 'tech_pack',
    categoryTitle: 'Tech Pack & Construction',
    itemTitle: 'Seam Construction & SPI Specifications',
    description: 'Stitch density (10-12 SPI) and ISO seam types (401 chainstitch, 504 3-thread overlock, 605 flatlock) verified.',
    status: 'VERIFIED',
    verifiedBy: 'Mahmudul Hasan (IE Section Head)',
    observations: 'Calibrated SPI gauges issued to Line 04 and Line 06 floor auditors.',
    isMandatory: true,
  },

  // 3. Measurement Chart
  {
    id: 'chk-meas-01',
    category: 'measurement_chart',
    categoryTitle: 'Measurement Chart & Specs',
    itemTitle: 'Measurement Spec Sheet & Tolerances Distributed',
    description: 'Approved graded measurement charts with ±0.5cm tolerances issued to cutting, sewing, and end-line QC.',
    status: 'APPROVED',
    verifiedBy: 'Tanvir Hossain (Pattern & Tech Master)',
    observations: 'Spec sheets laminated and posted at measurement tables.',
    isMandatory: true,
  },
  {
    id: 'chk-meas-02',
    category: 'measurement_chart',
    categoryTitle: 'Measurement Chart & Specs',
    itemTitle: 'Wash Shrinkage & After-Wash Spec Calibration',
    description: 'Garment wash shrinkage percentage accounted for in cutting markers (Length: -3.5%, Width: -2.0%).',
    status: 'VERIFIED',
    verifiedBy: 'Kamrul Islam (Washing Floor Specialist)',
    observations: 'Test wash run completed on 20 trial garments; dimensions within buyer tolerance.',
    isMandatory: true,
  },

  // 4. BOM
  {
    id: 'chk-bom-01',
    category: 'bom',
    categoryTitle: 'BOM & Trims Availability',
    itemTitle: '100% Bill of Materials (BOM) In-House Verification',
    description: 'All fabrics, sewing threads, interlinings, woven labels, polybags, and export cartons fully in-house.',
    status: 'APPROVED',
    verifiedBy: 'Azizul Haque (Warehouse & SCM Head)',
    observations: 'Full 100% quantity in warehouse with 3% buffer overage.',
    isMandatory: true,
  },
  {
    id: 'chk-bom-02',
    category: 'bom',
    categoryTitle: 'BOM & Trims Availability',
    itemTitle: 'Label Layout, Barcode & Care Text Verification',
    description: 'Care label fiber percentage, wash symbols, RN/CA number, country of origin, and price stickers scanned and verified.',
    status: 'VERIFIED',
    verifiedBy: 'Farhana Akhter (Quality QA Manager)',
    observations: 'Barcode scanned via Honeywell scanner; 100% decode match with buyer PO.',
    isMandatory: true,
  },

  // 5. Fabric & Trims
  {
    id: 'chk-fab-01',
    category: 'fabric_trims',
    categoryTitle: 'Fabric & Trims Quality',
    itemTitle: '4-Point Fabric Inspection Score & Approval',
    description: 'Fabric rolls inspected under ASTM D5430 4-point system; score must be below 20 points per 100 sq. yards.',
    status: 'APPROVED',
    verifiedBy: 'Kabir Uddin (Incoming QC Officer)',
    observations: 'Inspected 12,000 meters; average penalty 12.4 points/100 sq.yd (Passed Grade A).',
    isMandatory: true,
  },
  {
    id: 'chk-fab-02',
    category: 'fabric_trims',
    categoryTitle: 'Fabric & Trims Quality',
    itemTitle: 'Shade Band & Lab Dip Approval Signed Off',
    description: 'Center-to-selvedge and roll-to-roll shade variation evaluated under D65 light box; shade band continuity approved.',
    status: 'APPROVED',
    verifiedBy: 'Sultana Razia (Lead Merchandiser)',
    observations: 'Shade Bands A, B, and C approved; rolls segregated for roll-wise cutting.',
    isMandatory: true,
  },
  {
    id: 'chk-fab-03',
    category: 'fabric_trims',
    categoryTitle: 'Fabric & Trims Quality',
    itemTitle: 'Trims & Accessory Pull Force Test (>70N)',
    description: 'Snap buttons, eyelets, and drawcord attachments tested on digital pull tester to meet 70 Newtons / 10 sec standard.',
    status: 'VERIFIED',
    verifiedBy: 'Mizanur Rahman (Lab Testing Specialist)',
    observations: 'Snap pull test recorded 88N average before dislodgement; exceeds 70N requirement.',
    isMandatory: false,
  },

  // 6. Testing Reports
  {
    id: 'chk-test-01',
    category: 'testing_reports',
    categoryTitle: 'Lab Testing & Safety Reports',
    itemTitle: 'Colorfastness (Wash, Rubbing, Light) Test Report',
    description: 'ISO 105-C06 wash fastness >= Grade 4.0, dry rubbing >= 4.0, wet rubbing >= 3.5.',
    status: 'APPROVED',
    verifiedBy: 'Mizanur Rahman (Lab Testing Specialist)',
    observations: 'SGS test report #SGS-2026-9941 confirmed pass across all 4 colorways.',
    isMandatory: true,
  },
  {
    id: 'chk-test-02',
    category: 'testing_reports',
    categoryTitle: 'Lab Testing & Safety Reports',
    itemTitle: 'Hazardous Substances & OEKO-TEX Standard 100',
    description: 'Confirmation that all dyes, prints, and finishes are free from Azo dyes, formaldehyde, phthalates, and lead.',
    status: 'APPROVED',
    verifiedBy: 'Farhana Akhter (Quality QA Manager)',
    observations: 'Valid OEKO-TEX Standard 100 Class I certificate on file (Cert #24.HBD.10928).',
    isMandatory: true,
  },

  // 7. Workmanship
  {
    id: 'chk-work-01',
    category: 'workmanship',
    categoryTitle: 'Workmanship & Critical Operations',
    itemTitle: 'Defect Prevention Mockups Prepared & Displayed',
    description: 'Physical mockups of collar rib attach, armhole topstitch, and bottom hem twin-needle posted at line.',
    status: 'APPROVED',
    verifiedBy: 'Md. Delwar Hossain (Production Floor Manager)',
    observations: 'Mockups constructed with approved contrast stitch for clear visual operator reference.',
    isMandatory: true,
  },
  {
    id: 'chk-work-02',
    category: 'workmanship',
    categoryTitle: 'Workmanship & Critical Operations',
    itemTitle: 'Critical Sewing Operation Line Balancing',
    description: 'IE section line balancing completed with SMV 14.8 minutes; bottle-neck operation operators designated.',
    status: 'VERIFIED',
    verifiedBy: 'Mahmudul Hasan (IE Section Head)',
    observations: 'Two skilled operators placed at collar rib join to prevent bottle-neck.',
    isMandatory: true,
  },

  // 8. Risk Assessment
  {
    id: 'chk-risk-01',
    category: 'risk_assessment',
    categoryTitle: 'Risk Assessment & FMEA',
    itemTitle: 'FMEA Critical Defect Risk Identification',
    description: 'Review highest risk failure modes: fabric skewness, seam slippage, needle cut on rib knit, and shade mix.',
    status: 'APPROVED',
    verifiedBy: 'Farhana Akhter (Quality QA Manager)',
    observations: 'Ballpoint needles (SES/SUK) specified for 100% machines to eliminate needle holes.',
    isMandatory: true,
  },
  {
    id: 'chk-risk-02',
    category: 'risk_assessment',
    categoryTitle: 'Risk Assessment & FMEA',
    itemTitle: 'Risk Mitigation & Contingency Plan Established',
    description: 'Action protocol established for any line DHU spike over 3.0% during first 3 days of bulk run.',
    status: 'VERIFIED',
    verifiedBy: 'Md. Delwar Hossain (Production Floor Manager)',
    observations: 'Daily 2-hour early line review by QA Manager and Floor Head scheduled.',
    isMandatory: true,
  },

  // 9. Quality Standards
  {
    id: 'chk-qual-01',
    category: 'quality_standards',
    categoryTitle: 'Quality Standards & AQL',
    itemTitle: 'AQL 2.5 Major / 4.0 Minor Acceptance Sampling',
    description: 'Inspection plan according to ISO 2859-1 / ANSI ASQ Z1.4 Normal Single Sampling Level II.',
    status: 'APPROVED',
    verifiedBy: 'Farhana Akhter (Quality QA Manager)',
    observations: 'Auditors trained on buyer-specific defect classification guide.',
    buyerComments: 'Zero tolerance for critical defects (metal fragments, sharp points, raw edges).',
    isMandatory: true,
  },
  {
    id: 'chk-qual-02',
    category: 'quality_standards',
    categoryTitle: 'Quality Standards & AQL',
    itemTitle: 'In-line Traffic Light QC & 100% Endline Inspection',
    description: '7-bundle inspection hourly by in-line QC with red/yellow/green visual flags on sewing floor.',
    status: 'VERIFIED',
    verifiedBy: 'Md. Delwar Hossain (Production Floor Manager)',
    observations: 'Traffic light boards installed on Line 04 and Line 06.',
    isMandatory: true,
  },

  // 10. Machine Requirements
  {
    id: 'chk-mach-01',
    category: 'machine_requirements',
    categoryTitle: 'Machine Requirements & Folders',
    itemTitle: 'Special Machine Attachments & Folders Installed',
    description: 'Feed binders, pneumatic tape cutters, differential feed adjustments, and needle cooling devices installed.',
    status: 'APPROVED',
    verifiedBy: 'Engr. Saiful Islam (Maintenance & Engineering)',
    observations: 'Tape folders checked for uniform tension without stretch or curling.',
    isMandatory: true,
  },
  {
    id: 'chk-mach-02',
    category: 'machine_requirements',
    categoryTitle: 'Machine Requirements & Folders',
    itemTitle: 'Needle Calibration & Broken Needle Log Sheet',
    description: 'Lockable broken needle box and complete needle fragment matching policy active.',
    status: 'VERIFIED',
    verifiedBy: 'Engr. Saiful Islam (Maintenance & Engineering)',
    observations: 'Daily log verified; only authorized floor supervisor possesses replacement needles.',
    isMandatory: true,
  },

  // 11. Packing Instructions
  {
    id: 'chk-pack-01',
    category: 'packing_instructions',
    categoryTitle: 'Packing Instructions & Presentation',
    itemTitle: 'Folding Method, Polybag & Carton Ratio Verification',
    description: 'Individual garment folding dimensions, tissue paper placement, polybag warning text, and carton solid/assorted ratios.',
    status: 'APPROVED',
    verifiedBy: 'Rafiqul Alam (Finishing & Packing Head)',
    observations: 'Carton dimension 60x40x30 cm; 50 pcs per carton; 5-ply export quality verified.',
    isMandatory: true,
  },
  {
    id: 'chk-pack-02',
    category: 'packing_instructions',
    categoryTitle: 'Packing Instructions & Presentation',
    itemTitle: '9-Point Calibration Metal Detector System',
    description: 'Conveyor needle detector calibrated twice daily at 1.0mm Fe / 1.2mm Non-Fe sensitivity with 9-point sphere grid.',
    status: 'VERIFIED',
    verifiedBy: 'Farhana Akhter (Quality QA Manager)',
    observations: 'Hashima HN-880C calibrated and test record signed by QC Auditor.',
    isMandatory: true,
  },
];

export const DEFAULT_PPM_ATTENDEES_TEMPLATE: PpmAttendee[] = [
  {
    id: 'att-1',
    name: 'Sultana Razia',
    department: 'Merchandising',
    designation: 'Senior Merchandiser / Account Lead',
    status: 'PRESENT',
    signedOff: true,
    email: 'sultana.razia@valiantgarments.com',
    remarks: 'Buyer approvals and trims status confirmed in-house.',
  },
  {
    id: 'att-2',
    name: 'Farhana Akhter',
    department: 'Quality Assurance (QA)',
    designation: 'Quality Assurance Manager / Meeting Chair',
    status: 'PRESENT',
    signedOff: true,
    email: 'farhana.qa@valiantgarments.com',
    remarks: 'AQL 2.5 guidelines and defect prevention mockups ready.',
  },
  {
    id: 'att-3',
    name: 'Md. Delwar Hossain',
    department: 'Production Floor',
    designation: 'Production Manager (Knitwear Complex)',
    status: 'PRESENT',
    signedOff: true,
    email: 'delwar.prod@valiantgarments.com',
    remarks: 'Line 04 and Line 06 allocated for bulk run.',
  },
  {
    id: 'att-4',
    name: 'Tanvir Hossain',
    department: 'Technical & Pattern',
    designation: 'CAD / Technical Master',
    status: 'PRESENT',
    signedOff: true,
    email: 'tanvir.pattern@valiantgarments.com',
    remarks: 'Marker efficiency 86.4%; cutting shrinkage allowance verified.',
  },
  {
    id: 'att-5',
    name: 'Mahmudul Hasan',
    department: 'Industrial Engineering (IE)',
    designation: 'IE Manager / Floor Balancing Lead',
    status: 'PRESENT',
    signedOff: true,
    email: 'mahmud.ie@valiantgarments.com',
    remarks: 'Line layout planned at target 110 pcs/hr per line.',
  },
  {
    id: 'att-6',
    name: 'Jashim Uddin',
    department: 'Cutting Section',
    designation: 'Cutting Section In-Charge',
    status: 'PRESENT',
    signedOff: true,
    email: 'jashim.cutting@valiantgarments.com',
    remarks: 'Fabric relaxed 24 hours prior to spread; lay height limited to 60 plies.',
  },
  {
    id: 'att-7',
    name: 'Rafiqul Alam',
    department: 'Finishing & Packing',
    designation: 'Finishing & Packaging Head',
    status: 'PRESENT',
    signedOff: true,
    email: 'rafiqul.pack@valiantgarments.com',
    remarks: 'Carton printing and UPC stickers verified with buyer order sheet.',
  },
  {
    id: 'att-8',
    name: 'Engr. Saiful Islam',
    department: 'Maintenance & Engineering',
    designation: 'Chief Maintenance Engineer',
    status: 'PRESENT',
    signedOff: true,
    email: 'saiful.maint@valiantgarments.com',
    remarks: 'Special needle coolers and folder attachments fitted and tested.',
  },
  {
    id: 'att-9',
    name: 'David Lindqvist',
    department: 'Buyer QA / Technical',
    designation: 'H&M Regional Quality Specialist',
    status: 'PRESENT',
    signedOff: true,
    email: 'david.lindqvist@buyer-rep.com',
    remarks: 'Representing buyer QA; cleared factory to commence trial run.',
  },
];

export const INITIAL_PPM_MEETINGS: PpmMeetingItem[] = [];

export function computePpmStats(meetings: PpmMeetingItem[]) {
  const totalMeetings = meetings.length;
  const passedMeetings = meetings.filter((m) => m.status === 'PASSED').length;
  const pendingActionsMeetings = meetings.filter((m) => m.status === 'ACTIONS_PENDING').length;
  const scheduledMeetings = meetings.filter((m) => m.status === 'SCHEDULED' || m.status === 'IN_PROGRESS').length;
  const conditionalPass = meetings.filter((m) => m.status === 'CONDITIONAL_PASS').length;

  // Actions
  let totalActions = 0;
  let completedActions = 0;
  let overdueActions = 0;
  let pendingActions = 0;

  const today = new Date().toISOString().split('T')[0];

  meetings.forEach((m) => {
    (m.actionItems || []).forEach((a) => {
      totalActions++;
      if (a.status === 'COMPLETED') {
        completedActions++;
      } else {
        pendingActions++;
        if (a.status === 'OVERDUE' || (a.deadline && a.deadline < today)) {
          overdueActions++;
        }
      }
    });
  });

  const actionResolutionRate = totalActions > 0 ? Math.round((completedActions / totalActions) * 100) : 100;

  // Checklist items completion
  let totalChecklistItems = 0;
  let approvedChecklistItems = 0;

  meetings.forEach((m) => {
    (m.checklist || []).forEach((c) => {
      totalChecklistItems++;
      if (c.status === 'APPROVED' || c.status === 'VERIFIED') {
        approvedChecklistItems++;
      }
    });
  });

  const checklistComplianceRate =
    totalChecklistItems > 0 ? Math.round((approvedChecklistItems / totalChecklistItems) * 100) : 100;

  // Attendees
  const totalAttendeesLogged = meetings.reduce((acc, m) => acc + (m.attendance?.length || 0), 0);
  const avgAttendance = totalMeetings > 0 ? (totalAttendeesLogged / totalMeetings).toFixed(1) : '0';

  return {
    totalMeetings,
    passedMeetings,
    pendingActionsMeetings,
    scheduledMeetings,
    conditionalPass,
    totalActions,
    completedActions,
    overdueActions,
    pendingActions,
    actionResolutionRate,
    totalChecklistItems,
    approvedChecklistItems,
    checklistComplianceRate,
    avgAttendance,
  };
}
