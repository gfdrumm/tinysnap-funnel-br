import { createHash } from 'node:crypto';

type MetaEventName = 'Lead' | 'InitiateCheckout';

type MetaRequestBody = {
  eventName?: MetaEventName;
  eventId?: string;
  sourceUrl?: string;
  email?: string;
  fbp?: string;
  fbc?: string;
  customData?: Record<string, unknown>;
};

const allowedEvents = new Set<MetaEventName>(['Lead', 'InitiateCheckout']);

function readBody(req: any) {
  if (req.body) {
    return Promise.resolve(typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
  }

  return new Promise<string>((resolve, reject) => {
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString();
      if (body.length > 1024 * 1024) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function sendJson(res: any, statusCode: number, data: Record<string, unknown>) {
  res.statusCode = statusCode;
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify(data));
}

function getClientIp(req: any) {
  const forwardedFor = String(req.headers['x-forwarded-for'] ?? '');
  return forwardedFor.split(',')[0]?.trim() || req.socket?.remoteAddress || undefined;
}

function hashEmail(email: string) {
  return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

export default async function handler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    res.setHeader('allow', 'POST, OPTIONS');
    sendJson(res, 204, {});
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('allow', 'POST, OPTIONS');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const pixelId = process.env.META_PIXEL_ID;
  const accessToken = process.env.META_ACCESS_TOKEN;
  const graphVersion = process.env.META_GRAPH_VERSION || 'v25.0';

  if (!pixelId || !accessToken) {
    sendJson(res, 200, { ok: false, skipped: true, reason: 'Meta CAPI is not configured' });
    return;
  }

  let body: MetaRequestBody;
  try {
    body = JSON.parse(await readBody(req));
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON body' });
    return;
  }

  if (!body.eventName || !allowedEvents.has(body.eventName) || !body.eventId || !body.sourceUrl) {
    sendJson(res, 400, { error: 'Invalid Meta event payload' });
    return;
  }

  const userData: Record<string, string> = {
    client_user_agent: String(req.headers['user-agent'] ?? ''),
  };
  const clientIp = getClientIp(req);
  if (clientIp) userData.client_ip_address = clientIp;
  if (body.email) userData.em = hashEmail(body.email);
  if (body.fbp) userData.fbp = body.fbp;
  if (body.fbc) userData.fbc = body.fbc;

  const event = {
    event_name: body.eventName,
    event_time: Math.floor(Date.now() / 1000),
    event_id: body.eventId,
    event_source_url: body.sourceUrl,
    action_source: 'website',
    user_data: userData,
    custom_data: body.customData ?? {},
  };

  const payload: Record<string, unknown> = { data: [event] };
  if (process.env.META_TEST_EVENT_CODE) payload.test_event_code = process.env.META_TEST_EVENT_CODE;

  const url = `https://graph.facebook.com/${graphVersion}/${pixelId}/events?access_token=${encodeURIComponent(accessToken)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const responseBody = await response.json().catch(() => ({}));
  sendJson(res, response.ok ? 200 : 502, {
    ok: response.ok,
    metaStatus: response.status,
    metaResponse: responseBody,
  });
}
