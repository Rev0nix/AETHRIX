/**
 * Shared pure accessibility & state helper for the SymbioteToggle control.
 * Keeps keyboard, ARIA, and ON/OFF state semantics identical across
 * storefront and admin without introducing duplicate React instances.
 */

export function getSymbioteToggleProps({
  checked,
  disabled = false,
  onLabel = 'ON',
  offLabel = 'OFF',
  ariaLabel,
  id,
} = {}) {
  const isOn = Boolean(checked);
  return {
    id,
    type: 'button',
    role: 'switch',
    'aria-checked': isOn,
    'aria-label': ariaLabel || undefined,
    disabled: Boolean(disabled),
    'data-state': isOn ? 'on' : 'off',
    stateText: isOn ? onLabel : offLabel,
  };
}

export function shouldToggleOnKey(key) {
  return key === ' ' || key === 'Enter';
}
