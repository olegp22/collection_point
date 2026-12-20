import { ChevronDown, ChevronUp } from 'lucide-react';

type NumberStepperProps = {
  value: number;
  min?: number;
  step?: number;
  className?: string;
  onChange: (value: number) => void;
};

export const NumberStepper = ({
  value,
  min = 0,
  step = 1,
  className = '',
  onChange,
}: NumberStepperProps) => (
  <div className={`relative ${className}`}>
    <input
      type="number"
      min={min}
      step={step}
      value={value}
      onChange={(event) => {
        const nextValue = Number(event.target.value);
        onChange(Number.isFinite(nextValue) ? Math.max(min, nextValue) : min);
      }}
      className="number-stepper-input h-full w-full rounded-md border border-dark-border bg-input-bg px-2.5 pr-7 text-sm text-text-main outline-none focus:border-accent"
    />
    <div className="absolute inset-y-px right-px flex w-6 flex-col overflow-hidden rounded-r-md border-l border-dark-border bg-dark-panel">
      <button
        type="button"
        aria-label="Увеличить значение"
        onClick={() => onChange(Math.max(min, value + step))}
        className="flex flex-1 items-center justify-center text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main focus-visible:z-10 focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent"
      >
        <ChevronUp size={12} />
      </button>
      <button
        type="button"
        aria-label="Уменьшить значение"
        onClick={() => onChange(Math.max(min, value - step))}
        className="flex flex-1 items-center justify-center border-t border-dark-border text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main focus-visible:z-10 focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent"
      >
        <ChevronDown size={12} />
      </button>
    </div>
  </div>
);
