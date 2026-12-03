const test = require('node:test');
const assert = require('node:assert/strict');
const { createInvoiceAttachment } = require('./invoiceService');

test('creates a valid PDF invoice attachment', async () => {
  const attachment = await createInvoiceAttachment({
    _id: 'claim-123',
    status: 'Paid',
    amount: 125.5,
    date: new Date('2026-03-15T00:00:00.000Z'),
    category: { name: 'Travel' },
    employee: { name: 'Test Employee', email: 'employee@example.com' }
  });
  const pdf = Buffer.from(attachment.content, 'base64');

  assert.equal(attachment.name, 'expense-invoice-claim-123.pdf');
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
});
