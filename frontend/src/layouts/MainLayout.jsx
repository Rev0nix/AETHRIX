import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar/Navbar';
import Footer from '../components/Footer/Footer';
import NovaChat from '../components/NovaChat/NovaChat';

const MainLayout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-sym-charcoal text-sym-ink overflow-x-hidden">
      <Navbar />
      <main className="flex-1 pt-[70px] sym-ambient-bg">
        <Outlet />
      </main>
      <Footer />
      <NovaChat />
    </div>
  );
};

export default MainLayout;
