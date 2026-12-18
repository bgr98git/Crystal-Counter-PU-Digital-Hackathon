export function Card({
  title,
  subtitle,
  action,
  glow = false,
  interactive = false,
  className = '',
  children,
}) {
  const classes = [
    'cc-card',
    glow ? 'cc-card--glow' : '',
    interactive ? 'cc-card--interactive' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section className={classes}>
      {(title || action) && (
        <header className="cc-card__header">
          <div>
            {title && <h3 className="cc-card__title">{title}</h3>}
            {subtitle && <p className="cc-card__subtitle">{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
