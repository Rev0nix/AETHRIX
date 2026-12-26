import { INDIA_COUNTRY_CODE, getPhoneFieldFeedback } from '../../../utils/phoneHelpers';

const IndianPhoneInput = ({
  id,
  name = 'phone',
  label = 'Mobile Number',
  value = '',
  onChange,
  error = '',
  required = false,
  disabled = false,
  existingValue = null,
  allowUnchangedLegacy = false,
  placeholder = '10-digit mobile number',
  hint = '',
}) => {
  const errorId = id ? `${id}-error` : undefined;
  const liveError = getPhoneFieldFeedback(value, { existingValue, allowUnchangedLegacy });
  const activeError = error || liveError;

  const handleChange = (e) => {
    // Always forward raw input so pasting >10 digits is never silently truncated
    // and legacy non-digit values can be edited/backspaced normally.
    onChange?.(e.target.value);
  };

  return (
    <div className="mb-4">
      {label && (
        <label className="sym-label" htmlFor={id}>
          {label}
          {!required && <span className="text-sym-dim font-normal ml-1">(Optional)</span>}
        </label>
      )}
      <div
        className={`flex items-stretch border rounded-[2px] bg-sym-void transition-colors ${
          activeError
            ? 'border-sym-crimson'
            : 'border-white/20 focus-within:border-sym-forest-bright'
        } ${disabled ? 'opacity-50' : ''}`}
      >
        <span
          className="inline-flex items-center px-3 bg-sym-forest/35 border-r border-white/15 font-mono text-xs font-bold tracking-wider text-[#7cc09e] select-none shrink-0"
          aria-hidden="true"
        >
          {INDIA_COUNTRY_CODE}
        </span>
        <input
          id={id}
          name={name}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          required={required}
          disabled={disabled}
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          aria-label={label ? `${label} (+91)` : 'Indian mobile number (+91)'}
          aria-invalid={Boolean(activeError)}
          aria-describedby={activeError && errorId ? errorId : undefined}
          className="w-full min-w-0 bg-transparent px-3.5 py-2.5 font-mono text-sm text-sym-ink placeholder:text-sym-dim focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-sym-crimson focus-visible:-outline-offset-2 disabled:cursor-not-allowed"
        />
      </div>
      {activeError ? (
        <p id={errorId} role="alert" className="font-mono text-[11px] text-[#f07675] mt-1.5 leading-snug">
          {activeError}
        </p>
      ) : (
        hint && <p className="font-mono text-[10px] text-sym-dim mt-1.5">{hint}</p>
      )}
    </div>
  );
};

export default IndianPhoneInput;
