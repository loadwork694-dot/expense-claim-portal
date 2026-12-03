function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function statusDetails(status) {
  const details = {
    Submitted: 'Your claim has been submitted and is waiting for Manager review.',
    Approved: 'Your claim has been approved.',
    'Manager Approved': 'The Manager has approved your claim. It is now waiting for Accounts review.',
    'Accounts Approved': 'Accounts has approved your claim. It is now waiting for payment.',
    Paid: 'Accounts has recorded your claim as paid.',
    Rejected: 'Your claim was rejected. Please review the reason below.'
  };
  return details[status] || `The status of your claim changed to ${status}.`;
}

async function sendViaBrevo({ to, toName, subject, textContent, htmlContent, attachments }) {
  const { BREVO_API_KEY, MAIL_FROM, MAIL_FROM_NAME } = process.env;

  if (!BREVO_API_KEY) {
    throw new Error('BREVO_API_KEY is not configured in Render Environment.');
  }
  if (!MAIL_FROM) {
    throw new Error('MAIL_FROM is not configured in Render Environment.');
  }
  if (!to) {
    throw new Error('Employee email address is missing on the claim.');
  }

  const payload = {
    sender: {
      name: MAIL_FROM_NAME || 'Expense Claim Portal',
      email: MAIL_FROM
    },
    to: [
      {
        email: to,
        ...(toName ? { name: toName } : {})
      }
    ],
    subject,
    textContent,
    ...(htmlContent ? { htmlContent } : {}),
    ...(attachments?.length ? { attachment: attachments } : {})
  };

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': BREVO_API_KEY,
      'content-type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Brevo API error (${response.status}): ${errorBody}`);
  }

  return response.json();
}

exports.sendStatusChangeEmail = async (claim, action, comment, attachments = []) => {
  const rawEmployeeName = claim?.employee?.name || 'Employee';
  const rawCategoryName = claim?.category?.name || claim?.categoryName || 'Expense';
  const rawStatus = claim?.status || action || 'Updated';

  const employeeName = escapeHtml(rawEmployeeName);
  const categoryName = escapeHtml(rawCategoryName);
  const status = escapeHtml(rawStatus);
  const amount = Number(claim?.amount || 0).toFixed(2);
  const commentText = escapeHtml(comment);

  const textContent = [
    `Hello ${rawEmployeeName},`,
    '',
    `Your expense claim for ${rawCategoryName} (Rs ${amount}) is now ${rawStatus}.`,
    statusDetails(rawStatus),
    comment ? `Comment: ${comment}` : '',
    attachments.length ? 'A reimbursement invoice is attached.' : '',
    '',
    'Expense Claim Portal'
  ].filter(Boolean).join('\n');

  const htmlContent = `
    <div style="margin:0;padding:32px;background:#06120d;font-family:Arial,sans-serif;color:#eff8f3">
      <div style="max-width:600px;margin:0 auto;border:1px solid #204a37;border-radius:16px;background:#0e241a;overflow:hidden">
        <div style="padding:22px 24px;border-bottom:1px solid #204a37">
          <strong style="color:#31d3a0;font-size:13px;letter-spacing:1px">EXPENSE CLAIM PORTAL</strong>
        </div>
        <div style="padding:24px">
          <p style="margin:0 0 16px">Hello ${employeeName},</p>
          <p style="margin:0 0 20px;color:#b8cbc1">${escapeHtml(statusDetails(rawStatus))}</p>
          <div style="border:1px solid #315343;border-radius:12px;padding:16px;background:#10271c">
            <div style="margin-bottom:10px;color:#91a89b;font-size:12px">Claim status</div>
            <div style="margin-bottom:16px;color:#31d3a0;font-size:22px;font-weight:bold">${status}</div>
            <div style="color:#b8cbc1">Category: <strong style="color:#eff8f3">${categoryName}</strong></div>
            <div style="margin-top:6px;color:#b8cbc1">Amount: <strong style="color:#eff8f3">Rs ${amount}</strong></div>
            ${commentText ? `<div style="margin-top:14px;border-top:1px solid #315343;padding-top:14px;color:#b8cbc1">Comment / reason:<br><strong style="color:#eff8f3">${commentText}</strong></div>` : ''}
          </div>
          ${attachments.length ? '<p style="margin:18px 0 0;color:#b8cbc1">Your reimbursement invoice is attached as a PDF.</p>' : ''}
        </div>
      </div>
    </div>
  `;

  await sendViaBrevo({
    to: claim?.employee?.email,
    toName: claim?.employee?.name,
    subject: `Expense claim update: ${rawStatus}`,
    textContent,
    htmlContent,
    attachments
  });
};

exports.sendSignupDecisionEmail = async (user, approved, role) => {
  const outcome = approved ? 'approved' : 'not approved';
  const textContent = [
    `Hello ${user.name},`,
    '',
    `Your signup request for the ${role} role has been ${outcome}.`,
    approved ? 'You can now sign in to the Expense Claim Portal.' : '',
    '',
    'Expense Claim Portal'
  ].filter(Boolean).join('\n');

  await sendViaBrevo({
    to: user.email,
    toName: user?.name,
    subject: `Expense Claim Portal signup ${outcome}`,
    textContent
  });
};

exports.sendPasswordResetEmail = async (user, token) => {
  const frontendUrl = process.env.FRONTEND_URL || process.env.CORS_ORIGIN?.split(',')[0];
  if (!frontendUrl) {
    throw new Error('FRONTEND_URL must be configured to send password reset links.');
  }
  const resetUrl = new URL('/reset-password', frontendUrl);
  resetUrl.searchParams.set('token', token);

  await sendViaBrevo({
    to: user.email,
    toName: user.name,
    subject: 'Reset your Expense Claim Portal password',
    textContent: [
      `Hello ${user.name},`,
      '',
      'Use the link below to set a new password. This link expires in 30 minutes and can only be used once.',
      resetUrl.toString(),
      '',
      'If you did not request this, you can ignore this email.'
    ].join('\n'),
    htmlContent: `
      <div style="font-family:Arial,sans-serif;color:#202b49;max-width:560px;margin:0 auto;padding:32px">
        <h1 style="font-size:22px">Reset your password</h1>
        <p>Hello ${escapeHtml(user.name)},</p>
        <p>This link expires in 30 minutes and can only be used once.</p>
        <p><a href="${escapeHtml(resetUrl.toString())}" style="display:inline-block;padding:12px 18px;border-radius:8px;background:#5652dc;color:#fff;text-decoration:none">Choose a new password</a></p>
        <p>If you did not request this, you can ignore this email.</p>
      </div>
    `
  });
};