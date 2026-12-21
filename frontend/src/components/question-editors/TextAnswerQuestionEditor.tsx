export const TextAnswerQuestionEditor = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) => (
  <section>
    <label className="mb-1.5 block text-[11px] text-text-muted">
      Ожидаемый ответ
    </label>
    <textarea
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder="Введите правильный ответ для проверки"
      rows={3}
      className="min-h-16 w-full resize-y rounded-md border border-dark-border bg-input-bg px-3 py-2 text-sm text-text-main outline-none focus:border-accent"
    />
    <p className="mt-2 text-[10px] text-text-muted">
      Ответ участника будет проверяться по указанному значению.
    </p>
  </section>
);
