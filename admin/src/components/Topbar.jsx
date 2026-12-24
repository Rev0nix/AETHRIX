const Topbar = ({ title, subtitle, action }) => {
  return (
    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 mb-8 pb-5 border-b-2 border-white/15">
      <div className="min-w-0">
        {subtitle && <div className="eyebrow mb-1.5">{subtitle}</div>}
        <h1 className="font-display text-4xl sm:text-5xl tracking-[0.08em] text-sym-ink leading-none truncate">
          {title}
        </h1>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};

export default Topbar;
