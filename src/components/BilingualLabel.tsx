interface BilingualLabelProps {
  ar: string;
  en: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  align?: 'start' | 'center' | 'end';
  arClassName?: string;
  enClassName?: string;
  className?: string;
}

const AR_SIZES = {
  xs: 'text-[13px] font-bold leading-tight',
  sm: 'text-[15px] font-bold leading-snug',
  md: 'text-[16px] font-bold leading-snug',
  lg: 'text-[19px] font-extrabold leading-snug',
} as const;

const ALIGN_CLASSES = {
  start: 'items-start text-start',
  center: 'items-center text-center',
  end: 'items-end text-end',
} as const;

/**
 * Enforces Carz's 2-tier stacked bilingual format (no language toggle):
 * - Top: Bold Egyptian colloquial Arabic (15–16px, white)
 * - Bottom: Short English sub-label (11px, #94A3B8, 70% opacity)
 */
export function BilingualLabel({
  ar,
  en,
  size = 'sm',
  align = 'start',
  arClassName = '',
  enClassName = '',
  className = '',
}: BilingualLabelProps) {
  return (
    <span className={`inline-flex flex-col ${ALIGN_CLASSES[align]} ${className}`}>
      <span className={`text-white ${AR_SIZES[size]} ${arClassName}`}>{ar}</span>
      <span
        dir="ltr"
        className={`text-[11px] font-medium leading-tight text-[#94A3B8]/70 ${enClassName}`}
      >
        {en}
      </span>
    </span>
  );
}
