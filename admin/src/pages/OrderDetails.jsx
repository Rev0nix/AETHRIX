import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Topbar from "../components/Topbar";
import { adminService } from "../services/adminService";

const OrderDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [order, setOrder] = useState(null);
    const [status, setStatus] = useState("");
    const [courier, setCourier] = useState("");
    const [trackingNumber, setTrackingNumber] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        adminService.getOrderById(id)
            .then((data) => {
                setOrder(data);
                setStatus(data.status);
                setCourier(data.courier || "");
                setTrackingNumber(data.trackingNumber || "");
            })
            .catch((err) => {
                console.error(err);
                setError(err.message || "Failed to load order.");
            });
    }, [id]);

    if (error) {
        return <div className="p-8 text-red-400">{error}</div>;
    }

    if (!order) {
        return <div className="p-8">Loading...</div>;
    }

    const updateOrderStatus = async () => {
        try {
            const updated = await adminService.updateOrderStatus(id, {
                status,
                courier,
                trackingNumber,
            });
            setOrder(updated);
            setStatus(updated.status);
            setCourier(updated.courier || "");
            setTrackingNumber(updated.trackingNumber || "");

            alert("Order updated successfully!");
        } catch (err) {
            console.error(err);
            alert(err.message || "Failed to update order.");
        }
    };

    const addr = order.shippingAddress || {};

    return (
        <div>
            <Topbar title={`Order ${order.orderNumber}`} />

            <div className="grid lg:grid-cols-3 gap-6">
                {/* Left */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Customer */}
                    <div className="bg-base-900 border border-white/10 rounded-xl p-6">
                        <h2 className="text-xl font-bold mb-4">Customer</h2>
                        <p>{order.user?.name || addr.fullName || "Customer"}</p>
                        <p className="text-white/60">{order.user?.email || "—"}</p>

                        <div className="flex gap-3 mt-4">
                            {order.user?.email && (
                                <a
                                    href={`mailto:${order.user.email}`}
                                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm"
                                >
                                    Email
                                </a>
                            )}

                            {addr.phone && (
                                <a
                                    href={`tel:${addr.phone}`}
                                    className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-sm"
                                >
                                    Call
                                </a>
                            )}
                        </div>
                    </div>

                    {/* Shipping Address */}
                    <div className="bg-base-900 border border-white/10 rounded-xl p-6">
                        <h2 className="text-xl font-bold mb-4">Shipping Address</h2>
                        <div className="text-sm text-white/75 space-y-1">
                            <p className="font-semibold text-white">{addr.fullName || "—"}</p>
                            {addr.phone && <p>{addr.phone}</p>}
                            {addr.line1 && <p>{addr.line1}</p>}
                            {addr.line2 && <p>{addr.line2}</p>}
                            <p>{[addr.city, addr.state].filter(Boolean).join(", ")}</p>
                            {addr.pincode && <p>PIN: {addr.pincode}</p>}
                            {addr.country && <p>{addr.country}</p>}
                        </div>
                    </div>

                    {/* Products */}
                    <div className="bg-base-900 border border-white/10 rounded-xl p-6">
                        <h2 className="text-xl font-bold mb-4">Products</h2>

                        {(order.orderItems || order.items || []).map((item, idx) => (
                            <div
                                key={`${item.product || item._id}-${idx}`}
                                className="flex items-center gap-4 border border-white/10 rounded-xl p-4 mb-4 last:mb-0"
                            >
                                <img
                                    src={item.image || "https://placehold.co/80x80"}
                                    alt={item.name}
                                    className="w-20 h-20 rounded-lg object-cover"
                                />

                                <div className="flex-1">
                                    <h3 className="font-semibold">{item.name}</h3>
                                    <p className="text-white/50 mt-1">Qty : {item.qty}</p>
                                    {item.size && <p className="text-white/50">Size : {item.size}</p>}
                                    {item.color && <p className="text-white/50">Color : {item.color}</p>}
                                </div>

                                <div className="text-right">
                                    <div className="font-bold text-lg">₹{item.price}</div>
                                    <div className="text-white/50 text-sm">
                                        ₹{(item.price || 0) * (item.qty || 0)}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Right */}
                <div className="space-y-6">
                    {/* Order Information */}
                    <div className="bg-base-900 border border-white/10 rounded-xl p-6">
                        <h2 className="text-xl font-bold mb-5">Order Information</h2>

                        <div className="space-y-3">
                            <div className="flex justify-between">
                                <span className="text-white/50">Order No</span>
                                <span>{order.orderNumber}</span>
                            </div>

                            <div className="flex justify-between">
                                <span className="text-white/50">Status</span>
                                <span className="capitalize bg-blue-500/10 text-blue-400 px-3 py-1 rounded-full text-xs">
                                    {order.status.replaceAll("_", " ")}
                                </span>
                            </div>

                            <div className="mt-5">
                                <label className="text-sm text-white/50 block mb-2">Update Status</label>
                                <select
                                    value={status}
                                    onChange={(e) => setStatus(e.target.value)}
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2"
                                >
                                    <option value="pending">Pending</option>
                                    <option value="confirmed">Confirmed</option>
                                    <option value="packed">Packed</option>
                                    <option value="shipped">Shipped</option>
                                    <option value="out_for_delivery">Out for Delivery</option>
                                    <option value="delivered">Delivered</option>
                                    <option value="cancelled">Cancelled</option>
                                </select>
                            </div>

                            <div className="flex justify-between">
                                <span className="text-white/50">Payment</span>
                                <span
                                    className={`${
                                        (order.paymentStatus || (order.isPaid ? "paid" : "pending")) === "paid"
                                            ? "text-green-400"
                                            : "text-yellow-400"
                                    } capitalize`}
                                >
                                    {(order.paymentStatus || (order.isPaid ? "paid" : "pending")).replaceAll("_", " ")}
                                </span>
                            </div>

                            <div className="flex justify-between">
                                <span className="text-white/50">Method</span>
                                <span className="uppercase">{order.paymentMethod}</span>
                            </div>

                            <div className="flex justify-between">
                                <span className="text-white/50">Ordered On</span>
                                <span>{new Date(order.createdAt).toLocaleString()}</span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={updateOrderStatus}
                            className="mt-5 mb-4 w-full bg-accent hover:bg-accent-dim rounded-lg py-2 font-semibold"
                        >
                            Save Status
                        </button>

                        <div className="flex justify-between text-sm py-1">
                            <span className="text-white/50">Courier</span>
                            <span>{order.courier || "-"}</span>
                        </div>

                        <div className="flex justify-between text-sm py-1">
                            <span className="text-white/50">Tracking No.</span>
                            <span>{order.trackingNumber || "-"}</span>
                        </div>

                        <input
                            placeholder="Courier Name"
                            value={courier}
                            onChange={(event) => setCourier(event.target.value)}
                            className="mt-3 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-accent"
                        />

                        <input
                            placeholder="Tracking Number"
                            value={trackingNumber}
                            onChange={(event) => setTrackingNumber(event.target.value)}
                            className="mt-3 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-accent"
                        />
                    </div>

                    {/* Summary */}
                    <div className="bg-base-900 border border-white/10 rounded-xl p-6">
                        <h2 className="text-xl font-bold mb-4">Summary</h2>
                        <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-white/60">Items</span>
                                <span>₹{Number(order.itemsPrice || 0).toLocaleString("en-IN")}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-white/60">Shipping</span>
                                <span>₹{Number(order.shippingPrice || 0).toLocaleString("en-IN")}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-white/60">Discount</span>
                                <span>-₹{Number(order.discountAmount || 0).toLocaleString("en-IN")}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-white/60">Tax</span>
                                <span>₹{Number(order.taxPrice || 0).toLocaleString("en-IN")}</span>
                            </div>
                            <hr className="border-white/10" />
                            <div className="flex justify-between font-bold text-lg">
                                <span>Total</span>
                                <span>₹{Number(order.totalPrice || 0).toLocaleString("en-IN")}</span>
                            </div>
                        </div>
                    </div>

                    {/* Tracking */}
                    <div className="bg-base-900 border border-white/10 rounded-xl p-6">
                        <h2 className="text-xl font-bold mb-4">Tracking</h2>
                        <div className="space-y-3 text-sm">
                            {(order.trackingSteps || []).map((step) => (
                                <div key={step.label} className="flex justify-between items-center">
                                    <span className={step.completed ? "text-white" : "text-white/40"}>
                                        {step.completed ? "✓" : "○"} {step.label}
                                    </span>
                                    <span className="text-xs text-white/40">
                                        {step.completedAt ? new Date(step.completedAt).toLocaleDateString("en-IN") : "Pending"}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="bg-base-900 border border-white/10 rounded-xl p-6">
                        <h2 className="text-lg font-bold mb-4">Actions</h2>
                        <div className="grid gap-3">
                            <button
                                type="button"
                                onClick={() => navigate(`/invoice/${order._id}`)}
                                className="bg-green-600 hover:bg-green-700 rounded-lg py-2"
                            >
                                Print Invoice
                            </button>

                            {order.user?.email && (
                                <a
                                    href={`mailto:${order.user.email}`}
                                    className="rounded-lg bg-blue-600 py-2 text-center hover:bg-blue-700"
                                >
                                    Send Email
                                </a>
                            )}

                            <button
                                type="button"
                                onClick={updateOrderStatus}
                                className="bg-yellow-600 hover:bg-yellow-700 rounded-lg py-2"
                            >
                                Update Tracking
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default OrderDetails;
