import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/utils/cn";

const control =
  "w-full rounded-xl border bg-white/70 px-3.5 py-2.5 text-[0.95rem] text-ink placeholder:text-slate/60 transition-[border-color,box-shadow] duration-150 outline-none focus:border-navy focus:shadow-[0_0_0_3px_rgba(20,33,61,0.12)] disabled:opacity-60";

interface FieldShellProps {
  label: string;
  error?: string | undefined;
  hint?: ReactNode;
  id: string;
  children: ReactNode;
  className?: string | undefined;
}

function FieldShell({ label, error, hint, id, children, className }: FieldShellProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-navy">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-[0.82rem] text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[0.82rem] text-slate">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string | undefined; hint?: ReactNode; wrapperClassName?: string };

export function TextField({ label, error, hint, wrapperClassName, className, id, ...props }: InputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} error={error} hint={hint} id={fieldId} className={wrapperClassName}>
      <input
        id={fieldId}
        className={cn(control, error ? "border-danger/60" : "border-rule", className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        {...props}
      />
    </FieldShell>
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string | undefined; wrapperClassName?: string; children: ReactNode };

export function SelectField({ label, error, wrapperClassName, className, id, children, ...props }: SelectProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} error={error} id={fieldId} className={wrapperClassName}>
      <select id={fieldId} className={cn(control, "appearance-none bg-[length:12px] pr-9", error ? "border-danger/60" : "border-rule", className)} aria-invalid={error ? true : undefined} {...props}>
        {children}
      </select>
    </FieldShell>
  );
}

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string | undefined; hint?: ReactNode; wrapperClassName?: string };

export function TextAreaField({ label, error, hint, wrapperClassName, className, id, ...props }: TextAreaProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} error={error} hint={hint} id={fieldId} className={wrapperClassName}>
      <textarea id={fieldId} className={cn(control, "min-h-28 resize-y", error ? "border-danger/60" : "border-rule", className)} aria-invalid={error ? true : undefined} {...props} />
    </FieldShell>
  );
}
