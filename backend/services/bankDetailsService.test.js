const test = require('node:test');
const assert = require('node:assert/strict');
const { encryptBankDetails, decryptBankDetails } = require('./bankDetailsService');

test('encrypts bank details and decrypts them with the configured key', () => {
  const previousKey = process.env.BANK_DETAILS_ENCRYPTION_KEY;
  process.env.BANK_DETAILS_ENCRYPTION_KEY = 'ab'.repeat(32);
  const details = {
    bankName: 'Example Bank',
    accountTitle: 'Test Employee',
    accountNumber: '123456789',
    iban: 'PK00EXAMPLE123'
  };

  try {
    const encrypted = encryptBankDetails(details);
    assert.notEqual(encrypted, JSON.stringify(details));
    assert.deepEqual(decryptBankDetails(encrypted), details);
  } finally {
    if (previousKey === undefined) delete process.env.BANK_DETAILS_ENCRYPTION_KEY;
    else process.env.BANK_DETAILS_ENCRYPTION_KEY = previousKey;
  }
});
