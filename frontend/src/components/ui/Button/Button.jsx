export default function Button({
  children,
  variant = 'primary',
  className = '',
  ...props
}) {
  const variantClass =
    variant === 'outline'
      ? 'sym-btn-outline'
      : variant === 'crimson'
        ? 'sym-btn-crimson'
        : 'sym-btn-primary';

  return (
    <button
      className={`${variantClass} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
