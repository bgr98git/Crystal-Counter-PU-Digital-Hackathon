import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateLoginForm,
  validateRegistrationForm,
} from '../src/utils/authValidation.js';

test('validateLoginForm rejects empty fields and short passwords', () => {
  const errors = validateLoginForm({ identifier: '', password: '123' });
  assert.equal(errors.identifier, 'Please enter your email or username.');
  assert.equal(errors.password, 'Password must be at least 6 characters.');
});

test('validateLoginForm accepts valid email or username and password', () => {
  const emailErrors = validateLoginForm({
    identifier: 'sethji@shop.com',
    password: 'password123',
  });
  const usernameErrors = validateLoginForm({
    identifier: 'ramesh_kirana',
    password: 'password123',
  });
  assert.deepEqual(emailErrors, {});
  assert.deepEqual(usernameErrors, {});
});

test('validateRegistrationForm validates all required fields and password match', () => {
  const errors = validateRegistrationForm({
    fullName: 'A',
    username: 'bad user!',
    email: 'not-an-email',
    password: '123',
    confirmPassword: '456',
  });
  assert.ok(errors.fullName);
  assert.ok(errors.username);
  assert.ok(errors.email);
  assert.ok(errors.password);
  assert.equal(errors.confirmPassword, 'Passwords do not match.');
});

test('validateRegistrationForm passes with valid registration payload', () => {
  const errors = validateRegistrationForm({
    fullName: 'Rameshbhai Patel',
    username: 'ramesh_kirana',
    email: 'ramesh@shop.com',
    password: 'secret123',
    confirmPassword: 'secret123',
  });
  assert.deepEqual(errors, {});
});
