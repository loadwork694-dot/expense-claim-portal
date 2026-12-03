const crypto = require('crypto');

exports.createReceiptFingerprint = (buffer, employeeId, publicId, secret) => {
  const hash = crypto.createHash('sha256').update(buffer).digest('hex');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${employeeId}:${publicId}:${hash}`)
    .digest('hex');
  return `${hash}.${signature}`;
};

exports.readReceiptHash = (fingerprint, employeeId, publicId, secret) => {
  if (typeof fingerprint !== 'string') return null;
  const match = fingerprint.match(/^([a-f0-9]{64})\.([a-f0-9]{64})$/);
  if (!match) return null;

  const [, hash, signature] = match;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${employeeId}:${publicId}:${hash}`)
    .digest();
  const supplied = Buffer.from(signature, 'hex');
  return crypto.timingSafeEqual(expected, supplied) ? hash : null;
};
