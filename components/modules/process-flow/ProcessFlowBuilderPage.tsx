'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Copy,
  Diamond,
  FileText,
  GitBranch,
  GitCommit,
  Layers,
  Network,
  Plus,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ProcessFlowChart, ProcessFlowStep } from '@/lib/types/modules';
import { ProcessFlowVisualTree } from './ProcessFlowVisualTree';

interface ProcessFlowBuilderPageProps {
  initialFlow?: ProcessFlowChart | null;
  onSave: (flow: ProcessFlowChart) => void;
  onCancel: () => void;
  showToast: (msg: string) => void;
}

type BlueprintKey = 'blank' | 'sewing' | 'cutting' | 'finishing';

let builderUidCounter = 0;
function nextStepId(prefix = 'pfs'): string {
  builderUidCounter += 1;
  return `${prefix}-${Date.now()}-${builderUidCounter}`;
}

function renumberSteps(steps: ProcessFlowStep[]): ProcessFlowStep[] {
  return steps.map((s, idx) => ({ ...s, stepNumber: idx + 1 }));
}

function buildStarterBlueprint(kind: BlueprintKey): {
  codePrefix: string;
  title: string;
  department: string;
  productCategory: string;
  description: string;
  steps: ProcessFlowStep[];
} {
  if (kind === 'sewing') {
    const gateId = nextStepId('gate');
    return {
      codePrefix: 'PFC-SEW',
      title: 'Sewing Section QMS & Line Gate Flowchart',
      department: 'Sewing Section',
      productCategory: 'Knitwear & T-Shirts',
      description:
        'Standard sewing floor operational flow with Pre-Production Meeting, SPI setup, progressive line assembly, 100% End-Line QC decision gate, and rework loop.',
      steps: renumberSteps([
        {
          id: nextStepId(),
          stepNumber: 1,
          stageName: 'Cut Bundle & Trim Card Handover',
          department: 'Sewing Section',
          inputMaterials: 'Numbered Cut Bundles, Approved Trim Card, Tech Pack',
          transformation: 'Verify bundle shade-lot numbering & issue trims to line feeder',
          qualityGate: '100% Trim & Shade-Band Match against Approved PP Sample',
          standardTool: 'Line Input Staging Rack',
          leadTimeHours: 1,
          responsibleRole: 'Input Supervisor',
          criticalGate: false,
          shape: 'oval',
          nodeType: 'START',
          actionTag: 'KEEP RECORD',
          actionTagPosition: 'right',
        },
        {
          id: nextStepId(),
          stepNumber: 2,
          stageName: 'Floor Pre-Production & Mockup Review',
          department: 'Quality & Audit (QA/QC)',
          inputMaterials: 'Golden PP Sample, Measurement Spec, Critical Ops Sheet',
          transformation: 'Conduct line supervisor & operator briefing on critical stitch specs',
          qualityGate: 'Signed PPM Line Readiness Checklist',
          standardTool: 'PPM Meeting Board',
          leadTimeHours: 1,
          responsibleRole: 'Floor QA In-Charge',
          criticalGate: true,
          shape: 'rectangle',
          nodeType: 'PROCESS',
          actionTag: 'KEEP RECORD',
          actionTagPosition: 'right',
          toleranceSpecs: '100% Sign-Off',
        },
        {
          id: nextStepId(),
          stepNumber: 3,
          stageName: 'Machine Tension & SPI Calibration',
          department: 'Sewing Section',
          inputMaterials: 'Sewing Threads, Needles, Fabric Swatches',
          transformation: 'Verify SPI, seam puckering, thread tension, and needle gauge safety',
          qualityGate: 'First-Piece Sewing Mockup Approved before Bulk Start',
          standardTool: 'Juki DDL-9000C & Pegasus Overlock',
          leadTimeHours: 1,
          responsibleRole: 'Line Mechanic & QC',
          criticalGate: false,
          shape: 'rectangle',
          nodeType: 'PROCESS',
          toleranceSpecs: 'SPI ± 1 stitch/inch',
        },
        {
          id: nextStepId(),
          stepNumber: 4,
          stageName: 'Progressive Sewing Assembly Operations',
          department: 'Sewing Section',
          inputMaterials: 'Cut Panels, Interlining, Labels & Trims',
          transformation: 'Progressive bundle assembly across balanced workstations with 7-pc inline traffic-light audits',
          qualityGate: 'Traffic Light Inline DHU < 2.5%',
          standardTool: 'Lockstitch, Overlock & Flatlock Machines',
          leadTimeHours: 8,
          responsibleRole: 'Line Chief & Inline QC',
          criticalGate: false,
          shape: 'rectangle',
          nodeType: 'PROCESS',
          toleranceSpecs: 'DHU <= 2.5%',
        },
        {
          id: gateId,
          stepNumber: 5,
          stageName: 'End-Line 100% QC Inspection',
          department: 'Quality & Audit (QA/QC)',
          inputMaterials: 'Completed Stitched Garments',
          transformation: '100% visual, seam strength & critical measurement checkpoint on end-line table',
          qualityGate: 'Zero Open Seams, Broken Stitches, or Measurement Out-of-Tolerance',
          standardTool: 'End-Line Illuminated QC Table & Steel Tape',
          leadTimeHours: 2,
          responsibleRole: 'End-Line QC Inspector',
          criticalGate: true,
          shape: 'diamond',
          nodeType: 'DECISION',
          actionTag: 'MAKE REPORT',
          actionTagPosition: 'left',
          toleranceSpecs: 'AQL 1.5 Major / 0 Critical',
        },
        {
          id: nextStepId(),
          stepNumber: 6,
          stageName: 'Send Passed Lot to Finishing Section',
          department: 'Finishing Section',
          inputMaterials: '100% QC Passed Garments',
          transformation: 'Bundle & tag passed garments for thread trimming, pressing & packing',
          qualityGate: 'Signed End-Line Pass Transfer Challan',
          standardTool: 'Finishing Transfer Trolley',
          leadTimeHours: 1,
          responsibleRole: 'Line Recorder',
          criticalGate: false,
          shape: 'rectangle',
          nodeType: 'PROCESS',
          parentStepId: gateId,
          branchLabel: 'PASS',
          decisionBranch: 'PASS',
        },
        {
          id: nextStepId(),
          stepNumber: 7,
          stageName: 'Segregate & Return to Rework Operator',
          department: 'Sewing Section',
          inputMaterials: 'Defective / Alter Garments',
          transformation: 'Sticker-mark defects, rectify stitching fault, and re-submit to End-Line QC',
          qualityGate: '100% Rework Verification before Release',
          standardTool: 'Rework Machine Station',
          leadTimeHours: 2,
          responsibleRole: 'Rework Operator',
          criticalGate: true,
          shape: 'rectangle',
          nodeType: 'CORRECTION',
          parentStepId: gateId,
          branchLabel: 'FAIL',
          decisionBranch: 'FAIL',
        },
        {
          id: nextStepId(),
          stepNumber: 8,
          stageName: 'Final Sewing Lot Closure & Handover',
          department: 'Sewing Section',
          inputMaterials: '100% Inspected Batch',
          transformation: 'Reconcile cut-to-ship quantity and close PO sewing register',
          qualityGate: '100% Quantity & Broken-Needle Log Reconciliation',
          standardTool: 'ERP Production Ledger',
          leadTimeHours: 1,
          responsibleRole: 'Sewing Floor In-Charge',
          criticalGate: false,
          shape: 'oval',
          nodeType: 'END',
          actionTag: 'KEEP RECORD',
          actionTagPosition: 'right',
        },
      ]),
    };
  }

  if (kind === 'cutting') {
    const gateId = nextStepId('cut-gate');
    return {
      codePrefix: 'PFC-CUT',
      title: 'CAD Spreading & Automatic Cutting Room Flow',
      department: 'Cutting Section',
      productCategory: 'Knitwear & Woven Apparel',
      description:
        'Controlled cutting room pipeline from 24-hour fabric relaxation through tensionless spreading, CNC cutting, ply measurement audit, and bundle ticketing.',
      steps: renumberSteps([
        {
          id: nextStepId(),
          stepNumber: 1,
          stageName: 'Fabric Issue & 24h Relaxation',
          department: 'Cutting Section',
          inputMaterials: 'QC-Passed Fabric Rolls & Approved Shrinkage Report',
          transformation: 'Unroll knit/stretch fabric onto relaxation racks to release mill tension',
          qualityGate: 'Minimum 24h relaxation logged for Lycra / Single Jersey lots',
          standardTool: 'Fabric Relaxation Racks',
          leadTimeHours: 24,
          responsibleRole: 'Cutting Store Supervisor',
          criticalGate: true,
          shape: 'oval',
          nodeType: 'START',
          actionTag: 'KEEP RECORD',
          actionTagPosition: 'right',
        },
        {
          id: nextStepId(),
          stepNumber: 2,
          stageName: 'CAD Marker & Tensionless Spreading',
          department: 'Cutting Section',
          inputMaterials: 'Relaxed Rolls & CAD Nested Marker',
          transformation: 'Auto-spread plies with zero bias/bowing and check selvedge alignment',
          qualityGate: 'Spread tension zero; lay height <= 120 plies',
          standardTool: 'Automatic Cradle Spreader',
          leadTimeHours: 4,
          responsibleRole: 'Spreader Operator',
          criticalGate: false,
          shape: 'rectangle',
          nodeType: 'PROCESS',
        },
        {
          id: nextStepId(),
          stepNumber: 3,
          stageName: 'CNC Vacuum Cutting & Notch Marking',
          department: 'Cutting Section',
          inputMaterials: 'Multi-Ply Lay & CAD Cut File',
          transformation: 'Cut garment panels & precision notches using CNC vacuum cutter',
          qualityGate: 'Clean cut edges without fusing or miscut plies',
          standardTool: 'Lectra / Gerber CNC Cutter',
          leadTimeHours: 3,
          responsibleRole: 'CNC Cutter Master',
          criticalGate: false,
          shape: 'rectangle',
          nodeType: 'PROCESS',
        },
        {
          id: gateId,
          stepNumber: 4,
          stageName: 'Top-Middle-Bottom Panel QC Audit',
          department: 'Quality & Audit (QA/QC)',
          inputMaterials: 'Cut Panels + Hard Pattern Templates',
          transformation: 'Measure top, middle & bottom plies against hard patterns & check shade continuity',
          qualityGate: 'Cut accuracy within ± 1.0 mm tolerance',
          standardTool: 'Inspection Light Table & Acrylic Templates',
          leadTimeHours: 2,
          responsibleRole: 'Cutting QC Inspector',
          criticalGate: true,
          shape: 'diamond',
          nodeType: 'DECISION',
          actionTag: 'MAKE REPORT',
          actionTagPosition: 'left',
          toleranceSpecs: '± 1.0 mm',
        },
        {
          id: nextStepId(),
          stepNumber: 5,
          stageName: 'Sequential Numbering & Bundle Issue',
          department: 'Cutting Section',
          inputMaterials: 'Verified Cut Panels',
          transformation: 'Sticker-number every ply sequentially and tie bundles for Sewing input',
          qualityGate: 'Zero size-mix or shade-mix across bundles',
          standardTool: 'Sequential Barcode Ticketing Gun',
          leadTimeHours: 3,
          responsibleRole: 'Bundling Supervisor',
          criticalGate: false,
          shape: 'rectangle',
          nodeType: 'PROCESS',
          parentStepId: gateId,
          branchLabel: 'PASS',
          decisionBranch: 'PASS',
        },
        {
          id: nextStepId(),
          stepNumber: 6,
          stageName: 'Isolate & Recut From Matching Shade Lot',
          department: 'Cutting Section',
          inputMaterials: 'Out-of-Tolerance or Damaged Cut Panels',
          transformation: 'Mark defective panels and cut replacements from the exact same dye lot',
          qualityGate: '100% shade-band & measurement re-check',
          standardTool: 'Band-Knife Recut Station',
          leadTimeHours: 2,
          responsibleRole: 'Recut Operator',
          criticalGate: true,
          shape: 'rectangle',
          nodeType: 'CORRECTION',
          parentStepId: gateId,
          branchLabel: 'FAIL',
          decisionBranch: 'FAIL',
        },
      ]),
    };
  }

  if (kind === 'finishing') {
    const gateId = nextStepId('fin-gate');
    return {
      codePrefix: 'PFC-FIN',
      title: 'Finishing, 100% Metal Detection & Packing Flow',
      department: 'Finishing Section',
      productCategory: 'Export Apparel Packing',
      description:
        'Finishing floor sequence covering thread sucking, steam pressing, 100% visual measurement get-up, dual-head needle detection gate, and carton packing.',
      steps: renumberSteps([
        {
          id: nextStepId(),
          stepNumber: 1,
          stageName: 'Finishing Intake & Thread Trimming',
          department: 'Finishing Section',
          inputMaterials: 'End-Line QC Passed Garments',
          transformation: 'Trim loose threads and vacuum clean lint before pressing',
          qualityGate: 'Zero untrimmed threads > 2mm',
          standardTool: 'Vacuum Thread Sucker & Trimmers',
          leadTimeHours: 2,
          responsibleRole: 'Finishing Helper',
          criticalGate: false,
          shape: 'oval',
          nodeType: 'START',
        },
        {
          id: nextStepId(),
          stepNumber: 2,
          stageName: 'Steam Pressing & Hangtag Attachment',
          department: 'Finishing Section',
          inputMaterials: 'Trimmed Garments, Hangtags, Price Stickers',
          transformation: 'Vacuum steam press to buyer measurement & attach barcode hangtags',
          qualityGate: 'No shine marks, moisture <= 8%, hangtags match PO spec',
          standardTool: 'Vacuum Ironing Table & Tagging Gun',
          leadTimeHours: 3,
          responsibleRole: 'Pressman & Tagging Team',
          criticalGate: false,
          shape: 'rectangle',
          nodeType: 'PROCESS',
        },
        {
          id: gateId,
          stepNumber: 3,
          stageName: '100% Conveyor Needle & Metal Scan',
          department: 'Quality & Audit (QA/QC)',
          inputMaterials: 'Folded Polybagged Garments',
          transformation: '9-point calibrated ferrous sphere test (every 2 hrs) + 100% conveyor metal scan',
          qualityGate: '0.8 mm Ferrous Calibration 100% Pass',
          standardTool: 'Dual-Head Conveyor Metal Detector',
          leadTimeHours: 2,
          responsibleRole: 'Metal Detection Officer',
          criticalGate: true,
          shape: 'diamond',
          nodeType: 'DECISION',
          actionTag: 'KEEP RECORD',
          actionTagPosition: 'right',
          toleranceSpecs: '0.8 mm Fe Sphere',
        },
        {
          id: nextStepId(),
          stepNumber: 4,
          stageName: 'Barcode Carton Packing & Final AQL',
          department: 'Packing Section',
          inputMaterials: 'Metal-Free Garments & Master Export Cartons',
          transformation: 'Pack per assortment ratio, scan carton barcode & hold for Final AQL Audit',
          qualityGate: 'AQL Final Inspection Passed & Carton Weight Verified',
          standardTool: 'Carton Strapping & Barcode Scanner',
          leadTimeHours: 4,
          responsibleRole: 'Packing In-Charge',
          criticalGate: true,
          shape: 'rectangle',
          nodeType: 'PROCESS',
          parentStepId: gateId,
          branchLabel: 'PASS',
          decisionBranch: 'PASS',
        },
        {
          id: nextStepId(),
          stepNumber: 5,
          stageName: 'Lock Quarantine Cage & Root Cause Report',
          department: 'Quality & Audit (QA/QC)',
          inputMaterials: 'Metal-Rejected Garments',
          transformation: 'Lock in red quarantine box, inspect with hand wand, and file metal incident CAPA',
          qualityGate: 'QA Manager Release Required',
          standardTool: 'Locked Quarantine Cage & Hand Detector',
          leadTimeHours: 2,
          responsibleRole: 'Finishing QA Lead',
          criticalGate: true,
          shape: 'rectangle',
          nodeType: 'CORRECTION',
          parentStepId: gateId,
          branchLabel: 'FAIL',
          decisionBranch: 'FAIL',
          actionTag: 'MAKE REPORT',
          actionTagPosition: 'left',
        },
      ]),
    };
  }

  // Blank Starter (3 clean connected stages)
  return {
    codePrefix: 'PFC-GAR',
    title: 'Custom Garment Process Flowchart',
    department: 'Sewing Section',
    productCategory: 'Knitwear & T-Shirts',
    description: 'Custom industrial engineering workflow built interactively in Process Flow Studio.',
    steps: renumberSteps([
      {
        id: nextStepId(),
        stepNumber: 1,
        stageName: 'Material Handover & Setup',
        department: 'Production Floor',
        inputMaterials: 'Approved Work Order & Materials',
        transformation: 'Incoming check and workstation readiness verification',
        qualityGate: '100% Setup Sign-Off',
        standardTool: 'Staging Table',
        leadTimeHours: 1,
        responsibleRole: 'Line Supervisor',
        criticalGate: false,
        shape: 'oval',
        nodeType: 'START',
        actionTag: 'KEEP RECORD',
        actionTagPosition: 'right',
      },
      {
        id: nextStepId(),
        stepNumber: 2,
        stageName: 'Core Production Operation',
        department: 'Sewing Section',
        inputMaterials: 'Verified Input Components',
        transformation: 'Standard manufacturing operation according to approved tech pack',
        qualityGate: 'In-Line Quality Specification Check',
        standardTool: 'Industrial Production Machine',
        leadTimeHours: 4,
        responsibleRole: 'Line Chief & QC',
        criticalGate: true,
        shape: 'rectangle',
        nodeType: 'PROCESS',
      },
      {
        id: nextStepId(),
        stepNumber: 3,
        stageName: 'Final Inspection & Release',
        department: 'Quality & Audit (QA/QC)',
        inputMaterials: 'Completed Units',
        transformation: 'Final verification and handover to downstream department',
        qualityGate: '100% Clearance Audit',
        standardTool: 'Inspection Station',
        leadTimeHours: 1,
        responsibleRole: 'QA Inspector',
        criticalGate: false,
        shape: 'oval',
        nodeType: 'END',
      },
    ]),
  };
}

export function ProcessFlowBuilderPage({
  initialFlow,
  onSave,
  onCancel,
  showToast,
}: ProcessFlowBuilderPageProps) {
  const isEditing = Boolean(initialFlow);

  const [formData, setFormData] = useState<ProcessFlowChart>(() => {
    if (initialFlow) {
      return JSON.parse(JSON.stringify(initialFlow));
    }
    const starter = buildStarterBlueprint('blank');
    const rand = Math.floor(10 + Math.random() * 89);
    return {
      id: `pfc-${Date.now()}`,
      flowCode: `${starter.codePrefix}-${rand}`,
      title: '',
      productCategory: starter.productCategory,
      department: starter.department,
      version: 'Rev 1.0',
      status: 'ACTIVE',
      author: 'Industrial Engineering (IE) Team',
      approvedBy: 'Head of Quality Assurance',
      effectiveDate: new Date().toISOString().split('T')[0],
      description: starter.description,
      steps: starter.steps,
      totalLeadTimeHours: starter.steps.reduce((s, st) => s + (Number(st.leadTimeHours) || 0), 0),
      criticalGatesCount: starter.steps.filter((st) => st.criticalGate).length,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });

  const [selectedStepId, setSelectedStepId] = useState<string>(
    () => formData.steps?.[0]?.id || ''
  );
  const [showMetadata, setShowMetadata] = useState<boolean>(!isEditing);

  const steps = formData.steps || [];

  // Keep selectedStepId valid if steps change
  useEffect(() => {
    if (steps.length === 0) {
      if (selectedStepId !== '') setSelectedStepId('');
      return;
    }
    if (!steps.some((s) => s.id === selectedStepId)) {
      setSelectedStepId(steps[0].id);
    }
  }, [steps, selectedStepId]);

  const selectedIndex = useMemo(
    () => steps.findIndex((s) => s.id === selectedStepId),
    [steps, selectedStepId]
  );
  const selectedStep = selectedIndex >= 0 ? steps[selectedIndex] : null;

  const totalHours = useMemo(
    () => steps.reduce((sum, s) => sum + (Number(s.leadTimeHours) || 0), 0),
    [steps]
  );
  const criticalGates = useMemo(
    () => steps.filter((s) => Boolean(s.criticalGate)).length,
    [steps]
  );

  // Sync updated flow coming back from Visual Tree click/inspector
  const handleSyncFromCanvas = (updated: ProcessFlowChart) => {
    setFormData(updated);
  };

  // Atomic update for currently selected step
  const updateSelectedStep = (patch: Partial<ProcessFlowStep>) => {
    if (!selectedStep) return;
    setFormData((prev) => ({
      ...prev,
      steps: (prev.steps || []).map((s) => (s.id === selectedStep.id ? { ...s, ...patch } : s)),
      updatedAt: new Date().toISOString(),
    }));
  };

  // Blueprint Loader
  const applyBlueprint = (kind: BlueprintKey) => {
    const bp = buildStarterBlueprint(kind);
    const rand = Math.floor(10 + Math.random() * 89);
    setFormData((prev) => ({
      ...prev,
      flowCode: isEditing ? prev.flowCode : `${bp.codePrefix}-${rand}`,
      title: prev.title.trim() ? prev.title : bp.title,
      department: bp.department,
      productCategory: bp.productCategory,
      description: bp.description,
      steps: bp.steps,
      updatedAt: new Date().toISOString(),
    }));
    if (bp.steps[0]) {
      setSelectedStepId(bp.steps[0].id);
    }
    showToast(`Loaded "${bp.title}" starter layout (${bp.steps.length} connected nodes)`);
  };

  const handleClearCanvas = () => {
    setFormData((prev) => ({
      ...prev,
      steps: [],
      updatedAt: new Date().toISOString(),
    }));
    setSelectedStepId('');
    showToast('Cleared all stages. Use the building blocks toolbar to add nodes.');
  };

  // Block Insertion Actions
  const appendSteps = (newNodes: ProcessFlowStep[], selectId?: string, msg?: string) => {
    setFormData((prev) => {
      const next = renumberSteps([...(prev.steps || []), ...newNodes]);
      return { ...prev, steps: next, updatedAt: new Date().toISOString() };
    });
    if (selectId) setSelectedStepId(selectId);
    if (msg) showToast(msg);
  };

  const handleAddTerminalNode = () => {
    const isStart = steps.length === 0;
    const node: ProcessFlowStep = {
      id: nextStepId(),
      stepNumber: steps.length + 1,
      stageName: isStart ? 'Start: Material Intake' : 'End: Final Clearance & Dispatch',
      department: formData.department || 'Production Floor',
      inputMaterials: isStart ? 'Raw Materials / PO Sheet' : 'Inspected Finished Lot',
      transformation: isStart ? 'Initial intake verification' : 'Final batch closure & dispatch sign-off',
      qualityGate: isStart ? 'Incoming Lot Verification' : '100% Release Approval',
      standardTool: 'Staging Table',
      leadTimeHours: 1,
      responsibleRole: 'Line QA Lead',
      criticalGate: false,
      shape: 'oval',
      nodeType: isStart ? 'START' : 'END',
      actionTag: 'KEEP RECORD',
      actionTagPosition: 'right',
    };
    appendSteps([node], node.id, `Added ${isStart ? 'Start' : 'End'} terminal oval node`);
  };

  const handleAddProcessNode = () => {
    const seq = steps.length + 1;
    const node: ProcessFlowStep = {
      id: nextStepId(),
      stepNumber: seq,
      stageName: `Stage ${seq}: Production Operation`,
      department: formData.department || 'Sewing Section',
      inputMaterials: 'Semi-finished components',
      transformation: 'Standard manufacturing / inspection operation',
      qualityGate: 'In-line tolerance criteria verified',
      standardTool: 'Industrial Machine Station',
      leadTimeHours: 2,
      responsibleRole: 'Line Supervisor',
      criticalGate: false,
      shape: 'rectangle',
      nodeType: 'PROCESS',
    };
    appendSteps([node], node.id, `Added Process Stage #${seq}`);
  };

  const handleAddDecisionSplit = () => {
    const gateId = nextStepId('dec');
    const gate: ProcessFlowStep = {
      id: gateId,
      stepNumber: steps.length + 1,
      stageName: 'Quality Inspection Check',
      department: 'Quality & Audit (QA/QC)',
      inputMaterials: 'Processed Garments',
      transformation: '100% Visual, Measurement & Tolerance Inspection',
      qualityGate: 'AQL / Tolerance Acceptance Criteria',
      standardTool: 'QC Inspection Table',
      leadTimeHours: 1,
      responsibleRole: 'QC Inspector',
      criticalGate: true,
      shape: 'diamond',
      nodeType: 'DECISION',
      actionTag: 'MAKE REPORT',
      actionTagPosition: 'left',
    };
    const passNode: ProcessFlowStep = {
      id: nextStepId('pass'),
      stepNumber: steps.length + 2,
      stageName: 'Approve & Forward to Next Stage',
      department: formData.department || 'Finishing Section',
      inputMaterials: 'QC Passed Units',
      transformation: 'Release verified lot downstream',
      qualityGate: 'Pass Transfer Tag Signed',
      standardTool: 'Transfer Trolley',
      leadTimeHours: 1,
      responsibleRole: 'QA Lead',
      criticalGate: false,
      shape: 'rectangle',
      nodeType: 'PROCESS',
      parentStepId: gateId,
      branchLabel: 'PASS',
      decisionBranch: 'PASS',
    };
    const failNode: ProcessFlowStep = {
      id: nextStepId('fail'),
      stepNumber: steps.length + 3,
      stageName: 'Isolate & Rework / Rectify',
      department: formData.department || 'Sewing Section',
      inputMaterials: 'Rejected / Alter Units',
      transformation: 'Defect rectification and mandatory 100% re-inspection',
      qualityGate: 'Rework Clearance Sign-Off',
      standardTool: 'Rework Station',
      leadTimeHours: 2,
      responsibleRole: 'Rework Operator',
      criticalGate: true,
      shape: 'rectangle',
      nodeType: 'CORRECTION',
      parentStepId: gateId,
      branchLabel: 'FAIL',
      decisionBranch: 'FAIL',
    };
    appendSteps([gate, passNode, failNode], gateId, 'Added Decision Diamond with PASS & FAIL branches');
  };

  const handleAddParallelSplit = (ways: 2 | 3) => {
    const parentId = nextStepId('split');
    const parent: ProcessFlowStep = {
      id: parentId,
      stepNumber: steps.length + 1,
      stageName: ways === 2 ? 'Dual-Stream Distribution' : '3-Way Sub-Assembly Split',
      department: formData.department || 'Sewing Section',
      inputMaterials: 'Verified Cut Bundles & Trims',
      transformation: `Split batch across ${ways} parallel workstations`,
      qualityGate: 'Bundle Count & Spec Match',
      standardTool: 'Distribution Table',
      leadTimeHours: 1,
      responsibleRole: 'Line Chief',
      criticalGate: false,
      shape: 'rectangle',
      nodeType: 'PROCESS',
    };
    const labels = ways === 2 ? ['Stream A', 'Stream B'] : ['Stream A', 'Stream B', 'Stream C'];
    const children: ProcessFlowStep[] = labels.map((lbl, idx) => ({
      id: nextStepId(`st-${idx}`),
      stepNumber: steps.length + 2 + idx,
      stageName: `${lbl}: Parallel Operation`,
      department: formData.department || 'Sewing Section',
      inputMaterials: `Bundle Components (${lbl})`,
      transformation: `Execute sub-assembly workflow along ${lbl}`,
      qualityGate: 'In-line Tolerance Check',
      standardTool: 'Line Station',
      leadTimeHours: 2,
      responsibleRole: `Operator ${lbl.slice(-1)}`,
      criticalGate: false,
      shape: 'rectangle',
      nodeType: 'PROCESS',
      parentStepId: parentId,
      branchLabel: lbl,
      decisionBranch: lbl,
    }));
    appendSteps([parent, ...children], parentId, `Added ${ways}-Way Parallel Split`);
  };

  // Branch under currently selected node
  const handleAddBranchUnderSelected = () => {
    if (!selectedStep) return;
    const existingChildren = steps.filter((s) => s.parentStepId === selectedStep.id);
    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    const letter = letters[existingChildren.length] || `${existingChildren.length + 1}`;
    const label = selectedStep.shape === 'diamond' || selectedStep.nodeType === 'DECISION'
      ? existingChildren.length === 0 ? 'PASS' : existingChildren.length === 1 ? 'FAIL' : `Path ${letter}`
      : `Stream ${letter}`;

    const branchNode: ProcessFlowStep = {
      id: nextStepId('br'),
      stepNumber: steps.length + 1,
      stageName: `${label}: ${selectedStep.stageName} Path`,
      department: selectedStep.department || formData.department || 'Production Floor',
      inputMaterials: `Output from Stage #${selectedStep.stepNumber}`,
      transformation: `Branch workflow (${label})`,
      qualityGate: 'Branch Acceptance Check',
      standardTool: selectedStep.standardTool || 'Standard Station',
      leadTimeHours: 2,
      responsibleRole: selectedStep.responsibleRole || 'Line Operator',
      criticalGate: false,
      shape: 'rectangle',
      nodeType: 'PROCESS',
      parentStepId: selectedStep.id,
      branchLabel: label,
      decisionBranch: label,
    };

    const next = [...steps];
    next.splice(selectedIndex + 1 + existingChildren.length, 0, branchNode);
    setFormData((prev) => ({
      ...prev,
      steps: renumberSteps(next),
      updatedAt: new Date().toISOString(),
    }));
    setSelectedStepId(branchNode.id);
    showToast(`Added "${label}" branch under Stage #${selectedStep.stepNumber}`);
  };

  // Stage Outliner Operations
  const handleMoveStep = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= steps.length) return;
    const copy = [...steps];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setFormData((prev) => ({
      ...prev,
      steps: renumberSteps(copy),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleDuplicateStep = (idx: number) => {
    const src = steps[idx];
    if (!src) return;
    const clone: ProcessFlowStep = {
      ...JSON.parse(JSON.stringify(src)),
      id: nextStepId('dup'),
      stageName: `${src.stageName} (Copy)`,
    };
    const copy = [...steps];
    copy.splice(idx + 1, 0, clone);
    setFormData((prev) => ({
      ...prev,
      steps: renumberSteps(copy),
      updatedAt: new Date().toISOString(),
    }));
    setSelectedStepId(clone.id);
    showToast(`Duplicated Stage #${src.stepNumber}`);
  };

  const handleDeleteStep = (idx: number) => {
    const target = steps[idx];
    if (!target) return;
    // Unlink children of deleted node so they stay visible rather than orphaned invisibly
    const remaining = steps
      .filter((s) => s.id !== target.id)
      .map((s) =>
        s.parentStepId === target.id
          ? { ...s, parentStepId: undefined, branchLabel: undefined }
          : s
      );
    const renumbered = renumberSteps(remaining);
    setFormData((prev) => ({
      ...prev,
      steps: renumbered,
      updatedAt: new Date().toISOString(),
    }));
    if (selectedStepId === target.id) {
      setSelectedStepId(renumbered[Math.min(idx, renumbered.length - 1)]?.id || '');
    }
    showToast(`Removed "${target.stageName}"`);
  };

  const handleCommitSave = (statusOverride?: ProcessFlowChart['status']) => {
    if (!formData.title.trim()) {
      setShowMetadata(true);
      showToast('Please enter a Flowchart Title before saving.');
      return;
    }
    if (!formData.flowCode.trim()) {
      setShowMetadata(true);
      showToast('Please enter a Flow Code (e.g. PFC-SEW-01).');
      return;
    }
    if (steps.length === 0) {
      showToast('Please add at least 1 process stage to the canvas before saving.');
      return;
    }

    const finalFlow: ProcessFlowChart = {
      ...formData,
      title: formData.title.trim(),
      flowCode: formData.flowCode.trim().toUpperCase(),
      status: statusOverride || formData.status || 'ACTIVE',
      steps: renumberSteps(steps),
      totalLeadTimeHours: totalHours,
      criticalGatesCount: criticalGates,
      updatedAt: new Date().toISOString(),
    };

    onSave(finalFlow);
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* TOP BUILDER HEADER */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            title="Back to Process Flow Studio"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h2 className="text-base font-extrabold text-slate-900">
                {isEditing ? `Edit Flowchart: ${formData.flowCode}` : 'Interactive Flowchart Builder'}
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                {steps.length} Stages
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                {totalHours}h Cycle
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-50 text-rose-700 border border-rose-200">
                {criticalGates} Critical Gates
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Build real multi-stage flowcharts, PASS/FAIL decision gates &amp; parallel splits with instant visual tree rendering.
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowMetadata((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-blue-600" />
            <span>Document Info</span>
            {showMetadata ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleCommitSave('DRAFT')}
            className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold border border-slate-200 cursor-pointer"
          >
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => handleCommitSave('ACTIVE')}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isEditing ? 'Save Flowchart' : 'Save & Release'}</span>
          </button>
        </div>
      </div>

      {/* DOCUMENT METADATA DRAWER */}
      {showMetadata && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Flowchart Document Control &amp; Scope
              </h3>
            </div>
            <span className="text-[10px] font-mono text-slate-400">ISO 9001:2015 Controlled Document</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Flow Code *</label>
              <input
                type="text"
                value={formData.flowCode}
                onChange={(e) => setFormData({ ...formData, flowCode: e.target.value })}
                placeholder="e.g. PFC-SEW-01"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="font-semibold text-slate-700">Flowchart Title *</label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Sewing Line End-Line QC & Rework Flow"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Version</label>
                <input
                  type="text"
                  value={formData.version}
                  onChange={(e) => setFormData({ ...formData, version: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
                />
              </div>
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                  className="w-full px-2 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800 cursor-pointer"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Operational Section / Dept</label>
              <select
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-medium text-slate-800 cursor-pointer"
              >
                <option value="Cutting Section">Cutting Section</option>
                <option value="Sewing Section">Sewing Section</option>
                <option value="Finishing Section">Finishing Section</option>
                <option value="Packing Section">Packing Section</option>
                <option value="Washing Section">Washing Section</option>
                <option value="Quality & Audit (QA/QC)">Quality &amp; Audit (QA/QC)</option>
                <option value="Garment Manufacturing">Garment Manufacturing</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Product Category</label>
              <input
                type="text"
                value={formData.productCategory}
                onChange={(e) => setFormData({ ...formData, productCategory: e.target.value })}
                placeholder="e.g. Knitwear & T-Shirts"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Prepared By</label>
              <input
                type="text"
                value={formData.author}
                onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Effective Date</label>
              <input
                type="date"
                value={formData.effectiveDate}
                onChange={(e) => setFormData({ ...formData, effectiveDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>

            <div className="space-y-1 sm:col-span-2 lg:col-span-4">
              <label className="font-semibold text-slate-700">Workflow Scope &amp; Notes</label>
              <input
                type="text"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe end-to-end scope, quality checkpoints, and output handoff..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
              />
            </div>
          </div>
        </div>
      )}

      {/* STARTER BLUEPRINTS & BUILDING BLOCKS PALETTE */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Starter Blueprints */}
        <div className="flex items-center flex-wrap gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>Starter Layouts:</span>
          </span>
          <button
            type="button"
            onClick={() => applyBlueprint('blank')}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
          >
            Blank Starter (3)
          </button>
          <button
            type="button"
            onClick={() => applyBlueprint('sewing')}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 cursor-pointer"
          >
            Sewing QMS Flow (8)
          </button>
          <button
            type="button"
            onClick={() => applyBlueprint('cutting')}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 cursor-pointer"
          >
            Cutting CAD Flow (6)
          </button>
          <button
            type="button"
            onClick={() => applyBlueprint('finishing')}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-pointer"
          >
            Finishing &amp; Packing (5)
          </button>
          <button
            type="button"
            onClick={handleClearCanvas}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200/80 cursor-pointer"
          >
            Clear All
          </button>
        </div>

        {/* Add Building Blocks */}
        <div className="flex items-center flex-wrap gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
            Add Block:
          </span>
          <button
            type="button"
            onClick={handleAddTerminalNode}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Start / End Oval</span>
          </button>
          <button
            type="button"
            onClick={handleAddProcessNode}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-2xs cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Process Stage</span>
          </button>
          <button
            type="button"
            onClick={handleAddDecisionSplit}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 cursor-pointer"
          >
            <Diamond className="w-3 h-3" />
            <span>Decision (PASS / FAIL)</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddParallelSplit(2)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 cursor-pointer"
          >
            <GitBranch className="w-3 h-3" />
            <span>2-Way Split</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddParallelSplit(3)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 cursor-pointer"
          >
            <Network className="w-3 h-3" />
            <span>3-Way Split</span>
          </button>
        </div>
      </div>

      {/* INTERACTIVE WORKSPACE: STAGE OUTLINER + LIVE CANVAS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT SIDEBAR: STAGE OUTLINER */}
        <div className="lg:col-span-4 xl:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs font-bold text-slate-900">
                Stage Outliner ({steps.length})
              </h3>
            </div>
            <span className="text-[10px] font-mono text-slate-500">Click node to edit</span>
          </div>

          <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
            {steps.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs font-semibold text-slate-600">No stages on canvas yet</p>
                <p className="text-[11px] text-slate-400">
                  Pick a Starter Layout or click &quot;+ Process Stage&quot; above to begin.
                </p>
              </div>
            ) : (
              steps.map((st, idx) => {
                const isSel = st.id === selectedStepId;
                const branchText = st.branchLabel || (st.decisionBranch && st.decisionBranch !== 'ROOT' ? st.decisionBranch : '');
                return (
                  <div
                    key={st.id}
                    onClick={() => setSelectedStepId(st.id)}
                    className={`p-3 cursor-pointer transition-colors ${
                      isSel
                        ? 'bg-blue-50/90 border-l-4 border-l-blue-600'
                        : 'hover:bg-slate-50 border-l-4 border-l-transparent'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center flex-wrap gap-1 mb-1">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 text-slate-700">
                            #{st.stepNumber}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                            {st.shape || 'rect'}
                          </span>
                          {branchText && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase border ${
                                branchText.toUpperCase() === 'PASS'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : branchText.toUpperCase() === 'FAIL'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-sky-50 text-sky-700 border-sky-200'
                              }`}
                            >
                              {branchText}
                            </span>
                          )}
                          {st.criticalGate && (
                            <span
                              className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-100 text-rose-700"
                              title="Critical Quality Gate"
                            >
                              ! Gate
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-bold text-slate-900 truncate" title={st.stageName}>
                          {st.stageName}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate">
                          {st.department} • {st.leadTimeHours}h
                        </p>
                      </div>

                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => handleMoveStep(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 disabled:opacity-25 cursor-pointer"
                          title="Move Up"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveStep(idx, 1)}
                          disabled={idx === steps.length - 1}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 disabled:opacity-25 cursor-pointer"
                          title="Move Down"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateStep(idx)}
                          className="p-1 rounded text-slate-400 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                          title="Duplicate Stage"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStep(idx)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete Stage"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT / CENTER: LIVE VISUAL CANVAS + NODE PROPERTIES INSPECTOR */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          <ProcessFlowVisualTree
            flow={formData}
            selectedStepId={selectedStepId}
            onSelectStep={(step) => setSelectedStepId(step.id)}
            onUpdateFlow={handleSyncFromCanvas}
            showEditorToggle={false}
            initialMode="view"
          />

          {/* SELECTED NODE PROPERTIES INSPECTOR */}
          {selectedStep && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-blue-600 text-white font-mono text-xs font-bold">
                    Stage #{selectedStep.stepNumber}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">
                    Node Properties &amp; Quality Gate Criteria
                  </h3>
                </div>
                <div className="flex items-center flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={handleAddBranchUnderSelected}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer"
                  >
                    <GitCommit className="w-3.5 h-3.5" />
                    <span>+ Branch Under Node</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicateStep(selectedIndex)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplicate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteStep(selectedIndex)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-700">Stage / Node Title *</label>
                  <input
                    type="text"
                    value={selectedStep.stageName}
                    onChange={(e) => updateSelectedStep({ stageName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Node Shape</label>
                  <select
                    value={selectedStep.shape || 'rectangle'}
                    onChange={(e) => {
                      const shape = e.target.value as ProcessFlowStep['shape'];
                      const nodeType =
                        shape === 'diamond'
                          ? 'DECISION'
                          : shape === 'oval'
                          ? selectedIndex === 0
                            ? 'START'
                            : 'END'
                          : 'PROCESS';
                      updateSelectedStep({ shape, nodeType });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-medium text-slate-800 cursor-pointer"
                  >
                    <option value="rectangle">Process Rectangle</option>
                    <option value="oval">Terminal Oval (Start / End)</option>
                    <option value="diamond">Decision Diamond (Gate)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Department / Section</label>
                  <input
                    type="text"
                    value={selectedStep.department}
                    onChange={(e) => updateSelectedStep({ department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-indigo-700">Parent Node (Branch Origin)</label>
                  <select
                    value={selectedStep.parentStepId || ''}
                    onChange={(e) => {
                      const pId = e.target.value || undefined;
                      const existingLabel = selectedStep.branchLabel || selectedStep.decisionBranch;
                      updateSelectedStep({
                        parentStepId: pId,
                        branchLabel: pId ? existingLabel || 'Stream A' : undefined,
                        decisionBranch: pId ? existingLabel || 'Stream A' : undefined,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-medium text-slate-800 cursor-pointer"
                  >
                    <option value="">-- Main Stream (Root) --</option>
                    {steps
                      .filter((s) => s.id !== selectedStep.id)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          Branch under #{s.stepNumber}: {s.stageName.slice(0, 26)}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-blue-700">Branch Label</label>
                  <input
                    type="text"
                    value={selectedStep.branchLabel || selectedStep.decisionBranch || ''}
                    onChange={(e) =>
                      updateSelectedStep({
                        branchLabel: e.target.value,
                        decisionBranch: e.target.value,
                      })
                    }
                    placeholder="e.g. PASS, FAIL, Stream A"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-amber-700">Side Action Tag</label>
                  <select
                    value={selectedStep.actionTag || ''}
                    onChange={(e) =>
                      updateSelectedStep({ actionTag: e.target.value || undefined })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 cursor-pointer"
                  >
                    <option value="">None</option>
                    <option value="KEEP RECORD">KEEP RECORD</option>
                    <option value="MAKE REPORT">MAKE REPORT</option>
                    <option value="MAKE RECORD">MAKE RECORD</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Tag Position</label>
                  <select
                    value={selectedStep.actionTagPosition || 'right'}
                    onChange={(e) =>
                      updateSelectedStep({ actionTagPosition: e.target.value as 'left' | 'right' })
                    }
                    disabled={!selectedStep.actionTag}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    <option value="right">Right Side</option>
                    <option value="left">Left Side</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Responsible Role</label>
                  <input
                    type="text"
                    value={selectedStep.responsibleRole || ''}
                    onChange={(e) => updateSelectedStep({ responsibleRole: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Standard Tool / Machine</label>
                  <input
                    type="text"
                    value={selectedStep.standardTool || ''}
                    onChange={(e) => updateSelectedStep({ standardTool: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono text-[11px]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Cycle Time (Hours)</label>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={selectedStep.leadTimeHours || 1}
                    onChange={(e) =>
                      updateSelectedStep({ leadTimeHours: Math.max(0.5, Number(e.target.value) || 1) })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900"
                  />
                </div>

                <div className="flex items-center pt-5">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedStep.criticalGate)}
                      onChange={(e) => updateSelectedStep({ criticalGate: e.target.checked })}
                      className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500"
                    />
                    <span className="font-bold text-xs text-rose-700 inline-flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Mandatory Quality Gate (!)</span>
                    </span>
                  </label>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-700">Input Materials</label>
                  <input
                    type="text"
                    value={selectedStep.inputMaterials || ''}
                    onChange={(e) => updateSelectedStep({ inputMaterials: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-700">Tolerance Specs</label>
                  <input
                    type="text"
                    value={selectedStep.toleranceSpecs || ''}
                    onChange={(e) => updateSelectedStep({ toleranceSpecs: e.target.value })}
                    placeholder="e.g. AQL 1.5 Major / ± 1.0 mm"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono text-[11px]"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-700">Process Transformation Details</label>
                  <textarea
                    rows={2}
                    value={selectedStep.transformation || ''}
                    onChange={(e) => updateSelectedStep({ transformation: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-700">Quality Gate Acceptance Criteria</label>
                  <textarea
                    rows={2}
                    value={selectedStep.qualityGate || ''}
                    onChange={(e) => updateSelectedStep({ qualityGate: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
