const Loader = ({ full = false }) => {
  if (full) {
    return (
      <div className="fixed inset-0 bg-sym-void z-[999] flex flex-col items-center justify-center gap-6">
        <div className="font-display text-4xl tracking-[0.28em] text-sym-ink">
          AETHRIX
        </div>
        <div className="w-48 h-[3px] bg-sym-charcoal border border-white/10 relative overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 bg-sym-forest animate-[loadbar_1.15s_ease-in-out_infinite]"
            style={{ width: '42%', boxShadow: '0 0 12px #A31C1B' }}
          />
        </div>
        <style>{`@keyframes loadbar{0%{transform:translateX(-110%)}100%{transform:translateX(280%)}}`}</style>
      </div>
    );
  }
  return (
    <div className="flex justify-center py-20" role="status" aria-label="Loading">
      <div className="w-9 h-9 border-2 border-sym-forest/40 border-t-sym-crimson animate-spin" />
    </div>
  );
};

export default Loader;
