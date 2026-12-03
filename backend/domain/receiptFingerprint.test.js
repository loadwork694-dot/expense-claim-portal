const test = require('node:test');
const assert = require('node:assert/strict');
const { createReceiptFingerprint, readReceiptHash } = require('./receiptFingerprint');

test('fingerprints bind receipt contents to the employee and verify their signature', () => {
  const secret = 'test-secret';
  const fingerprint = createReceiptFingerprint(Buffer.from('receipt'), 'employee-1', 'receipt-1', 42.5, secret);
  const hash = fingerprint.split('.')[0];

  assert.equal(readReceiptHash(fingerprint, 'employee-1', 'receipt-1', 42.5, secret), hash);
  assert.equal(readReceiptHash(fingerprint, 'employee-1', 'receipt-1', 42.51, secret), null);
  assert.equal(readReceiptHash(fingerprint, 'employee-2', 'receipt-1', 42.5, secret), null);
  assert.equal(readReceiptHash(fingerprint, 'employee-1', 'receipt-2', 42.5, secret), null);
  assert.equal(readReceiptHash(`${'0'.repeat(64)}.${'0'.repeat(64)}`, 'employee-1', 'receipt-1', 42.5, secret), null);
});
