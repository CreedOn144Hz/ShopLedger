const { test } = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function compare(order) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  return { checkout, printed };
}

function amounts({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

test('CURRENT BEHAVIOUR: #1001 invoice uses mixed HSN slabs', () => {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Dal', price: 165, qty: 2, hsn: '0713', gstRate: undefined },
      { name: 'Ghee', price: 280, qty: 1, hsn: '0405', gstRate: undefined },
    ],
  };
  const { checkout, printed } = compare(order);

  assert.deepEqual(amounts(printed), {
    subtotal: 610, discount: 0, tax: 50.1, cgst: 25.05, sgst: 25.05, total: 660.1,
  });
  assert.deepEqual(printed.rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]), [
    [5, 16.5], [12, 33.6],
  ]);
  assert.deepEqual(checkout.lines.map(({ gstPercent, tax }) => [gstPercent, tax]), [
    [5, 16.5], [12, 33.6],
  ]);
  assert.deepEqual(amounts(checkout), {
    subtotal: 610, discount: 0, tax: 50.1, cgst: 25.05, sgst: 25.05, total: 660.1,
  });
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before GST', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [{ name: 'Rice', price: 510, qty: 2, hsn: '1006', gstRate: 5 }],
  };
  const { checkout, printed } = compare(order);

  assert.deepEqual(amounts(printed), {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
  });
  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.rows[0].lineTax, 45.9);
  assert.deepEqual(amounts(checkout), {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
  });
});

test('CURRENT BEHAVIOUR: #1004 invoice applies the SAVE10 cap', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [{ name: 'Rice', price: 560, qty: 4, hsn: '1006', gstRate: 5 }],
  };
  const { checkout, printed } = compare(order);

  assert.deepEqual(amounts(printed), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
  });
  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.rows[0].lineTax, 104.5);
  assert.deepEqual(amounts(checkout), {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
  });
});

test('CURRENT BEHAVIOUR: #1008 all-18% order without a coupon matches checkout', () => {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', price: 150, qty: 2, hsn: '0902', gstRate: undefined },
      { name: 'Coffee', price: 200, qty: 1, hsn: '0901', gstRate: undefined },
    ],
  };
  const { checkout, printed } = compare(order);

  assert.deepEqual(amounts(printed), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
  });
  assert.deepEqual(printed.rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]), [
    [18, 54], [18, 36],
  ]);
  assert.deepEqual(amounts(checkout), amounts(printed));
  assert.deepEqual(checkout.lines.map(({ gstPercent, tax }) => [gstPercent, tax]), [
    [18, 54], [18, 36],
  ]);
});

test('invoice matches checkout for mixed HSN slabs and a capped SAVE10 discount', () => {
  const order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 560, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 1120, qty: 1, hsn: '0405' },
    ],
  };
  const { checkout, printed } = compare(order);

  assert.deepEqual(amounts(checkout), {
    subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65,
  });
  assert.deepEqual(amounts(printed), amounts(checkout));
  assert.deepEqual(printed.rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]), [
    [5, 52.25], [12, 125.4],
  ]);
});
