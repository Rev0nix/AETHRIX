import { Link } from 'react-router-dom';

const NotFound = () => {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 py-24 text-center sym-ambient-bg">
      <span className="sym-badge sym-badge-crimson mb-4">Error 404</span>
      <h1 className="font-display text-6xl sm:text-8xl tracking-[0.08em] mb-4">Page Not Found</h1>
      <p className="text-sm text-sym-muted max-w-md mb-8">
        The route you requested does not exist or has been relocated.
      </p>
      <Link to="/" className="btn-primary">
        Back to Home →
      </Link>
    </div>
  );
};

export default NotFound;
