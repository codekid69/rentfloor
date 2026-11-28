import { cn } from "@/lib/utils";
import { forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "brass";
type Size = "sm" | "md";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-white hover:bg-ink-hover active:bg-ink-press",
  brass: "bg-brass-hover text-white hover:bg-brass-ink",
  secondary: "bg-surface text-ink border border-line-strong hover:bg-sunken",
  ghost: "text-ink-2 hover:bg-sunken hover:text-ink",
  danger: "bg-brick text-white hover:bg-brick-hover",
};
const sizes: Record<Size, string> = {
  // Touch screens get 44px targets; precise pointers keep the compact sizes.
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-md pointer-coarse:h-11 pointer-coarse:px-3.5 pointer-coarse:text-sm",
  md: "h-10 px-4 text-sm gap-2 rounded-lg pointer-coarse:h-11",
};

export const buttonClass = (variant: Variant = "primary", size: Size = "md", className?: string) =>
  cn(
    "press inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap select-none",
    "disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
    variants[variant], sizes[size], className,
  );

export const Button = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }>(
  ({ variant, size, className, type = "button", ...props }, ref) => (
    <button ref={ref} type={type} className={buttonClass(variant, size, className)} {...props} />
  ),
);
Button.displayName = "Button";
