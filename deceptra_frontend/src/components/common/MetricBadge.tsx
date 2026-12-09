import React from 'react';
import { RiskLevel } from '../../types';

interface MetricBadgeProps {
  label: string;
  variant?: 'lime' | 'ink' | 'outline' | 'red' | 'gold' | 'mint' | 'neutral' | 'risk';
  riskLevel?: RiskLevel;
  size?: 'sm' | 'md';
  pulse?: boolean;
  className?: string;
}

export const MetricBadge: React.FC<MetricBadgeProps> = ({
  label,
  variant = 'lime',
  riskLevel,
  size = 'md',
  pulse = false,
  className = ''
}) => {
  const effectiveVariant = riskLevel
    ? riskLevel === 'critical' || riskLevel === 'high'
      ? 'red'
      : riskLevel === 'moderate'
      ? 'gold'
      : 'lime'
    : variant;

  let style = 'bg-[#DCF957] text-[#141513] border-[#C3E52E]';
  let dotColor = 'bg-[#141513]';

  if (effectiveVariant === 'ink') {
    style = 'bg-[#141513] text-white border-[#141513]';
    dotColor = 'bg-[#D4FA37]';
  } else if (effectiveVariant === 'outline' || effectiveVariant === 'neutral') {
    style = 'bg-white text-[#141513] border-[#D4D6D0]';
    dotColor = 'bg-[#5C5F58]';
  } else if (effectiveVariant === 'red') {
    style = 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]';
    dotColor = 'bg-[#DC2626]';
  } else if (effectiveVariant === 'gold') {
    style = 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]';
    dotColor = 'bg-[#D97706]';
  } else if (effectiveVariant === 'mint' || effectiveVariant === 'lime') {
    style = 'bg-[#D4FA37] text-[#141513] border-[#BBE41E]';
    dotColor = 'bg-[#141513]';
  }

  const sizeClasses =
    size === 'sm'
      ? 'text-[10px] px-2.5 py-0.5 gap-1.5'
      : 'text-xs px-3 py-1 gap-1.5';

  return (
    <span
      className={`inline-flex items-center font-sans font-semibold rounded-full border tracking-tight capitalize ${sizeClasses} ${style} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor} ${pulse ? 'animate-ping' : ''}`} />
      <span>{label}</span>
    </span>
  );
};
