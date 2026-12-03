import type { VercelRequest, VercelResponse } from '@vercel/node';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes

function getQueryString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

async function sendWhatsAppText(to: string, body: string): Promise<void> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = process.env.WHATSAPP_TOKEN;

  if (!phoneNumberId || !token) {
    console.error('[Carz WhatsApp] Missing WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_TOKEN');
    return;
  }

  const url = `https://graph.facebook.com/v26.0/${phoneNumberId}/messages`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error('[Carz WhatsApp] Graph API error:', response.status, errText);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // GET: Meta Webhook Verification (zero Firebase imports so verification never fails on cold start)
  if (req.method === 'GET') {
    const mode = getQueryString(req.query['hub.mode']);
    const token = getQueryString(req.query['hub.verify_token']);
    const challenge = getQueryString(req.query['hub.challenge']);

    if (mode === 'subscribe' && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
      return res.status(200).send(String(challenge));
    }

    return res.status(403).send('Forbidden');
  }

  // POST: Incoming Customer WhatsApp Message
  if (req.method === 'POST') {
    try {
      const message = req.body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
      if (!message?.from) {
        return res.status(200).json({ ok: true });
      }

      // Lazy-load firebase-admin only for POST requests
      const { getAdminDb, sanitizeEgyptianPhone } = await import('./_firebaseAdmin.js');

      const senderWaId = String(message.from);
      const localPhone = sanitizeEgyptianPhone(senderWaId);

      if (!localPhone) {
        return res.status(200).json({ ok: true });
      }

      const db = getAdminDb();
      const userSnap = await db.collection('users').doc(localPhone).get();

      if (!userSnap.exists) {
        await sendWhatsAppText(
          senderWaId,
          'الرقم ده مش مسجل في Carz. اعمل حساب جديد من التطبيق.'
        );
        return res.status(200).json({ ok: true });
      }

      const code = Math.floor(100000 + Math.random() * 900000).toString();

      await db.collection('password_otps').doc(localPhone).set({
        code,
        expires_at: Date.now() + OTP_TTL_MS,
        attempts: 0,
      });

      await sendWhatsAppText(
        senderWaId,
        `كود استرجاع كلمة السر في Carz هو: *${code}*\nالكود صالح لمدة 10 دقائق.`
      );

      return res.status(200).json({ ok: true });
    } catch (error) {
      console.error('[Carz WhatsApp] Webhook handler error:', error);
      return res.status(200).json({ ok: true });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
