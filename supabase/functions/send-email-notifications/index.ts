// @ts-nocheck — Supabase Edge Function (runs on Deno runtime, not local Node.js)
// Supabase Edge Function: send-email-notifications
// Dispatches queued Arabic RTL emails from public.notification_outbox via Resend API.
// Deploy: supabase functions deploy send-email-notifications
// Secrets:
//   supabase secrets set RESEND_API_KEY=re_xxxxxxxxx
//   supabase secrets set FROM_EMAIL="سوق سقطرى | Socotra Market <noreply@socotra-markting.com>"

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const SITE_URL = 'https://socotra-markting.com';
const LOGO_URL = `${SITE_URL}/socotra-logo.jpg`;

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildBrandedEmailHtml(subject: string, body: string): string {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:24px 12px;background:#F6F7F5;font-family:Tahoma,Arial,sans-serif;color:#252B29;">
  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #DCE4DF;border-radius:18px;overflow:hidden;box-shadow:0 8px 24px rgba(18,61,50,0.08);">
    <!-- Header -->
    <div style="background:linear-gradient(135deg,#123D32,#208568);padding:22px 24px;text-align:center;">
      <img src="${LOGO_URL}" alt="سوق سقطرى" style="width:92px;height:68px;object-fit:contain;border-radius:14px;background:#06120E;border:2px solid #E9A83A;padding:4px;margin-bottom:10px;" />
      <h1 style="margin:0;color:#FFFFFF;font-size:20px;font-weight:800;">سوق سقطرى | Socotra Market</h1>
      <p style="margin:4px 0 0;color:#E9A83A;font-size:12px;font-weight:700;">المنصة الإلكترونية الأولى في جزيرة سقطرى – اليمن</p>
    </div>

    <!-- Body -->
    <div style="padding:26px 24px;line-height:1.9;font-size:14px;text-align:right;">
      <h2 style="margin:0 0 12px;color:#123D32;font-size:17px;">${escapeHtml(subject)}</h2>
      <p style="margin:0 0 22px;color:#252B29;white-space:pre-line;">${escapeHtml(body)}</p>
      <div style="text-align:center;margin:24px 0 8px;">
        <a href="${SITE_URL}" style="display:inline-block;background:#123D32;color:#FFFFFF;text-decoration:none;padding:12px 28px;border-radius:12px;font-weight:800;font-size:14px;border-bottom:3px solid #E9A83A;">
          فتح منصة سوق سقطرى الآن
        </a>
      </div>
    </div>

    <!-- Footer -->
    <div style="background:#F6F7F5;border-top:1px solid #DCE4DF;padding:14px 20px;text-align:center;font-size:11px;color:#616E6A;">
      <p style="margin:0 0 4px;">هذه رسالة رسمية من منصة <strong>سوق سقطرى (Socotra Market)</strong></p>
      <a href="${SITE_URL}" style="color:#208568;text-decoration:none;font-weight:700;">socotra-markting.com</a>
    </div>
  </div>
</body>
</html>`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const resendKey = Deno.env.get('RESEND_API_KEY');
  const fromEmail =
    Deno.env.get('FROM_EMAIL') ||
    'Socotra Market <noreply@socotra-markting.com>';

  if (!resendKey) {
    return new Response(
      JSON.stringify({
        error: 'RESEND_API_KEY is not configured in Supabase Secrets',
      }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      }
    );
  }

  const supabase = createClient(supabaseUrl, serviceKey);

  const { data: queued, error } = await supabase
    .from('notification_outbox')
    .select('*')
    .eq('status', 'queued')
    .order('created_at', { ascending: true })
    .limit(50);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  let sentCount = 0;
  let failedCount = 0;

  for (const row of queued ?? []) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [row.recipient_email],
          subject: row.subject,
          html: buildBrandedEmailHtml(row.subject, row.body),
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        await supabase
          .from('notification_outbox')
          .update({ status: 'failed', error_message: errText.slice(0, 300) })
          .eq('id', row.id);
        failedCount++;
      } else {
        await supabase
          .from('notification_outbox')
          .update({ status: 'sent', sent_at: new Date().toISOString() })
          .eq('id', row.id);
        sentCount++;
      }
    } catch (e) {
      await supabase
        .from('notification_outbox')
        .update({ status: 'failed', error_message: String(e).slice(0, 300) })
        .eq('id', row.id);
      failedCount++;
    }
  }

  return new Response(
    JSON.stringify({
      ok: true,
      queuedFound: (queued ?? []).length,
      sentCount,
      failedCount,
    }),
    {
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    }
  );
});
