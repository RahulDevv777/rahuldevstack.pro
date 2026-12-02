/**
 * OTP mailer for rahuldevstack.pro — runs on your own Gmail via Apps Script.
 *
 * SETUP (5 minutes, free, no card, no domain)
 * ---------------------------------------------------------------------------
 * 1. Open https://script.google.com  →  New project
 * 2. Delete the starter code, paste this whole file.
 * 3. Replace PASTE_A_LONG_SECRET below with a random string, e.g. the output of
 *      openssl rand -hex 32
 * 4. Save (Cmd/Ctrl+S).
 * 5. Deploy  →  New deployment  →  gear icon  →  Web app
 *      Description: OTP mailer
 *      Execute as:  Me
 *      Who has access:  Anyone
 *    →  Deploy  →  Authorize access  →  allow Gmail sending for your account.
 * 6. Copy the Web app URL (it ends with /exec).
 * 7. In Vercel → Settings → Environment Variables add:
 *      OTP_MAIL_WEBHOOK_URL = <that /exec URL>
 *      OTP_MAIL_SECRET      = the same secret you pasted above
 *    then redeploy.
 *
 * The site's API calls this URL; this script sends the mail from your Gmail
 * address using the display name "RahulDevStack.Pro".
 *
 * Free quota: ~100 recipients/day on a personal Gmail account.
 */

var SECRET = 'PASTE_A_LONG_SECRET';

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents || '{}');

    if (!body.secret || body.secret !== SECRET) {
      return reply({ ok: false, error: 'unauthorized' });
    }
    if (!body.to || !body.subject || !body.html) {
      return reply({ ok: false, error: 'missing_fields' });
    }

    MailApp.sendEmail({
      to: body.to,
      subject: body.subject,
      htmlBody: body.html,
      body: body.text || body.subject,
      name: body.fromName || 'RahulDevStack.Pro'
    });

    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

function doGet() {
  return reply({ ok: true, service: 'otp-mailer' });
}

function reply(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
