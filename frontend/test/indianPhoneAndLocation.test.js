import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INDIA_COUNTRY_CODE,
  INDIAN_PHONE_LENGTH,
  isDigitsOnly,
  resolveSavedAddressPhone,
  getPhoneFieldFeedback,
  validateIndianPhone,
} from '../src/utils/phoneHelpers.js';
import {
  getStates,
  getDistricts,
  getCities,
  selectStateTransition,
  selectManualStateTransition,
  selectDistrictTransition,
  isValidLocationCombination,
  validateLocationSelection,
  resolveDistrictForCity,
  findDistrictForCity,
  resolveLegacyAddressLocation,
} from '../src/utils/locationHelpers.js';
import { INDIA_LOCATIONS } from '../src/data/indiaLocations.js';

test('validateIndianPhone: accepts exactly 10 digits and rejects invalid inputs without truncating', () => {
  assert.equal(INDIA_COUNTRY_CODE, '+91');
  assert.equal(INDIAN_PHONE_LENGTH, 10);

  assert.deepEqual(validateIndianPhone('9876543210', { required: true }), {
    valid: true,
    value: '9876543210',
    error: '',
  });
  assert.equal(validateIndianPhone('', { required: false }).valid, true);
  assert.equal(validateIndianPhone('', { required: true }).valid, false);

  // Fewer than 10 digits rejected
  const shortRes = validateIndianPhone('98765', { required: true });
  assert.equal(shortRes.valid, false);
  assert.match(shortRes.error, /10 digits/);

  // Pasted >10-digit values rejected without silent truncation
  const pasted11 = validateIndianPhone('98765432101', { required: true });
  assert.equal(pasted11.valid, false);
  assert.match(pasted11.error, /entered 11/);

  const pasted15 = validateIndianPhone('987654321012345', { required: true });
  assert.equal(pasted15.valid, false);
  assert.match(pasted15.error, /entered 15/);

  // Live feedback flags pasted >10 digits immediately without mutating input
  assert.match(getPhoneFieldFeedback('98765432101'), /entered 11/);
  assert.equal(getPhoneFieldFeedback('9876543210'), '');
  assert.equal(getPhoneFieldFeedback(''), '');

  // Letters, spaces, and special characters rejected
  for (const bad of ['98765abc10', '98765 4321', '+919876543210', '987-654-3210', '98765.4321']) {
    assert.equal(isDigitsOnly(bad), false, `expected isDigitsOnly false for ${bad}`);
    assert.equal(validateIndianPhone(bad, { required: true }).valid, false, `expected invalid for ${bad}`);
    assert.ok(getPhoneFieldFeedback(bad).length > 0, `expected live feedback for ${bad}`);
  }
});

test('validateIndianPhone & getPhoneFieldFeedback: legacy phone preserves when unchanged and rejects invalid edited values', () => {
  const legacy = '+91 9876543210';

  // Unchanged legacy phone stays silent in UI feedback and valid on save
  assert.equal(getPhoneFieldFeedback(legacy, { existingValue: legacy, allowUnchangedLegacy: true }), '');
  assert.deepEqual(
    validateIndianPhone(legacy, {
      required: false,
      existingValue: legacy,
      allowUnchangedLegacy: true,
    }),
    { valid: true, value: legacy, error: '' }
  );

  // Backspacing one digit produces intermediate value that is NOT silently snapped back,
  // emits clear live feedback, and fails submission validation
  const backspaced = legacy.slice(0, -1); // '+91 987654321'
  assert.match(
    getPhoneFieldFeedback(backspaced, { existingValue: legacy, allowUnchangedLegacy: true }),
    /digits only/i
  );
  assert.equal(
    validateIndianPhone(backspaced, {
      required: false,
      existingValue: legacy,
      allowUnchangedLegacy: true,
    }).valid,
    false
  );

  // Replacing legacy phone with a valid 10-digit number succeeds
  assert.deepEqual(
    validateIndianPhone('9876543211', {
      required: false,
      existingValue: legacy,
      allowUnchangedLegacy: true,
    }),
    { valid: true, value: '9876543211', error: '' }
  );

  // Optional registration phone remains optional
  assert.deepEqual(validateIndianPhone('', { required: false }), { valid: true, value: '', error: '' });
});

test('resolveSavedAddressPhone: isolates phone to selected saved address without leaking previous value', () => {
  assert.equal(resolveSavedAddressPhone({ phone: '9876543210' }), '9876543210');
  assert.equal(resolveSavedAddressPhone({ phone: '' }), '');
  assert.equal(resolveSavedAddressPhone({ phone: null }), '');
  assert.equal(resolveSavedAddressPhone({}), '');
  assert.equal(resolveSavedAddressPhone(null), '');
});

test('selectManualStateTransition: clears dependent district and city while preserving manual mode', () => {
  assert.deepEqual(selectManualStateTransition('Maharashtra'), {
    state: 'Maharashtra',
    district: '',
    city: '',
    manual: true,
  });
  assert.deepEqual(selectManualStateTransition(''), {
    state: '',
    district: '',
    city: '',
    manual: true,
  });
});

test('INDIA_LOCATIONS dataset: covers all 28 states and 8 union territories with non-empty districts and cities', () => {
  const states = getStates(INDIA_LOCATIONS);
  assert.equal(states.length, 36);

  for (const state of states) {
    const districts = getDistricts(state, INDIA_LOCATIONS);
    assert.ok(districts.length > 0, `expected districts for ${state}`);
    for (const district of districts) {
      const cities = getCities(state, district, INDIA_LOCATIONS);
      assert.ok(cities.length > 0, `expected cities for ${state} / ${district}`);
    }
  }
});

test('locationHelpers: cascading transitions reset dependent fields and validate combinations strictly', () => {
  assert.deepEqual(getDistricts(''), []);
  assert.ok(getDistricts('Karnataka').includes('Bengaluru Urban'));

  assert.deepEqual(getCities('Karnataka', ''), []);
  assert.ok(getCities('Karnataka', 'Bengaluru Urban').includes('Bengaluru'));

  assert.deepEqual(selectStateTransition('Maharashtra'), {
    state: 'Maharashtra',
    district: '',
    city: '',
  });
  assert.deepEqual(selectDistrictTransition('Maharashtra', 'Pune'), {
    state: 'Maharashtra',
    district: 'Pune',
    city: '',
  });

  assert.equal(
    isValidLocationCombination({ state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru' }),
    true
  );
  assert.equal(isValidLocationCombination({ state: 'Karnataka', district: 'Pune', city: 'Pune' }), false);
  assert.equal(isValidLocationCombination({ state: 'Karnataka', district: 'Mysuru', city: 'Bengaluru' }), false);
  assert.equal(isValidLocationCombination({ state: 'FakeState', district: 'X', city: 'Y' }), false);

  assert.equal(validateLocationSelection({ state: '', district: '', city: '' }).valid, false);
  assert.equal(validateLocationSelection({ state: 'Karnataka', district: '', city: '' }).valid, false);
  assert.equal(validateLocationSelection({ state: 'Karnataka', district: 'Bengaluru Urban', city: '' }).valid, false);
  assert.equal(validateLocationSelection({ state: 'Karnataka', district: 'Mysuru', city: 'Bengaluru' }).valid, false);
  assert.equal(
    validateLocationSelection({ state: 'Karnataka', district: 'Bengaluru Urban', city: 'Bengaluru' }).valid,
    true
  );
});

test('resolveDistrictForCity & findDistrictForCity: distinguish unique, ambiguous, and unmatched state-scoped matches', () => {
  // Unique matches
  assert.deepEqual(resolveDistrictForCity('Delhi', 'Karol Bagh'), {
    status: 'unique',
    district: 'Central Delhi',
    matches: ['Central Delhi'],
  });
  assert.equal(findDistrictForCity('Delhi', 'Karol Bagh'), 'Central Delhi');

  // State-scoped duplicate city names (Udaipur exists in Rajasthan and Tripura)
  assert.deepEqual(resolveDistrictForCity('Rajasthan', 'Udaipur'), {
    status: 'unique',
    district: 'Udaipur',
    matches: ['Udaipur'],
  });
  assert.deepEqual(resolveDistrictForCity('Tripura', 'Udaipur'), {
    status: 'unique',
    district: 'Gomati',
    matches: ['Gomati'],
  });

  // Ambiguous within-state city (New Delhi appears in Central Delhi and New Delhi)
  assert.deepEqual(resolveDistrictForCity('Delhi', 'New Delhi'), {
    status: 'ambiguous',
    district: '',
    matches: ['Central Delhi', 'New Delhi'],
  });
  assert.equal(findDistrictForCity('Delhi', 'New Delhi'), '');

  // Unmatched / unknown city
  assert.deepEqual(resolveDistrictForCity('Karnataka', 'UnknownCity'), {
    status: 'unmatched',
    district: '',
    matches: [],
  });
  assert.equal(findDistrictForCity('Karnataka', 'UnknownCity'), '');
});

test('resolveLegacyAddressLocation & manual validation: preserve unlisted/ambiguous/legacy addresses for Checkout', () => {
  // Curated unique address uses curated selector mode
  const curated = resolveLegacyAddressLocation({ state: 'Karnataka', city: 'Bengaluru' });
  assert.equal(curated.manual, false);
  assert.equal(curated.status, 'unique');
  assert.equal(curated.district, 'Bengaluru Urban');
  assert.equal(curated.city, 'Bengaluru');
  assert.equal(validateLocationSelection(curated).valid, true);

  // Legacy unlisted spelling/city examples never get overwritten and remain checkout-valid
  for (const addr of [
    { state: 'Karnataka', city: 'Bangalore' },
    { state: 'Maharashtra', city: 'Aurangabad' },
    { state: 'Uttar Pradesh', city: 'Barabanki' },
    { state: 'Orissa', city: 'Cuttack' },
  ]) {
    const resolved = resolveLegacyAddressLocation(addr);
    assert.equal(resolved.manual, true, `expected manual fallback for ${addr.state} / ${addr.city}`);
    assert.equal(resolved.state, addr.state);
    assert.equal(resolved.city, addr.city);
    assert.equal(resolved.district, '');
    assert.equal(validateLocationSelection(resolved).valid, true);
  }

  // Ambiguous city (Delhi / New Delhi) never auto-selects a wrong district and remains valid via manual mode
  const ambiguous = resolveLegacyAddressLocation({ state: 'Delhi', city: 'New Delhi' });
  assert.equal(ambiguous.manual, true);
  assert.equal(ambiguous.status, 'ambiguous');
  assert.equal(ambiguous.district, '');
  assert.equal(ambiguous.city, 'New Delhi');
  assert.deepEqual(ambiguous.matches, ['Central Delhi', 'New Delhi']);
  assert.match(ambiguous.note, /Central Delhi, New Delhi/);
  assert.equal(validateLocationSelection(ambiguous).valid, true);

  // Manual entry still rejects blank/whitespace-only state or city
  assert.equal(validateLocationSelection({ state: '', district: '', city: 'Barabanki', manual: true }).valid, false);
  assert.equal(validateLocationSelection({ state: 'Uttar Pradesh', district: '', city: '   ', manual: true }).valid, false);
  assert.equal(
    validateLocationSelection({ state: 'Uttar Pradesh', district: '', city: 'Barabanki', manual: true }).valid,
    true
  );
  // Also accepts legacyAddress flag without requiring district
  assert.equal(
    validateLocationSelection({ state: 'Karnataka', district: '', city: 'Bangalore', legacyAddress: true }).valid,
    true
  );
});
