/**
 * Pure cascading helpers for Indian State -> District -> City selectors.
 */
import { INDIA_LOCATIONS } from '../data/indiaLocations.js';

export function getStates(dataset = INDIA_LOCATIONS) {
  return Object.keys(dataset).sort((a, b) => a.localeCompare(b));
}

export function getDistricts(state, dataset = INDIA_LOCATIONS) {
  if (!state || !dataset[state]) return [];
  return Object.keys(dataset[state]).sort((a, b) => a.localeCompare(b));
}

export function getCities(state, district, dataset = INDIA_LOCATIONS) {
  if (!state || !district || !dataset[state] || !dataset[state][district]) return [];
  return [...dataset[state][district]].sort((a, b) => a.localeCompare(b));
}

export function selectStateTransition(nextState) {
  return { state: nextState || '', district: '', city: '' };
}

/**
 * State change transition in manual entry mode: clears dependent district
 * and city so values from the previous state cannot linger silently.
 */
export function selectManualStateTransition(nextState) {
  return { state: nextState || '', district: '', city: '', manual: true };
}

export function selectDistrictTransition(state, nextDistrict) {
  return { state: state || '', district: nextDistrict || '', city: '' };
}

export function isValidLocationCombination({ state, district, city }, dataset = INDIA_LOCATIONS) {
  if (!state || !district || !city) return false;
  const districts = dataset[state];
  if (!districts || typeof districts !== 'object') return false;
  const cities = districts[district];
  if (!Array.isArray(cities)) return false;
  return cities.includes(city);
}

export function validateLocationSelection(
  { state, district, city, manual = false, legacyAddress = false },
  dataset = INDIA_LOCATIONS
) {
  const cleanState = String(state ?? '').trim();
  const cleanDistrict = String(district ?? '').trim();
  const cleanCity = String(city ?? '').trim();

  if (manual || legacyAddress) {
    if (!cleanState) return { valid: false, error: 'Please select or enter a state or union territory' };
    if (!cleanCity) return { valid: false, error: 'Please enter a city or town' };
    return { valid: true, error: '', mode: manual ? 'manual' : 'legacy' };
  }

  if (!cleanState) return { valid: false, error: 'Please select a state or union territory' };
  if (!dataset[cleanState]) return { valid: false, error: 'Selected state is not valid' };
  if (!cleanDistrict) return { valid: false, error: 'Please select a district' };
  if (!dataset[cleanState][cleanDistrict]) {
    return { valid: false, error: 'Selected district does not belong to the chosen state' };
  }
  if (!cleanCity) return { valid: false, error: 'Please select a city' };
  if (!dataset[cleanState][cleanDistrict].includes(cleanCity)) {
    return { valid: false, error: 'Selected city does not belong to the chosen district' };
  }
  return { valid: true, error: '', mode: 'curated' };
}

/**
 * Resolves a city to a district strictly within the supplied state.
 * Distinguishes unique, ambiguous (>1 matching district), and unmatched results.
 * Never picks the first match when a city appears in multiple districts.
 */
export function resolveDistrictForCity(state, city, dataset = INDIA_LOCATIONS) {
  const cleanState = String(state ?? '').trim();
  const cleanCity = String(city ?? '').trim();
  if (!cleanState || !cleanCity || !dataset[cleanState]) {
    return { status: 'unmatched', district: '', matches: [] };
  }

  const target = cleanCity.toLowerCase();
  const matches = [];
  for (const [district, cities] of Object.entries(dataset[cleanState])) {
    if (Array.isArray(cities) && cities.some((c) => c.toLowerCase() === target)) {
      matches.push(district);
    }
  }

  if (matches.length === 1) {
    return { status: 'unique', district: matches[0], matches };
  }
  if (matches.length > 1) {
    return { status: 'ambiguous', district: '', matches };
  }
  return { status: 'unmatched', district: '', matches: [] };
}

/**
 * Reverse lookup so legacy saved addresses that store `{ state, city }`
 * without a `district` field can pre-select the matching district cleanly
 * ONLY when exactly one district matches within the state.
 */
export function findDistrictForCity(state, city, dataset = INDIA_LOCATIONS) {
  const result = resolveDistrictForCity(state, city, dataset);
  return result.status === 'unique' ? result.district : '';
}

/**
 * Loads a saved address into LocationSelectors state without clearing,
 * rewriting, or silently normalizing legacy state/city values.
 */
export function resolveLegacyAddressLocation(addr, dataset = INDIA_LOCATIONS) {
  const state = String(addr?.state ?? '').trim();
  const district = String(addr?.district ?? '').trim();
  const city = String(addr?.city ?? '').trim();

  if (!state && !city) {
    return { state: '', district: '', city: '', manual: false, status: 'unmatched', matches: [], note: '' };
  }

  if (state && !dataset[state]) {
    return {
      state,
      district,
      city,
      manual: true,
      status: 'unmatched',
      matches: [],
      note: 'Saved state is outside the curated list. Kept as manual entry without changing your address.',
    };
  }

  if (district && state && city && isValidLocationCombination({ state, district, city }, dataset)) {
    return { state, district, city, manual: false, status: 'unique', matches: [district], note: '' };
  }

  if (district) {
    return {
      state,
      district,
      city,
      manual: true,
      status: 'unmatched',
      matches: [],
      note: 'Saved location is outside the curated list. Kept as manual entry without changing your address.',
    };
  }

  if (!city) {
    return { state, district: '', city: '', manual: false, status: 'unmatched', matches: [], note: '' };
  }

  const resolved = resolveDistrictForCity(state, city, dataset);
  if (
    resolved.status === 'unique' &&
    isValidLocationCombination({ state, district: resolved.district, city }, dataset)
  ) {
    return {
      state,
      district: resolved.district,
      city,
      manual: false,
      status: 'unique',
      matches: resolved.matches,
      note: '',
    };
  }

  if (resolved.status === 'ambiguous') {
    return {
      state,
      district: '',
      city,
      manual: true,
      status: 'ambiguous',
      matches: resolved.matches,
      note: `Saved city matches multiple districts (${resolved.matches.join(', ')}). Preserved as manual entry so you can proceed without changing it.`,
    };
  }

  return {
    state,
    district: '',
    city,
    manual: true,
    status: 'unmatched',
    matches: [],
    note: 'Saved city is not in the curated list. Preserved as manual entry so you can proceed or edit it.',
  };
}
