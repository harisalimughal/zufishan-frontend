(() => {
  const byId = id => document.getElementById(id);
  const grid = byId('productGrid');
  const api = window.zfApi;
  const catalogueStatus = byId('marketplaceStatus');
  const cartStatus = byId('cartStatus');
  const checkout = byId('checkoutBtn');
  const previous = byId('productPrevious');
  const next = byId('productNext');
  const pageSize = 12;
  let page = 0;
  let updating = false;
  let cartHasItems = false;
  const money = amount => new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PKR' }).format(Number(amount));

  function node(tag, label, className) {
    const element = document.createElement(tag);
    element.textContent = label;
    if (className) element.className = className;
    return element;
  }
  function button(label, onClick, className) {
    const element = node('button', label, className);
    element.type = 'button';
    element.onclick = onClick;
    return element;
  }
  function actionState() {
    grid.querySelectorAll('button').forEach(button => { button.disabled = updating || button.dataset.soldOut === 'true'; });
    byId('cartItems').querySelectorAll('button').forEach(button => { button.disabled = updating; });
    checkout.disabled = updating || !cartHasItems;
  }
  async function updateCart() {
    if (!api.getToken()) {
      byId('cartItems').replaceChildren();
      const signIn = node('a', 'Sign in to shop');
      signIn.href = '/login';
      byId('cartItems').append(signIn);
      return;
    }
    const response = await api.get('/marketplace/cart');
    if (!grid.isConnected) return;
    const cart = response.data?.data;
    if (!response.ok || !Array.isArray(cart?.items)) {
      cartStatus.textContent = response.error || 'Unable to load your cart.';
      return;
    }
    cartHasItems = cart.items.length > 0;
    byId('cartCount').textContent = cart.totalQuantity;
    byId('cartTotal').textContent = money(cart.totalAmount);
    byId('cartItems').replaceChildren(...cart.items.map(item => {
      const row = node('div', '', 'cart-line');
      const info = node('div', '');
      info.append(node('strong', item.product.name), node('p', item.quantity + ' × ' + money(Number(item.product.discountPrice ?? item.product.price)+Number(item.product.deliveryFee))+" incl. delivery"));
      row.append(info, button('Remove', () => mutate(() => api.delete('/marketplace/cart/items/' + encodeURIComponent(item.id))), 'remove-line'));
      return row;
    }));
    if (!cartHasItems) byId('cartItems').textContent = 'Your cart is empty.';
    actionState();
  }
  function openCart() {
    byId('cartDrawer').classList.add('open');
    byId('cartOverlay').classList.add('open');
  }
  function closeCart() {
    byId('cartDrawer').classList.remove('open');
    byId('cartOverlay').classList.remove('open');
  }
  async function mutate(request, placingOrder = false) {
    if (updating) return;
    if (!api.getToken()) {
      openCart();
      await updateCart();
      return;
    }
    updating = true;
    actionState();
    cartStatus.textContent = placingOrder ? 'Placing order…' : 'Updating cart…';
    try {
      const response = await request();
      if (!grid.isConnected) return;
      if (!response.ok) {
        cartStatus.textContent = response.error || 'The request failed. Try again.';
        return;
      }
      cartStatus.textContent = placingOrder
        ? 'Order received: ' + response.data.data.confirmationCode + '. A confirmation is queued for your account email.'
        : 'Cart updated.';
      if (placingOrder) byId('shippingAddress').value = '';
      await updateCart();
      if (placingOrder) await Promise.all([products(),orders()]);
    } finally {
      updating = false;
      if (grid.isConnected) actionState();
    }
  }
  async function orders(){
    const root=byId('buyerOrders');
    if(!api.getToken()||!root) return;
    const r=await api.get('/marketplace/orders/buyer');
    if(!r.ok || !Array.isArray(r.data?.data)){root.textContent='Could not load orders.';return;}
    root.replaceChildren(node('h2','My orders'));
    if(!r.data.data.length) root.append(node('p','No orders yet.'));
    if(!r.data.data.length) return;
    const table=node('table','', 'purchase-table');
    table.setAttribute('aria-label','My orders');
    const head=table.createTHead().insertRow();
    const labels=['Order','Items & fulfillment','Payment','Total','Action'];
    for(const label of labels){const th=node('th',label);th.scope='col';head.append(th);}
    const rows=table.createTBody();
    root.append(table);
    for(const order of r.data.data){
      const tr=rows.insertRow();
      const [reference,items,payment,total,row]=labels.map(label=>{
        const cell=tr.insertCell();cell.dataset.label=label;return cell;
      });
      const finalStatus=order.paymentStatus==='REFUNDED'?'REFUNDED':order.status;
      const closed=['CANCELLED','REFUNDED'].includes(finalStatus);
      reference.append(node('strong',order.confirmationCode),node('small',new Date(order.createdAt).toLocaleDateString()));
      const state=closed?finalStatus:order.paymentStatus;
      payment.append(node('span',state.toLowerCase(),'order-state state-'+state));
      total.textContent=money(order.totalAmount);
      for(const item of order.items) {
        const line=node('div',item.quantity+' × '+item.product.name);
        line.append(node('small',(closed?finalStatus:item.status).toLowerCase()));
        items.append(line);
      }
      if(!closed && order.paymentStatus!=='PAID' && ['PENDING','CONFIRMED'].includes(order.status) &&
        order.items.every(i=>['PENDING','CONFIRMED'].includes(i.status))){
        row.append(button('Cancel order',async e=>{
          if(!confirm('Cancel this order and return its items to stock?')) return;
          e.currentTarget.disabled=true;
          const result=await api.patch('/marketplace/orders/'+order.id+'/cancel',{});
          if(result.ok) await Promise.all([orders(),products()]);
          else row.append(node('p',result.error||'Cannot cancel this order.'));
        },'btn btn-ghost'));
      }
      if(!row.childElementCount) row.textContent='—';
    }
  }
  orders();
  async function products() {
    previous.disabled = next.disabled = true;
    catalogueStatus.textContent = 'Loading products…';
    const response = await api.get('/marketplace/products', { skip: page * pageSize, take: pageSize });
    if (!grid.isConnected) return;
    const data = response.data?.data;
    if (!response.ok || !Array.isArray(data?.items)) {
      catalogueStatus.textContent = 'Unable to load products. Reload to retry.';
      return;
    }
    catalogueStatus.textContent = data.items.length ? '' : 'No products available.';
    grid.replaceChildren(...data.items.map(product => {
      const card = node('article', '', 'product-card');
      const body = node('div', '', 'product-body');
      const quantity=node('input','');
      quantity.type='number';quantity.min='1';quantity.max=String(product.stock);quantity.value='1';quantity.required=true;
      quantity.setAttribute('aria-label','Quantity for '+product.name);
      quantity.disabled=product.stock<=0;
      const add = button(product.stock > 0 ? 'Add to cart' : 'Out of stock', () => {
        if(!quantity.reportValidity()) return;
        openCart();
        mutate(() => api.post('/marketplace/cart/items', { productId: product.id, quantity: quantity.valueAsNumber }));
      }, 'add-btn');
      add.dataset.soldOut = String(product.stock <= 0);
      body.append(node('div', product.name, 'product-name'), node('p', product.vendor?.businessName || ''),
        node('span', money(product.discountPrice ?? product.price), 'price'), quantity, add);
      const gallery=node('div','','listing-images');
      for(const photo of product.images||[]){
        if(!/^(https:\/\/|data:image\/jpeg;base64,)/.test(photo.imageUrl)) continue;
        const image=node('img',''); image.alt=product.name; image.src=photo.imageUrl;
        image.loading='lazy'; image.decoding='async';
        gallery.append(image);
      }
      if(!gallery.childElementCount) gallery.append(node('span',product.name.slice(0,1).toUpperCase(),'listing-initial'));
      card.append(gallery);
      const description=node('p','','listing-description');
      description.style.whiteSpace='pre-line';
      for(const part of product.description.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)){
        if(/^\*\*[^*]+\*\*$/.test(part)) description.append(node('strong',part.slice(2,-2)));
        else if(/^\*[^*]+\*$/.test(part)) description.append(node('em',part.slice(1,-1)));
        else description.append(part);
      }
      body.append(description,node('p',product.stock+' available · Delivery per unit '+money(product.deliveryFee)));
      const foot=node('div','','product-foot');
      const label=node('label','Qty'); label.append(quantity);
      foot.append(label,add);
      body.append(body.querySelector('.price'),foot);
      card.append(body);
      return card;
    }));
    previous.parentElement.hidden=data.total<=pageSize;
    previous.disabled = page === 0;
    next.disabled = (page + 1) * pageSize >= data.total;
    actionState();
  }
  checkout.addEventListener('click', () => {
    const address = byId('shippingAddress');
    if (address.value.trim().length < 3) {
      cartStatus.textContent = 'Enter a shipping address.';
      address.focus();
      return;
    }
    mutate(() => api.post('/marketplace/orders/checkout', { shippingAddress: address.value.trim(), paymentMethod: 'COD' }), true);
  });
  previous.onclick = () => { page--; products(); };
  next.onclick = () => { page++; products(); };
  byId('cartToggle').onclick = () => { openCart(); updateCart(); };
  byId('cartClose').onclick = closeCart;
  byId('cartOverlay').onclick = closeCart;
  actionState();
  products();
  updateCart();
})();
