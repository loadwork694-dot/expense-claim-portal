const PDFDocument = require('pdfkit');

function formatClaimDate(value) {
  return new Date(value).toLocaleDateString(undefined, { timeZone: 'UTC' });
}

exports.createInvoiceAttachment = (claim) => new Promise((resolve, reject) => {
  const document = new PDFDocument({ size: 'A4', margin: 54 });
  const chunks = [];
  document.on('data', (chunk) => chunks.push(chunk));
  document.on('error', reject);
  document.on('end', () => {
    resolve({
      name: `expense-invoice-${claim._id}.pdf`,
      content: Buffer.concat(chunks).toString('base64')
    });
  });

  const brand = claim.companyName || process.env.INVOICE_COMPANY_NAME || 'Expense Claim Portal';
  const categoryName = claim.category?.name || claim.categoryName || 'Expense';
  const employeeName = claim.employee?.name || 'Employee';
  const status = claim.status === 'Paid' ? 'PAID' : 'PENDING REIMBURSEMENT';

  document.fillColor('#27346b').fontSize(21).font('Helvetica-Bold').text(brand);
  document.moveDown(0.35);
  document.fillColor('#56617a').fontSize(11).font('Helvetica').text('EXPENSE REIMBURSEMENT INVOICE');
  document.moveDown(1.5);

  document.fillColor('#202b49').fontSize(12).font('Helvetica-Bold').text(`Invoice: EXP-${claim._id}`);
  document.font('Helvetica').text(`Issued: ${new Date().toLocaleDateString()}`);
  document.text(`Status: ${status}`);
  document.moveDown();

  document.font('Helvetica-Bold').text('Employee');
  document.font('Helvetica').text(employeeName);
  if (claim.employee?.email) document.text(claim.employee.email);
  if (claim.department) document.text(`Department: ${claim.department}`);
  document.moveDown(1.5);

  const tableTop = document.y;
  document.fillColor('#eef0ff').rect(54, tableTop, 487, 30).fill();
  document.fillColor('#27346b').font('Helvetica-Bold').fontSize(10);
  document.text('DESCRIPTION', 66, tableTop + 10);
  document.text('EXPENSE DATE', 315, tableTop + 10);
  document.text('AMOUNT (Rs)', 438, tableTop + 10, { width: 90, align: 'right' });

  document.fillColor('#26324d').font('Helvetica').fontSize(11);
  document.text(categoryName, 66, tableTop + 45, { width: 220 });
  document.text(formatClaimDate(claim.date), 315, tableTop + 45);
  document.text(Number(claim.amount).toFixed(2), 438, tableTop + 45, { width: 90, align: 'right' });
  document.moveTo(54, tableTop + 73).lineTo(541, tableTop + 73).strokeColor('#dce1ed').stroke();
  document.moveDown(4);
  document.font('Helvetica-Bold').fontSize(14).text(`Total reimbursement: Rs ${Number(claim.amount).toFixed(2)}`, {
    align: 'right'
  });

  if (claim.note) {
    document.moveDown(2);
    document.font('Helvetica-Bold').fontSize(10).text('Note');
    document.font('Helvetica').fontSize(10).text(claim.note);
  }

  document.moveDown(4);
  document.fillColor('#68728c').font('Helvetica').fontSize(9)
    .text('This document records an expense reimbursement claim. Keep it with your receipt for your records.');
  document.end();
});
