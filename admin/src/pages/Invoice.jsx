import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { adminService } from '../services/adminService';

const Invoice = () => {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const data = await adminService.getOrderById(id);
        setOrder(data);
      } catch (err) {
        setError(err.message || 'Failed to load invoice.');
      }
    };
    load();
  }, [id]);

  if (error) return <div className="p-8 font-mono text-sm text-sym-crimson">{error}</div>;
  if (!order) return <div className="p-8 font-mono text-xs uppercase text-sym-muted">Loading...</div>;

  const addr = order.shippingAddress || {};

  return (
    <div className="invoice-page bg-sym-charcoal min-h-screen p-4 sm:p-8">
      <div className="invoice max-w-4xl mx-auto bg-white text-[#171717] border-2 border-[#171717] shadow-[8px_8px_0_#2D493B] p-6 sm:p-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:justify-between gap-4 border-b-2 border-[#171717] pb-6">
          <div>
            <h1 className="font-display text-5xl tracking-[0.12em] leading-none text-[#171717]">
              AETHRIX
            </h1>
            <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#2D493B] font-bold mt-1">
              Multi-Category Store
            </p>
            <p className="text-sm text-neutral-600 mt-2">Bangalore, Karnataka</p>
            <p className="text-sm text-neutral-600">aethrixofficial.in@gmail.com</p>
            <p className="text-sm text-neutral-600">+91 9686493855</p>
          </div>

          <div className="sm:text-right">
            <h2 className="font-display text-3xl tracking-[0.1em] text-[#A31C1B]">TAX INVOICE</h2>
            <p className="font-mono text-sm mt-1">Invoice: {order.orderNumber}</p>
            <p className="font-mono text-sm text-neutral-600">
              Date: {new Date(order.createdAt).toLocaleDateString('en-IN')}
            </p>
          </div>
        </div>

        {/* Customer */}
        <div className="grid sm:grid-cols-2 gap-8 py-7">
          <div>
            <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-[#2D493B] font-bold mb-2">
              Bill To
            </h3>
            <p className="font-semibold">{addr.fullName || order.user?.name || 'Customer'}</p>
            {order.user?.email && <p className="text-sm">{order.user.email}</p>}
            {addr.phone && <p className="text-sm">{addr.phone}</p>}
            {addr.line1 && <p className="text-sm">{addr.line1}</p>}
            {addr.line2 && <p className="text-sm">{addr.line2}</p>}
            <p className="text-sm">{[addr.city, addr.state].filter(Boolean).join(', ')}</p>
            {addr.pincode && <p className="text-sm font-mono">{addr.pincode}</p>}
          </div>

          <div>
            <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-[#2D493B] font-bold mb-2">
              Payment
            </h3>
            <p className="text-sm uppercase font-mono">Method: {order.paymentMethod}</p>
            <p className="text-sm capitalize">
              Status: {(order.paymentStatus || (order.isPaid ? 'paid' : 'pending')).replaceAll('_', ' ')}
            </p>
            <p className="text-sm capitalize">
              Order Status: {order.status?.replaceAll('_', ' ')}
            </p>
          </div>
        </div>

        {/* Products */}
        <div className="overflow-x-auto">
          <table className="w-full border border-[#171717]">
            <thead>
              <tr className="bg-[#171717] text-[#f2f1ec] font-mono text-xs uppercase tracking-wider">
                <th className="p-3 text-left">Product</th>
                <th className="p-3">Qty</th>
                <th className="p-3">Price</th>
                <th className="p-3">Total</th>
              </tr>
            </thead>
            <tbody>
              {(order.items || []).map((item, index) => (
                <tr key={item._id || item.product || index} className="border-t border-neutral-300">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      {item.image && (
                        <img src={item.image} alt={item.name} className="w-12 h-12 object-contain border border-neutral-200" />
                      )}
                      <div>
                        <p className="font-semibold text-sm">{item.name}</p>
                        {(item.size || item.color) && (
                          <p className="text-xs text-neutral-500">
                            {[item.size, item.color].filter(Boolean).join(' ')}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="text-center font-mono text-sm">{item.qty}</td>
                  <td className="text-center font-mono text-sm">₹{item.price}</td>
                  <td className="text-center font-mono text-sm font-semibold">₹{item.qty * item.price}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="flex justify-end mt-8">
          <div className="w-full sm:w-80 space-y-1.5 text-sm">
            <div className="flex justify-between py-1">
              <span>Items</span>
              <span className="font-mono">₹{order.itemsPrice}</span>
            </div>
            <div className="flex justify-between py-1">
              <span>Shipping</span>
              <span className="font-mono">₹{order.shippingPrice}</span>
            </div>
            <div className="flex justify-between py-1">
              <span>Discount</span>
              <span className="font-mono">-₹{order.discountAmount}</span>
            </div>
            <div className="flex justify-between py-3 border-t-2 border-[#171717] font-mono text-xl font-bold">
              <span>Total</span>
              <span>₹{order.totalPrice}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-14 border-t border-neutral-300 pt-6 text-center text-xs font-mono uppercase tracking-wider text-neutral-500">
          <p>Thank you for shopping with AETHRIX.</p>
          <p className="mt-1">Computer-generated invoice.</p>
        </div>

        {/* Print Button */}
        <div className="mt-8 text-center no-print">
          <button type="button" onClick={() => window.print()} className="btn-primary">
            Print Invoice
          </button>
        </div>
      </div>
    </div>
  );
};

export default Invoice;
