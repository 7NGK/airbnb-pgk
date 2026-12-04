import { useEffect } from 'react';

/**
 * Anti-Copy & Page Shielding Hook for public/created hosting pages.
 * Blocks right-click context menu, drag-copy of images, unauthorized text copying,
 * and common view-source / save-page shortcuts while keeping form inputs and
 * explicit [data-allow-copy="true"] elements fully functional.
 */
export function usePageShield(enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;

    const isEditableOrAllowed = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable) return true;
      if (target.closest('[data-allow-copy="true"]')) return true;
      return false;
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (!isEditableOrAllowed(e.target)) {
        e.preventDefault();
      }
    };

    const handleCopyOrCut = (e: ClipboardEvent) => {
      if (!isEditableOrAllowed(e.target)) {
        e.preventDefault();
      }
    };

    const handleDragStart = (e: DragEvent) => {
      if (e.target instanceof HTMLImageElement || !isEditableOrAllowed(e.target)) {
        e.preventDefault();
      }
    };

    const handleSelectStart = (e: Event) => {
      if (!isEditableOrAllowed(e.target)) {
        e.preventDefault();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      // Block F12, PrintScreen, Ctrl+U (view source), Ctrl+S (save page), Ctrl+P (print/PDF), Ctrl+Shift+I/J/C (devtools)
      if (
        e.key === 'F12' ||
        e.key === 'PrintScreen' ||
        (ctrlOrMeta && (key === 'u' || key === 's' || key === 'p')) ||
        (ctrlOrMeta && e.shiftKey && (key === 'i' || key === 'j' || key === 'c'))
      ) {
        e.preventDefault();
        return;
      }

      // Block Ctrl+C outside inputs / allowed copy buttons
      if (ctrlOrMeta && key === 'c' && !isEditableOrAllowed(e.target)) {
        e.preventDefault();
      }
    };

    // Hide page contents when attempting OS print/PDF dump
    const printStyle = document.createElement('style');
    printStyle.setAttribute('data-hostsmart-shield', 'print');
    printStyle.textContent = '@media print { body { display: none !important; } }';
    document.head.appendChild(printStyle);

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopyOrCut);
    document.addEventListener('cut', handleCopyOrCut);
    document.addEventListener('dragstart', handleDragStart);
    document.addEventListener('selectstart', handleSelectStart);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopyOrCut);
      document.removeEventListener('cut', handleCopyOrCut);
      document.removeEventListener('dragstart', handleDragStart);
      document.removeEventListener('selectstart', handleSelectStart);
      document.removeEventListener('keydown', handleKeyDown);
      printStyle.remove();
    };
  }, [enabled]);
}
