import { useSearchParams, useLocation, Link } from "react-router-dom";
import { TbCircleCheckFilled, TbTruckDelivery, TbShoppingBag, TbArrowRight } from "react-icons/tb";

const OrderSuccess = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const orderNumber =
    searchParams.get("order") ||
    searchParams.get("placed") ||
    location.state?.order?.orderNumber ||
    "";

  const order = location.state?.order;

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 sm:px-6 py-16">
      <div className="max-w-xl w-full text-center bg-[#111111] rounded-3xl border border-white/10 p-8 sm:p-12 shadow-2xl">
        <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-brand-gold/10 border border-brand-gold/20 flex items-center justify-center">
          <TbCircleCheckFilled className="text-5xl text-brand-gold" />
        </div>

        <div className="eyebrow mb-3">✦ Order Confirmed</div>

        <h1 className="font-display text-4xl sm:text-5xl tracking-wider text-white mb-4">
          THANK YOU FOR YOUR PURCHASE!
        </h1>

        <p className="text-white/60 text-sm sm:text-base leading-relaxed mb-6 max-w-md mx-auto">
          Your order has been received and is now being prepared. We&apos;ll notify you via email as soon as it ships.
        </p>

        {orderNumber && (
          <div className="mb-8">
            <div className="text-[10px] tracking-[0.25em] uppercase text-white/40 mb-2 font-semibold">
              Order Reference Number
            </div>
            <div className="inline-flex items-center gap-2 font-mono text-base sm:text-lg bg-brand-gold/10 border border-brand-gold/30 text-brand-gold px-5 py-2.5 rounded-xl font-bold tracking-wider">
              <span>{orderNumber}</span>
            </div>
          </div>
        )}

        <div className="bg-white/5 rounded-2xl border border-white/5 p-4 sm:p-5 mb-8 text-left space-y-3">
          <div className="flex items-center gap-3 text-xs sm:text-sm text-white/70">
            <TbTruckDelivery className="text-brand-gold text-lg shrink-0" />
            <span>Estimated Delivery: <strong className="text-white">3–5 Business Days</strong></span>
          </div>
          {order?.paymentMethod && (
            <div className="flex items-center gap-3 text-xs sm:text-sm text-white/70">
              <TbShoppingBag className="text-brand-gold text-lg shrink-0" />
              <span>
                Payment Method:{" "}
                <strong className="text-white uppercase">{order.paymentMethod}</strong>
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          {orderNumber ? (
            <Link
              to={`/track-order?order=${encodeURIComponent(orderNumber)}`}
              className="btn-primary flex items-center justify-center gap-2"
            >
              <span>Track Order</span>
              <TbArrowRight />
            </Link>
          ) : null}

          <Link
            to="/orders"
            className="btn-outline flex items-center justify-center gap-2"
          >
            View Order History
          </Link>

          <Link
            to="/shop"
            className="btn-outline flex items-center justify-center gap-2"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
};

export default OrderSuccess;