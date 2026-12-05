import { formatMoney } from "@/lib/money";

export function BarList({
  caption,
  items,
  money = false,
}: {
  caption: string;
  items: { label: string; value: number }[];
  money?: boolean;
}) {
  const max = Math.max(1, ...items.map((item) => item.value));
  const summary = items.map((item) => `${item.label} ${money ? formatMoney(item.value) : item.value}`).join(", ");
  if (items.length === 0 || items.every((item) => item.value === 0)) {
    return <p className="text-muted">Nothing to chart yet.</p>;
  }
  return (
    <div role="img" aria-label={`${caption}. ${summary}`}>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.label}>
            <div className="mb-1 flex justify-between gap-3 text-sm">
              <span className="capitalize">{item.label}</span>
              <span className="num">{money ? formatMoney(item.value) : item.value}</span>
            </div>
            <div className="h-2 rounded-full bg-bg">
              <div className="h-2 rounded-full bg-pine" style={{ width: `${Math.max(2, (item.value / max) * 100)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
