/**
 * Pure, dependency-injected Firestore catalog helpers shared by storefront
 * services so lookup and wishlist resilience can be unit-tested without
 * Firebase or Vite's import.meta.env.
 */

export async function getProductByIdOrSlugWithClient({
  idOrSlug,
  getByIdDoc,
  queryBySlug,
  serialize,
}) {
  if (!idOrSlug) return null;

  try {
    const directSnap = await getByIdDoc(idOrSlug);
    if (directSnap?.exists()) {
      const prod = serialize(directSnap);
      if (prod && prod.isActive === true) return prod;
    }
  } catch (err) {
    if (err?.code !== 'permission-denied') {
      throw err;
    }
  }

  const bySlugSnap = await queryBySlug(idOrSlug);
  if (bySlugSnap && !bySlugSnap.empty) {
    const prod = serialize(bySlugSnap.docs[0]);
    if (prod && prod.isActive === true) return prod;
  }

  return null;
}

export async function resolveWishlistItemsWithClient({
  wishlistDocs,
  getProductDoc,
  serialize,
}) {
  if (!Array.isArray(wishlistDocs) || wishlistDocs.length === 0) return [];

  const entries = await Promise.all(
    wishlistDocs.map(async (wDoc) => {
      let productSnap;
      try {
        productSnap = await getProductDoc(wDoc.id);
      } catch (err) {
        if (err?.code === 'permission-denied' || err?.code === 'not-found') {
          return null;
        }
        throw err;
      }

      if (!productSnap || !productSnap.exists()) return null;
      const product = serialize(productSnap);
      if (!product || product.isActive !== true) return null;

      return {
        _id: wDoc.id,
        product,
        addedAt: wDoc.data().addedAt,
      };
    })
  );

  return entries.filter(Boolean);
}
