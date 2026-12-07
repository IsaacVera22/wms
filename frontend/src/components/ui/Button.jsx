const variants = {
  primary: 'bg-primary text-on-accent border-transparent hover:bg-primary-hover',
  secondary: 'bg-surface text-app-text border-border hover:bg-surface-hover',
  danger: 'bg-danger text-white border-transparent hover:opacity-90',
  warning: 'bg-traffic-yellow text-app-text border-transparent hover:brightness-95',
  success: 'bg-traffic-green text-white border-transparent hover:brightness-95',
  info: 'bg-info text-white border-transparent hover:brightness-95',
};

const sizes = {
  md: 'px-4 py-2 text-sm',
  sm: 'px-2.5 py-1 text-sm',
};

export function Button({ variant = 'secondary', size = 'md', type = 'button', className = '', ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold border rounded-control transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50 disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
