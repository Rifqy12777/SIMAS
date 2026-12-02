import React from 'react';
import { Check, FileEdit, FileSearch, ShieldCheck, Hash, AlertTriangle, XCircle } from 'lucide-react';
import { OutgoingStatus } from '../../types';

interface WorkflowStepperProps {
  status: OutgoingStatus;
  compact?: boolean;
}

const STEPS = [
  { key: 'draft', label: 'Draft', hint: 'Konsep awal', icon: FileEdit },
  { key: 'tu', label: 'Pemeriksaan TU', hint: 'Verifikasi tata naskah', icon: FileSearch },
  { key: 'kepsek', label: 'Persetujuan Kepala Sekolah', hint: 'Persetujuan pimpinan', icon: ShieldCheck },
  { key: 'terbit', label: 'Nomor Resmi Terbit', hint: 'Penomoran resmi', icon: Hash }
];

function getStepIndex(status: OutgoingStatus): number {
  switch (status) {
    case 'draft':
    case 'perlu_revisi':
      return 0;
    case 'diajukan':
    case 'diperiksa_tu':
      return 1;
    case 'menunggu_persetujuan':
      return 2;
    case 'disetujui':
      return 3;
    case 'diterbitkan':
    case 'diarsipkan':
      return 4;
    case 'ditolak':
      return 2;
    default:
      return 0;
  }
}

export const WorkflowStepper: React.FC<WorkflowStepperProps> = ({ status, compact = false }) => {
  const currentIdx = getStepIndex(status);
  const isRevision = status === 'perlu_revisi';
  const isRejected = status === 'ditolak';

  const getStepStyle = (idx: number) => {
    const isCompleted = currentIdx > idx || status === 'diterbitkan' || status === 'diarsipkan';
    const isCurrent = currentIdx === idx && status !== 'diterbitkan' && status !== 'diarsipkan';

    if (isCompleted) {
      return {
        isCompleted,
        isCurrent,
        circleClass: 'bg-lime-soft text-lime-deep',
        titleClass: 'text-text font-semibold'
      };
    }

    if (isCurrent) {
      if (isRejected || isRevision) {
        return {
          isCompleted,
          isCurrent,
          circleClass: 'bg-peach text-peach-deep',
          titleClass: 'text-peach-deep font-bold'
        };
      }
      return {
        isCompleted,
        isCurrent,
        circleClass: 'bg-btn-primary text-btn-primary-text',
        titleClass: 'text-text font-bold'
      };
    }

    return {
      isCompleted,
      isCurrent,
      circleClass: 'bg-surface-raised border border-border text-muted',
      titleClass: 'text-muted font-medium'
    };
  };

  return (
    <div className="w-full" aria-label="Alur status surat keluar">
      {/* Desktop: Horizontal Stepper */}
      <div className="hidden sm:grid sm:grid-cols-4 gap-3">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          const { isCompleted, isCurrent, circleClass, titleClass } = getStepStyle(idx);

          return (
            <div key={step.key} className="flex flex-col items-center text-center relative">
              {idx < STEPS.length - 1 && (
                <div
                  className={`absolute top-4 left-[58%] w-[84%] h-0.5 rounded-full ${
                    currentIdx > idx ? 'bg-lime-deep/60' : 'bg-border'
                  }`}
                  aria-hidden="true"
                />
              )}
              <div
                className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center transition-colors ${circleClass}`}
              >
                {isCompleted ? (
                  <Check className="w-4 h-4" />
                ) : isCurrent && isRejected ? (
                  <XCircle className="w-4 h-4" />
                ) : isCurrent && isRevision ? (
                  <AlertTriangle className="w-4 h-4" />
                ) : (
                  <Icon className="w-4 h-4" />
                )}
              </div>
              <span className={`mt-1.5 text-xs leading-tight ${titleClass}`}>{step.label}</span>
              {!compact && (
                <span className="text-xs text-muted hidden md:block mt-0.5">{step.hint}</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Mobile: Vertical Stepper */}
      <div className="flex flex-col sm:hidden">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          const { isCompleted, isCurrent, circleClass, titleClass } = getStepStyle(idx);

          return (
            <div key={step.key} className="flex items-start gap-3 relative pb-3 last:pb-0">
              {idx < STEPS.length - 1 && (
                <div
                  className={`absolute left-4 top-8 bottom-0 w-0.5 -translate-x-1/2 ${
                    currentIdx > idx ? 'bg-lime-deep/60' : 'bg-border'
                  }`}
                  aria-hidden="true"
                />
              )}
              <div
                className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${circleClass}`}
              >
                {isCompleted ? (
                  <Check className="w-4 h-4" />
                ) : isCurrent && isRejected ? (
                  <XCircle className="w-4 h-4" />
                ) : isCurrent && isRevision ? (
                  <AlertTriangle className="w-4 h-4" />
                ) : (
                  <Icon className="w-4 h-4" />
                )}
              </div>
              <div className="pt-1 min-w-0">
                <span className={`text-xs block leading-tight ${titleClass}`}>{step.label}</span>
                {!compact && <span className="text-xs text-muted block mt-0.5">{step.hint}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
