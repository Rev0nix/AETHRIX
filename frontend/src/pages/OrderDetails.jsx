import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { orderService } from "../services/orderService";
import { downloadInvoice } from "../utils/invoiceGenerator";

const OrderDetails = () => {
    const { id } = useParams();
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [cancelling, setCancelling] = useState(false);

    const handleCancel = async () => {
        if (!window.confirm("Are you sure you want to cancel this order?")) return;
        setCancelling(true);
        try {
            const updated = await orderService.cancelOrder(order._id);
            setOrder(updated);
            alert("Order cancelled successfully.");
        } catch (err) {
            console.error("Cancel order failed:", err);
            alert(err?.message || "Unable to cancel order.");
        } finally {
            setCancelling(false);
        }
    };

    useEffect(() => {
        const loadOrder = async () => {
            setLoading(true);
            setError("");
            try {
                const data = await orderService.getById(id);
                setOrder(data);
            } catch (err) {
                console.error(err);
                setError(err?.message || "Could not load order details.");
            } finally {
                setLoading(false);
            }
        };

        loadOrder();
    }, [id]);

    if (loading) {
        return (
            <div className="max-w-7xl mx-auto py-20 text-center">
                Loading order...
            </div>
        );
    }

    if (error || !order) {
        return (
            <div className="max-w-xl mx-auto py-24 px-6 text-center">
                <p className="text-red-400 mb-6">{error || "Order not found."}</p>
                <Link to="/orders" className="btn-primary">Back to Orders</Link>
            </div>
        );
    }

    const getStatusColor = (status) => {
        switch (status) {
            case "delivered":
                return "bg-green-500/20 text-green-400";
            case "out_for_delivery":
                return "bg-blue-500/20 text-blue-400";
            case "shipped":
                return "bg-indigo-500/20 text-indigo-400";
            case "packed":
                return "bg-yellow-500/20 text-yellow-400";
            case "confirmed":
                return "bg-cyan-500/20 text-cyan-400";
            case "cancelled":
                return "bg-red-500/20 text-red-400";
            default:
                return "bg-gray-500/20 text-gray-300";
        }
    };

    const getStatusMessage = (status) => {
        switch (status) {
            case "pending":
                return "Your order has been received.";
            case "confirmed":
                return "Your order has been confirmed.";
            case "packed":
                return "Your order has been packed.";
            case "shipped":
                return "Your package has been shipped.";
            case "out_for_delivery":
                return "Your package is out for delivery.";
            case "delivered":
                return "Your order has been delivered.";
            case "cancelled":
                return "This order has been cancelled.";
            default:
                return "";
        }
    };

    const addr = order.shippingAddress || {};

    return (
        <div className="max-w-7xl mx-auto px-6 py-12">
            <div className="eyebrow mb-2">✦ Order Details</div>
            <h1 className="section-title mb-10">Order #{order.orderNumber}</h1>

            <div className="bg-[#111111] rounded-2xl border border-white/10 p-6 mb-8">
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
                    <div>
                        <h2 className="text-xl font-semibold">Status</h2>
                        <p className="text-white/50 mt-2">{getStatusMessage(order.status)}</p>

                        <div className="mt-4 text-sm text-white/60 space-y-1">
                            <p>Order Date: {new Date(order.createdAt).toLocaleDateString("en-IN")}</p>
                            <p>Payment: {(order.paymentStatus || (order.isPaid ? "paid" : "pending")).replaceAll("_", " ")}</p>
                            {order.courier && <p>Courier: {order.courier}</p>}
                            {order.trackingNumber && <p>Tracking No: {order.trackingNumber}</p>}
                            {order.estimatedDelivery && (
                                <p className="text-green-400">
                                    Estimated Delivery: {new Date(order.estimatedDelivery).toLocaleDateString("en-IN")}
                                </p>
                            )}
                        </div>
                    </div>

                    <span className={`px-4 py-2 rounded-full capitalize text-sm self-start ${getStatusColor(order.status)}`}>
                        {order.status.replaceAll("_", " ")}
                    </span>
                </div>
            </div>

            <div className="bg-[#111111] rounded-2xl border border-white/10 p-6 mb-8">
                <h2 className="text-2xl font-semibold mb-6">Products</h2>

                {(order.items || []).map((item, idx) => (
                    <div
                        key={`${item.product}-${item.size || ""}-${item.color || ""}-${idx}`}
                        className="flex items-center justify-between border-b border-white/10 py-4 last:border-b-0"
                    >
                        <div className="flex gap-4">
                            <Link to={`/product/${item.product}`}>
                                {item.image ? (
                                    <img
                                        src={item.image}
                                        alt={item.name}
                                        className="w-20 h-20 rounded-xl object-cover hover:scale-105 transition"
                                    />
                                ) : (
                                    <div className="w-20 h-20 rounded-xl bg-white/5 flex items-center justify-center text-xs text-white/30">
                                        AX
                                    </div>
                                )}
                            </Link>

                            <div>
                                <Link to={`/product/${item.product}`} className="font-semibold hover:text-brand-gold">
                                    {item.name}
                                </Link>
                                <p className="text-white/50">Qty: {item.qty}</p>
                                {item.size && <p className="text-white/50">Size: {item.size}</p>}
                                {item.color && <p className="text-white/50">Color: {item.color}</p>}
                            </div>
                        </div>

                        <h3 className="text-brand-gold text-xl">
                            ₹{Number(item.price || 0).toLocaleString("en-IN")}
                        </h3>
                    </div>
                ))}
            </div>

            <div className="bg-[#111111] rounded-2xl border border-white/10 p-6 mb-8">
                <h2 className="text-2xl font-semibold mb-5">Shipping Address</h2>
                <p>{addr.fullName}</p>
                {addr.phone && <p className="text-white/50">{addr.phone}</p>}
                {addr.line1 && <p className="text-white/50">{addr.line1}</p>}
                {addr.line2 && <p className="text-white/50">{addr.line2}</p>}
                <p className="text-white/50">{[addr.city, addr.state].filter(Boolean).join(", ")}</p>
                {addr.pincode && <p className="text-white/50">{addr.pincode}</p>}
                {addr.country && <p className="text-white/50">{addr.country}</p>}
            </div>

            <div className="bg-[#111111] rounded-2xl border border-white/10 p-6 mb-8">
                <h2 className="text-2xl font-semibold mb-5">Payment</h2>
                <div className="space-y-3">
                    <div className="flex justify-between">
                        <span>Payment Method</span>
                        <span className="uppercase">{order.paymentMethod}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Payment Status</span>
                        <span className="capitalize">{(order.paymentStatus || (order.isPaid ? "paid" : "pending")).replaceAll("_", " ")}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span>₹{Number(order.itemsPrice || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Shipping</span>
                        <span>₹{Number(order.shippingPrice || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Discount</span>
                        <span>₹{Number(order.discountAmount || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Tax</span>
                        <span>₹{Number(order.taxPrice || 0).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between text-brand-gold font-bold text-xl">
                        <span>Total</span>
                        <span>₹{Number(order.totalPrice || 0).toLocaleString("en-IN")}</span>
                    </div>
                </div>
            </div>

            <div className="bg-[#111111] rounded-2xl border border-white/10 p-6">
                <h2 className="text-2xl font-semibold mb-6">Order Timeline</h2>
                <div className="space-y-5">
                    {(order.trackingSteps || []).map((step) => (
                        <div key={step.label} className="flex justify-between items-center">
                            <div>{step.completed ? "✅" : "⏳"} {step.label}</div>
                            <div className="text-sm text-white/50">
                                {step.completedAt && new Date(step.completedAt).toLocaleString("en-IN")}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div className="flex flex-wrap gap-4 mt-10">
                <button
                    type="button"
                    onClick={() => downloadInvoice(order)}
                    className="btn-primary"
                >
                    Download Invoice
                </button>

                <Link to="/shop" className="btn-outline">
                    Buy Again
                </Link>

                {["pending", "confirmed", "packed"].includes(order.status) && (
                    <button
                        type="button"
                        disabled={cancelling}
                        onClick={handleCancel}
                        className="btn-outline text-red-400 disabled:opacity-50"
                    >
                        {cancelling ? "Cancelling..." : "Cancel Order"}
                    </button>
                )}

                <Link to="/orders" className="btn-outline">
                    Back to Orders
                </Link>
            </div>
        </div>
    );
};

export default OrderDetails;
