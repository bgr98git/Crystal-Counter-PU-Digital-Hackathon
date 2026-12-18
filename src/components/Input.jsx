export function Input({
  label,
  error,
  icon: Icon,
  id,
  className = '',
  ...props
}) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="cc-field">
      {label && (
        <label className="cc-field__label" htmlFor={inputId}>
          {label}
        </label>
      )}
      <div className="cc-input-wrap">
        {Icon && (
          <span className="cc-input-wrap__icon">
            <Icon size={16} />
          </span>
        )}
        <input
          id={inputId}
          className={[
            'cc-input',
            Icon ? 'cc-input--with-icon' : '',
            error ? 'cc-input--error' : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        />
      </div>
      {error && <span className="cc-field__error">{error}</span>}
    </div>
  );
}
