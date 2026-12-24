import { Link } from 'react-router-dom';
import {
  TbDeviceLaptop,
  TbShirt,
  TbArmchair,
  TbSparkles,
  TbBarbell,
  TbDeviceGamepad2,
  TbBook,
  TbCar,
  TbHorseToy,
  TbShoppingBag,
  TbPaw,
  TbBriefcase,
  TbHeartbeat,
  TbDiamond,
  TbCategory,
} from 'react-icons/tb';
import { categories } from '../../data/staticContent';

const CATEGORY_ICONS = {
  TbDeviceLaptop,
  TbShirt,
  TbArmchair,
  TbSparkles,
  TbBarbell,
  TbDeviceGamepad2,
  TbBook,
  TbCar,
  TbHorseToy,
  TbShoppingBag,
  TbPaw,
  TbBriefcase,
  TbHeartbeat,
  TbDiamond,
  TbCategory,
};

const CategorySection = () => {
  return (
    <section className="py-16 sm:py-24 px-4 sm:px-6 lg:px-10 bg-sym-charcoal border-b border-white/15">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12 sm:mb-14">
          <div className="eyebrow mb-3">Directory / All Departments</div>
          <h2 className="section-title">Catalog Matrix</h2>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-px bg-white/15 border border-white/15">
          {categories.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.icon] || TbCategory;
            return (
              <Link
                key={cat.slug}
                to={`/shop?category=${cat.slug}`}
                className="group bg-sym-void hover:bg-sym-forest/25 p-6 sm:p-8 transition-colors flex flex-col justify-between gap-5"
              >
                <div className="w-12 h-12 border border-white/20 bg-sym-charcoal group-hover:border-sym-crimson flex items-center justify-center text-2xl text-[#7cc09e] group-hover:text-sym-ink transition-colors">
                  <Icon />
                </div>
                <div>
                  <h3 className="font-display text-2xl tracking-[0.08em] text-sym-ink mb-1">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-sym-muted leading-relaxed">{cat.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default CategorySection;
