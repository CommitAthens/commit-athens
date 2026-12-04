export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`text-[22px] font-semibold tracking-tight ${className}`}>
      bargain<span className="text-brass">.io</span>
    </span>
  );
}
