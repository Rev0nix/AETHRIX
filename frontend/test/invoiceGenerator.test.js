import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, buildInvoiceHtml } from '../src/utils/invoiceGenerator.js';

test('invoiceGenerator: escapes HTML special characters and script/image injection payloads', () => {
  assert.equal(
    escapeHtml('<script>alert("xss")</script> & \'quote\''),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;quote&#39;'
  );

  const html = buildInvoiceHtml({
    orderNumber: 'AX<script>alert(1)</script>',
    status: 'confirmed',
    shippingAddress: {
      fullName: '<img src=x onerror=alert(1)>',
      line1: '12 <Main> & St',
      city: 'Blr',
      state: 'KA',
      pincode: '560001',
    },
    user: { email: 'a@b.com' },
    items: [{ name: '<b>Bad Product</b>', qty: 1, price: 500, size: 'M<script>' }],
    itemsPrice: 500,
    shippingPrice: 99,
    discountAmount: 0,
    totalPrice: 599,
  });

  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(!html.includes('<img src=x onerror=alert(1)>'));
  assert.ok(!html.includes('<b>Bad Product</b>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('12 &lt;Main&gt; &amp; St'));
  assert.ok(html.includes('&lt;b&gt;Bad Product&lt;/b&gt;'));
});
