(() => {
  const state = {
    token: sessionStorage.getItem('clarina_admin_token') || '',
    view: 'dashboard',
    orderStatusFilter: 'All',
    orderSearch: '',
    data: {
      stats: {},
      orders: [],
      products: [],
      banners: [],
      settings: {}
    },
    editingProductImages: [],
    lastOrderCount: null,
    pollTimer: null
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMoney(amount) {
    const cur = state.data.settings.currency || 'Rs.';
    return `${cur} ${Number(amount || 0).toLocaleString('en-PK')}`;
  }

  function showToast(msg) {
    const el = $('adminToast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add('hidden'), 3000);
  }

  async function apiFetch(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401) {
      handleLogout(true);
      throw new Error('Session expired. Please sign in again.');
    }
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || 'Request failed');
    }
    return json;
  }

  function showWorkspace() {
    $('loginScreen').classList.add('hidden');
    $('adminWorkspace').classList.remove('hidden');
    loadDashboard();
    clearInterval(state.pollTimer);
    state.pollTimer = setInterval(() => loadDashboard(true), 12000);
  }

  function handleLogout(silent = false) {
    clearInterval(state.pollTimer);
    if (!silent && state.token) {
      fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${state.token}` }
      }).catch(() => {});
    }
    state.token = '';
    sessionStorage.removeItem('clarina_admin_token');
    $('adminWorkspace').classList.add('hidden');
    $('loginScreen').classList.remove('hidden');
  }

  async function loadDashboard(isPoll = false) {
    try {
      const data = await apiFetch('/api/admin/dashboard');
      if (isPoll && state.lastOrderCount !== null && data.orders.length > state.lastOrderCount) {
        showToast(`New order received! (${data.orders[0].id})`);
      }
      state.lastOrderCount = data.orders.length;
      state.data = data;

      $('lastSyncedText').textContent = `Last synced: ${new Date().toLocaleTimeString()}`;
      renderAll();
    } catch (err) {
      if (!isPoll) showToast(err.message);
    }
  }

  function switchView(viewName) {
    state.view = viewName;
    document.querySelectorAll('.admin-view').forEach((v) => v.classList.add('hidden'));
    $(`view-${viewName}`).classList.remove('hidden');
    document.querySelectorAll('.nav-item').forEach((n) => {
      n.classList.toggle('active', n.dataset.view === viewName);
    });
    const titles = {
      dashboard: 'Dashboard',
      orders: 'Orders (Receive & Fulfill)',
      products: 'Products Catalog',
      settings: 'Banners & Store Settings'
    };
    $('viewTitle').textContent = titles[viewName] || 'Admin';
  }

  function renderAll() {
    const { stats, orders } = state.data;
    const badge = $('pendingOrdersBadge');
    if (stats.pendingOrders > 0) {
      badge.textContent = stats.pendingOrders;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }

    renderStats(stats);
    renderOrdersTable(orders.slice(0, 8), $('recentOrdersTable'), true);
    renderFilteredOrders();
    renderProductsTable();
    renderSettingsForm();
  }

  function renderStats(stats) {
    $('statsGrid').innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Total Revenue</div>
        <div class="stat-value">${formatMoney(stats.totalRevenue || 0)}</div>
        <div class="stat-sub">Excluding cancelled orders</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Pending Orders</div>
        <div class="stat-value">${stats.pendingOrders || 0}</div>
        <div class="stat-sub">Total orders: ${stats.totalOrders || 0}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Delivered Orders</div>
        <div class="stat-value">${stats.deliveredOrders || 0}</div>
        <div class="stat-sub">Shipped: ${stats.shippedOrders || 0}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Active Products</div>
        <div class="stat-value">${stats.totalProducts || 0}</div>
        <div class="stat-sub">Low stock alerts: ${stats.lowStockProducts || 0}</div>
      </div>
    `;
  }

  function renderFilteredOrders() {
    const q = state.orderSearch.trim().toLowerCase();
    const list = (state.data.orders || []).filter((o) => {
      if (state.orderStatusFilter !== 'All' && o.status !== state.orderStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (o.id || '').toLowerCase().includes(q) ||
        (o.customerName || '').toLowerCase().includes(q) ||
        (o.phone || '').toLowerCase().includes(q) ||
        (o.city || '').toLowerCase().includes(q) ||
        (o.address || '').toLowerCase().includes(q)
      );
    });
    renderOrdersTable(list, $('allOrdersTable'), false);
  }

  function renderOrdersTable(orders, container, compact) {
    if (!orders.length) {
      container.innerHTML =
        '<p style="color:var(--muted);padding:16px 0;">No orders found yet. Orders placed on the storefront will appear here immediately.</p>';
      return;
    }

    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Order ID</th>
            <th>Customer</th>
            <th>City &amp; Phone</th>
            <th>Complete Address</th>
            <th>Items</th>
            <th>Total</th>
            <th>Status</th>
            <th>Date</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${orders
            .map(
              (o) => `
            <tr>
              <td><strong>${escapeHtml(o.id)}</strong></td>
              <td>
                <div>${escapeHtml(o.customerName)}</div>
                ${o.email ? `<small style="color:var(--muted);">${escapeHtml(o.email)}</small>` : ''}
              </td>
              <td>
                <div>${escapeHtml(o.city)}</div>
                <small style="color:var(--muted);">${escapeHtml(o.phone)}</small>
              </td>
              <td style="min-width:190px;max-width:260px;white-space:normal;line-height:1.4;">
                <div>${escapeHtml(o.address || '—')}</div>
                ${o.notes ? `<small style="color:var(--muted);">Note: ${escapeHtml(o.notes)}</small>` : ''}
              </td>
              <td>${o.items.map((i) => `${escapeHtml(i.title)} &times;${i.quantity}`).join('<br>')}</td>
              <td><strong>${formatMoney(o.total)}</strong><br><small style="color:var(--muted);">${escapeHtml(
                o.paymentMethod
              )}</small></td>
              <td><span class="status-pill status-${escapeHtml(o.status)}">${escapeHtml(o.status)}</span></td>
              <td><small>${new Date(o.createdAt).toLocaleString()}</small></td>
              <td>
                <button type="button" class="btn btn-outline btn-sm view-order-btn" data-id="${escapeHtml(o.id)}">
                  Manage
                </button>
                ${
                  compact
                    ? ''
                    : `<button type="button" class="btn btn-danger btn-sm del-order-btn" data-id="${escapeHtml(
                        o.id
                      )}" style="margin-left:4px;">Delete</button>`
                }
              </td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;

    container.querySelectorAll('.view-order-btn').forEach((btn) => {
      btn.addEventListener('click', () => openOrderModal(btn.dataset.id));
    });
    container.querySelectorAll('.del-order-btn').forEach((btn) => {
      btn.addEventListener('click', () => deleteOrder(btn.dataset.id));
    });
  }

  function openOrderModal(orderId) {
    const o = state.data.orders.find((x) => x.id === orderId);
    if (!o) return;
    $('orderModalTitle').textContent = `Order ${o.id}`;
    const statuses = ['Pending', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
    const waPhone = (o.phone || '').replace(/[^0-9]/g, '').replace(/^0/, '92');
    const waMsg = encodeURIComponent(
      `Assalam o Alaikum ${o.customerName}! Your CLARINA Beauty order ${o.id} (${formatMoney(
        o.total
      )}) status is now: ${o.status}.`
    );

    $('orderModalBody').innerHTML = `
      <div style="display:grid;gap:14px;">
        <div style="background:var(--bg);padding:12px;border-radius:10px;font-size:13.5px;">
          <div><strong>Customer:</strong> ${escapeHtml(o.customerName)}</div>
          <div><strong>Phone:</strong> ${escapeHtml(o.phone)}</div>
          ${o.email ? `<div><strong>Email:</strong> ${escapeHtml(o.email)}</div>` : ''}
          <div><strong>Address:</strong> ${escapeHtml(o.address)}, ${escapeHtml(o.city)}</div>
          <div><strong>Payment:</strong> ${escapeHtml(o.paymentMethod)}</div>
          ${o.notes ? `<div><strong>Customer Note:</strong> ${escapeHtml(o.notes)}</div>` : ''}
        </div>

        <div>
          <strong>Ordered Items</strong>
          <table class="data-table" style="margin-top:6px;">
            <thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
            <tbody>
              ${o.items
                .map(
                  (i) => `
                <tr>
                  <td>${escapeHtml(i.title)}</td>
                  <td>${i.quantity}</td>
                  <td>${formatMoney(i.price)}</td>
                  <td>${formatMoney(i.lineTotal)}</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
          <div style="text-align:right;margin-top:10px;font-size:14px;">
            <div>Subtotal: ${formatMoney(o.subtotal)}</div>
            <div>Delivery: ${o.deliveryFee === 0 ? 'FREE' : formatMoney(o.deliveryFee)}</div>
            <div style="font-size:16px;"><strong>Grand Total: ${formatMoney(o.total)}</strong></div>
          </div>
        </div>

        <form id="updateOrderForm">
          <div class="form-grid-2">
            <div class="form-group">
              <label for="orderStatusSelect">Order Status</label>
              <select id="orderStatusSelect">
                ${statuses
                  .map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="orderAdminNote">Internal / Tracking Note</label>
              <input type="text" id="orderAdminNote" value="${escapeHtml(o.adminNote || '')}" placeholder="e.g. TCS #123456" />
            </div>
          </div>
          <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:8px;">
            <div style="display:flex;gap:8px;">
              <a href="https://wa.me/${waPhone}?text=${waMsg}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">
                Message on WhatsApp
              </a>
              <button type="button" class="btn btn-outline btn-sm" id="printInvoiceBtn">Print Slip</button>
            </div>
            <button type="submit" class="btn btn-primary">Update Order</button>
          </div>
        </form>
      </div>
    `;

    $('printInvoiceBtn').addEventListener('click', () => window.print());

    $('updateOrderForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiFetch(`/api/admin/orders/${encodeURIComponent(o.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: $('orderStatusSelect').value,
            adminNote: $('orderAdminNote').value
          })
        });
        $('orderModal').classList.add('hidden');
        showToast(`Order ${o.id} updated!`);
        await loadDashboard();
      } catch (err) {
        showToast(err.message);
      }
    });

    $('orderModal').classList.remove('hidden');
  }

  async function deleteOrder(orderId) {
    if (!confirm(`Delete order ${orderId}?`)) return;
    try {
      await apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, { method: 'DELETE' });
      showToast(`Order ${orderId} deleted`);
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  }

  // ================= PRODUCTS MANAGEMENT =================
  function renderProductsTable() {
    const products = state.data.products || [];
    const container = $('productsTable');
    if (!products.length) {
      container.innerHTML = '<p>No products yet. Click "+ Add New Product".</p>';
      return;
    }

    container.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Image</th>
            <th>Product</th>
            <th>SKU</th>
            <th>Price</th>
            <th>Stock</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${products
            .map(
              (p) => `
            <tr>
              <td><img class="prod-thumb-sm" src="${encodeURI((p.images && p.images[0]) || '/imges/product 1.jpg')}" alt="" /></td>
              <td>
                <strong>${escapeHtml(p.title)}</strong>
                <div style="font-size:12px;color:var(--muted);">${(p.images || []).length} image(s) • ${escapeHtml(
                p.category || ''
              )}</div>
              </td>
              <td>${escapeHtml(p.sku || '')}</td>
              <td><strong>${formatMoney(p.price)}</strong></td>
              <td>${p.stock}</td>
              <td>${p.active !== false ? '<span class="status-pill status-Delivered">Active</span>' : 'Draft'}</td>
              <td>
                <button type="button" class="btn btn-outline btn-sm edit-prod-btn" data-id="${escapeHtml(p.id)}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm del-prod-btn" data-id="${escapeHtml(
                  p.id
                )}" style="margin-left:4px;">Delete</button>
              </td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;

    container.querySelectorAll('.edit-prod-btn').forEach((b) => {
      b.addEventListener('click', () => openProductModal(b.dataset.id));
    });
    container.querySelectorAll('.del-prod-btn').forEach((b) => {
      b.addEventListener('click', () => deleteProduct(b.dataset.id));
    });
  }

  function renderExistingProductImages() {
    const strip = $('prodExistingImages');
    if (!state.editingProductImages.length) {
      strip.innerHTML = '<small style="color:var(--muted);">No existing images selected.</small>';
      return;
    }
    strip.innerHTML = state.editingProductImages
      .map(
        (url, idx) => `
      <div class="existing-img-chip">
        <img src="${encodeURI(url)}" alt="Product" />
        <button type="button" data-idx="${idx}" title="Remove image">&times;</button>
      </div>`
      )
      .join('');

    strip.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.editingProductImages.splice(Number(btn.dataset.idx), 1);
        renderExistingProductImages();
      });
    });
  }

  function openProductModal(productId = null) {
    $('productFormError').classList.add('hidden');
    $('prodImageFiles').value = '';

    if (productId) {
      const p = state.data.products.find((x) => x.id === productId);
      if (!p) return;
      $('productModalTitle').textContent = 'Edit Product';
      $('prodId').value = p.id;
      $('prodTitle').value = p.title || '';
      $('prodUrduTitle').value = p.urduTitle || '';
      $('prodBrand').value = p.brand || '';
      $('prodOrigin').value = p.origin || '';
      $('prodCategory').value = p.category || '';
      $('prodSku').value = p.sku || '';
      $('prodPrice').value = p.price || 0;
      $('prodComparePrice').value = p.compareAtPrice || '';
      $('prodStock').value = p.stock ?? 0;
      $('prodSubtitle').value = p.subtitle || '';
      $('prodShortDesc').value = p.shortDescription || '';
      $('prodFullDesc').value = p.description || '';
      $('prodBadges').value = (p.badges || []).join('\n');
      $('prodHowTo').value = (p.howToUse || []).join('\n');
      $('prodActive').checked = p.active !== false;
      $('prodFeatured').checked = !!p.featured;
      state.editingProductImages = [...(p.images || [])];
    } else {
      $('productModalTitle').textContent = 'Add New Product';
      $('productForm').reset();
      $('prodId').value = '';
      $('prodActive').checked = true;
      state.editingProductImages = [];
    }

    renderExistingProductImages();
    $('productModal').classList.remove('hidden');
  }

  async function deleteProduct(productId) {
    if (!confirm('Delete this product from the store?')) return;
    try {
      await apiFetch(`/api/admin/products/${encodeURIComponent(productId)}`, { method: 'DELETE' });
      showToast('Product deleted');
      await loadDashboard();
    } catch (err) {
      showToast(err.message);
    }
  }

  // ================= SETTINGS & BANNERS =================
  function renderSettingsForm() {
    const s = state.data.settings || {};
    $('setStoreName').value = s.storeName || '';
    $('setTagline').value = s.tagline || '';
    $('setDeliveryFee').value = s.deliveryFee ?? 200;
    $('setFreeThreshold').value = s.freeShippingThreshold ?? 3000;
    $('setWhatsapp1').value = s.whatsappPrimary || '';
    $('setWhatsapp2').value = s.whatsappSecondary || '';
    $('setAnnouncement').value = s.announcement || '';
    $('setNewPassword').value = '';

    const banners = state.data.banners || [];
    $('bannersList').innerHTML = banners
      .map(
        (b, idx) => `
      <div class="banner-admin-card" data-idx="${idx}">
        <img src="${encodeURI(b.image)}" alt="${escapeHtml(b.title)}" />
        <div class="form-group">
          <label>Banner ${idx + 1} Title</label>
          <input type="text" class="banner-title-input" value="${escapeHtml(b.title || '')}" />
        </div>
        <label style="font-size:13px;font-weight:600;">
          <input type="checkbox" class="banner-active-input" ${b.active !== false ? 'checked' : ''} />
          Show Banner on Storefront
        </label>
      </div>`
      )
      .join('');
  }

  // ================= BIND EVENTS =================
  function bindEvents() {
    $('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('loginError').classList.add('hidden');
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: $('adminEmailInput').value.trim(),
            password: $('adminPasswordInput').value
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Login failed');
        state.token = data.token;
        sessionStorage.setItem('clarina_admin_token', data.token);
        $('adminPasswordInput').value = '';
        showWorkspace();
      } catch (err) {
        $('loginError').textContent = err.message;
        $('loginError').classList.remove('hidden');
      }
    });

    $('logoutBtn').addEventListener('click', () => handleLogout(false));
    $('refreshDataBtn').addEventListener('click', () => loadDashboard());
    $('goAllOrdersBtn').addEventListener('click', () => switchView('orders'));

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    $('orderStatusTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-pill');
      if (!btn) return;
      state.orderStatusFilter = btn.dataset.status;
      $('orderStatusTabs')
        .querySelectorAll('.tab-pill')
        .forEach((b) => b.classList.toggle('active', b === btn));
      renderFilteredOrders();
    });

    $('orderSearchInput').addEventListener('input', (e) => {
      state.orderSearch = e.target.value;
      renderFilteredOrders();
    });

    $('closeOrderModal').addEventListener('click', () => $('orderModal').classList.add('hidden'));

    $('quickAddProductBtn').addEventListener('click', () => openProductModal(null));
    $('addProductBtn').addEventListener('click', () => openProductModal(null));
    $('closeProductModal').addEventListener('click', () => $('productModal').classList.add('hidden'));
    $('cancelProductBtn').addEventListener('click', () => $('productModal').classList.add('hidden'));

    $('productForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('productFormError').classList.add('hidden');
      const saveBtn = $('saveProductBtn');
      saveBtn.disabled = true;

      try {
        const fd = new FormData();
        const id = $('prodId').value;
        fd.append('title', $('prodTitle').value);
        fd.append('urduTitle', $('prodUrduTitle').value);
        fd.append('brand', $('prodBrand').value);
        fd.append('origin', $('prodOrigin').value);
        fd.append('category', $('prodCategory').value);
        fd.append('sku', $('prodSku').value);
        fd.append('price', $('prodPrice').value);
        fd.append('compareAtPrice', $('prodComparePrice').value);
        fd.append('stock', $('prodStock').value);
        fd.append('subtitle', $('prodSubtitle').value);
        fd.append('shortDescription', $('prodShortDesc').value);
        fd.append('description', $('prodFullDesc').value);
        fd.append('badges', $('prodBadges').value);
        fd.append('howToUse', $('prodHowTo').value);
        fd.append('active', String($('prodActive').checked));
        fd.append('featured', String($('prodFeatured').checked));
        fd.append('imageUrls', JSON.stringify(state.editingProductImages));

        for (const file of $('prodImageFiles').files) {
          fd.append('imageFiles', file);
        }

        const url = id ? `/api/admin/products/${encodeURIComponent(id)}` : '/api/admin/products';
        const method = id ? 'PUT' : 'POST';

        await apiFetch(url, { method, body: fd });
        $('productModal').classList.add('hidden');
        showToast(id ? 'Product updated!' : 'New product added!');
        await loadDashboard();
      } catch (err) {
        $('productFormError').textContent = err.message;
        $('productFormError').classList.remove('hidden');
      } finally {
        saveBtn.disabled = false;
      }
    });

    $('settingsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const updatedBanners = (state.data.banners || []).map((b, idx) => {
        const card = document.querySelector(`.banner-admin-card[data-idx="${idx}"]`);
        if (!card) return b;
        return {
          ...b,
          title: card.querySelector('.banner-title-input').value,
          active: card.querySelector('.banner-active-input').checked
        };
      });

      try {
        await apiFetch('/api/admin/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storeName: $('setStoreName').value,
            tagline: $('setTagline').value,
            deliveryFee: Number($('setDeliveryFee').value),
            freeShippingThreshold: Number($('setFreeThreshold').value),
            whatsappPrimary: $('setWhatsapp1').value,
            whatsappSecondary: $('setWhatsapp2').value,
            announcement: $('setAnnouncement').value,
            newAdminPassword: $('setNewPassword').value,
            banners: updatedBanners
          })
        });
        showToast('Settings & banners saved!');
        await loadDashboard();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  bindEvents();
  if (state.token) {
    showWorkspace();
  }
})();
