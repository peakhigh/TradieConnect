/**
 * Emulator-only data access for flow checks: OTP codes, Firestore reads.
 * Uses the emulators' REST APIs with the emulator "owner" token, which only
 * the emulators accept — it can never read or write the real project.
 */
const PROJECT = process.env.E2E_PROJECT_ID || 'tradie-mate-f852a';
const HOST = process.env.E2E_EMULATOR_HOST || '127.0.0.1';
const AUTH = `http://${HOST}:${process.env.E2E_AUTH_PORT || '9790'}`;
const FS = `http://${HOST}:${process.env.E2E_FIRESTORE_PORT || '8480'}/v1/projects/${PROJECT}/databases/(default)/documents`;
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const toE164 = (phone: string) => (phone.startsWith('0') ? `+61${phone.slice(1)}` : phone);

/** Throws unless the Auth and Firestore emulators answer on their local ports. */
export async function assertEmulators() {
  const check = async (url: string, name: string) => {
    try {
      await fetch(url, { signal: AbortSignal.timeout(3000) });
    } catch {
      throw new Error(`${name} emulator is not running (${url}). Start it with: npm run e2e:emulators`);
    }
  };
  await check(`${AUTH}/`, 'Auth');
  await check(`${FS.split('/v1')[0]}/`, 'Firestore');
}

async function codes(): Promise<{ phoneNumber: string; code: string }[]> {
  const res = await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/verificationCodes`);
  return (await res.json()).verificationCodes || [];
}

export async function otpCount(): Promise<number> {
  return (await codes()).length;
}

/** The newest OTP the Auth emulator issued to `phone` after `seen` codes existed. */
export async function waitForOtp(phone: string, seen: number, timeoutMs = 15_000): Promise<string> {
  const e164 = toE164(phone);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const fresh = (await codes()).slice(seen).filter((c) => c.phoneNumber === e164);
    if (fresh.length) return fresh[fresh.length - 1].code;
    await sleep(300);
  }
  throw new Error(`no OTP issued for ${e164}`);
}

/** Decode a Firestore REST value into plain JS. */
function decode(v: any): any {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decode);
  if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
  return undefined;
}
const decodeFields = (fields: Record<string, any>) =>
  Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decode(v)]));

export async function getDoc(path: string): Promise<Record<string, any> | null> {
  const res = await fetch(`${FS}/${path}`, { headers: OWNER });
  if (res.status === 404) return null;
  const body = await res.json();
  return body.fields ? { id: body.name.split('/').pop(), ...decodeFields(body.fields) } : null;
}

/** First doc in `collection` where `field == value` (string). */
export async function findOne(collection: string, field: string, value: string): Promise<Record<string, any> | null> {
  const res = await fetch(`${FS}:runQuery`, {
    method: 'POST',
    headers: OWNER,
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: collection }],
        where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } },
        limit: 1,
      },
    }),
  });
  const rows = (await res.json()).filter((r: any) => r.document);
  if (!rows.length) return null;
  const d = rows[0].document;
  return { id: d.name.split('/').pop(), ...decodeFields(d.fields || {}) };
}

/** Poll until `fn` returns a truthy value (data written by the app or a Cloud Function). */
export async function eventually<T>(fn: () => Promise<T | null | undefined | false>, label: string, timeoutMs = 15_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const v = await fn().catch(() => null);
    if (v) return v as T;
    await sleep(500);
  }
  throw new Error(`data check failed: ${label}`);
}

/** A fresh Australian mobile number the seed never uses (04 + 8 random digits, not 0405/0406/0400). */
export function freshPhone(): string {
  const tail = String(Math.floor(Math.random() * 1e7)).padStart(7, '0');
  return `049${tail}`;
}
