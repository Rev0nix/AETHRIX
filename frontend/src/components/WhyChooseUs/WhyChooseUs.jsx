import {
  TbTruckDelivery,
  TbShieldLock,
  TbRefresh,
  TbAward,
} from 'react-icons/tb';

const features = [
  {
    code: '01',
    icon: TbTruckDelivery,
    title: 'Free Shipping',
    description: 'Fast and free delivery on eligible orders above ₹999.',
  },
  {
    code: '02',
    icon: TbShieldLock,
    title: 'Secure Payments',
    description: 'Razorpay-verified UPI, cards, net banking, and COD.',
  },
  {
    code: '03',
    icon: TbRefresh,
    title: 'Easy Returns',
    description: 'Simple 7-day return and replacement window.',
  },
  {
    code: '04',
    icon: TbAward,
    title: 'Quality Checked',
    description: 'Curated catalog backed by genuine supplier sourcing.',
  },
];

export default function WhyChooseUs() {
  return (
    <section className="py-16 sm:py-22 px-4 sm:px-6 lg:px-10 bg-sym-charcoal border-b border-white/15">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-12 border-b border-white/15 pb-6">
          <div>
            <div className="eyebrow mb-2">Index 03 / Protocol</div>
            <h2 className="section-title">Why AETHRIX</h2>
          </div>
          <p className="text-sm text-sym-muted max-w-sm">
            Zero clutter. Transparent checkout. Reliable fulfillment.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-white/15 border border-white/15">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="bg-sym-void hover:bg-sym-surface p-8 transition-colors flex flex-col gap-4"
              >
                <div className="flex items-center justify-between">
                  <Icon className="text-3xl text-[#7cc09e]" />
                  <span className="font-mono text-xs text-sym-crimson font-bold">{feature.code}</span>
                </div>
                <h3 className="font-heading text-lg font-bold text-sym-ink">
                  {feature.title}
                </h3>
                <p className="text-sm text-sym-muted leading-relaxed">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
