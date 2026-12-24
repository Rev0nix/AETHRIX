/**
 * AETHRIX Tax Invoice Generator
 * Generates an authentic, print-ready Tax Invoice using available order data
 * and triggers the browser's native Print / Save-as-PDF dialog.
 */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return ch;
    }
  });
}

export function buildInvoiceHtml(order) {
  const orderNumber = escapeHtml(order.orderNumber || 'AETHRIX-ORDER');
  const orderDate = escapeHtml(
    order.createdAt
      ? new Date(order.createdAt).toLocaleDateString('en-IN', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
      : new Date().toLocaleDateString('en-IN')
  );
  const orderStatus = escapeHtml(order.status ? String(order.status).toUpperCase() : 'CONFIRMED');

  const customerName = escapeHtml(
    order.shippingAddress?.fullName || order.user?.name || 'Valued Customer'
  );
  const phone = escapeHtml(order.shippingAddress?.phone || '');
  const email = escapeHtml(order.user?.email || '');
  const addressLine1 = escapeHtml(order.shippingAddress?.line1 || '');
  const addressLine2 = escapeHtml(order.shippingAddress?.line2 || '');
  const city = escapeHtml(order.shippingAddress?.city || '');
  const state = escapeHtml(order.shippingAddress?.state || '');
  const pincode = escapeHtml(order.shippingAddress?.pincode || '');
  const country = escapeHtml(order.shippingAddress?.country || 'India');

  const paymentMethod = escapeHtml((order.paymentMethod || 'COD').toUpperCase());
  const paymentStatus = escapeHtml((order.paymentStatus || (order.isPaid ? 'PAID' : 'PENDING')).toUpperCase());

  const items = Array.isArray(order.items) ? order.items : [];
  const itemsPrice = Number(order.itemsPrice || 0);
  const shippingPrice = Number(order.shippingPrice || 0);
  const discountAmount = Number(order.discountAmount || 0);
  const totalPrice = Number(order.totalPrice || 0);

  const itemsRowsHtml = items
    .map((item, index) => {
      const unitPrice = Number(item.price || 0);
      const qty = Number(item.qty || 1);
      const lineTotal = unitPrice * qty;
      const safeName = escapeHtml(item.name || 'Product');
      const variantDetails = escapeHtml(
        [item.size ? `Size: ${item.size}` : '', item.color ? `Color: ${item.color}` : '']
          .filter(Boolean)
          .join(' | ')
      );

      return `
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center; color: #6b7280;">${index + 1}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
            <div style="font-weight: 600; color: #111;">${safeName}</div>
            ${variantDetails ? `<div style="font-size: 11px; color: #6b7280; margin-top: 2px;">${variantDetails}</div>` : ''}
          </td>
          <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${qty}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: right;">₹${unitPrice.toLocaleString('en-IN')}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: right; font-weight: 600;">₹${lineTotal.toLocaleString('en-IN')}</td>
        </tr>
      `;
    })
    .join('');

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <title>Tax Invoice - ${orderNumber}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          color: #111827;
          background: #f9fafb;
          padding: 32px 16px;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .container {
          max-width: 820px;
          margin: 0 auto;
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          padding: 40px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.06);
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          border-bottom: 2px solid #2D493B;
          padding-bottom: 24px;
          margin-bottom: 28px;
        }
        .brand-title {
          font-size: 30px;
          font-weight: 800;
          letter-spacing: 0.25em;
          color: #171717;
        }
        .brand-gold { color: #2D493B; }
        .company-meta {
          font-size: 12px;
          color: #6b7280;
          margin-top: 6px;
          line-height: 1.6;
        }
        .invoice-title-block { text-align: right; }
        .invoice-title {
          font-size: 24px;
          font-weight: 800;
          color: #A31C1B;
          letter-spacing: 0.05em;
        }
        .invoice-meta {
          font-size: 13px;
          color: #4b5563;
          margin-top: 6px;
          line-height: 1.6;
        }
        .grid-2 {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 28px;
          margin-bottom: 32px;
          padding: 16px 20px;
          background: #f9fafb;
          border-radius: 12px;
          border: 1px solid #f3f4f6;
        }
        .info-col h3 {
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.15em;
          color: #9ca3af;
          margin-bottom: 8px;
          font-weight: 700;
        }
        .info-col p {
          font-size: 13px;
          color: #374151;
          line-height: 1.5;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 28px;
          font-size: 13px;
        }
        th {
          background-color: #f3f4f6;
          color: #374151;
          padding: 12px;
          font-weight: 700;
          text-transform: uppercase;
          font-size: 11px;
          letter-spacing: 0.08em;
          border-bottom: 1px solid #e5e7eb;
        }
        .totals-wrapper {
          display: flex;
          justify-content: flex-end;
          margin-bottom: 32px;
        }
        .totals-table {
          width: 320px;
        }
        .totals-row {
          display: flex;
          justify-content: space-between;
          padding: 6px 0;
          font-size: 13px;
          color: #4b5563;
        }
        .totals-grand {
          border-top: 2px solid #171717;
          margin-top: 8px;
          padding-top: 10px;
          font-size: 18px;
          font-weight: 800;
          color: #171717;
        }
        .notice {
          border-top: 1px solid #e5e7eb;
          padding-top: 24px;
          text-align: center;
          font-size: 11px;
          color: #9ca3af;
          line-height: 1.6;
        }
        .action-bar {
          margin-bottom: 20px;
          display: flex;
          justify-content: flex-end;
          gap: 12px;
        }
        .btn {
          padding: 10px 20px;
          border-radius: 8px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          border: none;
        }
        .btn-print {
          background: #2D493B;
          color: #f2f1ec;
        }
        .btn-close {
          background: #e5e7eb;
          color: #374151;
        }
        @media print {
          body { background: #fff; padding: 0; }
          .container { border: none; box-shadow: none; padding: 0; }
          .action-bar { display: none !important; }
        }
      </style>
    </head>
    <body>
      <div class="action-bar no-print">
        <button class="btn btn-close" onclick="window.close()">Close</button>
        <button class="btn btn-print" onclick="window.print()">Print / Save as PDF</button>
      </div>

      <div class="container">
        <div class="header">
          <div>
            <div class="brand-title">AETH<span class="brand-gold">RIX</span></div>
            <div class="company-meta">
              AETHRIX Luxury Retail & Lifestyle<br />
              Bangalore, Karnataka, India<br />
              Email: aethrixofficial.in@gmail.com | Phone: +91 9686493855
            </div>
          </div>

          <div class="invoice-title-block">
            <div class="invoice-title">TAX INVOICE</div>
            <div class="invoice-meta">
              <strong>Invoice No:</strong> ${orderNumber}<br />
              <strong>Order Date:</strong> ${orderDate}<br />
              <strong>Status:</strong> ${orderStatus}
            </div>
          </div>
        </div>

        <div class="grid-2">
          <div class="info-col">
            <h3>Billed & Shipped To</h3>
            <p style="font-weight: 600; color: #111;">${customerName}</p>
            ${phone ? `<p>Phone: ${phone}</p>` : ''}
            ${email ? `<p>Email: ${email}</p>` : ''}
            <p>${addressLine1}${addressLine2 ? `, ${addressLine2}` : ''}</p>
            <p>${city}${state ? `, ${state}` : ''}${pincode ? ` - ${pincode}` : ''}</p>
            <p>${country}</p>
          </div>

          <div class="info-col">
            <h3>Payment Summary</h3>
            <p><strong>Payment Method:</strong> ${paymentMethod}</p>
            <p><strong>Payment Status:</strong> ${paymentStatus}</p>
            <p><strong>Currency:</strong> INR (₹)</p>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 40px; text-align: center;">#</th>
              <th style="text-align: left;">Product Item</th>
              <th style="width: 70px; text-align: center;">Qty</th>
              <th style="width: 110px; text-align: right;">Unit Price</th>
              <th style="width: 120px; text-align: right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRowsHtml}
          </tbody>
        </table>

        <div class="totals-wrapper">
          <div class="totals-table">
            <div class="totals-row">
              <span>Items Subtotal</span>
              <span>₹${itemsPrice.toLocaleString('en-IN')}</span>
            </div>
            <div class="totals-row">
              <span>Shipping Charges</span>
              <span>${shippingPrice === 0 ? 'FREE' : `₹${shippingPrice.toLocaleString('en-IN')}`}</span>
            </div>
            ${
              discountAmount > 0
                ? `<div class="totals-row" style="color: #059669;">
                    <span>Coupon Discount</span>
                    <span>−₹${discountAmount.toLocaleString('en-IN')}</span>
                   </div>`
                : ''
            }
            <div class="totals-row totals-grand">
              <span>Grand Total</span>
              <span>₹${totalPrice.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        <div class="notice">
          <p>Thank you for shopping with AETHRIX.</p>
          <p>This is a computer-generated tax invoice and requires no physical signature.</p>
        </div>
      </div>

      <script>
        window.addEventListener('DOMContentLoaded', () => {
          setTimeout(() => {
            window.print();
          }, 300);
        });
      </script>
    </body>
    </html>
  `;
}

export const downloadInvoice = (order) => {
  if (!order) return;
  const invoiceHtml = buildInvoiceHtml(order);

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(invoiceHtml);
    printWindow.document.close();
    printWindow.focus();
  } else {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow.document;
    frameDoc.open();
    frameDoc.write(invoiceHtml);
    frameDoc.close();
    iframe.contentWindow.focus();
    setTimeout(() => {
      iframe.contentWindow.print();
      document.body.removeChild(iframe);
    }, 400);
  }
};
