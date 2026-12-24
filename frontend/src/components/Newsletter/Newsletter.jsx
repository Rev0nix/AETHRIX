import { useState } from 'react';

const Newsletter = () => {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
    setEmail('');
    setTimeout(() => setSubmitted(false), 3000);
  };

  return (
    <section className="w-full overflow-hidden bg-sym-forest border-t-2 border-sym-void py-16 sm:py-22 px-4 sm:px-6 text-center">
      <div className="w-full max-w-3xl mx-auto">
        <div className="font-mono text-[11px] font-bold tracking-[0.28em] uppercase text-sym-ink/75 mb-4">
          Exclusive Dispatch
        </div>

        <h2 className="section-title text-sym-ink mb-4">
          Join The Signal
        </h2>

        <p className="text-sm sm:text-base text-sym-ink/80 mb-8 max-w-xl mx-auto leading-relaxed">
          Early access to product drops, markdowns, and store updates.
        </p>

        <form
          onSubmit={handleSubmit}
          className="w-full max-w-2xl mx-auto flex flex-col sm:flex-row gap-3 sm:gap-0"
        >
          <label htmlFor="newsletter-email" className="sr-only">
            Email address
          </label>
          <input
            id="newsletter-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="your@email.com"
            className="w-full min-w-0 flex-1 bg-sym-void text-sym-ink border-2 border-sym-void px-5 py-3.5 text-sm outline-none placeholder:text-sym-dim focus:border-sym-crimson"
          />

          <button
            type="submit"
            className="w-full sm:w-auto shrink-0 bg-sym-charcoal text-sym-ink border-2 border-sym-void sm:border-l-0 hover:bg-sym-crimson px-8 py-3.5 font-mono text-[11px] font-bold tracking-[0.2em] uppercase transition-colors"
          >
            {submitted ? 'Joined ✓' : 'Subscribe'}
          </button>
        </form>
      </div>
    </section>
  );
};

export default Newsletter;
