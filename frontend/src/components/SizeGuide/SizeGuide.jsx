import { AnimatePresence, motion } from 'framer-motion';
import { TbX } from 'react-icons/tb';

const SIZES = [
  { size: 'S', chest: '36-38', length: '27' },
  { size: 'M', chest: '39-41', length: '28' },
  { size: 'L', chest: '42-44', length: '29' },
  { size: 'XL', chest: '45-47', length: '30' },
  { size: 'XXL', chest: '48-50', length: '31' },
];

const SizeGuide = ({ open, onClose }) => {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 z-[210]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[211] bg-sym-void border-2 border-sym-forest shadow-[6px_6px_0_#070707] p-8 w-[92vw] max-w-md"
          >
            <div className="flex justify-between items-center mb-6 border-b border-white/15 pb-4">
              <span className="font-display text-2xl tracking-[0.14em] text-sym-ink">SIZE GUIDE</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close size guide"
                className="w-8 h-8 border border-white/20 flex items-center justify-center text-sym-ink hover:border-sym-crimson"
              >
                <TbX />
              </button>
            </div>
            <table className="sym-table">
              <thead>
                <tr>
                  <th>Size</th>
                  <th>Chest (in)</th>
                  <th>Length (in)</th>
                </tr>
              </thead>
              <tbody>
                {SIZES.map((row) => (
                  <tr key={row.size}>
                    <td className="font-mono font-bold text-sym-ink">{row.size}</td>
                    <td className="font-mono text-sym-muted">{row.chest}</td>
                    <td className="font-mono text-sym-muted">{row.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-sym-muted mt-4">
              Measurements are approximate. Compare with a similar garment for the best fit.
            </p>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default SizeGuide;
