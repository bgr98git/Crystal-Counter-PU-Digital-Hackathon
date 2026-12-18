export function Badge({ children, variant = 'brand', className = '' }) {
  return (
    <span className={`cc-badge cc-badge--${variant} ${className}`.trim()}>
      {children}
    </span>
  );
}
