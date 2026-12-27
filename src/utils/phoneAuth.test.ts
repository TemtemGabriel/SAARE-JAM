import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatE164Phone,
  formatResendCountdown,
  normalizePhoneToE164,
  sanitizeOtpInput,
  validateOtpCode,
} from './phoneAuth';

test('normalizes local 9-digit Cameroon mobile number to E.164', () => {
  const res = normalizePhoneToE164('699 12 34 56');
  assert.equal(res.valid, true);
  assert.equal(res.e164, '+237699123456');
});

test('normalizes Cameroon number with 237 prefix and no plus', () => {
  const res = normalizePhoneToE164('237655001122');
  assert.equal(res.valid, true);
  assert.equal(res.e164, '+237655001122');
});

test('normalizes Cameroon number with 00237 prefix and formatting characters', () => {
  const res = normalizePhoneToE164('00237 (677)-11-22-33');
  assert.equal(res.valid, true);
  assert.equal(res.e164, '+237677112233');
});

test('accepts international diaspora E.164 number', () => {
  const res = normalizePhoneToE164('+33 6 12 34 56 78');
  assert.equal(res.valid, true);
  assert.equal(res.e164, '+33612345678');
});

test('rejects empty or invalid Cameroon numbers', () => {
  assert.equal(normalizePhoneToE164('   ').valid, false);
  assert.equal(normalizePhoneToE164('+237 12345').valid, false);
  assert.equal(normalizePhoneToE164('+237 912345678').valid, false);
  assert.equal(normalizePhoneToE164('69912').valid, false);
});

test('accepts Cameroon landline starting with 2', () => {
  const res = normalizePhoneToE164('+237 222 12 34 56');
  assert.equal(res.valid, true);
  assert.equal(res.e164, '+237222123456');
});

test('formats Cameroon E.164 phone number nicely', () => {
  assert.equal(formatE164Phone('+237699123456'), '+237 699 12 34 56');
  assert.equal(formatE164Phone('+33612345678'), '+33612345678');
});

test('sanitizes and validates 6-digit OTP codes', () => {
  assert.equal(sanitizeOtpInput('12a3-45 67'), '123456');
  assert.deepEqual(validateOtpCode('123 456'), { valid: true, code: '123456' });
  assert.equal(validateOtpCode('12345').valid, false);
});

test('formats resend countdown safely', () => {
  assert.equal(formatResendCountdown(45), '45s');
  assert.equal(formatResendCountdown(-3), '0s');
});
