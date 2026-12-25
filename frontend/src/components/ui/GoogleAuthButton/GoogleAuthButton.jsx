const GoogleIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
    className="shrink-0"
  >
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.03-4.38 3.03-7.48 0-.72-.06-1.41-.18-2.08H12z"
    />
    <path
      fill="#4285F4"
      d="M12 22c2.7 0 4.97-.9 6.62-2.42l-3.3-2.56c-.9.6-2.06.96-3.32.96-2.55 0-4.72-1.72-5.49-4.04H3.1v2.64A10 10 0 0 0 12 22z"
    />
    <path
      fill="#FBBC05"
      d="M6.51 13.94A5.99 5.99 0 0 1 6.2 12c0-.67.12-1.33.31-1.94V7.42H3.1A10 10 0 0 0 2 12c0 1.61.39 3.14 1.1 4.58l3.41-2.64z"
    />
    <path
      fill="#34A853"
      d="M12 6.02c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.96 3.03 14.7 2 12 2a10 10 0 0 0-8.9 5.42l3.41 2.64C7.28 7.74 9.45 6.02 12 6.02z"
    />
  </svg>
);

const GoogleAuthButton = ({ onClick, loading = false, disabled = false, label = 'Continue with Google' }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading}
      className="w-full inline-flex items-center justify-center gap-3 bg-sym-void hover:bg-sym-forest/25 text-sym-ink border border-white/25 hover:border-sym-forest-bright active:border-sym-crimson rounded-[2px] px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] shadow-[3px_3px_0_#070707] hover:shadow-[4px_4px_0_#2D493B] hover:-translate-x-[1px] hover:-translate-y-[1px] transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-sym-crimson focus-visible:outline-offset-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none"
    >
      {loading ? (
        <span
          className="w-4 h-4 border-2 border-sym-forest border-t-sym-crimson rounded-full animate-spin shrink-0"
          aria-hidden="true"
        />
      ) : (
        <GoogleIcon />
      )}
      <span>{loading ? 'Connecting to Google...' : label}</span>
    </button>
  );
};

export default GoogleAuthButton;