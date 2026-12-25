import { Link } from 'react-router-dom';

const VideoBanner = ({ videoSrc = '' }) => {
  return (
    <section className="relative h-[52vh] min-h-[360px] overflow-hidden flex items-center justify-center bg-transparent border-b border-white/15">
      {videoSrc ? (
        <video autoPlay muted loop playsInline className="absolute inset-0 w-full h-full object-cover">
          <source src={videoSrc} type="video/mp4" />
        </video>
      ) : (
        <div className="absolute inset-0 sym-ambient-section" />
      )}
      <div className="relative z-10 text-center px-6 max-w-3xl">
        <div className="eyebrow mb-4">Behind The Brand</div>
        <h2 className="section-title mb-7">Crafted With Intent</h2>
        <Link to="/about" className="btn-outline">
          Read Our Story →
        </Link>
      </div>
    </section>
  );
};

export default VideoBanner;
