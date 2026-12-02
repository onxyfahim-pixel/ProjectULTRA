import {
  MachineMasterRecord,
  PreventiveMaintenanceRecord,
  BreakdownRepairRecord,
  CheckingPointItem,
} from '../types/machine-maintenance';

export const STANDARD_11_CHECKING_POINTS: CheckingPointItem[] = [
  {
    id: 1,
    name: 'Electrical System & Grounding',
    standardCriteria: 'Power cable insulation intact, servo motor earthing resistance < 0.1 ohm, control box connector tight, display panel clear.',
    status: 'PASS',
    remarks: 'Tested ground impedance & voltage stability.',
  },
  {
    id: 2,
    name: 'Lubrication System & Oil Pump',
    standardCriteria: 'Oil level between upper/lower gauge lines, pump circulation window visible during rotation, oil wick saturated, no oil leakage onto bed.',
    status: 'PASS',
    remarks: 'Oil level optimal; Defrix oil reservoir topped up.',
  },
  {
    id: 3,
    name: 'Motor, Belt Tension & Pulley',
    standardCriteria: 'V-belt deflection 10-12mm under 1kg force, motor pulley aligned to handwheel, no slippage, belt cover securely anchored.',
    status: 'PASS',
    remarks: 'Belt tension verified within manufacturer spec.',
  },
  {
    id: 4,
    name: 'Needle Bar Height & Hook Timing',
    standardCriteria: 'Needle bar clearance 0.05mm from rotary hook point, hook timing 1.8-2.2mm rise from bottom dead center, needle clamp secure.',
    status: 'PASS',
    remarks: 'Needle clearance checked with feeler gauge (0.05mm).',
  },
  {
    id: 5,
    name: 'Feed Dog & Throat Plate Clearance',
    standardCriteria: 'Feed dog height 0.8-1.0mm above throat plate at peak, teeth sharp and free of fabric lint, throat plate needle hole deburred.',
    status: 'PASS',
    remarks: 'Throat plate clean, no needle strike burrs.',
  },
  {
    id: 6,
    name: 'Presser Foot & Spring Pressure',
    standardCriteria: 'Presser foot parallel to feed dog, spring tension matched to fabric thickness (light/medium/heavy), smooth manual & auto lift.',
    status: 'PASS',
    remarks: 'Pressure spring tension calibrated for single jersey fabric.',
  },
  {
    id: 7,
    name: 'Auto Thread Trimmer & Sensors',
    standardCriteria: 'Moving & stationary knife sharpness, cut thread tail 30-35mm, auto wiper solenoid clearance, optical thread break sensor clean.',
    status: 'PASS',
    remarks: 'Trimmer cut verified cleanly on 10 consecutive cycles.',
  },
  {
    id: 8,
    name: 'Pneumatic Pressure & Condensate Drain',
    standardCriteria: 'Regulator steady at 0.5 - 0.6 MPa, air filter bowl drained, auto-foot lifter pneumatic cylinder free of hissing or air leaks.',
    status: 'PASS',
    remarks: 'Air pressure stable at 0.52 MPa; water trap drained.',
  },
  {
    id: 9,
    name: 'Safety Guards & Emergency Stop',
    standardCriteria: 'Needle finger guard in position, eye shield intact, belt guard closed, E-Stop push button halts motor instantaneously.',
    status: 'PASS',
    remarks: 'Finger guard and belt safety cover verified 100% compliant.',
  },
  {
    id: 10,
    name: 'Cleanliness & Hook Raceway Lint Blowout',
    standardCriteria: 'Rotary hook raceway blown clean with dry air, bobbin case compartment free of lint accumulation, machine oil pan cleaned.',
    status: 'PASS',
    remarks: 'Compressed air blowout completed; raceway spotless.',
  },
  {
    id: 11,
    name: 'Vibration, Sound & Stitch Calibration',
    standardCriteria: 'Motor smooth running at 4,500 RPM with < 75dB noise, stitch length dial calibrated, thread tension discs balance top/bottom stitches.',
    status: 'PASS',
    remarks: 'Acoustic check normal; seam test balanced RFT.',
  },
];

export const MOCK_MACHINE_MASTER: MachineMasterRecord[] = [];

export const MOCK_PREVENTIVE_MAINTENANCE: PreventiveMaintenanceRecord[] = [];

export const MOCK_BREAKDOWN_REPAIRS: BreakdownRepairRecord[] = [];
