const nodemailer = require('nodemailer');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function extractDomain(urlOrEmail) {
  const raw = String(urlOrEmail || '').trim().toLowerCase();
  if (!raw) return '';

  if (raw.includes('@') && !raw.includes('://')) {
    return raw.split('@')[1].trim();
  }

  try {
    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const parsed = new URL(withProtocol);
    return parsed.hostname.replace(/^www\./, '').toLowerCase();
  } catch (err) {
    return '';
  }
}

function prefixTestSubject(subject) {
  const clean = String(subject || '').trim();
  if (/^\[SignalPath Test\]/i.test(clean)) return clean;
  return `[SignalPath Test] ${clean}`;
}

/**
 * Validates safety guardrails and sends a test email via SMTP (if configured)
 * or logs a dry-run simulation.
 * @param {{ to?: string, subject: string, body: string, founder?: object, startup?: object, testRecipientEmail?: string }} params
 * @returns {Promise<object>}
 */
async function sendSafeTestEmail({
  to,
  subject,
  body,
  founder = {},
  startup = {},
  testRecipientEmail = '',
} = {}) {
  const targetEmail = String(to || process.env.TEST_EMAIL_TO || '').trim().toLowerCase();
  const configuredTestEmail = String(testRecipientEmail || process.env.TEST_EMAIL_TO || '')
    .trim()
    .toLowerCase();

  if (!targetEmail || !EMAIL_REGEX.test(targetEmail)) {
    throw createHttpError(
      'A valid test recipient email address is required (provide testRecipientEmail or set TEST_EMAIL_TO).',
      400
    );
  }

  if (!subject || !String(subject).trim() || !body || !String(body).trim()) {
    throw createHttpError('Both subject and body are required to send a test email.', 400);
  }

  const recipientDomain = extractDomain(targetEmail);
  if (recipientDomain.endsWith('.invalid') || recipientDomain === 'example.invalid') {
    throw createHttpError(
      `Safety block: "${targetEmail}" is a placeholder .invalid address. Use your own test inbox email instead.`,
      400
    );
  }

  const startupDomain = extractDomain(startup && startup.websiteUrl);
  const founderContactEmails = [founder && founder.contactEmail, founder && founder.email]
    .filter(Boolean)
    .map((e) => String(e).trim().toLowerCase());

  const matchesStartupDomain =
    Boolean(startupDomain) &&
    (recipientDomain === startupDomain || recipientDomain.endsWith(`.${startupDomain}`));

  const matchesFounderEmail = founderContactEmails.includes(targetEmail);
  const explicitlyMatchesConfiguredTest =
    Boolean(configuredTestEmail) && targetEmail === configuredTestEmail;

  if ((matchesStartupDomain || matchesFounderEmail) && !explicitlyMatchesConfiguredTest) {
    throw createHttpError(
      `Safety block: refusing to send directly to founder/startup email or domain (${targetEmail}). Provide your own testRecipientEmail instead.`,
      400
    );
  }

  const smtpHost = String(process.env.SMTP_HOST || '').trim();
  const smtpPort = Number(process.env.SMTP_PORT) || 587;
  const smtpUser = String(process.env.SMTP_USER || '').trim();
  const smtpPass = String(process.env.SMTP_PASS || '').trim();
  const sentAt = new Date().toISOString();

  if (smtpHost && smtpUser && smtpPass) {
    const smtpSubject = prefixTestSubject(subject);
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const info = await transporter.sendMail({
      from: smtpUser,
      to: targetEmail,
      subject: smtpSubject,
      text: String(body).trim(),
    });

    return {
      ok: true,
      mode: 'smtp_test_send',
      deliveredTo: targetEmail,
      subject: smtpSubject,
      messageId: info && info.messageId ? info.messageId : null,
      sentAt,
    };
  }

  return {
    ok: true,
    mode: 'simulated_test_send',
    deliveredTo: targetEmail,
    subject: prefixTestSubject(subject),
    sentAt,
    note: 'SMTP not configured; simulated safe test send logged.',
  };
}

module.exports = {
  sendSafeTestEmail,
  extractDomain,
  prefixTestSubject,
};

