import React, { useEffect, useState } from 'react';
import { Wifi, Battery, Signal, Maximize2, Minimize2, Smartphone, Monitor, ExternalLink } from 'lucide-react';

interface IPhoneDeviceFrameProps {
  children: React.ReactNode;
  onOpenNewTab?: () => void;
}

export const IPhoneDeviceFrame: React.FC<IPhoneDeviceFrameProps> = ({
  children,
  onOpenNewTab,
}) => {
  const computeAutoScale = () => {
    if (typeof window === 'undefined') return 0.92;
    const avail = window.innerWidth - 20;
    return avail < 430 ? Math.max(0.72, Number((avail / 412).toFixed(2))) : 0.92;
  };
  const [scale, setScale] = useState<number>(computeAutoScale);
  const [viewMode, setViewMode] = useState<'iphone' | 'fullscreen'>('iphone');

  useEffect(() => {
    const onResize = () => setScale(computeAutoScale());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (viewMode === 'fullscreen') {
    return (
      <div className="w-full min-h-screen bg-white relative">
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-full shadow-lg text-white text-xs">
          <button
            onClick={() => setViewMode('iphone')}
            className="flex items-center gap-1.5 hover:text-pink-400 transition-colors font-medium cursor-pointer"
          >
            <Smartphone className="w-4 h-4" />
            <span>Voltar ao Mockup iPhone</span>
          </button>
        </div>
        {children}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-start sm:justify-center p-2 sm:p-6 w-full max-w-full overflow-x-hidden min-h-[85dvh]">
      {/* Top Floating Control Bar */}
      <div className="mb-3 sm:mb-4 flex flex-wrap items-center justify-center gap-2 sm:gap-3 bg-white/95 backdrop-blur-md px-3 sm:px-4 py-2 rounded-2xl shadow-sm border border-slate-200 text-xs text-slate-700 max-w-full">
        <span className="font-semibold text-slate-900 flex items-center gap-1.5">
          <Smartphone className="w-4 h-4 text-[#E61E4D]" />
          <span className="hidden sm:inline">Visualização em Tempo Real (Idêntica à Imagem)</span>
          <span className="sm:hidden">Preview Mobile</span>
        </span>

        <div className="h-4 w-px bg-slate-200" />

        {/* Scale buttons */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setScale((s) => Math.max(0.75, s - 0.05))}
            className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold"
          >
            -
          </button>
          <span className="font-mono text-[11px] w-10 text-center">{Math.round(scale * 100)}%</span>
          <button
            onClick={() => setScale((s) => Math.min(1.05, s + 0.05))}
            className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold"
          >
            +
          </button>
        </div>

        <div className="h-4 w-px bg-slate-200" />

        <button
          onClick={() => setViewMode('fullscreen')}
          className="flex items-center gap-1 hover:text-[#E61E4D] transition-colors cursor-pointer"
          title="Ver em tela cheia responsiva"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Tela Cheia</span>
        </button>

        {onOpenNewTab && (
          <button
            onClick={onOpenNewTab}
            className="flex items-center gap-1 hover:text-[#E61E4D] transition-colors cursor-pointer"
            title="Abrir página pública"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Página Pública</span>
          </button>
        )}
      </div>

      {/* The iPhone Device Chassi */}
      <div
        style={{
          transform: `scale(${scale})`,
          transformOrigin: 'top center',
          transition: 'transform 0.2s ease-out',
        }}
        className="relative w-[412px] h-[860px] rounded-[55px] bg-[#1a1a1a] p-[12px] shadow-[0_25px_70px_rgba(0,0,0,0.35),0_0_0_2px_#333333,0_0_0_6px_#111111] shrink-0"
      >
        {/* Outer subtle edge shine */}
        <div className="absolute inset-0 rounded-[55px] border border-white/20 pointer-events-none" />

        {/* Screen Bezel */}
        <div className="relative w-full h-full rounded-[44px] bg-white overflow-hidden flex flex-col shadow-inner">
          {/* Top Status Bar & Dynamic Island */}
          <div className="relative h-12 w-full bg-white flex items-center justify-between px-7 shrink-0 z-40 select-none">
            {/* Clock 9:41 */}
            <div className="text-[14px] font-bold text-gray-900 tracking-tight">
              9:41
            </div>

            {/* Dynamic Island */}
            <div className="absolute left-1/2 -translate-x-1/2 top-2.5 w-[114px] h-[30px] bg-black rounded-full flex items-center justify-between px-3">
              <div className="w-2.5 h-2.5 rounded-full bg-[#111111] ring-1 ring-[#222222]" />
              <div className="w-3 h-3 rounded-full bg-black ring-1 ring-blue-900/40" />
            </div>

            {/* Status Icons: Signal, Wifi, Battery */}
            <div className="flex items-center gap-1.5 text-gray-900">
              <Signal className="w-3.5 h-3.5 fill-current" />
              <Wifi className="w-3.5 h-3.5" />
              <div className="w-5 h-2.5 rounded-sm border border-gray-900 p-0.5 flex items-center">
                <div className="h-full w-3 bg-gray-900 rounded-2xs" />
              </div>
            </div>
          </div>

          {/* Screen Content Viewport (Locked frame with strict flex layout) */}
          <div className="relative flex-1 w-full h-full overflow-hidden flex flex-col">
            {children}
          </div>

          {/* Bottom Home Indicator Bar */}
          <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-36 h-1 bg-gray-900/70 rounded-full z-40 pointer-events-none" />
        </div>
      </div>
    </div>
  );
};
