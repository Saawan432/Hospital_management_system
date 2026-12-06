import React from "react";

interface FieldWrapperProps {
  label?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
}

const FieldWrapper: React.FC<FieldWrapperProps> = ({
  label,
  error,
  helperText,
  required,
  htmlFor,
  children,
}) => (
  <div>
    {label && (
      <label
        htmlFor={htmlFor}
        className="mb-1 block text-xs font-medium text-slate-700"
      >
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </label>
    )}
    {children}
    {error ? (
      <p className="mt-1 text-xs text-rose-600">{error}</p>
    ) : (
      helperText && <p className="mt-1 text-xs text-slate-500">{helperText}</p>
    )}
  </div>
);

const baseInputStyle =
  "w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:bg-slate-50 disabled:text-slate-500";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, required, id, className = "", ...props }, ref) => (
    <FieldWrapper
      label={label}
      error={error}
      helperText={helperText}
      required={required}
      htmlFor={id}
    >
      <input
        ref={ref}
        id={id}
        required={required}
        className={`${baseInputStyle} ${
          error
            ? "border-rose-300 focus:border-rose-500"
            : "border-slate-300 focus:border-sky-500"
        } ${className}`}
        {...props}
      />
    </FieldWrapper>
  )
);
Input.displayName = "Input";

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, helperText, required, id, className = "", children, ...props }, ref) => (
    <FieldWrapper
      label={label}
      error={error}
      helperText={helperText}
      required={required}
      htmlFor={id}
    >
      <select
        ref={ref}
        id={id}
        required={required}
        className={`${baseInputStyle} ${
          error
            ? "border-rose-300 focus:border-rose-500"
            : "border-slate-300 focus:border-sky-500"
        } ${className}`}
        {...props}
      >
        {children}
      </select>
    </FieldWrapper>
  )
);
Select.displayName = "Select";

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, helperText, required, id, className = "", ...props }, ref) => (
    <FieldWrapper
      label={label}
      error={error}
      helperText={helperText}
      required={required}
      htmlFor={id}
    >
      <textarea
        ref={ref}
        id={id}
        required={required}
        rows={3}
        className={`${baseInputStyle} ${
          error
            ? "border-rose-300 focus:border-rose-500"
            : "border-slate-300 focus:border-sky-500"
        } ${className}`}
        {...props}
      />
    </FieldWrapper>
  )
);
Textarea.displayName = "Textarea";
