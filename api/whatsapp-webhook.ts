import type { VercelRequest, VercelResponse } from '@vercel/node';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const ARABIC_INDIC_DIGITS = /[٠-٩]/g;
const EASTERN_ARABIC_DIGITS = /[۰-۹]/g;

function cleanEnvValue(val: string | undefined): string {
  if (!val) return '';
  return val.trim().replace(/^["']|["']$/g, '');
}

function getQueryString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

function normalizeEgyptianPhone(raw: string): string {
  const westernized = raw
    .replace(ARABIC_INDIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(EASTERN_ARABIC_DIGITS, (d) => String(d.charCodeAt(0) - 0x06f0));

  let digits = westernized.replace(/\D/g, '');

  if (digits.startsWith('0020') && digits.length >= 13) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith('20') && digits.length >= 11) {
    digits = `0${digits.slice(2)}`;
  }

  return digits;
}

async function getFirestoreDb() {
  const { cert, getApps, initializeApp } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');

  const existing = getApps();
  const app =
    existing.length > 0
      ? existing[0]
      : initializeApp({
          credential: cert({
            projectId: cleanEnvValue(process.env.FIREBASE_PROJECT_ID),
            clientEmail: cleanEnvValue(process.env.FIREBASE_CLIENT_EMAIL),
            privateKey: cleanEnvValue(process.env.FIREBASE_PRIVATE_KEY).replace(/\\n/g, '\n'),
          }),
        });

  return getFirestore(app);
}

async function sendWhatsAppText(to: string, body: string): Promise<void> {
  const phoneNumberId = cleanEnvValue(process.env.WHATSAPP_PHONE_NUMBER_ID);
  const token = cleanEnvValue(process.env.WHATSAPP_TOKEN);
  const apiVersion = cleanEnvValue(process.env.WHATSAPP_API_VERSION) || 'v26.0';

  if (!phoneNumberId || !token) {
    console.error('[Carz WhatsApp] Missing WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_TOKEN');
    return;
  }

  const url = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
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

  const respText = await response.text().catch(() => '');
  if (!response.ok) {
    console.error('[Carz WhatsApp] Graph API error:', response.status, respText);
  } else {
    console.log('[Carz WhatsApp] Reply sent OK:', response.status);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // GET: Meta Webhook Verification (zero Firebase imports)
  if (req.method === 'GET') {
    const mode = getQueryString(req.query['hub.mode']);
    const token = getQueryString(req.query['hub.verify_token']);
    const challenge = getQueryString(req.query['hub.challenge']);

    if (mode === 'subscribe' && token && token === cleanEnvValue(process.env.WHATSAPP_VERIFY_TOKEN)) {
      return res.status(200).send(String(challenge));
    }

    return res.status(403).send('Forbidden');
  }

  // POST: Incoming Customer WhatsApp Message
  if (req.method === 'POST') {
    try {
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const value = payload?.entry?.[0]?.changes?.[0]?.value;
      const message = value?.messages?.[0];

      if (!message?.from) {
        // Status callbacks (sent/delivered/read) have no `messages` array
        return res.status(200).json({ ok: true });
      }

      const senderWaId = String(message.from);
      const localPhone = normalizeEgyptianPhone(senderWaId);
      console.log('[Carz WhatsApp] Incoming message from:', senderWaId, '-> local:', localPhone);

      if (!localPhone) {
        return res.status(200).json({ ok: true });
      }

      const db = await getFirestoreDb();
      const userSnap = await db.collection('users').doc(localPhone).get();
      console.log('[Carz WhatsApp] Firestore users lookup:', localPhone, 'exists=', userSnap.exists);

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
