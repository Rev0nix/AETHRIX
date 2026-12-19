import { Link } from 'react-router-dom';

const NotFound = () => {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 py-24 text-center">
      <div className="eyebrow mb-3">✦ 404</div>
      <h1 className="font-display text-6xl tracking-wider mb-4">PAGE NOT FOUND</h1>
      <p className="text-sm text-white/45 max-w-md mb-8">
        The page you are looking for doesn&apos;t exist or has been moved.
      </p>
      <Link to="/" className="btn-primary">
        Back to Home →
      </Link>
    </div>
  );
};

export default NotFound;
