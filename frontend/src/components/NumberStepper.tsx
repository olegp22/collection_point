import { ChevronDown, ChevronUp } from 'lucide-react';

type NumberStepperProps = {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  className?: string;
  placeholder?: string;
  onChange: (value: number) => void;
};

export const NumberStepper = ({
  value,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  step = 1,
  className = '',
  placeholder,
  onChange,
}: NumberStepperProps) => {
  const clamp = (nextValue: number) =>
    Math.min(max, Math.max(min, nextValue));
  const precision = Math.min(
    10,
    Math.max(0, (String(step).split('.')[1] ?? '').length),
  );
  const adjust = (direction: 1 | -1) => {
    const currentValue = Number.isFinite(value) ? value : 0;
    const nextValue = Number(
      (currentValue + direction * step).toFixed(precision),
    );
    onChange(clamp(nextValue));
  };

  return (
    <div className={`relative ${className}`}>
      <input
        type="number"
        min={Number.isFinite(min) ? min : undefined}
        max={Number.isFinite(max) ? max : undefined}
        step={step}
        value={Number.isFinite(value) ? value : ''}
        placeholder={placeholder}
        onChange={(event) => {
          if (!event.target.value) {
            onChange(Number.NaN);
            return;
          }

          const nextValue = Number(event.target.value);
          onChange(Number.isFinite(nextValue) ? clamp(nextValue) : min);
        }}
        className="number-stepper-input h-full w-full rounded-md border border-dark-border bg-input-bg px-2.5 pr-7 text-sm text-text-main outline-none focus:border-accent"
      />
      <div className="absolute inset-y-px right-px flex w-6 flex-col overflow-hidden rounded-r-md border-l border-dark-border bg-dark-panel">
        <button
          type="button"
          aria-label="Увеличить значение"
          onClick={() => adjust(1)}
          className="flex flex-1 items-center justify-center text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main focus-visible:z-10 focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent"
        >
          <ChevronUp size={12} />
        </button>
        <button
          type="button"
          aria-label="Уменьшить значение"
          onClick={() => adjust(-1)}
          className="flex flex-1 items-center justify-center border-t border-dark-border text-text-muted transition-colors hover:bg-dark-hover hover:text-text-main focus-visible:z-10 focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent"
        >
          <ChevronDown size={12} />
        </button>
      </div>
    </div>
  );
};
