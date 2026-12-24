import { getSymbioteToggleProps, shouldToggleOnKey } from '../../../../../shared/symbioteToggleLogic';

const SymbioteToggle = ({
  id,
  checked = false,
  onChange,
  disabled = false,
  label,
  description,
  onLabel = 'ON',
  offLabel = 'OFF',
  showState = true,
  size = 'md',
  ariaLabel,
  className = '',
}) => {
  const { stateText, ...switchProps } = getSymbioteToggleProps({
    id,
    checked,
    disabled,
    onLabel,
    offLabel,
    ariaLabel: ariaLabel || label,
  });

  const handleToggle = () => {
    if (disabled || typeof onChange !== 'function') return;
    onChange(!checked);
  };

  const handleKeyDown = (e) => {
    if (shouldToggleOnKey(e.key)) {
      e.preventDefault();
      handleToggle();
    }
  };

  const sizeClass = size === 'sm' ? 'sym-toggle--sm' : '';

  return (
    <span className={`sym-toggle-wrap ${disabled ? 'is-disabled' : ''} ${className}`.trim()}>
      <button
        {...switchProps}
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
        className={`sym-toggle ${sizeClass}`.trim()}
      >
        <span className="sym-toggle-thumb" aria-hidden="true" />
      </button>

      {showState && (
        <span
          aria-hidden="true"
          className={`sym-toggle-state ${checked ? 'is-on' : 'is-off'}`}
        >
          {stateText}
        </span>
      )}

      {(label || description) && (
        <span
          className="sym-toggle-meta"
          onClick={handleToggle}
        >
          {label && <span className="sym-toggle-label">{label}</span>}
          {description && <span className="sym-toggle-desc">{description}</span>}
        </span>
      )}
    </span>
  );
};

export default SymbioteToggle;
