import { useMemo } from 'react';
import {
  getStates,
  getDistricts,
  getCities,
  selectStateTransition,
  selectManualStateTransition,
  selectDistrictTransition,
} from '../../../utils/locationHelpers';

const fieldClassName =
  'sym-input bg-sym-void disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-sym-crimson focus-visible:outline-offset-1';

const selectClassName = `${fieldClassName} appearance-none cursor-pointer`;

const LocationSelectors = ({
  idPrefix = 'loc',
  state = '',
  district = '',
  city = '',
  manual = false,
  manualNote = '',
  onChange,
  error = '',
  required = true,
  disabled = false,
  loading = false,
}) => {
  const states = useMemo(() => getStates(), []);
  const districts = useMemo(() => getDistricts(state), [state]);
  const cities = useMemo(() => getCities(state, district), [state, district]);

  const isLegacyState = Boolean(state) && !states.includes(state);
  const districtDisabled = disabled || loading || !state || districts.length === 0;
  const cityDisabled = disabled || loading || !state || !district || cities.length === 0;

  const handleStateChange = (e) => {
    if (manual) {
      onChange?.(selectManualStateTransition(e.target.value));
      return;
    }
    onChange?.({ ...selectStateTransition(e.target.value), manual: false });
  };

  const handleDistrictChange = (e) => {
    if (manual) {
      onChange?.({ state, district: e.target.value, city, manual: true });
      return;
    }
    onChange?.({ ...selectDistrictTransition(state, e.target.value), manual: false });
  };

  const handleCityChange = (e) => {
    onChange?.({ state, district, city: e.target.value, manual });
  };

  const handleEnableManual = () => {
    onChange?.({ state, district, city, manual: true });
  };

  const handleUseCurated = () => {
    const nextState = isLegacyState ? '' : state;
    onChange?.({ ...selectStateTransition(nextState), manual: false });
  };

  const errorId = `${idPrefix}-location-error`;
  const noteId = `${idPrefix}-manual-note`;

  return (
    <div className="mb-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="sym-label" htmlFor={`${idPrefix}-state`}>
            State / UT
          </label>
          <select
            id={`${idPrefix}-state`}
            name="state"
            required={required}
            disabled={disabled || loading}
            value={state}
            onChange={handleStateChange}
            aria-invalid={Boolean(error && !state.trim())}
            aria-describedby={error ? errorId : manual ? noteId : undefined}
            className={selectClassName}
          >
            <option value="">{loading ? 'Loading states...' : 'Select state'}</option>
            {isLegacyState && (
              <option value={state} className="bg-sym-charcoal text-sym-ink">
                {state} (Saved)
              </option>
            )}
            {states.map((s) => (
              <option key={s} value={s} className="bg-sym-charcoal text-sym-ink">
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="sym-label" htmlFor={`${idPrefix}-district`}>
            District{manual && <span className="text-sym-dim font-normal ml-1">(Optional)</span>}
          </label>
          {manual ? (
            <input
              id={`${idPrefix}-district`}
              name="district"
              type="text"
              disabled={disabled || loading}
              value={district}
              onChange={handleDistrictChange}
              placeholder="Enter district (UI only)"
              aria-describedby={error ? errorId : noteId}
              className={fieldClassName}
            />
          ) : (
            <select
              id={`${idPrefix}-district`}
              name="district"
              required={required}
              disabled={districtDisabled}
              value={district}
              onChange={handleDistrictChange}
              aria-invalid={Boolean(error && state && !district)}
              aria-describedby={error ? errorId : undefined}
              className={selectClassName}
            >
              <option value="">
                {!state ? 'Select district' : districts.length === 0 ? 'No districts available' : 'Select district'}
              </option>
              {districts.map((d) => (
                <option key={d} value={d} className="bg-sym-charcoal text-sym-ink">
                  {d}
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label className="sym-label" htmlFor={`${idPrefix}-city`}>
            {manual ? 'City / Town' : 'City'}
          </label>
          {manual ? (
            <input
              id={`${idPrefix}-city`}
              name="city"
              type="text"
              required={required}
              disabled={disabled || loading}
              value={city}
              onChange={handleCityChange}
              placeholder="Enter city or town"
              aria-invalid={Boolean(error && !city.trim())}
              aria-describedby={error ? errorId : noteId}
              className={fieldClassName}
            />
          ) : (
            <select
              id={`${idPrefix}-city`}
              name="city"
              required={required}
              disabled={cityDisabled}
              value={city}
              onChange={handleCityChange}
              aria-invalid={Boolean(error && district && !city)}
              aria-describedby={error ? errorId : undefined}
              className={selectClassName}
            >
              <option value="">
                {!district ? 'Select city' : cities.length === 0 ? 'No cities available' : 'Select city'}
              </option>
              {cities.map((c) => (
                <option key={c} value={c} className="bg-sym-charcoal text-sym-ink">
                  {c}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
        {manual ? (
          <span
            id={noteId}
            className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7cc09e]"
          >
            Manual location entry{manualNote ? ` — ${manualNote}` : ' active'}
          </span>
        ) : (
          <span className="font-mono text-[10px] text-sym-dim">
            Select from list or enter an unlisted city manually.
          </span>
        )}
        <button
          type="button"
          disabled={disabled || loading}
          onClick={manual ? handleUseCurated : handleEnableManual}
          className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7cc09e] hover:text-sym-ink underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sym-crimson focus-visible:outline-offset-2 disabled:opacity-45 disabled:cursor-not-allowed"
        >
          {manual ? 'Use curated list' : "My city isn't listed"}
        </button>
      </div>

      {error && (
        <p id={errorId} role="alert" className="font-mono text-[11px] text-[#f07675] mt-1.5 leading-snug">
          {error}
        </p>
      )}
    </div>
  );
};

export default LocationSelectors;
