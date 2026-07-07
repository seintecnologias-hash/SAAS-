/**
 * Webhook de WhatsApp (Addendum §A10.3).
 * GET: verificación inicial de Meta. POST: mensajes entrantes → whatsapp_messages.
 */
import { createClient } from '@/lib/supabase/server';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');
  if (mode === 'subscribe' && token === process.env.META_WA_WEBHOOK_VERIFY_TOKEN) {
    return new Response(challenge, { status: 200 });
  }
  return new Response('Forbidden', { status: 403 });
}

interface InboundMessage {
  from: string;
  id: string;
  timestamp: string;
  text?: { body: string };
}

export async function POST(req: Request) {
  const body = await req.json();
  const messages: InboundMessage[] | undefined =
    body.entry?.[0]?.changes?.[0]?.value?.messages;
  if (messages) {
    const supabase = createClient();
    for (const msg of messages) {
      await supabase.from('whatsapp_messages').upsert(
        {
          from_number: msg.from,
          message_id: msg.id,
          body: msg.text?.body ?? '',
          direction: 'inbound',
          sent_at: new Date(Number(msg.timestamp) * 1000).toISOString(),
          status: 'delivered',
        },
        { onConflict: 'message_id' },
      );
    }
  }
  return new Response('OK', { status: 200 });
}
