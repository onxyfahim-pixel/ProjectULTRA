import {
  BuyerOrder,
  BuyerProfile,
  SubSupplier,
  CustomerComplaint,
  IncomingQCLot,
  DefectDefinition,
  LabTestRecord,
  GarmentIsoTestMethod,
  CalibrationDevice,
  KpiMetric,
  QualityGoal,
  QualityAudit,
  CapaItem,
  RootCauseCase,
  RiskFmeaItem,
  TraceabilityChain,
  FactoryCertificate,
  ControlledDocument,
  SopItem,
  QualityManualSection,
  ProcedureItem,
  ProcessFlowStep,
  OrganogramNode,
  JobDescriptionItem,
  TrainingMatrixItem,
  MeetingMinutesItem,
  FactoryEventItem,
  CommunicationNotice,
  SystemConfigSetting,
} from '@/lib/types/modules';

// 1. Buyer and Order Data
export const MOCK_BUYER_ORDERS: BuyerOrder[] = [];

export const MOCK_BUYER_PROFILES: BuyerProfile[] = [];

// 2. Sub-Suppliers
export const MOCK_SUB_SUPPLIERS: SubSupplier[] = [];

// 3. Customer Complaints
export const MOCK_CUSTOMER_COMPLAINTS: CustomerComplaint[] = [];

// 4. Incoming QC
export const MOCK_INCOMING_QC: IncomingQCLot[] = [];

// 5. Defects Library
export const MOCK_DEFECTS_LIBRARY: DefectDefinition[] = [];

// 6. Lab Testing
export const MOCK_LAB_TESTS: LabTestRecord[] = [];

// QMS ISO Garments Test Methods Library (Reference Standard Catalog)
export const GARMENT_ISO_TEST_METHODS: GarmentIsoTestMethod[] = [
  {
    id: 'iso-method-1',
    code: 'TEST-ISO-3801',
    name: 'Fabric Area Weight / GSM Determination',
    category: 'PHYSICAL',
    isoStandard: 'ISO 3801:1977',
    aatccAstmStandard: 'ASTM D3776 / D3776M',
    description: 'Measures mass per unit area (grams per square meter) of woven and knitted fabrics under controlled laboratory conditioning.',
    apparatus: 'Circular sample cutter (100 cm² area) and precision analytical balance accurate to 0.001g.',
    sampleSpecimen: 'Minimum 5 specimens cut diagonally across full fabric width excluding selvedges.',
    testingProcedure: 'Specimens preconditioned for 24h at 20°C ± 2°C and 65% ± 4% RH. Cut circular specimens and weigh immediately to calculate GSM = Weight (g) × 100.',
    acceptanceCriteria: 'Knitted: ± 5.0% of buyer specification. Woven: ± 3.0% to 5.0%.',
    imageUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=800&auto=format&fit=crop&q=60',
    specimenImageUrl: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=60',
  },
  {
    id: 'iso-method-2',
    code: 'TEST-ISO-6330',
    name: 'Dimensional Stability / Shrinkage & Spirality to Domestic Washing',
    category: 'PHYSICAL',
    isoStandard: 'ISO 6330:2021 / ISO 5077',
    aatccAstmStandard: 'AATCC 135 / AATCC 150 / AATCC 179',
    description: 'Measures change in length and width dimensions and seam spirality / torque distortion after automated domestic laundering and drying cycles.',
    apparatus: 'Electrolux Wascator FOM71 CLS reference washing machine, tumble dryer, calibrated 500mm shrinkage scale, and spirality template.',
    sampleSpecimen: 'Square fabric specimens (500mm × 500mm) marked with bench points at 350mm or full made-up garments.',
    testingProcedure: 'Wash at designated cycle (e.g. 40°C Normal with ECE reference detergent), tumble dry or line dry, condition for 4 hours, and remeasure bench markings.',
    acceptanceCriteria: 'Single Jersey: Length -5% max, Width -5% max, Spirality < 4.0%. Woven: Warp -3% max, Weft -3% max.',
    imageUrl: 'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=800&auto=format&fit=crop&q=60',
    specimenImageUrl: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=800&auto=format&fit=crop&q=60',
  },
  {
    id: 'iso-method-3',
    code: 'TEST-ISO-105-C06',
    name: 'Color Fastness to Domestic and Commercial Laundering',
    category: 'COLOR_FASTNESS',
    isoStandard: 'ISO 105-C06:2010 (Tests A to E)',
    aatccAstmStandard: 'AATCC 61 (Colorfastness to Laundering: Accelerated)',
    description: 'Evaluates color change and adjacent fiber staining of textiles under domestic wash simulator with specified detergent and sodium perborate.',
    apparatus: 'Rotary Launder-Ometer canister bath (40 rpm), stainless steel specimen containers (550ml), 6mm stainless steel balls, and ISO grey scales.',
    sampleSpecimen: 'Fabric swatch (100mm × 40mm) sewn between ISO DW multi-fiber adjacent fabric strip (Acetate, Cotton, Nylon, Polyester, Acrylic, Wool).',
    testingProcedure: 'Launder at specified program (e.g. A2S at 40°C for 30 min with ECE detergent). Rinse twice, dry at < 60°C, and assess shade change & staining with ISO Grey Scales or spectrophotometer.',
    acceptanceCriteria: 'Color change: Grade 4.0 minimum. Multi-fiber staining: Grade 3-4 minimum (Cotton & Polyester).',
    imageUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=800&auto=format&fit=crop&q=60',
    specimenImageUrl: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&auto=format&fit=crop&q=60',
  },
  {
    id: 'iso-method-4',
    code: 'TEST-ISO-105-X12',
    name: 'Color Fastness to Crocking / Rubbing (Dry & Wet)',
    category: 'COLOR_FASTNESS',
    isoStandard: 'ISO 105-X12:2016',
    aatccAstmStandard: 'AATCC 8 / AATCC 116',
    description: 'Determines the degree of color transfer from textile surfaces onto white standard rubbing cloths under dry and wet rubbing friction.',
    apparatus: 'Manual or motorized Crockmeter with 16mm diameter rubbing peg, 9 N downward vertical load, and standard 50mm square desized white cotton lawn cloth.',
    sampleSpecimen: 'Two specimens (50mm × 140mm) cut in warp and weft directions.',
    testingProcedure: 'Clamp specimen to Crockmeter bed. Mount dry rubbing cloth and rub back-and-forth 10 complete turns at 1 turn/sec. Repeat with wet cloth soaked to 65% moisture pickup. Evaluate staining with AATCC Chromatic Scale.',
    acceptanceCriteria: 'Dry Rubbing: Grade 4.0 minimum. Wet Rubbing: Grade 3.0 minimum (Dark colors / Denim Grade 2-3 permissible with buyer waiver).',
    imageUrl: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=800&auto=format&fit=crop&q=60',
    specimenImageUrl: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=800&auto=format&fit=crop&q=60',
  },
  {
    id: 'iso-method-5',
    code: 'TEST-ISO-13934-1',
    name: 'Tensile Properties of Woven Fabrics - Strip & Grab Method',
    category: 'MECHANICAL',
    isoStandard: 'ISO 13934-1:2013 (Strip Method) / ISO 13934-2 (Grab Method)',
    aatccAstmStandard: 'ASTM D5034 (Grab) / ASTM D5035 (Strip)',
    description: 'Determines the maximum breaking force and elongation at maximum force of woven textiles using a constant rate of extension (CRE) tensile tester.',
    apparatus: 'Electronic Tensile Testing Machine (Instron / Titan) with pneumatic rubber-faced clamps, 5 kN load cell, and automatic extension recording software.',
    sampleSpecimen: '5 warp and 5 weft specimens (50mm width × 200mm gauge length for strip method).',
    testingProcedure: 'Clamp specimen vertically between jaws at 200mm gauge distance. Apply continuous tensile pull at constant speed of 100 mm/min until rupture. Record peak force in Newtons (N).',
    acceptanceCriteria: 'Shirting: Warp 220 N, Weft 180 N. Bottom-weight / Denim: Warp 450 N, Weft 350 N.',
    imageUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=800&auto=format&fit=crop&q=60',
    specimenImageUrl: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?w=800&auto=format&fit=crop&q=60',
  },
  {
    id: 'iso-method-6',
    code: 'TEST-ISO-13937-1',
    name: 'Tear Force of Fabrics - Elmendorf Ballistic Pendulum Method',
    category: 'MECHANICAL',
    isoStandard: 'ISO 13937-1:2000',
    aatccAstmStandard: 'ASTM D1424',
    description: 'Measures the force required to propagate a single-rip tear starting from a cut in woven fabrics using a falling pendulum Elmendorf apparatus.',
    apparatus: 'Digital Elmendorf Tear Tester with interchangeable pendulum weights (16 N, 32 N, 64 N) and calibrated cutting knife.',
    sampleSpecimen: '5 specimens in warp and 5 in weft direction (100mm × 75mm) with a 20mm initial slit.',
    testingProcedure: 'Clamp specimen across two jaws. Slit fabric 20mm with integral knife leaving 43mm tearing length. Release pendulum to complete tear and record energy absorbed in Newtons (N).',
    acceptanceCriteria: 'Twill & Denim: 20 N minimum. Poplin / Voile: 12 N minimum.',
    imageUrl: 'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=800&auto=format&fit=crop&q=60',
    specimenImageUrl: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&auto=format&fit=crop&q=60',
  },
  {
    id: 'iso-method-7',
    code: 'TEST-ISO-12945-2',
    name: 'Fabric Propensity to Surface Pilling & Fuzzing - Martindale Method',
    category: 'PHYSICAL',
    isoStandard: 'ISO 12945-2:2020',
    aatccAstmStandard: 'ASTM D4970',
    description: 'Determines resistance to pilling and fuzzing on fabric surfaces caused by frictional rubbing motion against a standard abradant.',
    apparatus: 'Martindale Abrasion and Pilling Tester operating in multidirectional Lissajous figure motion with pilling viewing cabinet and standard photographic rating replicas.',
    sampleSpecimen: 'Circular specimens (140mm diameter) mounted on specimen holders under 415g load.',
    testingProcedure: 'Rub specimens against standard wool abradant cloth for 500, 1000, 2000, and 5000 revolutions. Compare surface visual appearance against ISO 1-5 photographic standards in D65 viewing cabinet.',
    acceptanceCriteria: 'Grade 3.5 minimum after 2,000 cycles. Grade 3.0 minimum after 5,000 cycles.',
    imageUrl: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=800&auto=format&fit=crop&q=60',
    specimenImageUrl: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&auto=format&fit=crop&q=60',
  },
  {
    id: 'iso-method-8',
    code: 'TEST-ISO-3071',
    name: 'pH of Aqueous Extract of Textile Materials',
    category: 'CHEMICAL',
    isoStandard: 'ISO 3071:2020',
    aatccAstmStandard: 'AATCC 81',
    description: 'Measures acidity or alkalinity (pH) of aqueous extract from bleached, dyed, or finished textile materials to prevent skin irritation and skin allergies.',
    apparatus: 'Microprocessor pH meter with temperature sensor, combined glass electrode, analytical balance, and mechanical shaker (120 rpm).',
    sampleSpecimen: '2.00g ± 0.05g of fabric cut into small pieces (5mm × 5mm).',
    testingProcedure: 'Place cut specimens into 100ml distilled water (pH 5.0 - 7.0). Shake for 2 hours at room temperature. Decant extract and measure pH with calibrated electrode.',
    acceptanceCriteria: 'Garments in direct skin contact: pH 4.0 to 7.5 (OEKO-TEX Standard 100 & ISO compliant). Outerwear: pH 4.0 to 9.0.',
    imageUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=800&auto=format&fit=crop&q=60',
    specimenImageUrl: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=60',
  },
  {
    id: 'iso-method-9',
    code: 'TEST-ASTM-F963',
    name: 'Button & Snap Fastener Attachment Security Pull Test',
    category: 'SAFETY',
    isoStandard: '16 CFR 1500.51-53 / EN 71-1',
    aatccAstmStandard: 'ASTM F963 / ASTM PS 79',
    description: 'Ensures buttons, snap studs, rivets, zippers, and decorative metal trims on infants and children garments withstand pull forces to prevent choking hazards.',
    apparatus: 'SafQ pneumatic snap pull tester with calibrated digital force gauge, lower clamping vise, and upper three-prong grasp jaws.',
    sampleSpecimen: 'Made-up garment with attached button or snap fastener.',
    testingProcedure: 'Clamp garment base in lower plate. Secure button in top jaws. Apply steady pulling force of 70 N (17 lbs) for 10 seconds. Observe for detachment or fabric tear.',
    acceptanceCriteria: 'Zero detachment under 70 N (17 lbs) continuous pull for 10 seconds. No sharp edges or broken fragments.',
    imageUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=800&auto=format&fit=crop&q=60',
    specimenImageUrl: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=800&auto=format&fit=crop&q=60',
  },
  {
    id: 'iso-method-10',
    code: 'TEST-ISO-4920',
    name: 'Water Repellency - Surface Wetting Spray Test',
    category: 'PHYSICAL',
    isoStandard: 'ISO 4920:2012',
    aatccAstmStandard: 'AATCC 22',
    description: 'Measures resistance of fabrics to surface wetting by water spray, essential for rainwear, outerwear, and water-repellent performance jackets.',
    apparatus: 'Standard spray tester stand with 150mm diameter 45-degree angle test hoop, 250ml spray funnel, and standard AATCC photographic rating chart.',
    sampleSpecimen: '3 specimens (180mm × 180mm) cut diagonally across fabric roll.',
    testingProcedure: 'Fasten specimen into hoop at 45 degrees 150mm below spray nozzle. Pour 250ml distilled water at 20°C into funnel. Tap hoop twice to dislodge loose droplets. Compare wetting pattern to standard photographic chart.',
    acceptanceCriteria: 'Initial: Grade 90 to 100 (ISO 4 - 5). After 5 home launderings: Grade 80 minimum (ISO 3).',
    imageUrl: 'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=800&auto=format&fit=crop&q=60',
    specimenImageUrl: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&auto=format&fit=crop&q=60',
  },
];

// 7. Calibration Data
export const MOCK_CALIBRATION_DEVICES: CalibrationDevice[] = [];

// 8. KPI Management Data
export const MOCK_KPIS: KpiMetric[] = [];

// 9. Quality Goals Data
export const MOCK_QUALITY_GOALS: QualityGoal[] = [];

// 10. Audits Data
export const MOCK_AUDITS: QualityAudit[] = [];

// 11. CAPA Data
export const MOCK_CAPA: CapaItem[] = [];

// 12. Root Cause Analysis Data
export const MOCK_ROOT_CAUSE_CASES: RootCauseCase[] = [];

// 13. Risk Assessment Data
export const MOCK_RISK_FMEAS: RiskFmeaItem[] = [];

// 14. Traceability Data
export const MOCK_TRACEABILITY_RECORDS: TraceabilityChain[] = [];

// 15. Factory Certificates Data
export const MOCK_CERTIFICATES: FactoryCertificate[] = [];

// 16. Document Control Data
export const MOCK_CONTROLLED_DOCS: ControlledDocument[] = [];

// 17. SOP Library Data
export const MOCK_SOPS: SopItem[] = [];

// 18. Quality Manual Data
export const MOCK_QUALITY_MANUAL: QualityManualSection[] = [];

// 19. Procedures Data
export const MOCK_PROCEDURES: ProcedureItem[] = [];

// 20. Process Flow Data
export const MOCK_PROCESS_FLOW: ProcessFlowStep[] = [];

// 21. Organogram Data
export const MOCK_ORGANOGRAM: OrganogramNode[] = [];

// 22. Job Descriptions Data
export const MOCK_JOB_DESCRIPTIONS: JobDescriptionItem[] = [];

// 23. Training Matrix Data
export const MOCK_TRAINING_MODULES: TrainingMatrixItem[] = [];

// 24. Meeting Minutes Data
export const MOCK_MEETING_MINUTES: MeetingMinutesItem[] = [];

// 25. Factory Events Data
export const MOCK_FACTORY_EVENTS: FactoryEventItem[] = [];

// 26. Communication Notices Data
export const MOCK_NOTICES: CommunicationNotice[] = [];

// 27. System Config Data
export const MOCK_SYSTEM_SETTINGS: SystemConfigSetting[] = [];
