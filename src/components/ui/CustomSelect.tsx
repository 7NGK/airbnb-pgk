import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface CustomSelectOption {
  value: string;
  label: string;
  subtitle?: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  placeholder?: string;
  className?: string;
  size?: 'sm' | 'md';
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Selecionar...',
  className = '',
  size = 'md',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const paddingClass = size === 'sm' ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-xs';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full ${paddingClass} rounded-xl font-semibold flex items-center justify-between gap-2 border transition-all cursor-pointer outline-none bg-slate-50 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 ${
          open
            ? 'border-[#E61E4D] ring-2 ring-[#E61E4D]/25'
            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
        }`}
      >
        <span className="truncate text-left">
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-slate-400 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#E61E4D]' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-[100] rounded-2xl border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-[#131c2e] shadow-xl shadow-black/15 dark:shadow-black/50 overflow-hidden py-1.5 max-h-64 overflow-y-auto">
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-pink-50 dark:bg-[#E61E4D]/15 text-[#E61E4D] dark:text-pink-400 font-bold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 font-medium'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs truncate">{option.label}</div>
                  {option.subtitle && (
                    <div className="text-[10px] text-slate-400 dark:text-slate-400 truncate mt-0.5">
                      {option.subtitle}
                    </div>
                  )}
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-[#E61E4D]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
