const ITEMS = [
  'FREE SHIPPING ABOVE ₹999',
  'VERIFIED QUALITY CHECK',
  '7 DAY RETURNS',
  'NEW DROPS WEEKLY',
  'RAZORPAY SECURED CHECKOUT',
];

const Marquee = () => {
  const doubled = [...ITEMS, ...ITEMS];
  return (
    <div className="bg-sym-forest border-b-2 border-sym-void py-3 overflow-hidden" role="marquee" aria-label="Store announcements">
      <div className="flex gap-10 whitespace-nowrap animate-marquee w-max">
        {doubled.map((item, i) => (
          <span key={i} className="flex items-center gap-10">
            <span className="font-mono text-[11px] font-bold tracking-[0.26em] uppercase text-sym-ink">
              {item}
            </span>
            <span className="w-2 h-2 bg-sym-crimson inline-block" aria-hidden="true" />
          </span>
        ))}
      </div>
    </div>
  );
};

export default Marquee;
