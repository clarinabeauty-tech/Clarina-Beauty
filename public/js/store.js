(() => {
  const state = {
    settings: {
      storeName: 'CLARINA Beauty',
      currency: 'Rs.',
      deliveryFee: 200,
      freeShippingThreshold: 3000,
      whatsappPrimary: '03040007365',
      whatsappSecondary: '03210007365'
    },
    banners: [],
    products: [],
    activeProduct: null,
    activeImageIndex: 0,
    activeTab: 'description',
    activeCategory: 'All',
    searchQuery: '',
    heroIndex: 0,
    heroTimer: null,
    cart: JSON.parse(localStorage.getItem('clarina_cart') || '[]'),
    lightbox: {
      images: [],
      index: 0,
      scale: 1,
      panX: 0,
      panY: 0,
      title: ''
    }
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
    const cur = state.settings.currency || 'Rs.';
    return `${cur} ${Number(amount || 0).toLocaleString('en-PK')}`;
  }

  function showToast(msg) {
    const toast = $('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.add('hidden'), 2600);
  }

  function saveCart() {
    localStorage.setItem('clarina_cart', JSON.stringify(state.cart));
    updateCartUI();
  }

  function matchesCategory(product, category) {
    if (!category || category === 'All') return true;
    const pCat = (product.category || '').toLowerCase();
    if (category === 'Hair Care') return pCat.includes('hair');
    if (category === 'Skin Care') return pCat.includes('skin');
    if (category === 'Cosmetics') return pCat.includes('cosmetic');
    return pCat === category.toLowerCase();
  }

  function openProductPage(productId) {
    if (!productId) return;
    window.location.href = `/product.html?id=${encodeURIComponent(productId)}`;
  }

  async function loadStore() {
    try {
      const res = await fetch('/api/store');
      if (!res.ok) throw new Error('Failed to load store');
      const data = await res.json();
      state.settings = { ...state.settings, ...(data.settings || {}) };
      state.banners = data.banners || [];
      state.products = data.products || [];

      applySettingsUI();
      renderHero();
      updateCategoryCounts();
      renderCatalog();
      updateCartUI();

      const pdpPageEl = $('pdpPageContainer');
      if (pdpPageEl) {
        const params = new URLSearchParams(window.location.search);
        const targetId = params.get('id');
        const found = targetId
          ? state.products.find((p) => p.id === targetId)
          : state.products[0];
        if (found) {
          state.activeProduct = found;
          document.title = `${found.title} — ${state.settings.storeName || 'CLARINA Beauty'}`;
          renderProductDetail();
        } else {
          pdpPageEl.innerHTML =
            '<div class="empty-catalog"><strong>Product not found</strong><p>This item may no longer be available.</p><a href="/" class="btn btn-primary" style="margin-top:12px;">Back to Store</a></div>';
        }
      }
    } catch (err) {
      console.error(err);
      const grid = $('catalogGrid');
      if (grid) {
        grid.innerHTML =
          '<div class="empty-catalog">Unable to load products right now. Please refresh.</div>';
      }
      const pdpPageEl = $('pdpPageContainer');
      if (pdpPageEl) {
        pdpPageEl.innerHTML =
          '<div class="empty-catalog">Unable to load product right now. Please refresh.</div>';
      }
    }
  }

  function applySettingsUI() {
    if (state.settings.announcement && $('announcementText')) {
      $('announcementText').textContent = state.settings.announcement;
    }
    const w1 = (state.settings.whatsappPrimary || '03040007365').replace(/[^0-9]/g, '').replace(/^0/, '92');
    if ($('footerWhatsappBtn')) {
      const msg = encodeURIComponent('Assalam o Alaikum CLARINA Beauty! I have a question about your products.');
      $('footerWhatsappBtn').href = `https://wa.me/${w1}?text=${msg}`;
    }
    if ($('comingSoonWhatsappBtn')) {
      const msg = encodeURIComponent('Assalam o Alaikum CLARINA Beauty! Please notify me when your Cosmetics collection launches.');
      $('comingSoonWhatsappBtn').href = `https://wa.me/${w1}?text=${msg}`;
    }
    const hairConsultMsg = encodeURIComponent(
      'Assalam o Alaikum CLARINA Beauty! Mujhe apne hair problem (hair fall / dryness / dandruff / weak roots) ke liye sahi Hair Care Oil chahiye. Please guide karein aur order book karein.'
    );
    if ($('hairConsultWhatsappBtn')) {
      $('hairConsultWhatsappBtn').href = `https://wa.me/${w1}?text=${hairConsultMsg}`;
    }
    if ($('floatingWhatsappBtn')) {
      $('floatingWhatsappBtn').href = `https://wa.me/${w1}?text=${hairConsultMsg}`;
    }
  }

  function updateCategoryCounts() {
    const hairCount = state.products.filter((p) => matchesCategory(p, 'Hair Care')).length;
    const cosmeticsCount = state.products.filter((p) => matchesCategory(p, 'Cosmetics')).length;

    if ($('countHairCare')) {
      $('countHairCare').textContent = `${hairCount} Product${hairCount === 1 ? '' : 's'}`;
    }
    if ($('countCosmetics')) {
      $('countCosmetics').textContent = cosmeticsCount
        ? `${cosmeticsCount} Product${cosmeticsCount === 1 ? '' : 's'}`
        : 'Coming Soon';
    }
  }

  function openComingSoonModal() {
    const modal = $('comingSoonModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeComingSoonModal() {
    const modal = $('comingSoonModal');
    if (!modal) return;
    modal.classList.add('hidden');
    if ($('imageLightbox')?.classList.contains('hidden')) {
      document.body.style.overflow = '';
    }
  }

  function selectCategory(categoryName, scrollToCatalog = false) {
    if (categoryName === 'Cosmetics') {
      const cosmeticsCount = state.products.filter((p) => matchesCategory(p, 'Cosmetics')).length;
      if (cosmeticsCount === 0) {
        openComingSoonModal();
        return;
      }
    }

    state.activeCategory = categoryName || 'All';
    document.querySelectorAll('.cat-filter-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.category === state.activeCategory);
    });
    document.querySelectorAll('.category-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.category === state.activeCategory);
    });
    renderCatalog();
    if (scrollToCatalog && $('catalog')) {
      $('catalog').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // ================= HERO BANNER CAROUSEL =================
  function renderHero() {
    const slidesEl = $('heroSlides');
    const dotsEl = $('heroDots');
    if (!slidesEl || !dotsEl) return;

    if (!state.banners.length) {
      slidesEl.innerHTML = '';
      dotsEl.innerHTML = '';
      return;
    }

    slidesEl.innerHTML = state.banners
      .map(
        (b) => `
      <div class="hero-slide" data-target="${escapeHtml(b.targetProductId || '')}">
        <img src="${encodeURI(b.image)}" alt="${escapeHtml(b.title || 'CLARINA Banner')}" />
      </div>`
      )
      .join('');

    dotsEl.innerHTML = state.banners
      .map(
        (_b, i) =>
          `<button type="button" class="hero-dot ${i === state.heroIndex ? 'active' : ''}" data-idx="${i}" aria-label="Slide ${
            i + 1
          }"></button>`
      )
      .join('');

    slidesEl.querySelectorAll('.hero-slide').forEach((slide) => {
      slide.addEventListener('click', () => {
        const pid = slide.dataset.target;
        if (pid) openProductPage(pid);
      });
    });

    dotsEl.querySelectorAll('.hero-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        goToSlide(Number(dot.dataset.idx));
      });
    });

    updateHeroPosition();
    startHeroAutoplay();
  }

  function updateHeroPosition() {
    const slidesEl = $('heroSlides');
    if (!slidesEl) return;
    slidesEl.style.transform = `translateX(-${state.heroIndex * 100}%)`;
    $('heroDots')
      ?.querySelectorAll('.hero-dot')
      .forEach((d, idx) => d.classList.toggle('active', idx === state.heroIndex));
  }

  function goToSlide(index) {
    if (!state.banners.length) return;
    state.heroIndex = (index + state.banners.length) % state.banners.length;
    updateHeroPosition();
    startHeroAutoplay();
  }

  function startHeroAutoplay() {
    clearInterval(state.heroTimer);
    if (state.banners.length > 1) {
      state.heroTimer = setInterval(() => {
        state.heroIndex = (state.heroIndex + 1) % state.banners.length;
        updateHeroPosition();
      }, 5500);
    }
  }

  // ================= PRODUCT DETAIL VIEW =================
  function renderProductDetail() {
    const container = $('pdpPageContainer') || $('productDetailContainer');
    if (!container) return;

    const p = state.activeProduct;
    if (!p) {
      container.innerHTML = '<div class="loading-box">Product not found.</div>';
      return;
    }

    const images = p.images && p.images.length ? p.images : ['/imges/product 1.jpg'];
    const mainImg = images[state.activeImageIndex] || images[0];
    const hasDiscount = p.compareAtPrice && Number(p.compareAtPrice) > Number(p.price);
    const savePct = hasDiscount
      ? Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100)
      : 0;
    const inStock = Number(p.stock) > 0;
    const whatsappNum = (state.settings.whatsappPrimary || '03040007365').replace(/^0/, '92');
    const waText = encodeURIComponent(
      `Assalam o Alaikum! I want to order "${p.title}" (${formatMoney(p.price)}) from CLARINA Beauty.`
    );

    const metaParts = [p.brand || 'CLARINA Beauty', p.origin].filter(Boolean);

    container.innerHTML = `
      <div class="pdp-grid">
        <div class="pdp-gallery">
          <div class="pdp-thumbs" id="pdpThumbs">
            ${images
              .map(
                (img, idx) => `
              <button type="button" class="pdp-thumb ${idx === state.activeImageIndex ? 'active' : ''}" data-idx="${idx}" aria-label="View image ${
                  idx + 1
                }">
                <img src="${encodeURI(img)}" alt="${escapeHtml(p.title)} view ${idx + 1}" />
              </button>`
              )
              .join('')}
          </div>

          <div class="pdp-main-wrap">
            <div class="pdp-main-stage" id="pdpMainStage" title="Click to enlarge">
              <img id="pdpMainImg" src="${encodeURI(mainImg)}" alt="${escapeHtml(p.title)}" />
            </div>
          </div>
        </div>

        <div class="pdp-info">
          <div class="pdp-meta-line">${escapeHtml(metaParts.join(' · '))}</div>

          <h1 class="pdp-title">${escapeHtml(p.title)}</h1>
          ${p.subtitle ? `<p class="pdp-subtitle">${escapeHtml(p.subtitle)}</p>` : ''}

          <div class="pdp-rating-row">
            <span class="stars">&#9733; ${p.rating || 4.9}</span>
            <span class="rating-label">(${p.reviewCount || 120} reviews)</span>
            <span class="meta-dot">·</span>
            <span class="stock-pill ${inStock ? '' : 'out'}">
              ${inStock ? 'In Stock' : 'Out of Stock'}
            </span>
          </div>

          <div class="pdp-price-box">
            <span class="price-current">${formatMoney(p.price)}</span>
            ${hasDiscount ? `<span class="price-compare">${formatMoney(p.compareAtPrice)}</span>` : ''}
            ${savePct > 0 ? `<span class="price-save">-${savePct}%</span>` : ''}
          </div>

          <p class="pdp-short-desc">${escapeHtml(p.shortDescription || p.description || '')}</p>

          <div class="pdp-buy-row">
            <div class="qty-control">
              <button type="button" id="pdpQtyMinus" aria-label="Decrease quantity">&minus;</button>
              <input type="number" id="pdpQtyInput" value="1" min="1" max="${Math.max(1, p.stock)}" />
              <button type="button" id="pdpQtyPlus" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" class="btn btn-primary pdp-add-btn" id="pdpAddToCart" ${
              inStock ? '' : 'disabled'
            }>
              ${inStock ? 'Add to Cart' : 'Out of Stock'}
            </button>
          </div>

          <div class="pdp-secondary-actions">
            <button type="button" class="btn btn-outline" id="pdpBuyNow" ${inStock ? '' : 'disabled'}>
              Buy Now (COD)
            </button>
            <a href="https://wa.me/${whatsappNum}?text=${waText}" target="_blank" rel="noopener" class="btn btn-whatsapp">
              WhatsApp Order
            </a>
          </div>
        </div>
      </div>

      <div class="pdp-tabs-wrap">
        <div class="pdp-tabs">
          <button type="button" class="pdp-tab-btn ${
            state.activeTab === 'description' ? 'active' : ''
          }" data-tab="description">Description</button>
          <button type="button" class="pdp-tab-btn ${
            state.activeTab === 'howto' ? 'active' : ''
          }" data-tab="howto">How to Use</button>
          <button type="button" class="pdp-tab-btn ${
            state.activeTab === 'specs' ? 'active' : ''
          }" data-tab="specs">Details</button>
        </div>
        <div class="pdp-tab-panel" id="pdpTabPanel"></div>
      </div>
    `;

    bindProductDetailEvents(p, images);
    renderTabPanel(p);
  }

  function renderTabPanel(p) {
    const panel = $('pdpTabPanel');
    if (!panel) return;

    if (state.activeTab === 'description') {
      panel.innerHTML = `<p>${escapeHtml(p.description || p.shortDescription || 'Premium product from CLARINA Beauty.')}</p>`;
    } else if (state.activeTab === 'howto') {
      const steps = p.howToUse && p.howToUse.length ? p.howToUse : ['Apply gently as directed on packaging.'];
      panel.innerHTML = `<ol class="how-to-list">${steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>`;
    } else {
      const specs = p.specs && Object.keys(p.specs).length ? p.specs : { Brand: p.brand || 'CLARINA Beauty' };
      panel.innerHTML = `
        <table class="specs-table">
          <tbody>
            ${Object.entries(specs)
              .map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`)
              .join('')}
          </tbody>
        </table>`;
    }
  }

  function bindProductDetailEvents(p, images) {
    $('pdpThumbs')
      ?.querySelectorAll('.pdp-thumb')
      .forEach((btn) => {
        const switchTo = () => {
          const idx = Number(btn.dataset.idx);
          state.activeImageIndex = idx;
          $('pdpMainImg').src = encodeURI(images[idx]);
          $('pdpThumbs')
            .querySelectorAll('.pdp-thumb')
            .forEach((b, i) => b.classList.toggle('active', i === idx));
        };
        btn.addEventListener('click', switchTo);
        btn.addEventListener('mouseenter', switchTo);
      });

    $('pdpMainStage')?.addEventListener('click', () =>
      openLightbox(images, state.activeImageIndex, p.title)
    );

    const qtyInput = $('pdpQtyInput');
    $('pdpQtyMinus')?.addEventListener('click', () => {
      qtyInput.value = Math.max(1, (parseInt(qtyInput.value, 10) || 1) - 1);
    });
    $('pdpQtyPlus')?.addEventListener('click', () => {
      qtyInput.value = Math.min(p.stock || 99, (parseInt(qtyInput.value, 10) || 1) + 1);
    });

    $('pdpAddToCart')?.addEventListener('click', () => {
      const qty = Math.max(1, parseInt(qtyInput.value, 10) || 1);
      addToCart(p.id, qty);
      openCartDrawer();
    });

    $('pdpBuyNow')?.addEventListener('click', () => {
      const qty = Math.max(1, parseInt(qtyInput.value, 10) || 1);
      addToCart(p.id, qty);
      openCheckoutModal();
    });

    document.querySelectorAll('.pdp-tab-btn').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        state.activeTab = tabBtn.dataset.tab;
        document
          .querySelectorAll('.pdp-tab-btn')
          .forEach((b) => b.classList.toggle('active', b.dataset.tab === state.activeTab));
        renderTabPanel(p);
      });
    });
  }

  // ================= LIGHTBOX =================
  function openLightbox(images, startIdx, title) {
    state.lightbox = {
      images,
      index: startIdx || 0,
      scale: 1,
      panX: 0,
      panY: 0,
      title: title || 'Product Gallery'
    };
    $('lightboxTitle').textContent = state.lightbox.title;
    $('imageLightbox').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    renderLightboxView();
  }

  function closeLightbox() {
    $('imageLightbox').classList.add('hidden');
    if ($('comingSoonModal')?.classList.contains('hidden') ?? true) {
      document.body.style.overflow = '';
    }
  }

  function renderLightboxView() {
    const lb = state.lightbox;
    const img = $('lightboxImg');
    const stage = $('lightboxStage');
    img.src = encodeURI(lb.images[lb.index]);
    img.style.transform = `translate(${lb.panX}px, ${lb.panY}px) scale(${lb.scale})`;
    $('lightboxZoomLevel').textContent = `${Math.round(lb.scale * 100)}%`;
    stage.classList.toggle('zoomed', lb.scale > 1);

    $('lightboxThumbs').innerHTML = lb.images
      .map(
        (src, i) => `
      <button type="button" class="lightbox-thumb-btn ${i === lb.index ? 'active' : ''}" data-idx="${i}">
        <img src="${encodeURI(src)}" alt="Thumbnail ${i + 1}" />
      </button>`
      )
      .join('');

    $('lightboxThumbs')
      .querySelectorAll('.lightbox-thumb-btn')
      .forEach((btn) => {
        btn.addEventListener('click', () => {
          lb.index = Number(btn.dataset.idx);
          lb.scale = 1;
          lb.panX = 0;
          lb.panY = 0;
          renderLightboxView();
        });
      });
  }

  function setLightboxZoom(newScale) {
    const lb = state.lightbox;
    lb.scale = Math.max(1, Math.min(3.5, newScale));
    if (lb.scale === 1) {
      lb.panX = 0;
      lb.panY = 0;
    }
    renderLightboxView();
  }

  // ================= CATALOG GRID =================
  function renderCatalog() {
    const q = (state.searchQuery || '').trim().toLowerCase();
    const cat = state.activeCategory || 'All';
    const list = state.products.filter((p) => {
      if (!matchesCategory(p, cat)) return false;
      if (!q) return true;
      return (
        (p.title || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      );
    });

    if ($('catalogCount')) {
      $('catalogCount').textContent = `${list.length} product${list.length === 1 ? '' : 's'}`;
    }

    const grid = $('catalogGrid');
    if (!grid) return;

    if (!list.length) {
      grid.innerHTML =
        cat === 'All'
          ? '<div class="empty-catalog">No products found.</div>'
          : `<div class="empty-catalog"><strong>No products in ${escapeHtml(cat)} yet</strong><p>Products added under ${escapeHtml(cat)} will appear here.</p></div>`;
      return;
    }

    grid.innerHTML = list
      .map((p) => {
        const img = (p.images && p.images[0]) || '/imges/product 1.jpg';
        const hasDiscount = p.compareAtPrice && p.compareAtPrice > p.price;
        return `
        <article class="product-card" data-id="${escapeHtml(p.id)}" tabindex="0" role="button" aria-label="View ${escapeHtml(p.title)}">
          <div class="product-card-img">
            <img src="${encodeURI(img)}" alt="${escapeHtml(p.title)}" />
          </div>
          <div class="product-card-body">
            <span class="product-card-cat">${escapeHtml(p.category || 'Beauty')}</span>
            <h3 class="product-card-title">${escapeHtml(p.title)}</h3>
            <div class="product-card-price">
              <strong>${formatMoney(p.price)}</strong>
              ${hasDiscount ? `<span class="price-compare">${formatMoney(p.compareAtPrice)}</span>` : ''}
            </div>
            <button type="button" class="btn btn-primary btn-full add-prod-btn" data-id="${escapeHtml(p.id)}" ${
          p.stock <= 0 ? 'disabled' : ''
        }>${p.stock <= 0 ? 'Out of Stock' : 'Add to Cart'}</button>
          </div>
        </article>`;
      })
      .join('');

    grid.querySelectorAll('.product-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.add-prod-btn')) return;
        openProductPage(card.dataset.id);
      });
      card.addEventListener('keydown', (e) => {
        if (e.target.closest('.add-prod-btn')) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openProductPage(card.dataset.id);
        }
      });
    });

    grid.querySelectorAll('.add-prod-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        addToCart(btn.dataset.id, 1);
        openCartDrawer();
      });
    });
  }

  // ================= CART & CHECKOUT =================
  function addToCart(productId, quantity = 1) {
    const product = state.products.find((p) => p.id === productId);
    if (!product || product.stock <= 0) {
      showToast('This product is currently out of stock.');
      return;
    }
    const existing = state.cart.find((item) => item.productId === productId);
    if (existing) {
      existing.quantity = Math.min(product.stock, existing.quantity + quantity);
    } else {
      state.cart.push({ productId, quantity: Math.min(product.stock, quantity) });
    }
    saveCart();
    showToast('Added to cart');
  }

  function getCartDetails() {
    const detailed = [];
    let subtotal = 0;

    for (const item of state.cart) {
      const prod = state.products.find((p) => p.id === item.productId);
      if (!prod) continue;
      const qty = Math.max(1, Math.min(prod.stock || 99, item.quantity));
      const lineTotal = prod.price * qty;
      subtotal += lineTotal;
      detailed.push({
        productId: prod.id,
        title: prod.title,
        image: (prod.images && prod.images[0]) || '',
        price: prod.price,
        quantity: qty,
        lineTotal
      });
    }

    const threshold = Number(state.settings.freeShippingThreshold) || 3000;
    const baseDelivery = Number(state.settings.deliveryFee) || 200;
    const deliveryFee = detailed.length === 0 ? 0 : subtotal >= threshold ? 0 : baseDelivery;
    return {
      items: detailed,
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      threshold
    };
  }

  function updateCartUI() {
    const summary = getCartDetails();
    const totalCount = summary.items.reduce((s, i) => s + i.quantity, 0);
    $('cartCountBadge').textContent = totalCount;

    const pct = Math.min(100, Math.round((summary.subtotal / summary.threshold) * 100));
    $('shippingBarFill').style.width = `${pct}%`;
    if (summary.subtotal >= summary.threshold && summary.items.length > 0) {
      $('shippingProgressText').innerHTML = '<strong>Free Delivery unlocked</strong>';
    } else {
      const rem = Math.max(0, summary.threshold - summary.subtotal);
      $('shippingProgressText').innerHTML = `Add <strong>${formatMoney(rem)}</strong> more for Free Delivery`;
    }

    const container = $('cartItemsContainer');
    if (!summary.items.length) {
      container.innerHTML = '<p class="empty-cart-msg">Your cart is empty.</p>';
    } else {
      container.innerHTML = summary.items
        .map(
          (item) => `
        <div class="cart-item">
          <img src="${encodeURI(item.image)}" alt="${escapeHtml(item.title)}" />
          <div>
            <div class="cart-item-title">${escapeHtml(item.title)}</div>
            <div class="cart-item-unit">${formatMoney(item.price)}</div>
            <div class="cart-item-meta">
              <div class="mini-qty">
                <button type="button" class="cart-qty-dec" data-id="${escapeHtml(item.productId)}">&minus;</button>
                <span>${item.quantity}</span>
                <button type="button" class="cart-qty-inc" data-id="${escapeHtml(item.productId)}">+</button>
              </div>
              <strong>${formatMoney(item.lineTotal)}</strong>
              <button type="button" class="remove-btn cart-remove" data-id="${escapeHtml(item.productId)}">Remove</button>
            </div>
          </div>
        </div>`
        )
        .join('');

      container.querySelectorAll('.cart-qty-dec').forEach((b) =>
        b.addEventListener('click', () => changeCartQty(b.dataset.id, -1))
      );
      container.querySelectorAll('.cart-qty-inc').forEach((b) =>
        b.addEventListener('click', () => changeCartQty(b.dataset.id, 1))
      );
      container.querySelectorAll('.cart-remove').forEach((b) =>
        b.addEventListener('click', () => removeCartItem(b.dataset.id))
      );
    }

    $('cartSubtotal').textContent = formatMoney(summary.subtotal);
    $('cartDelivery').textContent = summary.deliveryFee === 0 && summary.items.length ? 'FREE' : formatMoney(summary.deliveryFee);
    $('cartTotal').textContent = formatMoney(summary.total);
    $('proceedCheckoutBtn').disabled = summary.items.length === 0;
  }

  function changeCartQty(productId, delta) {
    const item = state.cart.find((i) => i.productId === productId);
    const prod = state.products.find((p) => p.id === productId);
    if (!item || !prod) return;
    item.quantity += delta;
    if (item.quantity <= 0) {
      state.cart = state.cart.filter((i) => i.productId !== productId);
    } else if (item.quantity > prod.stock) {
      item.quantity = prod.stock;
      showToast(`Only ${prod.stock} units in stock`);
    }
    saveCart();
  }

  function removeCartItem(productId) {
    state.cart = state.cart.filter((i) => i.productId !== productId);
    saveCart();
  }

  function openCartDrawer() {
    updateCartUI();
    $('cartBackdrop').classList.remove('hidden');
    $('cartDrawer').classList.remove('hidden');
  }

  function closeCartDrawer() {
    $('cartBackdrop').classList.add('hidden');
    $('cartDrawer').classList.add('hidden');
  }

  function openCheckoutModal() {
    closeCartDrawer();
    const summary = getCartDetails();
    if (!summary.items.length) {
      showToast('Please add a product to your cart first.');
      return;
    }

    $('checkoutFormWrap').classList.remove('hidden');
    $('orderConfirmationBox').classList.add('hidden');
    $('checkoutError').classList.add('hidden');

    $('checkoutItemsList').innerHTML = summary.items
      .map(
        (i) => `
      <div class="checkout-item-row">
        <span>${escapeHtml(i.title)} &times; ${i.quantity}</span>
        <strong>${formatMoney(i.lineTotal)}</strong>
      </div>`
      )
      .join('');

    $('checkoutSubtotal').textContent = formatMoney(summary.subtotal);
    $('checkoutDelivery').textContent = summary.deliveryFee === 0 ? 'FREE' : formatMoney(summary.deliveryFee);
    $('checkoutTotal').textContent = formatMoney(summary.total);
    $('checkoutModal').classList.remove('hidden');
  }

  function closeCheckoutModal() {
    $('checkoutModal').classList.add('hidden');
  }

  // ================= EVENT BINDINGS =================
  function bindGlobalEvents() {
    $('heroPrev')?.addEventListener('click', () => goToSlide(state.heroIndex - 1));
    $('heroNext')?.addEventListener('click', () => goToSlide(state.heroIndex + 1));

    const syncSearch = (val) => {
      state.searchQuery = val;
      if ($('searchInput') && $('searchInput').value !== val) $('searchInput').value = val;
      if ($('mobileSearchInput') && $('mobileSearchInput').value !== val) $('mobileSearchInput').value = val;
      renderCatalog();
    };
    $('searchInput')?.addEventListener('input', (e) => syncSearch(e.target.value));
    $('mobileSearchInput')?.addEventListener('input', (e) => syncSearch(e.target.value));

    const closeMobileMenu = () => {
      $('mobileMenuPanel')?.classList.add('hidden');
      $('mobileMenuBtn')?.setAttribute('aria-expanded', 'false');
    };

    $('mobileMenuBtn')?.addEventListener('click', () => {
      const panel = $('mobileMenuPanel');
      if (!panel) return;
      const isHidden = panel.classList.toggle('hidden');
      $('mobileMenuBtn')?.setAttribute('aria-expanded', String(!isHidden));
    });

    document.querySelectorAll('.mobile-nav-item').forEach((item) => {
      item.addEventListener('click', () => {
        if (item.id !== 'openTrackOrderMobile') closeMobileMenu();
      });
    });

    document.querySelectorAll('.category-card').forEach((card) => {
      const pick = () => selectCategory(card.dataset.category, true);
      card.addEventListener('click', pick);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          pick();
        }
      });
    });

    document.querySelectorAll('.cat-filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => selectCategory(btn.dataset.category, false));
    });

    // Coming Soon Modal (Cosmetics)
    $('closeComingSoonBtn')?.addEventListener('click', closeComingSoonModal);
    $('comingSoonExploreBtn')?.addEventListener('click', () => {
      closeComingSoonModal();
      selectCategory('Hair Care', true);
    });
    $('comingSoonModal')?.addEventListener('click', (e) => {
      if (e.target === $('comingSoonModal')) closeComingSoonModal();
    });

    $('openCartBtn')?.addEventListener('click', openCartDrawer);
    $('closeCartBtn')?.addEventListener('click', closeCartDrawer);
    $('cartBackdrop')?.addEventListener('click', closeCartDrawer);
    $('proceedCheckoutBtn')?.addEventListener('click', openCheckoutModal);

    $('closeCheckoutBtn')?.addEventListener('click', closeCheckoutModal);
    $('continueShoppingBtn')?.addEventListener('click', closeCheckoutModal);

    $('checkoutForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = $('checkoutError');
      errBox.classList.add('hidden');

      const summary = getCartDetails();
      if (!summary.items.length) return;

      const btn = $('placeOrderSubmitBtn');
      btn.disabled = true;
      btn.textContent = 'Placing Order...';

      try {
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: $('custName').value,
            phone: $('custPhone').value,
            email: $('custEmail').value,
            city: $('custCity').value,
            address: $('custAddress').value,
            paymentMethod: $('paymentMethod').value,
            notes: $('orderNotes').value,
            items: summary.items.map((i) => ({ productId: i.productId, quantity: i.quantity }))
          })
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not place order');
        }

        const order = data.order;
        state.cart = [];
        saveCart();
        await loadStore();

        $('checkoutFormWrap').classList.add('hidden');
        $('orderConfirmationBox').classList.remove('hidden');
        $('confirmedOrderId').textContent = order.id;
        $('confirmedOrderSummary').innerHTML = `
          <div><strong>Customer:</strong> ${escapeHtml(order.customerName)} (${escapeHtml(order.phone)})</div>
          <div><strong>Address:</strong> ${escapeHtml(order.address)}, ${escapeHtml(order.city)}</div>
          <div><strong>Payment:</strong> ${escapeHtml(order.paymentMethod)}</div>
          <div><strong>Total:</strong> ${formatMoney(order.total)}</div>
        `;

        const wNum = (state.settings.whatsappPrimary || '03040007365').replace(/^0/, '92');
        const msg = encodeURIComponent(
          `Assalam o Alaikum CLARINA Beauty! I just placed Order ${order.id} (${formatMoney(order.total)}) for ${order.city}. Please confirm.`
        );
        $('confirmWhatsappLink').href = `https://wa.me/${wNum}?text=${msg}`;
        $('checkoutForm').reset();
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Place Order';
      }
    });

    // Lightbox events
    $('closeLightbox')?.addEventListener('click', closeLightbox);
    $('imageLightbox')?.addEventListener('click', (e) => {
      if (e.target === $('imageLightbox')) closeLightbox();
    });
    $('lightboxPrev')?.addEventListener('click', () => {
      const lb = state.lightbox;
      lb.index = (lb.index - 1 + lb.images.length) % lb.images.length;
      lb.scale = 1;
      lb.panX = 0;
      lb.panY = 0;
      renderLightboxView();
    });
    $('lightboxNext')?.addEventListener('click', () => {
      const lb = state.lightbox;
      lb.index = (lb.index + 1) % lb.images.length;
      lb.scale = 1;
      lb.panX = 0;
      lb.panY = 0;
      renderLightboxView();
    });
    $('lightboxZoomIn')?.addEventListener('click', () => setLightboxZoom(state.lightbox.scale + 0.5));
    $('lightboxZoomOut')?.addEventListener('click', () => setLightboxZoom(state.lightbox.scale - 0.5));
    $('lightboxZoomReset')?.addEventListener('click', () => setLightboxZoom(1));

    $('lightboxStage')?.addEventListener('click', (e) => {
      const lb = state.lightbox;
      if (lb.scale > 1) {
        setLightboxZoom(1);
      } else {
        const rect = $('lightboxStage').getBoundingClientRect();
        const normX = (e.clientX - rect.left) / rect.width - 0.5;
        const normY = (e.clientY - rect.top) / rect.height - 0.5;
        lb.scale = 2.2;
        lb.panX = -normX * rect.width * (lb.scale - 1) * 0.65;
        lb.panY = -normY * rect.height * (lb.scale - 1) * 0.65;
        renderLightboxView();
      }
    });

    $('lightboxStage')?.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.35 : -0.35;
        setLightboxZoom(state.lightbox.scale + delta);
      },
      { passive: false }
    );

    $('lightboxStage')?.addEventListener('mousemove', (e) => {
      const lb = state.lightbox;
      if (lb.scale <= 1) return;
      const rect = $('lightboxStage').getBoundingClientRect();
      const normX = (e.clientX - rect.left) / rect.width - 0.5;
      const normY = (e.clientY - rect.top) / rect.height - 0.5;
      lb.panX = -normX * rect.width * (lb.scale - 1) * 0.65;
      lb.panY = -normY * rect.height * (lb.scale - 1) * 0.65;
      $('lightboxImg').style.transform = `translate(${lb.panX}px, ${lb.panY}px) scale(${lb.scale})`;
    });

    document.addEventListener('keydown', (e) => {
      if (!$('imageLightbox')?.classList.contains('hidden')) {
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowRight') $('lightboxNext')?.click();
        if (e.key === 'ArrowLeft') $('lightboxPrev')?.click();
        return;
      }
      if (e.key === 'Escape' && $('comingSoonModal') && !$('comingSoonModal').classList.contains('hidden')) {
        closeComingSoonModal();
      }
    });

    // Track Order Modal
    const openTrack = () => {
      $('mobileMenuPanel')?.classList.add('hidden');
      $('mobileMenuBtn')?.setAttribute('aria-expanded', 'false');
      $('trackResults').innerHTML = '';
      $('trackModal').classList.remove('hidden');
    };
    $('openTrackOrderNav')?.addEventListener('click', openTrack);
    $('openTrackOrderMobile')?.addEventListener('click', openTrack);
    $('openTrackOrderFooter')?.addEventListener('click', openTrack);
    $('closeTrackBtn')?.addEventListener('click', () => $('trackModal').classList.add('hidden'));

    $('trackForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = $('trackQueryInput').value.trim();
      const box = $('trackResults');
      box.innerHTML = '<p>Searching...</p>';
      try {
        const res = await fetch(`/api/orders/track?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error tracking order');
        if (!data.orders.length) {
          box.innerHTML = '<p style="color:var(--muted);">No order found matching that Order ID or Phone Number.</p>';
          return;
        }
        box.innerHTML = data.orders
          .map(
            (o) => `
          <div class="track-card-result">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <strong>Order ${escapeHtml(o.id)}</strong>
              <span class="status-badge">${escapeHtml(o.status)}</span>
            </div>
            <div style="font-size:13.5px;color:var(--muted);">
              <div>Customer: ${escapeHtml(o.customerName)} (${escapeHtml(o.city)})</div>
              <div>Date: ${new Date(o.createdAt).toLocaleString()}</div>
              <div>Items: ${o.items.map((i) => `${escapeHtml(i.title)} x${i.quantity}`).join(', ')}</div>
              <div style="margin-top:4px;color:var(--text);"><strong>Total: ${formatMoney(o.total)}</strong> (${escapeHtml(
              o.paymentMethod
            )})</div>
            </div>
          </div>`
          )
          .join('');
      } catch (err) {
        box.innerHTML = `<p style="color:var(--danger);">${escapeHtml(err.message)}</p>`;
      }
    });
  }

  bindGlobalEvents();
  loadStore();
})();
