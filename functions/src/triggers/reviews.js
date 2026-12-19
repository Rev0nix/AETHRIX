const { db } = require('../firebase');

async function recalculateProductReviewStats(productId) {
  const reviewsSnap = await db.collection('products').doc(productId).collection('reviews').get();
  if (reviewsSnap.empty) {
    await db.collection('products').doc(productId).update({ rating: 0, numReviews: 0 });
    return;
  }

  let total = 0;
  let count = 0;
  for (const doc of reviewsSnap.docs) {
    const rating = Number(doc.data().rating);
    if (Number.isFinite(rating) && rating >= 1 && rating <= 5) {
      total += rating;
      count += 1;
    }
  }

  const avg = count > 0 ? Math.round((total / count) * 10) / 10 : 0;
  await db.collection('products').doc(productId).update({
    rating: avg,
    numReviews: count,
  });
}

async function onReviewWrittenHandler(event) {
  const productId = event.params?.productId;
  if (!productId) return;

  const afterSnap = event.data?.after;
  if (afterSnap && afterSnap.exists) {
    const review = afterSnap.data();
    if (review.userId && review.verifiedPurchase !== true) {
      // Check server-side if reviewer has a paid or delivered order containing this product
      const ordersSnap = await db
        .collection('orders')
        .where('userId', '==', review.userId)
        .limit(50)
        .get();

      const hasPurchased = ordersSnap.docs.some((orderDoc) => {
        const order = orderDoc.data();
        const eligible = order.paymentStatus === 'paid' || order.isPaid === true || order.status === 'delivered';
        return eligible && (order.items || []).some((item) => item.productId === productId || item.product === productId);
      });

      if (hasPurchased) {
        await afterSnap.ref.update({ verifiedPurchase: true });
      }
    }
  }

  await recalculateProductReviewStats(productId);
}

module.exports = {
  recalculateProductReviewStats,
  onReviewWrittenHandler,
};
