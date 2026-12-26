import { useEffect, type RefObject } from 'react';

export function useModalFocus(open: boolean, dialog: RefObject<HTMLDialogElement | null>, initial: RefObject<HTMLElement | null>, trigger?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const node = dialog.current;
    if (!open || !node) return;
    const previous = trigger?.current ?? document.activeElement;
    node.showModal();
    initial.current?.focus();
    return () => {
      if (node.open) node.close();
      requestAnimationFrame(() => {
        if (!document.querySelector('dialog[open]') && previous instanceof HTMLElement && previous.isConnected) previous.focus();
      });
    };
  }, [open, dialog, initial, trigger]);
}
