const test = require('node:test');
const assert = require('node:assert/strict');
const { findReceiptTotal } = require('./receiptOcrService');

test('reads a labeled receipt total across a line break', () => {
  assert.equal(findReceiptTotal('SHOP RECEIPT\nTOTAL\nRs 1,245.50'), 1245.5);
  assert.equal(findReceiptTotal('TOTAL Rs 100.00\nGRAND TOTAL Rs 125.00'), 125);
});

test('rejects unreadable or ambiguous totals', () => {
  assert.throws(() => findReceiptTotal('SHOP RECEIPT\nTHANK YOU'), /Could not read a total/);
  assert.throws(
    () => findReceiptTotal('GRAND TOTAL Rs 100.00\nGRAND TOTAL Rs 125.00'),
    /more than one possible total/
  );
});
