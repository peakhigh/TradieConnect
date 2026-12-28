import {
  db,
  collection,
  query,
  orderBy,
  limit,
  startAfter,
  getDocs,
  getDoc,
  doc,
} from './firebase';
import type { ChatMessage } from './chatService';

/**
 * Older chat messages, one page at a time. The live listener in
 * chatService.subscribeToMessages keeps the newest messages up to date;
 * this pages backwards from the oldest message the screen already has.
 */

const toDate = (value: any): Date => {
  if (!value) return new Date();
  if (value?.toDate) return value.toDate();
  return new Date(value);
};

function toMessage(id: string, data: any): ChatMessage {
  return {
    id,
    type: data.type || 'text',
    text: data.text || '',
    senderId: data.senderId || '',
    senderName: data.senderName || '',
    receiverId: data.receiverId || '',
    receiverName: data.receiverName || '',
    createdAt: toDate(data.createdAt),
    quoteData: data.quoteData || null,
    imageUrl: data.imageUrl || null,
    documentUrl: data.documentUrl || null,
    documentName: data.documentName || null,
    systemAction: data.systemAction || null,
  };
}

export interface OlderMessagesPage {
  /** Newest first, like the live listener. */
  messages: ChatMessage[];
  /** False once the start of the conversation is reached. */
  hasMore: boolean;
}

/**
 * Fetch the page of messages just before `oldestMessageId`. The cursor is
 * the message's own document (not its timestamp), so two messages sent in
 * the same millisecond are never skipped or repeated.
 */
export async function fetchMessagesBefore(
  chatRoomId: string,
  oldestMessageId: string,
  pageSize = 50
): Promise<OlderMessagesPage> {
  const messagesRef = collection(db, 'chatRooms', chatRoomId, 'messages');
  const cursor = await getDoc(doc(db, 'chatRooms', chatRoomId, 'messages', oldestMessageId));
  if (!cursor.exists()) return { messages: [], hasMore: false };
  const snap = await getDocs(query(messagesRef, orderBy('createdAt', 'desc'), startAfter(cursor), limit(pageSize)));
  return {
    messages: snap.docs.map((d) => toMessage(d.id, d.data())),
    hasMore: snap.size === pageSize,
  };
}
