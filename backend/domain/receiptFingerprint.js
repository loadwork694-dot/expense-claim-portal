const crypto = require('crypto');

function amountInPaise(receiptTotal) {
  const amount = Number(receiptTotal);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round(amount * 100);
}

exports.createReceiptFingerprint = (buffer, employeeId, publicId, receiptTotal, secret) => {
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');
  const amount = amountInPaise(receiptTotal);
  if (amount === null) throw new Error('Receipt total must be a positive amount.');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${employeeId}:${publicId}:${hash}:${amount}`)
    .digest('hex');
  return `${hash}.${signature}`;
};

exports.readReceiptHash = (fingerprint, employeeId, publicId, receiptTotal, secret) => {
  if (typeof fingerprint !== 'string') return null;
  const match = fingerprint.match(/^([a-f0-9]{64})\.([a-f0-9]{64})$/);
  if (!match) return null;

  const [, hash, signature] = match;
  const amount = amountInPaise(receiptTotal);
  if (amount === null) return null;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${employeeId}:${publicId}:${hash}:${amount}`)
    .digest();
  const supplied = Buffer.from(signature, 'hex');
  return crypto.timingSafeEqual(expected, supplied) ? hash : null;
};
