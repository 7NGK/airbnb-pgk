import React from 'react';
import { Check } from 'lucide-react';

interface CustomCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
}

export const CustomCheckbox: React.FC<CustomCheckboxProps> = ({
  checked,
  onChange,
  label,
  description,
  className = '',
}) => {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`inline-flex items-start gap-2.5 text-left cursor-pointer group select-none ${className}`}
    >
      <span
        className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border transition-all duration-150 ${
          checked
            ? 'bg-gradient-to-br from-[#E61E4D] to-[#D70466] border-[#E61E4D] text-white shadow-sm shadow-pink-500/25'
            : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 group-hover:border-[#E61E4D]/60'
        }`}
      >
        {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
      </span>
      {(label || description) && (
        <span className="min-w-0">
          {label && <span className="block">{label}</span>}
          {description && <span className="block">{description}</span>}
        </span>
      )}
    </button>
  );
};
