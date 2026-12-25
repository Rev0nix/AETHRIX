import { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { TbMessageCircle, TbX, TbSparkles, TbSend } from 'react-icons/tb';

// UI shell with canned/rule-based replies — no LLM backend connected.
const QUICK_REPLIES = ['Track my order', 'Return policy', 'Shipping time', 'Talk to a human'];

const CANNED_RESPONSES = {
  'track my order': "Track any order from the 'Track' page in the navbar using your order number (e.g. AX2026-1A2B3C).",
  'return policy': 'We offer a 7-day return window from the date of delivery for unused items in original packaging.',
  'shipping time': 'Standard delivery takes 3-5 business days across India. Orders above ₹999 ship free.',
  'talk to a human': 'Use our Contact page to submit a message and our support team will respond shortly.',
};

const NovaChat = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { from: 'nova', text: "Hi! I'm Nova, your AETHRIX assistant. How can I help?" },
  ]);
  const [input, setInput] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const reply = (text) => {
    const key = text.trim().toLowerCase();
    return (
      CANNED_RESPONSES[key] ||
      'Thanks for reaching out — please submit a note on our Contact page for detailed assistance.'
    );
  };

  const handleSend = (text) => {
    const value = (text ?? input).trim();
    if (!value) return;
    setMessages((m) => [...m, { from: 'user', text: value }]);
    setInput('');
    setTimeout(() => {
      setMessages((m) => [...m, { from: 'nova', text: reply(value) }]);
    }, 350);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Close Nova assistant' : 'Open Nova assistant'}
        className="fixed bottom-[calc(0.875rem+env(safe-area-inset-bottom,0px))] right-[calc(0.875rem+env(safe-area-inset-right,0px))] md:bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] md:right-[calc(1.25rem+env(safe-area-inset-right,0px))] z-[150] w-11 h-11 md:w-12 md:h-12 bg-sym-forest hover:bg-sym-crimson border-2 border-sym-ink/30 text-sym-ink shadow-[4px_4px_0_#0d0d0d] flex items-center justify-center text-lg md:text-xl transition-colors"
      >
        {open ? <TbX /> : <TbMessageCircle />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] right-[calc(0.875rem+env(safe-area-inset-right,0px))] md:bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] md:right-[calc(1.25rem+env(safe-area-inset-right,0px))] z-[150] w-[330px] max-w-[calc(100vw-1.75rem-env(safe-area-inset-right,0px))] h-[440px] max-h-[calc(100vh-5.5rem-env(safe-area-inset-bottom,0px))] bg-sym-void border-2 border-sym-forest shadow-[6px_6px_0_#070707] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/15 bg-sym-charcoal">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-sym-forest border border-sym-crimson flex items-center justify-center text-sym-ink">
                  <TbSparkles size={16} />
                </div>
                <div>
                  <div className="font-mono text-xs uppercase tracking-[0.14em] font-bold text-sym-ink">
                    Nova Assistant
                  </div>
                  <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#7cc09e]">
                    ● Quick Help
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="text-sym-muted hover:text-sym-ink"
              >
                <TbX size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`max-w-[85%] text-xs sm:text-sm px-3.5 py-2.5 leading-relaxed border ${
                    m.from === 'nova'
                      ? 'bg-sym-charcoal border-white/15 text-sym-ink self-start'
                      : 'bg-sym-forest border-sym-forest-bright text-sym-ink self-end ml-auto'
                  }`}
                >
                  {m.text}
                </div>
              ))}
              <div ref={endRef} />
            </div>

            <div className="px-3 pb-2 flex gap-1.5 flex-wrap">
              {QUICK_REPLIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSend(q)}
                  className="font-mono text-[9px] uppercase tracking-[0.1em] border border-white/20 hover:border-sym-crimson px-2 py-1 text-sym-muted hover:text-sym-ink transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2 p-3 border-t border-white/15 bg-sym-charcoal"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a message..."
                aria-label="Message Nova assistant"
                className="sym-input py-2 text-xs"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="w-9 h-9 bg-sym-forest hover:bg-sym-crimson border border-white/20 flex items-center justify-center shrink-0 text-sym-ink transition-colors"
              >
                <TbSend size={15} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default NovaChat;
