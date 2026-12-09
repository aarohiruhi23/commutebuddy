export function Input({
  id,
  label,
  hint,
  error,
  leftIcon = null,
  rightElement = null,
  className = '',
  inputClassName = '',
  ...props
}) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-[#F5F0FF]/90 mb-1.5">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <span
            className="absolute left-3.5 text-[#C084FC] pointer-events-none flex items-center"
            aria-hidden="true"
          >
            {leftIcon}
          </span>
        )}
        <input
          id={id}
          aria-invalid={error ? 'true' : undefined}
          className={`w-full min-h-[44px] rounded-xl bg-[#120F1C] border text-sm text-[#F5F0FF] placeholder:text-[#F5F0FF]/45 transition-colors focus:outline-none focus:ring-2 focus:ring-[#A855F7]/70 ${
            error
              ? 'border-[#C084FC] ring-1 ring-[#C084FC]/60'
              : 'border-[rgba(168,85,247,0.24)] hover:border-[rgba(192,132,252,0.45)] focus:border-[#A855F7]'
          } ${leftIcon ? 'pl-10' : 'pl-3.5'} ${rightElement ? 'pr-11' : 'pr-3.5'} py-2.5 ${inputClassName}`}
          {...props}
        />
        {rightElement && <div className="absolute right-2 flex items-center">{rightElement}</div>}
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-[#C084FC]">
          {error}
        </p>
      )}
      {!error && hint && <p className="mt-1.5 text-xs text-[#F5F0FF]/60">{hint}</p>}
    </div>
  );
}

export function Select({
  id,
  label,
  hint,
  error,
  children,
  className = '',
  selectClassName = '',
  ...props
}) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-[#F5F0FF]/90 mb-1.5">
          {label}
        </label>
      )}
      <select
        id={id}
        aria-invalid={error ? 'true' : undefined}
        className={`w-full min-h-[44px] rounded-xl bg-[#120F1C] border text-sm text-[#F5F0FF] px-3.5 py-2.5 transition-colors focus:outline-none focus:ring-2 focus:ring-[#A855F7]/70 ${
          error
            ? 'border-[#C084FC]'
            : 'border-[rgba(168,85,247,0.24)] hover:border-[rgba(192,132,252,0.45)] focus:border-[#A855F7]'
        } ${selectClassName}`}
        {...props}
      >
        {children}
      </select>
      {error && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-[#C084FC]">
          {error}
        </p>
      )}
      {!error && hint && <p className="mt-1.5 text-xs text-[#F5F0FF]/60">{hint}</p>}
    </div>
  );
}

export function Textarea({
  id,
  label,
  hint,
  error,
  className = '',
  textareaClassName = '',
  ...props
}) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-[#F5F0FF]/90 mb-1.5">
          {label}
        </label>
      )}
      <textarea
        id={id}
        aria-invalid={error ? 'true' : undefined}
        className={`w-full rounded-xl bg-[#120F1C] border text-sm text-[#F5F0FF] placeholder:text-[#F5F0FF]/45 px-3.5 py-2.5 transition-colors focus:outline-none focus:ring-2 focus:ring-[#A855F7]/70 ${
          error
            ? 'border-[#C084FC]'
            : 'border-[rgba(168,85,247,0.24)] hover:border-[rgba(192,132,252,0.45)] focus:border-[#A855F7]'
        } ${textareaClassName}`}
        {...props}
      />
      {error && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-[#C084FC]">
          {error}
        </p>
      )}
      {!error && hint && <p className="mt-1.5 text-xs text-[#F5F0FF]/60">{hint}</p>}
    </div>
  );
}

export default Input;
