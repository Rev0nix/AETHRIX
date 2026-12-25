import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { productService } from '../../services/productService';
import ProductCard from '../ProductCard/ProductCard';
import Loader from '../Loader/Loader';

const FeaturedProducts = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    productService
      .getFeatured()
      .then(setProducts)
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="py-16 sm:py-24 px-4 sm:px-6 lg:px-10 bg-sym-void/45 border-b border-white/15">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10 sm:mb-14 border-b border-white/15 pb-6">
          <div>
            <div className="eyebrow mb-2">Index 02 / Featured</div>
            <h2 className="section-title">Featured Drops</h2>
          </div>
          <Link to="/shop" className="btn-outline self-start md:self-auto">
            View All Products →
          </Link>
        </div>

        {loading ? (
          <Loader />
        ) : products.length === 0 ? (
          <div className="sym-panel p-12 text-center">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-sym-muted">
              No featured products flagged yet.
            </p>
          </div>
        ) : (
          <motion.div
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            variants={{
              hidden: {},
              show: { transition: { staggerChildren: 0.08 } },
            }}
            className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6"
          >
            {products.map((p) => (
              <motion.div
                key={p._id}
                variants={{
                  hidden: { opacity: 0, y: 20 },
                  show: { opacity: 1, y: 0 },
                }}
              >
                <ProductCard product={p} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </section>
  );
};

export default FeaturedProducts;
