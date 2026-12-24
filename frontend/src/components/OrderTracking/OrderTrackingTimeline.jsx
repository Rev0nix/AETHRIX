import { TbCheck } from 'react-icons/tb';

const OrderTrackingTimeline = ({ steps = [] }) => {
  return (
    <div className="flex flex-col">
      {steps.map((step, i) => (
        <div key={step.label} className="flex gap-4">
          <div className="flex flex-col items-center">
            <div
              className={`w-8 h-8 flex items-center justify-center shrink-0 font-mono text-xs font-bold border transition-colors ${
                step.completed
                  ? 'bg-sym-forest border-sym-crimson text-sym-ink'
                  : 'bg-sym-charcoal text-sym-dim border-white/20'
              }`}
            >
              {step.completed ? <TbCheck size={15} /> : i + 1}
            </div>
            {i < steps.length - 1 && (
              <div className={`w-[2px] flex-1 min-h-[36px] ${step.completed ? 'bg-sym-forest' : 'bg-white/15'}`} />
            )}
          </div>
          <div className="pb-9">
            <div className={`text-sm font-semibold ${step.completed ? 'text-sym-ink' : 'text-sym-dim'}`}>
              {step.label}
            </div>
            {step.completedAt && (
              <div className="font-mono text-[11px] text-sym-muted mt-0.5">
                {new Date(step.completedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default OrderTrackingTimeline;
