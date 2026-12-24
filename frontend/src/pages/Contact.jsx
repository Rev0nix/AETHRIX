import { useState } from 'react';
import { contactService } from '../services/contactService';
import {
  TbBrandInstagram,
  TbMail,
  TbPhone,
  TbBrandWhatsapp,
} from 'react-icons/tb';

const Contact = () => {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await contactService.submit(form);
      setSent(true);
      setForm({ name: '', email: '', message: '' });
      setTimeout(() => setSent(false), 4000);
    } catch (err) {
      alert(err?.message || 'Could not send message');
      console.error(err);
    }
  };

  return (
    <div className="py-16 sm:py-20 px-4 sm:px-6">
      <div className="text-center mb-14">
        <div className="eyebrow mb-3">Get In Touch</div>
        <h1 className="section-title">Contact</h1>
      </div>

      <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-px bg-white/15 border border-white/15 shadow-[6px_6px_0_#2D493B]">
        {/* LEFT */}
        <div className="bg-sym-void p-8 sm:p-10">
          <h3 className="font-display text-3xl tracking-wider mb-3">Follow Us</h3>
          <p className="text-sm text-sym-muted mb-5">
            Drop a DM on Instagram and our team will respond within 24 hours.
          </p>
          <a
            href="https://instagram.com/aethrixofficial"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 font-mono text-xs text-[#7cc09e] border-b border-sym-forest hover:border-sym-crimson pb-1 mb-10"
          >
            <TbBrandInstagram size={16} />
            @aethrixofficial
          </a>

          <h3 className="font-display text-2xl tracking-wider mb-3">Email</h3>
          <p className="text-sm text-sym-muted mb-4">For business enquiries and support.</p>
          <a
            href="mailto:aethrixofficial.in@gmail.com"
            className="inline-flex items-center gap-2 font-mono text-xs text-[#7cc09e] border-b border-sym-forest hover:border-sym-crimson pb-1 mb-10 break-all"
          >
            <TbMail size={16} />
            aethrixofficial.in@gmail.com
          </a>

          <h3 className="font-display text-2xl tracking-wider mb-3">Support Line</h3>
          <a
            href="tel:+919686493855"
            className="inline-flex items-center gap-2 font-mono text-xs text-sym-muted hover:text-sym-ink mb-8"
          >
            <TbPhone size={16} />
            +91 9686493855 (Mon–Sat, 10am–6pm IST)
          </a>

          <div>
            <a
              href="https://wa.me/919686493855"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary inline-flex items-center gap-2.5"
            >
              <TbBrandWhatsapp size={19} />
              WhatsApp Support
            </a>
          </div>
        </div>

        {/* RIGHT */}
        <form onSubmit={handleSubmit} className="bg-sym-charcoal p-8 sm:p-10">
          <h3 className="font-display text-2xl tracking-wider mb-2">Send A Message</h3>
          <p className="text-sm text-sym-muted mb-6">We&apos;ll respond within 48 hours.</p>

          <div className="mb-4">
            <label className="sym-label" htmlFor="contact-name">Name</label>
            <input
              id="contact-name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="sym-input"
            />
          </div>

          <div className="mb-4">
            <label className="sym-label" htmlFor="contact-email">Email</label>
            <input
              id="contact-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="sym-input"
            />
          </div>

          <div className="mb-6">
            <label className="sym-label" htmlFor="contact-message">Message</label>
            <textarea
              id="contact-message"
              required
              rows={5}
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              className="sym-textarea resize-none"
            />
          </div>

          <button type="submit" className="btn-primary w-full">
            {sent ? 'Message Sent ✓' : 'Send Message →'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Contact;
