import { Link } from 'react-router-dom';

const VideoBanner = ({ videoSrc = '' }) => {
  return (
    <section className="relative h-[52vh] min-h-[360px] overflow-hidden flex items-center justify-center bg-sym-void border-b border-white/15">
      {videoSrc ? (
        <video autoPlay muted loop playsInline className="absolute inset-0 w-full h-full object-cover">
          <source src={videoSrc} type="video/mp4" />
        </video>
      ) : (
        <div
          className="absolute inset-0 sym-grid-bg"
          style={{
            background:
              'radial-gradient(ellipse 60% 55% at 25% 50%, rgba(45,73,59,0.42), transparent 70%), radial-gradient(ellipse 40% 45% at 85% 30%, rgba(163,28,27,0.22), transparent 70%), #0d0d0d',
          }}
        />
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
