import { https } from 'firebase-functions';
import * as admin from 'firebase-admin';
import { FieldValue } from 'firebase-admin/firestore';

const db = admin.firestore();

// How long after completing a job the customer may still change their review.
// Mirrors REVIEW_EDIT_WINDOW_DAYS in app/services/reviewsService.ts.
const EDIT_WINDOW_DAYS = 30;

interface EditReviewData {
  serviceRequestId: string;
  rating: number;
  review: string;
}

const toMillis = (v: any): number | null => {
  if (!v) return null;
  if (typeof v.toMillis === 'function') return v.toMillis();
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? null : t;
};

/**
 * Callable function: editReview
 * The customer changes the rating/review they left when completing a job.
 * Allowed for EDIT_WINDOW_DAYS after completion. Keeps the tradie's average
 * rating consistent by swapping the old rating for the new one (job count
 * unchanged), all inside one transaction.
 */
export const editReview = https.onCall(async (request) => {
  if (!request.auth) {
    throw new https.HttpsError('unauthenticated', 'User must be authenticated');
  }
  const { serviceRequestId, rating, review } = request.data as EditReviewData;
  const customerId = request.auth.uid;

  if (typeof serviceRequestId !== 'string' || !serviceRequestId) {
    throw new https.HttpsError('invalid-argument', 'serviceRequestId is required');
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new https.HttpsError('invalid-argument', 'Rating must be a whole number from 1 to 5');
  }
  const reviewText = typeof review === 'string' ? review.trim().slice(0, 2000) : '';
  const requestRef = db.collection('serviceRequests').doc(serviceRequestId);

  await db.runTransaction(async (tx) => {
    const req = (await tx.get(requestRef)).data();
    if (!req || req.customerId !== customerId) {
      throw new https.HttpsError('permission-denied', 'Not authorized to edit this review');
    }
    if (req.status !== 'completed') {
      throw new https.HttpsError('failed-precondition', 'Only a completed job can be reviewed.');
    }
    const completedAt = toMillis(req.completedAt);
    if (completedAt && Date.now() - completedAt > EDIT_WINDOW_DAYS * 86400000) {
      throw new https.HttpsError(
        'failed-precondition',
        `Reviews can only be changed within ${EDIT_WINDOW_DAYS} days of completing the job.`
      );
    }

    // Jobs completed after reviewId was introduced point straight at their
    // review; older ones are found by job id.
    const reviewSnap = req.reviewId
      ? await tx.get(db.collection('reviews').doc(req.reviewId))
      : (await tx.get(db.collection('reviews').where('serviceRequestId', '==', serviceRequestId).limit(1))).docs[0];
    if (!reviewSnap?.exists || reviewSnap.data()!.customerId !== customerId) {
      throw new https.HttpsError('not-found', 'No review found for this job.');
    }
    const oldRating = reviewSnap.data()!.rating || req.rating || 0;
    const tradieId = reviewSnap.data()!.tradieId;
    const tradieRef = tradieId ? db.collection('users').doc(tradieId) : null;
    const tradie = tradieRef ? (await tx.get(tradieRef)).data() : undefined;

    tx.update(reviewSnap.ref, {
      rating,
      review: reviewText,
      editedAt: FieldValue.serverTimestamp(),
    });
    tx.update(requestRef, {
      rating,
      review: reviewText,
      reviewId: reviewSnap.id,
      reviewEditedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const totalJobs = tradie?.totalJobs || 0;
    if (tradieRef && totalJobs > 0 && oldRating !== rating) {
      const avg = ((tradie!.rating || 0) * totalJobs - oldRating + rating) / totalJobs;
      tx.update(tradieRef, { rating: Math.round(Math.min(5, Math.max(0, avg)) * 100) / 100 });
    }
  });

  return { success: true, message: 'Review updated' };
});
