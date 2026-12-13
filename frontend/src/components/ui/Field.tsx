import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/utils/cn";

const control =
  "w-full rounded-xl border bg-white/70 px-3.5 py-2.5 text-[0.95rem] text-ink placeholder:text-sage/60 transition-[border-color,box-shadow] duration-150 outline-none focus:border-pine focus:shadow-[0_0_0_3px_rgba(15,31,23,0.12)] disabled:opacity-60";

type Tone = "light" | "glass";

const glassControl =
  "w-full rounded-full border border-white/20 bg-white/10 px-5 py-3 text-[0.95rem] text-white placeholder:text-white/45 transition-[border-color,background-color,box-shadow] duration-200 outline-none hover:border-white/35 focus:border-white/70 focus:bg-white/15 focus:shadow-[0_0_0_4px_rgba(255,255,255,0.12)] disabled:opacity-60";

interface FieldShellProps {
  tone?: Tone;
  label: string;
  error?: string | undefined;
  hint?: ReactNode;
  id: string;
  children: ReactNode;
  className?: string | undefined;
}

function FieldShell({ tone = "light", label, error, hint, id, children, className }: FieldShellProps) {
  const glass = tone === "glass";
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className={cn("text-sm font-medium", glass ? "text-white/85" : "text-pine")}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className={cn("text-[0.82rem]", glass ? "text-[#ffb9ad]" : "text-danger")} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className={cn("text-[0.82rem]", glass ? "text-white/60" : "text-sage")}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { tone?: Tone; label: string; error?: string | undefined; hint?: ReactNode; wrapperClassName?: string };

export function TextField({ tone = "light", label, error, hint, wrapperClassName, className, id, type, ...props }: InputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const isPassword = type === "password";
  const [shown, setShown] = useState(false);
  const glass = tone === "glass";
  return (
    <FieldShell tone={tone} label={label} error={error} hint={hint} id={fieldId} className={wrapperClassName}>
      <div className="relative">
        <input
          id={fieldId}
          type={isPassword && shown ? "text" : type}
          className={cn(glass ? glassControl : cn(control, error ? "border-danger/60" : "border-rule"), glass && error && "!border-[#ff9d8d]/70", isPassword && "pr-12", className)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
          {...props}
        />
        {isPassword && (
          // Aankh ka icon: dabane par password dikhta hai / chhup jaata hai.
          <button
            type="button"
            onClick={() => setShown((value) => !value)}
            aria-label={shown ? "Hide password" : "Show password"}
            aria-pressed={shown}
            className={cn(
              "absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full transition-colors",
              glass ? "text-white/65 hover:bg-white/15 hover:text-white" : "text-sage hover:bg-pine/10 hover:text-pine",
            )}
          >
            {shown ? <EyeOff className="size-[1.1rem]" aria-hidden /> : <Eye className="size-[1.1rem]" aria-hidden />}
          </button>
        )}
      </div>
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
