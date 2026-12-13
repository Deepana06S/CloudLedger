import { Input } from './Input.jsx';
import { Button } from './Button.jsx';

export function DateFilter({ from, to, onChange, onReset }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Input
        id="filter-from"
        label="From"
        type="date"
        value={from}
        onChange={(e) => onChange({ from: e.target.value, to })}
        className="w-40"
      />
      <Input
        id="filter-to"
        label="To"
        type="date"
        value={to}
        onChange={(e) => onChange({ from, to: e.target.value })}
        className="w-40"
      />
      {(from || to) && onReset && (
        <Button size="sm" variant="secondary" onClick={onReset} className="mb-0.5">
          Clear dates
        </Button>
      )}
    </div>
  );
}
