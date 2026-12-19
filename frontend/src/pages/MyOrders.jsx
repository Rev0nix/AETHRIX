import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { orderService } from "../services/orderService";
import Loader from "../components/Loader/Loader";
import { TbShoppingBag, TbSearch, TbRefresh } from "react-icons/tb";
import { downloadInvoice } from "../utils/invoiceGenerator";

const MyOrders = () => {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState("");

    const loadOrders = async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await orderService.getMyOrders();
            setOrders(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Failed to load orders:", err);
            setError(err?.message || "Unable to load your orders. Please try again.");
            setOrders([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadOrders();
    }, []);

    const filteredOrders = Array.isArray(orders)
        ? orders.filter((order) =>
            (order.orderNumber || "").toLowerCase().includes(search.toLowerCase())
        )
        : [];

    const getStatusStyle = (status) => {
        switch (status) {
            case "delivered":
                return "bg-green-500/20 text-green-400 border border-green-500/30";

            case "out_for_delivery":
            case "shipped":
                return "bg-blue-500/20 text-blue-400 border border-blue-500/30";

            case "packed":
                return "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30";

            case "confirmed":
                return "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30";

            case "cancelled":
                return "bg-red-500/20 text-red-400 border border-red-500/30";

            case "pending":
            default:
                return "bg-gray-500/20 text-gray-400 border border-gray-500/30";
        }
    };

    if (loading) {
        return (
            <div className="max-w-7xl mx-auto px-6 py-28 text-center">
                <Loader />
                <p className="text-white/50 text-sm mt-4 tracking-wider uppercase">Loading your orders...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="max-w-xl mx-auto px-6 py-28 text-center">
                <div className="bg-[#111111] rounded-2xl border border-red-500/20 p-8">
                    <p className="text-red-400 mb-6 text-sm">{error}</p>
                    <button
                        onClick={loadOrders}
                        className="btn-primary inline-flex items-center gap-2"
                    >
                        <TbRefresh />
                        <span>Try Again</span>
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto px-6 py-12">
            <div className="eyebrow mb-2">
                ✦ Your Purchase History
            </div>

            <h1 className="section-title mb-8">
                My Orders
            </h1>

            {orders.length > 0 && (
                <div className="relative w-full lg:w-96 mb-8">
                    <TbSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" size={18} />
                    <input
                        type="text"
                        placeholder="Search Order ID..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full bg-[#111111] border border-white/10 rounded-xl pl-11 pr-8 py-3 text-sm text-white outline-none focus:border-brand-gold transition"
                    />
                    {search && (
                        <button
                            onClick={() => setSearch("")}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-white/40 hover:text-white"
                            aria-label="Clear search"
                        >
                            ✕
                        </button>
                    )}
                </div>
            )}

            {orders.length === 0 ? (
                <div className="bg-[#111111] rounded-2xl border border-white/10 p-12 text-center max-w-xl mx-auto">
                    <TbShoppingBag className="text-6xl text-white/20 mx-auto mb-4" />
                    <h2 className="text-2xl font-semibold mb-2">No orders found</h2>
                    <p className="text-white/50 text-sm mb-8">
                        You have not placed any orders yet. Discover our curated collections and place your first order.
                    </p>
                    <Link to="/shop" className="btn-primary">
                        Start Shopping
                    </Link>
                </div>
            ) : filteredOrders.length === 0 ? (
                <div className="bg-[#111111] rounded-2xl border border-white/10 p-10 text-center max-w-xl mx-auto">
                    <p className="text-white/60 mb-4 text-sm">
                        No orders match your search query &quot;{search}&quot;.
                    </p>
                    <button
                        onClick={() => setSearch("")}
                        className="btn-outline text-xs"
                    >
                        Clear Filter
                    </button>
                </div>
            ) : (
                <div className="space-y-6">
                    {filteredOrders.map((order) => (
                        <div
                            key={order._id}
                            className="bg-[#111111] rounded-2xl border border-white/10 p-6 sm:p-7 hover:border-brand-gold/30 transition-all duration-300"
                        >
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                                <div>
                                    <div className="flex items-center gap-3 flex-wrap">
                                        <h2 className="text-xl sm:text-2xl font-semibold">
                                            Order #{order.orderNumber}
                                        </h2>
                                        <span
                                            className={`px-3 py-1 rounded-full text-xs font-medium capitalize ${getStatusStyle(
                                                order.status
                                            )}`}
                                        >
                                            {order.status?.replace("_", " ")}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-4 text-xs sm:text-sm text-white/50 mt-2">
                                        <span>
                                            Placed on {new Date(order.createdAt).toLocaleDateString("en-IN", {
                                                year: "numeric",
                                                month: "short",
                                                day: "numeric",
                                            })}
                                        </span>
                                        <span>•</span>
                                        <span>{(order.items || []).length} Item{(order.items || []).length !== 1 ? "s" : ""}</span>
                                    </div>
                                </div>

                                <div className="text-left md:text-right">
                                    <div className="text-xs uppercase tracking-wider text-white/40">Total Amount</div>
                                    <h3 className="text-brand-gold text-2xl font-bold mt-1">
                                        ₹{Number(order.totalPrice || 0).toLocaleString("en-IN")}
                                    </h3>
                                </div>
                            </div>

                            {/* Item thumbnails preview */}
                            {Array.isArray(order.items) && order.items.length > 0 && (
                                <div className="flex items-center gap-3 my-5 overflow-x-auto pb-2">
                                    {order.items.slice(0, 5).map((item, idx) => (
                                        <div
                                            key={idx}
                                            className="w-16 h-16 rounded-xl overflow-hidden bg-white/5 border border-white/10 shrink-0"
                                            title={item.name}
                                        >
                                            <img
                                                src={item.image || "/placeholder.png"}
                                                alt={item.name || "Item"}
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                    ))}
                                    {order.items.length > 5 && (
                                        <div className="w-16 h-16 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-xs font-semibold text-white/60 shrink-0">
                                            +{order.items.length - 5}
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="flex flex-wrap gap-3 pt-4 border-t border-white/5">
                                <Link
                                    to={`/orders/${order._id}`}
                                    className="btn-primary text-xs"
                                >
                                    View Details
                                </Link>

                                <button
                                    type="button"
                                    onClick={() => downloadInvoice(order)}
                                    className="btn-outline text-xs"
                                >
                                    Download Invoice
                                </button>

                                <Link
                                    to={`/track-order?order=${encodeURIComponent(order.orderNumber)}`}
                                    className="btn-outline text-xs"
                                >
                                    Track Order
                                </Link>

                                <Link
                                    to="/shop"
                                    className="btn-outline text-xs"
                                >
                                    Buy Again
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default MyOrders;