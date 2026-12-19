import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, normalizeFirebaseError, serializeDoc } from '../lib/firebase';

const productsCol = () => collection(db, 'products');

export const productService = {
  async getAll(params = {}) {
    const {
      limit: limitCount = 12,
      category,
      subCategory,
      badge,
      sort,
      keyword,
      search,
      minPrice,
      maxPrice,
    } = params;

    const rawSearch = (keyword || search || '').trim().toLowerCase();
    const firstToken = rawSearch
      ? rawSearch.split(/[^a-z0-9]+/).find((w) => w.length >= 2) || ''
      : '';

    const constraints = [where('isActive', '==', true)];

    // Firestore allows one array-contains + equality filters matching composite indexes
    if (firstToken) {
      constraints.push(where('searchTokens', 'array-contains', firstToken));
    } else if (category) {
      constraints.push(where('category', '==', category));
      if (subCategory) {
        constraints.push(where('subCategory', '==', subCategory));
      }
    } else if (badge) {
      constraints.push(where('badge', '==', badge));
    }

    const hasCatalogFilter = Boolean(category || subCategory || badge);
    const hasCustomSort = Boolean(sort && sort !== '');
    const useInMemoryFilter = Boolean(firstToken && hasCatalogFilter)
      || (hasCatalogFilter && hasCustomSort)
      || (minPrice !== undefined && minPrice !== '')
      || (maxPrice !== undefined && maxPrice !== '')
      || Boolean(rawSearch)
      || sort === 'name';

    if (!useInMemoryFilter) {
      if (sort === 'price-asc') constraints.push(orderBy('price', 'asc'));
      else if (sort === 'price-desc') constraints.push(orderBy('price', 'desc'));
      else if (sort === 'rating') constraints.push(orderBy('rating', 'desc'));
      else if (sort !== 'name') constraints.push(orderBy('createdAt', 'desc'));
    } else {
      constraints.push(orderBy('createdAt', 'desc'));
    }

    const fetchLimit = useInMemoryFilter ? Math.max(Number(limitCount) * 4, 100) : Number(limitCount);
    const snap = await getDocs(query(productsCol(), ...constraints, limit(fetchLimit)));

    let items = snap.docs.map(serializeDoc).filter(Boolean);

    if (category) items = items.filter((p) => p.category === category);
    if (subCategory) items = items.filter((p) => p.subCategory === subCategory);
    if (badge) items = items.filter((p) => p.badge === badge);

    if (minPrice !== undefined && minPrice !== '') {
      const minP = Number(minPrice);
      if (Number.isFinite(minP)) items = items.filter((p) => Number(p.price) >= minP);
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      const maxP = Number(maxPrice);
      if (Number.isFinite(maxP)) items = items.filter((p) => Number(p.price) <= maxP);
    }
    if (rawSearch) {
      items = items.filter((p) => {
        const haystack = [p.name, p.brand, p.description, p.category, p.subCategory, ...(p.tags || [])]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(rawSearch);
      });
    }

    if (sort === 'price-asc') items.sort((a, b) => Number(a.price) - Number(b.price));
    else if (sort === 'price-desc') items.sort((a, b) => Number(b.price) - Number(a.price));
    else if (sort === 'rating') items.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    else if (sort === 'name') items.sort((a, b) => String(a.name).localeCompare(String(b.name)));

    const total = items.length;
    const sliced = items.slice(0, Number(limitCount));

    return {
      success: true,
      data: sliced,
      total,
      page: 1,
      pages: Math.max(1, Math.ceil(total / Number(limitCount))),
    };
  },

  async getById(idOrSlug) {
    if (!idOrSlug) return null;
    const directSnap = await getDoc(doc(db, 'products', idOrSlug));
    if (directSnap.exists()) {
      const prod = serializeDoc(directSnap);
      if (prod.isActive !== false) return prod;
    }

    const bySlugSnap = await getDocs(
      query(productsCol(), where('isActive', '==', true), where('slug', '==', idOrSlug), limit(1))
    );
    if (!bySlugSnap.empty) {
      return serializeDoc(bySlugSnap.docs[0]);
    }
    return null;
  },

  async getFeatured() {
    const snap = await getDocs(
      query(productsCol(), where('isActive', '==', true), where('isFeatured', '==', true), orderBy('createdAt', 'desc'), limit(8))
    );
    return snap.docs.map(serializeDoc);
  },

  async getFlashSale() {
    const snap = await getDocs(
      query(productsCol(), where('isActive', '==', true), where('isFlashSale', '==', true), orderBy('createdAt', 'desc'), limit(12))
    );
    const now = Date.now();
    return snap.docs
      .map(serializeDoc)
      .filter((p) => !p.flashSaleEndsAt || new Date(p.flashSaleEndsAt).getTime() > now);
  },

  async getTodaysDeals() {
    const snap = await getDocs(
      query(productsCol(), where('isActive', '==', true), where('todaysDeal', '==', true), orderBy('createdAt', 'desc'), limit(8))
    );
    return snap.docs.map(serializeDoc);
  },

  async getRelated(productId) {
    const product = await this.getById(productId);
    if (!product) return [];

    const snap = await getDocs(
      query(productsCol(), where('isActive', '==', true), where('category', '==', product.category), orderBy('createdAt', 'desc'), limit(12))
    );
    return snap.docs
      .map(serializeDoc)
      .filter((p) => p._id !== product._id)
      .slice(0, 8);
  },

  async searchSuggestions(q) {
    const trimmed = String(q || '').trim().toLowerCase();
    if (trimmed.length < 2) return [];
    const token = trimmed.split(/[^a-z0-9]+/).find((w) => w.length >= 2) || trimmed.slice(0, 10);

    const snap = await getDocs(
      query(productsCol(), where('isActive', '==', true), where('searchTokens', 'array-contains', token), orderBy('createdAt', 'desc'), limit(8))
    );
    return snap.docs.map(serializeDoc);
  },

  async getReviews(productId) {
    const snap = await getDocs(
      query(collection(db, 'products', productId, 'reviews'), orderBy('createdAt', 'desc'))
    );
    return snap.docs.map(serializeDoc);
  },

  async createReview(productId, { rating, title, comment }) {
    const user = auth.currentUser;
    if (!user) throw new Error('Please sign in to submit a review');

    try {
      const reviewRef = doc(db, 'products', productId, 'reviews', user.uid);
      const existing = await getDoc(reviewRef);
      if (existing.exists()) {
        throw new Error('You have already reviewed this product');
      }
      const payload = {
        productId,
        userId: user.uid,
        name: user.displayName || user.email?.split('@')[0] || 'Customer',
        rating: Number(rating),
        title: String(title || '').trim(),
        comment: String(comment || '').trim(),
        verifiedPurchase: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(reviewRef, payload);
      return {
        _id: user.uid,
        id: user.uid,
        ...payload,
        createdAt: new Date().toISOString(),
      };
    } catch (err) {
      throw normalizeFirebaseError(err, 'Could not submit review (one review per product allowed)');
    }
  },
};
