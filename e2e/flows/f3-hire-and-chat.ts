/**
 * F3 · Hire and chat.
 * The customer accepts the F2 quote (sharing address and phone); the tradie
 * sees the hire and the contact details; they message each other and the
 * unread badges come and go.
 * Leaves vars: roomId, jobAddress.
 */
import { Flow } from './lib/engine';
import { ensureSignedIn, need } from './lib/common';
import { getDoc, query, subDocs, eventually } from './lib/emulator';

export const f3: Flow = {
  id: 'F3',
  title: 'Hire and chat',
  actors: ['customer', 'tradie'],
  steps: [
    {
      name: 'Sign in both users',
      actor: 'customer',
      describe: 'Use the customer and tradie from F1 and the quote from F2.',
      run: async ({ actors, vars }) => {
        need(vars, ['customerPhone', 'tradiePhone', 'jobId', 'quoteId'], 'F2');
        await Promise.all([ensureSignedIn(actors.customer, vars.customerPhone), ensureSignedIn(actors.tradie, vars.tradiePhone)]);
        const quote = await getDoc(`quotes/${vars.quoteId}`);
        if (quote?.status !== 'quoted') throw new Error(`the F2 quote is ${quote?.status}, expected quoted — run F2 again`);
        return 'both signed in; quote is open';
      },
    },
    {
      name: 'Customer hires the tradie',
      actor: 'customer',
      describe: 'Accept Quote → enter the job address (phone is pre-filled) → Accept.',
      run: async ({ actors, vars }) => {
        const c = actors.customer;
        vars.jobAddress = `12 Flow Street, Glebe NSW 2037`;
        await c.goto(`/request?requestId=${vars.jobId}`);
        await c.tap(`btn-accept-quote-${vars.quoteId}`);
        await c.fill('input-accept-address', vars.jobAddress);
        const phone = await c.eval<string>(`(document.querySelector('[data-testid="input-accept-phone"]') || {}).value || ''`);
        if (!phone) await c.fill('input-accept-phone', vars.customerPhone);
        await c.tap('btn-accept-confirm');
        await c.waitGone('btn-accept-confirm', 20_000);
        await c.see('Accepted');
        const quote = await eventually(async () => {
          const q = await getDoc(`quotes/${vars.quoteId}`);
          return q?.status === 'accepted' ? q : null;
        }, 'quote accepted');
        const job = await getDoc(`serviceRequests/${vars.jobId}`);
        if (job?.status !== 'assigned') throw new Error(`job status is ${job?.status}, expected assigned`);
        const contact = await getDoc(`serviceRequests/${vars.jobId}/private/contact`);
        if (contact?.customerAddress !== vars.jobAddress) throw new Error('the address was not shared with the tradie');
        return `hired for $${quote.totalPrice}; job assigned; address shared`;
      },
    },
    {
      name: 'Tradie sees the hire',
      actor: 'tradie',
      describe: 'My jobs → Completed Jobs → Show contact details → the customer’s address appears.',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await eventually(async () => {
          const n = await query('notifications', [['userId', 'EQUAL', vars.tradieUid], ['type', 'EQUAL', 'quote_accepted']]);
          return n.length > 0;
        }, 'tradie notified of the hire');
        await t.goto('/tradie/history');
        await t.tap('tab-my-completed');
        await t.waitFor(`my-quote-${vars.quoteId}`, 20_000);
        await t.tap(`btn-show-contact-${vars.quoteId}`);
        await t.see('Flow Street', 20_000);
        return 'notified; address visible in My jobs';
      },
    },
    {
      name: 'Customer sends a message',
      actor: 'customer',
      describe: 'Messages → open the chat with the tradie → send a message.',
      run: async ({ actors, vars }) => {
        const c = actors.customer;
        const rooms = await query('chatRooms', [['serviceRequestId', 'EQUAL', vars.jobId], ['tradieId', 'EQUAL', vars.tradieUid]]);
        if (!rooms.length) throw new Error('no chat room for this job and tradie');
        vars.roomId = rooms[0].id;
        vars.customerMsg = `Hi Tom, gate code is 4521. (${vars.jobWord})`;
        await c.goto('/messages');
        await c.tap(`chat-row-${vars.roomId}`);
        await c.fill('input-chat-message', vars.customerMsg);
        await c.tap('btn-send-message');
        await c.see('gate code is 4521');
        await eventually(async () => {
          const room = await getDoc(`chatRooms/${vars.roomId}`);
          return (room?.unreadByTradie || 0) >= 1;
        }, 'tradie has an unread message');
        return 'message sent; tradie has 1 unread';
      },
    },
    {
      name: 'Tradie reads and replies',
      actor: 'tradie',
      describe: 'Messages shows an unread badge → open the chat → reply. The badge clears.',
      run: async ({ actors, vars }) => {
        const t = actors.tradie;
        await t.goto('/tradie/messages');
        await t.waitFor(`chat-unread-${vars.roomId}`, 20_000);
        await t.tap(`chat-row-${vars.roomId}`);
        await t.see('gate code is 4521');
        await eventually(async () => ((await getDoc(`chatRooms/${vars.roomId}`))?.unreadByTradie || 0) === 0, 'tradie unread cleared');
        await t.fill('input-chat-message', 'Thanks! See you Monday at 8am.');
        await t.tap('btn-send-message');
        await t.see('See you Monday at 8am');
        return 'badge cleared; reply sent';
      },
    },
    {
      name: 'Customer sees the reply',
      actor: 'customer',
      describe: 'Messages → open the chat → the reply is there and nothing is left unread.',
      run: async ({ actors, vars }) => {
        const c = actors.customer;
        await c.goto('/messages');
        await c.waitFor(`chat-row-${vars.roomId}`, 20_000);
        // If the customer's chat was still open when the reply came in, the app
        // has already marked it read, so the badge is optional here.
        const hadBadge = await c.has(`chat-unread-${vars.roomId}`);
        await c.tap(`chat-row-${vars.roomId}`);
        await c.see('See you Monday at 8am');
        await eventually(async () => ((await getDoc(`chatRooms/${vars.roomId}`))?.unreadByCustomer || 0) === 0, 'customer unread cleared');
        const msgs = await subDocs(`chatRooms/${vars.roomId}`, 'messages');
        const texts = msgs.map((m) => m.text || m.content || '').join(' | ');
        if (!/gate code/.test(texts) || !/Monday at 8am/.test(texts)) throw new Error('messages missing from the chat history');
        return `reply shown (${hadBadge ? 'unread badge was shown' : 'already read live'}); ${msgs.length} messages stored`;
      },
    },
  ],
};
