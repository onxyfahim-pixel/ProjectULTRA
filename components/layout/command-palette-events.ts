export const OPEN_COMMAND_PALETTE_EVENT = 'erp-open-command-palette';

export function openGlobalCommandPalette(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT));
  }
}
