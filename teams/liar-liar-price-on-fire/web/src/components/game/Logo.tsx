export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`whitespace-nowrap text-[17px] font-semibold tracking-tight sm:text-[22px] ${className}`}>
      Liar Liar <span className="text-brass">Price on Fire</span>
    </span>
  );
}
