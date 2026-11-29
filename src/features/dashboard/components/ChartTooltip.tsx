export default function ChartTooltip(props: {
  active?: boolean;
  payload?: Array<unknown>;
  unit?: string;
}) {
  const { active, payload, unit = "" } = props;
  if (!active || !payload?.length) return null;
  const item = payload[0] as {
    value?: number;
    payload?: { fullDate?: string };
  };
  const value = item?.value ?? 0;
  const date = item?.payload?.fullDate ?? "";
  return (
    <div
      className="rounded-chat-md px-3 py-2.5 shadow-lg"
      style={{
        backgroundColor: "var(--chat-code-bg)",
        border: "none",
      }}
    >
      <div className="text-white text-sm font-medium">{date}</div>
      <div className="text-chat-subtle text-xs mt-1">
        {value.toLocaleString()} {unit}
      </div>
    </div>
  );
}
