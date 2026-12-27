import React from 'react';

export type BadgeTone = 'emerald' | 'amber' | 'rose' | 'slate' | 'teal';

const TONE_CLASSES: Record<BadgeTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  amber: 'bg-amber-50 text-amber-800 border-amber-200/80',
  rose: 'bg-rose-50 text-rose-800 border-rose-200/80',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  teal: 'bg-teal-50 text-teal-800 border-teal-200/80',
};

const LABEL_TO_TONE: Record<string, BadgeTone> = {
  'Payé': 'emerald',
  'Occupé': 'emerald',
  'Résolu': 'emerald',
  'Partiel': 'amber',
  'En attente': 'amber',
  'En cours': 'amber',
  'En travaux': 'amber',
  'En retard': 'rose',
  'Impayé': 'rose',
  'Urgente': 'rose',
  'Vacant': 'slate',
  'Inactif': 'slate',
  'Normale': 'slate',
};

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone,
  className = '',
}) => {
  const resolvedTone = tone ?? LABEL_TO_TONE[label] ?? 'slate';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 ${TONE_CLASSES[resolvedTone]} ${className}`}
    >
      {label}
    </span>
  );
};
