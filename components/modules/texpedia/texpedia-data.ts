import {
  TexpediaPost,
  TexpediaCategory,
} from '@/lib/types/modules';

export const TEXPEDIA_CATEGORY_CONFIG: Record<
  TexpediaCategory,
  { label: string; bg: string; text: string; border: string; desc: string }
> = {
  FABRIC_WEAVING: {
    label: 'Fabric & Weaving',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    desc: 'Yarn counts, knit loops, warp/weft tension, barre & elastane recovery',
  },
  DYEING_WASHING: {
    label: 'Dyeing & Wet Process',
    bg: 'bg-indigo-50',
    text: 'text-indigo-700',
    border: 'border-indigo-200',
    desc: 'Metamerism, enzyme washing, shade banding, wash fastness & PH',
  },
  CUTTING_PATTERN: {
    label: 'Cutting & Pattern',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-amber-200',
    desc: 'Marker efficiency, fabric bowing, grain line alignment & notch accuracy',
  },
  SEWING_MACHINERY: {
    label: 'Sewing & Machinery',
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    desc: 'Needle heat, SPI calibration, looper timings, puckering & feed dog adjustments',
  },
  FINISHING_PACKING: {
    label: 'Finishing & Packing',
    bg: 'bg-purple-50',
    text: 'text-purple-700',
    border: 'border-purple-200',
    desc: 'Steam press shine, carton drop tests, moisture limits & barcode scanning',
  },
  QUALITY_AUDIT: {
    label: 'Quality & AQL Standards',
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    border: 'border-rose-200',
    desc: 'ASTM 4-point grading, AQL 1.5/2.5 statistical sampling, DHU root cause',
  },
  TECHNICAL_TIPS: {
    label: 'Floor Hacks & Tips',
    bg: 'bg-teal-50',
    text: 'text-teal-700',
    border: 'border-teal-200',
    desc: 'Quick fixes, mechanic guides, workstation ergonomics & safety tricks',
  },
};

export const INITIAL_TEXPEDIA_POSTS: TexpediaPost[] = [];
