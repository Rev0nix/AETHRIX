const StatCard = ({ label, value, change, accent = 'forest' }) => (
  <div className="sym-panel-gloss sym-corner-marks p-5 sm:p-6 min-w-0">
    <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-sym-muted mb-2.5 truncate">
      {label}
    </div>
    <div
      className={`font-display text-4xl sm:text-5xl leading-none truncate ${
        accent === 'crimson' ? 'text-[#f08b8a]' : 'text-sym-ink'
      }`}
    >
      {value}
    </div>
    {change && (
      <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7cc09e] mt-2">
        {change}
      </div>
    )}
  </div>
);

export default StatCard;
