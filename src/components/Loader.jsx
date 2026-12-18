export function Spinner({ size = 'md' }) {
  return (
    <span
      className={`cc-spinner ${size === 'lg' ? 'cc-spinner--lg' : ''}`.trim()}
      role="status"
      aria-label="Loading"
    />
  );
}

export function Skeleton({ width = '100%', height = '16px', style = {} }) {
  return <div className="cc-skeleton" style={{ width, height, ...style }} />;
}

export function LoadingState({ label = 'Loading Crystal Counter...' }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.75rem',
        padding: '2.5rem 1rem',
      }}
    >
      <Spinner size="lg" />
      <span className="text-muted" style={{ fontSize: '0.875rem' }}>
        {label}
      </span>
    </div>
  );
}
