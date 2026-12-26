/**
 * Known fixture data for the seeded E2E dataset (Tradie).
 * Mirrors bin/data/config.js (test users) and bin/data/seed.js (collections).
 *
 * Run order to produce the dataset (against the emulator):
 *   1. npm run e2e:emulators   (leave running)
 *   2. npm run e2e:seed        (Firestore docs via Admin SDK)
 *
 * Phone-OTP: the Auth emulator issues a random code per request and never sends
 * an SMS; e2e/web/helpers.ts reads it from the emulator's verificationCodes API.
 */

export const USERS = {
  customer: { uid: 'L4uj8MTCfhWhoMpWWwj8y6LzcZs2', phone: '0405724199', e164: '+61405724199', userType: 'customer' },
  lightCustomer: { uid: 'customer_light_001', phone: '0405700001', e164: '+61405700001', userType: 'customer' },
  tradie: { uid: 'tradie_test_001', phone: '0405726599', e164: '+61405726599', userType: 'tradie' },
} as const;

export const SEEDED = {
  collections: ['serviceRequests', 'quotes', 'walletTransactions', 'chatRooms', 'notifications', 'ratings'],
  approxServiceRequests: 100,
} as const;

/** A fresh phone number for signup tests (Auth-emulator test numbers only). */
export function freshPhone() {
  const n = String(Math.floor(400000000 + Math.random() * 99999999)).slice(0, 9);
  return { phone: `0${n}`, e164: `+61${n}` };
}
