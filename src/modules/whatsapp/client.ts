/**
 * WhatsApp Business — Meta Cloud API directa (Addendum §A10).
 * REGLA D6 (inamovible): NINGÚN mensaje incluye precios — ni equipos ni totales.
 * Todo envío se registra en whatsapp_messages para auditoría.
 */
const WA_VERSION = 'v19.0';

function waBase(): string {
  const id = process.env.META_WA_PHONE_NUMBER_ID;
  if (!id) throw new Error('META_WA_PHONE_NUMBER_ID no configurado');
  return `https://graph.facebook.com/${WA_VERSION}/${id}`;
}

/** Guardia D6: rechaza cuerpos que parezcan contener precios. */
export function assertNoPrices(body: string): void {
  const pricePattern = /\$\s?\d|MXN|\d{1,3}(,\d{3})+(\.\d{2})?\s?(pesos|mxn)/i;
  if (pricePattern.test(body)) {
    throw new Error('Regla D6: el mensaje parece contener precios. Los precios solo van en la cotización formal.');
  }
}

async function sendWhatsAppMessage(payload: object): Promise<{ message_id: string }> {
  const res = await fetch(`${waBase()}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.META_WA_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    // No loguear el payload completo (puede tener teléfono del cliente)
    throw new Error(`WhatsApp API error: HTTP ${res.status}`);
  }
  const data = (await res.json()) as { messages?: { id: string }[] };
  return { message_id: data.messages?.[0]?.id ?? '' };
}

/** Texto libre — solo válido dentro de la ventana de 24h de Meta. */
export async function sendText(to: string, body: string) {
  assertNoPrices(body);
  return sendWhatsAppMessage({
    messaging_product: 'whatsapp',
    to,
    type: 'text',
    text: { body },
  });
}

/** Template aprobado por Meta (ver tabla §A10.4: sein_post_visita, etc.). */
export async function sendTemplate(
  to: string,
  templateName: string,
  languageCode: string,
  components: object[],
) {
  return sendWhatsAppMessage({
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: { name: templateName, language: { code: languageCode }, components },
  });
}
