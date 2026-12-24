import { TbStarFilled } from 'react-icons/tb';

const reviews = [
  {
    name: 'Rahul Sharma',
    rating: 5,
    review:
      'Amazing quality and super fast delivery. The premium packaging made the experience even better.',
  },
  {
    name: 'Priya Patel',
    rating: 5,
    review:
      'Excellent customer service and genuine products. Highly recommended!',
  },
  {
    name: 'Arjun Kumar',
    rating: 5,
    review:
      'The website is smooth, products are premium, and delivery was on time.',
  },
];

export default function Testimonials() {
  return (
    <section className="py-16 sm:py-22 px-4 sm:px-6 lg:px-10 bg-sym-charcoal border-b border-white/15">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <div className="eyebrow mb-3">Field Notes</div>
          <h2 className="section-title">Customer Voices</h2>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {reviews.map((review, idx) => (
            <div
              key={review.name}
              className="sym-panel-gloss sym-corner-marks p-8 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="flex gap-1 text-sym-crimson">
                    {Array.from({ length: review.rating }).map((_, i) => (
                      <TbStarFilled key={i} size={15} />
                    ))}
                  </div>
                  <span className="font-mono text-[10px] text-sym-dim">0{idx + 1}</span>
                </div>

                <p className="text-sm text-sym-ink/85 leading-7">
                  &ldquo;{review.review}&rdquo;
                </p>
              </div>

              <h4 className="mt-6 pt-4 border-t border-white/10 font-mono text-xs uppercase tracking-[0.18em] text-[#7cc09e] font-bold">
                {review.name}
              </h4>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
