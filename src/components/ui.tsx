"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Icon } from "./Icon";
import { cn } from "@/lib/utils";
import { useMotionEnabled } from "@/lib/hooks";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "subtle" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: string;
  loading?: boolean;
  full?: boolean;
};

export function Button({
  variant = "primary",
  size = "md",
  icon,
  loading,
  full,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const sizes = { sm: "text-xs px-3 py-1.5", md: "text-sm px-4 py-2.5", lg: "text-sm px-5 py-3" };
  const variants = {
    primary: "btn-primary",
    ghost: "btn-ghost",
    subtle: "bg-transparent text-muted hover:text-chalk hover:bg-surface-2",
    danger: "btn-danger",
  };
  return (
    <button
      className={cn("btn motion-press min-h-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal", sizes[size], variants[variant], full && "w-full", disabled && "opacity-45 pointer-events-none", className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Icon name="Loader2"  size={16} /> : icon ? <Icon name={icon} size={16} /> : null}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  icon,
  onClick,
  active,
  className,
}: {
  label: string;
  icon: string;
  onClick?: () => void;
  active?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "motion-press inline-flex h-11 w-11 items-center justify-center rounded-sm border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-signal",
        active
          ? "border-signal bg-signal-50 text-signal-300"
          : "border-line bg-surface-2 text-muted hover:bg-surface-3 hover:text-chalk",
        className,
      )}
    >
      <Icon name={icon} size={17} />
    </button>
  );
}

export function Card({
  children,
  className,
  interactive,
}: {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
}) {
  return (
    <div
      className={cn(
        "panel",
        interactive && "transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-signal",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  action,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-head flex-wrap">
      <div>
        {eyebrow && (
          <p className="section-code mb-1 flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 bg-signal" aria-hidden="true" />
            {eyebrow}
          </p>
        )}
        <h2 className="display text-2xl leading-none text-chalk sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const tones: Record<string, string> = {
  signal: "bg-signal-50 text-signal-300 border-signal-200",
  steel: "bg-surface-2 text-muted border-line",
  ember: "bg-ember-50 text-ember-700 border-ember-200",
  mint: "bg-signal-50 text-signal-300 border-signal-200",
  amber: "bg-signal-50 text-signal-300 border-signal-200",
  neutral: "bg-surface-2 text-muted border-line",
  rose: "bg-danger/10 text-danger border-danger/30",
};

export function Badge({
  children,
  tone = "signal",
  icon,
  className,
}: {
  children: ReactNode;
  tone?: keyof typeof tones;
  icon?: string;
  className?: string;
}) {
  return (
    <span className={cn("chip border", tones[tone], className)}>
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  tone = "signal",
  className,
  animated = true,
  label = "Progress",
}: {
  value: number;
  tone?: "signal" | "ember" | "mint" | "amber";
  className?: string;
  animated?: boolean;
  label?: string;
}) {
  const motionEnabled = useMotionEnabled();
  const colors = {
    signal: "bg-signal",
    ember: "bg-ember-500",
    mint: "bg-signal-400",
    amber: "bg-signal-500",
  };
  const target = Math.max(0, Math.min(100, value));
  return (
    <div
      className={cn("h-2 w-full overflow-hidden bg-surface-3", className)}
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(target)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <motion.div
        className={cn("h-full", colors[tone])}
        initial={false}
        animate={{ width: `${target}%` }}
        transition={motionEnabled && animated ? { type: "spring", stiffness: 90, damping: 18 } : { duration: 0 }}
      />
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const motionEnabled = useMotionEnabled();
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'),
      ).filter((node) => !node.hasAttribute("disabled"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  const widths = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl" };
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-end justify-center p-0 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: motionEnabled ? 0.12 : 0, ease: [0.7, 0, 0.84, 0] } }}
          transition={{ duration: motionEnabled ? 0.24 : 0, ease: [0.16, 1, 0.3, 1] }}
        >
          <button
            className="absolute inset-0 bg-[var(--color-overlay)] backdrop-blur-sm"
            aria-label="Close dialog"
            onClick={onClose}
          />
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={cn(
              "panel-raised relative z-10 origin-bottom max-h-[90dvh] w-full overflow-y-auto border-t-2 border-t-signal p-5 sm:origin-center sm:p-6",
              widths[size],
            )}
            initial={motionEnabled ? { opacity: 0, y: 24, scale: 0.98 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={motionEnabled ? { opacity: 0, y: 12, scale: 0.98, transition: { duration: 0.12, ease: [0.7, 0, 0.84, 0] } } : undefined}
            transition={{ duration: motionEnabled ? 0.24 : 0, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <h3 className="display text-2xl text-chalk">{title}</h3>
              <button ref={closeRef} onClick={onClose} aria-label="Close" className="rounded-sm p-1 text-muted hover:bg-surface-2 hover:text-ink">
                <Icon name="X" size={18} />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  danger,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} size="sm">
      <p className="text-sm leading-relaxed text-muted">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden="true" />;
}

export function CardSkeleton() {
  return (
    <Card className="space-y-3 p-5">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-sm" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3 w-2/5" />
          <Skeleton className="h-2 w-3/5" />
        </div>
      </div>
      <Skeleton className="h-2 w-full" />
      <Skeleton className="h-8 w-1/3" />
    </Card>
  );
}

export function EmptyState({
  icon = "Sparkles",
  title,
  description,
  action,
}: {
  icon?: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-sm border border-dashed border-line bg-surface-2 px-6 py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-sm bg-signal-50 text-signal-300">
        <Icon name={icon} size={22} />
      </div>
      <h3 className="display text-lg text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-sm border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
      <Icon name="Info" size={18} />
      <span className="flex-1">{message}</span>
      {onRetry && <Button size="sm" variant="ghost" onClick={onRetry}>Retry</Button>}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <label className={cn("flex items-start justify-between gap-4 py-3", disabled && "opacity-50")}>
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-xs leading-relaxed text-muted">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 h-6 w-11 shrink-0 rounded-sm border transition-colors",
          checked ? "border-signal bg-signal" : "border-line-strong bg-surface-3",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4.5 w-4.5 rounded-sm border border-line bg-surface shadow-sm transition-all",
            checked ? "left-[22px]" : "left-0.5",
          )}
        />
      </button>
    </label>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string; icon?: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="scroll-thin flex gap-1 overflow-x-auto rounded-sm border border-line bg-surface-2 p-1" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-sm px-3 py-2 text-xs font-medium transition-colors",
            value === tab.id ? "bg-signal text-on-signal" : "text-muted hover:bg-surface-3 hover:text-ink",
          )}
        >
          {tab.icon && <Icon name={tab.icon} size={14} />}
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function StatTile({
  icon,
  label,
  value,
  hint,
  tone = "signal",
}: {
  icon: string;
  label: string;
  value: string | number;
  hint?: string;
  tone?: keyof typeof tones;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <span className={cn("flex h-9 w-9 items-center justify-center rounded-sm border", tones[tone])}>
          <Icon name={icon} size={17} />
        </span>
        <span className="mono-label">{label}</span>
      </div>
      <p className="mt-3 font-sans text-3xl font-semibold tabular-nums leading-none text-chalk">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-muted">{hint}</p>}
    </Card>
  );
}
