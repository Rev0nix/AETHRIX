import { useSearchParams, useLocation, Link } from 'react-router-dom';
import { TbCircleCheckFilled, TbTruckDelivery, TbShoppingBag, TbArrowRight } from 'react-icons/tb';

const OrderSuccess = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const orderNumber =
    searchParams.get('order') ||
    searchParams.get('placed') ||
    location.state?.order?.orderNumber ||
    '';

  const order = location.state?.order;

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 sm:px-6 py-16 bg-sym-charcoal sym-grid-bg">
      <div className="max-w-xl w-full text-center sym-panel-gloss sym-corner-marks p-8 sm:p-12 shadow-[6px_6px_0_#2D493B]">
        <div className="w-20 h-20 mx-auto mb-6 bg-sym-forest border-2 border-sym-crimson flex items-center justify-center">
          <TbCircleCheckFilled className="text-5xl text-sym-ink" />
        </div>

        <div className="eyebrow mb-3">Order Confirmed</div>

        <h1 className="font-display text-4xl sm:text-5xl tracking-[0.06em] text-sym-ink mb-4">
          Thank You For Your Purchase
        </h1>

        <p className="text-sym-muted text-sm sm:text-base leading-relaxed mb-6 max-w-md mx-auto">
          Your order has been received and queued for fulfillment. We&apos;ll notify you by email when it ships.
        </p>

        {orderNumber && (
          <div className="mb-8">
            <div className="sym-label text-center mb-2">Order Reference</div>
            <div className="inline-flex items-center font-mono text-base sm:text-lg bg-sym-void border-2 border-sym-forest text-[#7cc09e] px-5 py-2.5 font-bold tracking-wider">
              {orderNumber}
            </div>
          </div>
        )}

        <div className="sym-panel p-4 sm:p-5 mb-8 text-left space-y-3">
          <div className="flex items-center gap-3 text-xs sm:text-sm text-sym-muted">
            <TbTruckDelivery className="text-[#7cc09e] text-lg shrink-0" />
            <span>Estimated Delivery: <strong className="text-sym-ink">3–5 Business Days</strong></span>
          </div>
          {order?.paymentMethod && (
            <div className="flex items-center gap-3 text-xs sm:text-sm text-sym-muted">
              <TbShoppingBag className="text-sym-crimson text-lg shrink-0" />
              <span>
                Payment Method: <strong className="text-sym-ink font-mono uppercase">{order.paymentMethod}</strong>
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center flex-wrap">
          {orderNumber && (
            <Link to={`/track-order?order=${encodeURIComponent(orderNumber)}`} className="btn-primary">
              <span>Track Order</span>
              <TbArrowRight />
            </Link>
          )}
          <Link to="/orders" className="btn-outline">Order History</Link>
          <Link to="/shop" className="btn-outline">Continue Shopping</Link>
        </div>
      </div>
    </div>
  );
};

export default OrderSuccess;
