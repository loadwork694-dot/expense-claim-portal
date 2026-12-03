const crypto = require('crypto');

function getEncryptionKey() {
  const value = process.env.BANK_DETAILS_ENCRYPTION_KEY;
  if (!value || !/^[a-f0-9]{64}$/i.test(value)) {
    throw new Error('Configure BANK_DETAILS_ENCRYPTION_KEY as a 64-character hexadecimal key.');
  }
  return Buffer.from(value, 'hex');
}

exports.encryptBankDetails = (details) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(details), 'utf8'),
    cipher.final()
  ]);
  return [iv, cipher.getAuthTag(), encrypted].map((value) => value.toString('base64')).join('.');
};

exports.decryptBankDetails = (value) => {
  const [encodedIv, encodedTag, encodedData] = String(value || '').split('.');
  if (!encodedIv || !encodedTag || !encodedData) {
    throw new Error('Stored bank details are invalid.');
  }
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(encodedIv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(encodedTag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encodedData, 'base64')),
    decipher.final()
  ]);
  return JSON.parse(decrypted.toString('utf8'));
};
