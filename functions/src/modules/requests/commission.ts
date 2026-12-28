/**
 * Platform commission taken from each completed job's value (mirrors
 * appConfig.pricing.commissionRate = 0.05). The server source of truth, since
 * Cloud Functions can't import the client appConfig.
 */
export const COMMISSION_RATE = 0.05;
