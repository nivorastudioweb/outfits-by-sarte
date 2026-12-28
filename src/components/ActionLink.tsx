import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

type ActionLinkProps = Omit<ComponentProps<typeof Link>, "className"> & {
  children: ReactNode;
  className?: string;
  variant?: "rectangular" | "sculpted" | "text";
  tone?: "wine" | "light";
  arrow?: "right" | "up-right" | false;
};

export function ActionLink({
  children,
  className = "",
  variant = "rectangular",
  tone = "wine",
  arrow = "right",
  ...props
}: ActionLinkProps) {
  const baseClass = variant === "text"
    ? "text-link action-link action-link-text"
    : `button button-${tone} action-link action-link-${variant}`;
  const Arrow = arrow === "up-right" ? ArrowUpRight : ArrowRight;

  return (
    <Link {...props} className={`${baseClass}${className ? ` ${className}` : ""}`}>
      <span className="action-link-label">{children}</span>
      {arrow && (
        <span className="action-link-arrow" aria-hidden="true">
          <Arrow size={variant === "text" ? 15 : 16} strokeWidth={1.7} />
          <Arrow size={variant === "text" ? 15 : 16} strokeWidth={1.7} />
        </span>
      )}
    </Link>
  );
}
