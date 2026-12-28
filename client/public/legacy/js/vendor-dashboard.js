(() => {
  const api = window.zfApi;
  const byId = id => document.getElementById(id);
  const base = '/marketplace/vendor';
  const nextStatus = { PENDING: 'CONFIRMED', CONFIRMED: 'PROCESSING', PROCESSING: 'SHIPPED', SHIPPED: 'DELIVERED' };
  const labels = { CONFIRMED: 'Confirm order', PROCESSING: 'Start processing', SHIPPED: 'Mark shipped', DELIVERED: 'Mark delivered' };
  const money = value => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);

  function row(title, detail) {
    const element = document.createElement('div');
    element.className = 'td-review-item';
    const name = document.createElement('strong');
    name.textContent = title;
    const meta = document.createElement('p');
    meta.textContent = detail;
    element.append(name, meta);
    return element;
  }
  async function orders() {
    const list = byId('orderList');
    list.textContent = 'Loading orders…';
    const response = await api.get(base + '/orders');
    if (!list.isConnected) return;
    const items = response.data?.data;
    if (!response.ok || !Array.isArray(items)) {
      list.textContent = 'Unable to load orders. Reload to try again.';
      return;
    }
    const groups = new Map();
    for (const item of items) {
      if (!groups.has(item.orderId)) groups.set(item.orderId, []);
      groups.get(item.orderId).push(item);
    }
    byId('statOrders').textContent = [...groups.values()].filter(group => group.some(item =>
      !['DELIVERED', 'CANCELLED', 'REFUNDED'].includes(item.status) &&
      !['CANCELLED', 'REFUNDED'].includes(item.order.status) && item.order.paymentStatus !== 'REFUNDED')).length;
    list.replaceChildren(...Array.from(groups, ([id, group]) => {
      const order = group[0].order;
      const orderStatus = [...new Set(group.map(item => item.status))].join(', ');
      const element = row('Order ' + id, group.map(item => item.quantity + ' × ' + item.product.name).join(', '));
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      status.textContent = ['CANCELLED', 'REFUNDED'].includes(order.status) || order.paymentStatus === 'REFUNDED'
        ? 'Order ' + (order.paymentStatus === 'REFUNDED' ? 'REFUNDED' : order.status) : orderStatus;
      element.append(status);
      if(order.shippingAddress && !['CANCELLED','REFUNDED'].includes(order.status)){
        const address=document.createElement('p');
        address.textContent='Ship to '+order.shippingAddress;
        element.append(address);
      }
      const next = nextStatus[orderStatus];
      if (next && !['CANCELLED', 'REFUNDED'].includes(order.status) && order.paymentStatus !== 'REFUNDED'
          && (order.paymentStatus === 'PAID' || order.paymentMethod === 'COD')) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-primary xs';
        button.textContent = labels[next];
        button.onclick = async () => {
          button.disabled = true;
          const result = await api.patch(base + '/orders/' + encodeURIComponent(id), { status: next });
          if (!button.isConnected) return;
          if (result.ok) await orders();
          else {
            status.textContent = result.error || 'Order update failed.';
            button.disabled = false;
          }
        };
        element.append(button);
      }
      return element;
    }));
    if (!groups.size) list.textContent = 'No marketplace orders yet.';
  }
  async function sales() {
    const list = byId('payoutBreakdown');
    list.textContent = 'Loading sales…';
    const response = await api.get(base + '/sales');
    if (!list.isConnected) return;
    const sales = response.data?.data;
    if (!response.ok || !Number.isFinite(sales?.totalRevenue)) {
      list.textContent = 'Unable to load paid sales.';
      return;
    }
    byId('statEarnings').textContent = money(sales.totalRevenue);
    const ledger = await api.get(base + '/ledger');
    if (!list.isConnected) return;
    const result = ledger.data?.data;
    if (!ledger.ok || !Array.isArray(result?.entries)) {
      list.textContent = 'Unable to load the settlement ledger.';
      return;
    }
    const summary = row('Net recorded sales', 'PKR ' + result.netRecordedSales);
    const transferred = row('Recorded transfers', 'PKR ' + result.recordedTransfers);
    list.replaceChildren(summary, ...result.entries.map(entry => row(
      entry.kind === 'REFUND' ? 'Refund' : 'Paid sale',
      'PKR ' + entry.amount + ' · ' + new Date(entry.createdAt).toLocaleDateString() + ' · Item ' + entry.orderItemId,
    )), transferred, ...result.settlements.map(settlement => row(
      'Settlement ' + settlement.reference,
      'PKR ' + settlement.amount + ' · ' + new Date(settlement.settledAt).toLocaleDateString(),
    )));
  }
  document.addEventListener('DOMContentLoaded', () => {
    const list = byId('orderList');
    if (!list || list.dataset.initialized) return;
    list.dataset.initialized = 'true';
    byId('verificationList').textContent = 'Document review details are not available in this dashboard.';

    orders();
    sales();
  });
})();
