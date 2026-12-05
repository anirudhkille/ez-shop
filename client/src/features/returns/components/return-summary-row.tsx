export function ReturnSummaryRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "credit" | "strong";
}) {
  return (
    <div className="font-body flex items-center justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={
          tone === "credit"
            ? "text-success"
            : tone === "strong"
              ? "text-foreground font-semibold"
              : "text-foreground"
        }
      >
        {value}
      </span>
    </div>
  );
}
