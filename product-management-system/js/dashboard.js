const Dashboard = (() => {
  const state = {
    products: [],
    categories: [],
    selectedCategory: 'all',
    sortValue: 'default',
    currentPage: 1,
    pageSize: 5,
  };

  function getSafeText(value, fallback = '') {
    return value === null || value === undefined || value === '' ? fallback : value;
  }

  function getProductId(product) {
    return product?.id ?? product?._id ?? product?.product_id ?? null;
  }

  function getProductName(product) {
    return getSafeText(product?.title, getSafeText(product?.name, getSafeText(product?.product_name, 'Untitled Product')));
  }

  function getProductImage(product) {
    return product?.image || product?.thumbnail || product?.image_url || product?.images?.[0] || 'https://via.placeholder.com/80x80?text=No+Image';
  }

  function getProductPrice(product) {
    const value = Number(product?.price ?? product?.amount ?? product?.unit_price ?? 0);
    return Number.isFinite(value) ? value : 0;
  }

  function getProductRating(product) {
    const rating = product?.rating;
    const value = typeof rating === 'object'
      ? Number(rating?.rate ?? rating?.value ?? 0)
      : Number(rating ?? product?.average_rating ?? product?.stars ?? 0);
    return Number.isFinite(value) ? value : 0;
  }

  function getProductCategoryName(product) {
    if (Array.isArray(product?.categories) && product.categories.length) {
      return product.categories
        .map((item) => getSafeText(item?.name, getSafeText(item?.title, 'Uncategorized')))
        .join(', ');
    }

    const category = product?.category;
    if (category && typeof category === 'object') {
      return getSafeText(category.name, getSafeText(category.title, 'Uncategorized'));
    }

    return getSafeText(category, getSafeText(product?.category_name, 'Uncategorized'));
  }

  function getProductCategoryId(product) {
    if (Array.isArray(product?.categories) && product.categories.length) {
      return product.categories[0]?.id ?? product.categories[0]?._id ?? product.categories[0]?.category_id ?? null;
    }

    if (product?.category && typeof product.category === 'object') {
      return product.category.id ?? product.category._id ?? product.category.category_id ?? product.category_id ?? null;
    }

    return product?.category_id ?? product?.categoryId ?? null;
  }

  function getProductCategoryIds(product) {
    if (Array.isArray(product?.categories) && product.categories.length) {
      return product.categories
        .map((item) => item?.id ?? item?._id ?? item?.category_id)
        .filter((id) => id !== null && id !== undefined)
        .map(String);
    }

    const singleId = getProductCategoryId(product);
    return singleId === null || singleId === undefined ? [] : [String(singleId)];
  }

  function getCategoryId(category) {
    return category?.id ?? category?._id ?? category?.category_id ?? null;
  }

  function getCategoryName(category) {
    return getSafeText(category?.name, getSafeText(category?.title, getSafeText(category?.category_name, 'Unnamed Category')));
  }

  function getDisplayedUserName() {
    const user = Auth.getUser();
    if (!user) return 'User';
    return user.name || user.full_name || user.first_name || user.email || 'User';
  }

  function getCategoryProductCount(categoryId) {
    const targetId = String(categoryId);
    return state.products.filter((product) => getProductCategoryIds(product).includes(targetId)).length;
  }

  function formatCurrency(value) {
    const amount = Number(value || 0);
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    }).format(amount);
  }

  function sortProducts(list) {
    const items = [...list];

    switch (state.sortValue) {
      case 'name-asc':
        return items.sort((a, b) => getProductName(a).localeCompare(getProductName(b)));
      case 'name-desc':
        return items.sort((a, b) => getProductName(b).localeCompare(getProductName(a)));
      case 'price-asc':
        return items.sort((a, b) => getProductPrice(a) - getProductPrice(b));
      case 'price-desc':
        return items.sort((a, b) => getProductPrice(b) - getProductPrice(a));
      case 'rating-desc':
        return items.sort((a, b) => getProductRating(b) - getProductRating(a));
      case 'rating-asc':
        return items.sort((a, b) => getProductRating(a) - getProductRating(b));
      default:
        return items;
    }
  }

  function renderStatistics() {
    const totalProducts = state.products.length;
    const totalCategories = state.categories.length;
    const stats = [
      { icon: '📦', label: 'Total Products', value: totalProducts },
      { icon: '📂', label: 'Total Categories', value: totalCategories },
      { icon: '🛍️', label: 'Total Orders', value: 'N/A' },
      { icon: '💰', label: 'Total Revenue', value: 'N/A' },
    ];

    return `
      <div class="row g-3 mb-4">
        ${stats
        .map(
          (stat) => `
            <div class="col-12 col-sm-6 col-xl-3">
              <div class="stat-card p-3 h-100">
                <div class="d-flex align-items-center justify-content-between mb-3">
                  <div class="stat-card__icon">${stat.icon}</div>
                </div>
                <div class="stats-value">${stat.value}</div>
                <div class="text-muted mt-2">${stat.label}</div>
              </div>
            </div>`
        )
        .join('')}
      </div>
    `;
  }

  function renderCategoryFilter() {
    const options = ['<option value="all">All Categories</option>'];

    state.categories.forEach((category) => {
      const id = getCategoryId(category);
      const name = getCategoryName(category);
      options.push(`<option value="${id || name}">${escapeHTML(name)}</option>`);
    });

    return `
      <div class="row g-2 align-items-center mb-4">
        <div class="col-12 col-md-6">
          <label class="form-label mb-1">Category</label>
          <select id="categoryFilter" class="form-select">
            ${options.join('')}
          </select>
        </div>

        <div class="col-12 col-md-6">
          <label class="form-label mb-1">Sort By</label>
          <select id="sortFilter" class="form-select">
            <option value="default">Default</option>
            <option value="name-asc">Name A-Z</option>
            <option value="name-desc">Name Z-A</option>
            <option value="price-asc">Price Low → High</option>
            <option value="price-desc">Price High → Low</option>
            <option value="rating-desc">Rating High → Low</option>
            <option value="rating-asc">Rating Low → High</option>
          </select>
        </div>
      </div>
    `;
  }

  function renderRecentProducts() {
    const filtered = state.products.filter((product) => {
      if (state.selectedCategory === 'all') return true;
      return getProductCategoryIds(product).includes(String(state.selectedCategory));
    });

    const sorted = sortProducts(filtered);
    const { items: paginatedItems, currentPage, totalPages } = getPaginatedItems(sorted, state.currentPage, state.pageSize);

    if (!sorted.length) {
      return `
        <div class="empty-state p-4 mb-4">
          <div>
            <div class="fs-2 mb-3">📦</div>
            <h4 class="mb-2">No products found</h4>
            <p class="mb-3 text-muted">Add your first product to start managing inventory.</p>
            <a href="product-form.html" class="btn btn-primary">Add Product</a>
          </div>
        </div>
      `;
    }

    const rows = paginatedItems
      .map((product) => {
        const productId = getProductId(product);
        return `
          <tr class="product-row">
            <td class="align-middle">
              <img
                src="${getProductImage(product)}"
                class="product-thumb"
                alt="${escapeHTML(getProductName(product))}"
                onerror="this.onerror=null;this.src='https://via.placeholder.com/80x80?text=No+Image'"
              />
            </td>
            <td class="align-middle fw-semibold">${escapeHTML(getProductName(product))}</td>
            <td class="align-middle">${escapeHTML(getProductCategoryName(product))}</td>
            <td class="align-middle">${formatCurrency(getProductPrice(product))}</td>
            <td class="align-middle">⭐ ${Number(getProductRating(product)).toFixed(1)}</td>
            <td class="align-middle">
              <button type="button" class="btn btn-sm btn-outline-primary view-product-btn" data-product-id="${productId ?? ''}">👁</button>
            </td>
          </tr>
        `;
      })
      .join('');

    return `
      <div class="table-responsive">
        <table class="table align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Image</th>
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>Rating</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </div>
      <div class="mt-3 d-flex justify-content-center" id="dashboardPagination">
        ${createPagination(currentPage, totalPages)}
      </div>
    `;
  }

  function renderCategoryCards() {
    if (!state.categories.length) {
      return `
        <div class="empty-state p-4">
          <div>
            <div class="fs-2 mb-3">📂</div>
            <p class="mb-0">No categories found.</p>
          </div>
        </div>
      `;
    }

    return `
      <div class="row g-3">
        ${state.categories
        .map((category) => {
          const categoryId = getCategoryId(category);
          const name = getCategoryName(category);
          const count = getCategoryProductCount(categoryId);

          return `
              <div class="col-12 col-sm-6 col-lg-4 col-xl-3">
                <div class="category-card p-3 h-100">
                  <div class="d-flex align-items-center justify-content-between mb-3">
                    <div class="category-card__badge">📂</div>
                    <button type="button" class="btn btn-sm btn-outline-primary view-category-btn" data-category-id="${categoryId ?? ''}">View →</button>
                  </div>
                  <h5 class="mb-2">${escapeHTML(name)}</h5>
                  <p class="text-muted mb-0">${count} Product${count === 1 ? '' : 's'}</p>
                </div>
              </div>
            `;
        })
        .join('')}
      </div>
    `;
  }

  function renderDashboardContent() {
    const root = document.getElementById('dashboardRoot');
    if (!root) return;

    const userName = getDisplayedUserName();
    const productSection = renderRecentProducts();
    const categoriesSection = renderCategoryCards();

    root.innerHTML = `
      <div class="mb-4">
        <h2 class="fw-bold mb-1">Dashboard</h2>
        <p class="text-muted mb-0">Welcome back, ${escapeHTML(userName)}! 👋</p>
        <p class="text-muted">Manage your products and categories.</p>
      </div>

      ${renderStatistics()}

      <div class="dashboard-section p-3 p-md-4 mb-4">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">
          <h3 class="mb-0">Recent Products</h3>
          <a href="products.html" class="btn btn-outline-primary btn-sm">View All →</a>
        </div>

        ${renderCategoryFilter()}
        ${productSection}
      </div>

      <div class="dashboard-section p-3 p-md-4">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">
          <h3 class="mb-0">Categories</h3>
          <a href="categories.html" class="btn btn-outline-primary btn-sm">View All →</a>
        </div>
        ${categoriesSection}
      </div>
    `;

    const categoryFilter = document.getElementById('categoryFilter');
    const sortFilter = document.getElementById('sortFilter');

    if (categoryFilter) {
      categoryFilter.value = state.selectedCategory;
      categoryFilter.addEventListener('change', (event) => {
        state.selectedCategory = event.target.value;
        state.currentPage = 1;
        renderDashboardContent();
      });
    }

    if (sortFilter) {
      sortFilter.value = state.sortValue;
      sortFilter.addEventListener('change', (event) => {
        state.sortValue = event.target.value;
        state.currentPage = 1;
        renderDashboardContent();
      });
    }

    document.querySelectorAll('.view-product-btn').forEach((button) => {
      button.addEventListener('click', () => {
        const productId = button.dataset.productId;
        if (productId) {
          window.location.href = `product-detail.html?id=${productId}`;
        }
      });
    });

    document.querySelectorAll('.view-category-btn').forEach((button) => {
      button.addEventListener('click', () => {
        const categoryId = button.dataset.categoryId;
        if (categoryId) {
          window.location.href = `category-detail.html?id=${categoryId}`;
        }
      });
    });

    const dashboardPagination = document.getElementById('dashboardPagination');
    if (dashboardPagination && typeof bindPagination === 'function') {
      bindPagination(dashboardPagination, (page) => {
        state.currentPage = page;
        renderDashboardContent();
      });
    }
  }

  async function loadDashboard() {
    const root = document.getElementById('dashboardRoot');
    if (!root) return;

    showLoading(root);

    try {
      const [products, categories] = await Promise.all([
        apiGet('/products'),
        apiGet('/categories'),
      ]);

      state.products = typeof normalizeApiList === 'function'
        ? normalizeApiList(products, ['products', 'items'])
        : (Array.isArray(products) ? products : []);
      state.categories = typeof normalizeApiList === 'function'
        ? normalizeApiList(categories, ['categories', 'items'])
        : (Array.isArray(categories) ? categories : []);
      state.currentPage = 1;
      renderDashboardContent();
    } catch (error) {
      console.error('Dashboard load failed:', error);
      if (error.message && error.message.toLowerCase().includes('401')) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = 'index.html';
        return;
      }

      root.innerHTML = `
        <div class="empty-state p-4">
          <div>
            <div class="fs-2 mb-3">⚠️</div>
            <h4 class="mb-2">Unable to load dashboard data</h4>
            <p class="mb-0 text-muted">${escapeHTML(error.message || 'Something went wrong while loading the dashboard.')}</p>
          </div>
        </div>
      `;
    } finally {
      hideLoading(root);
    }
  }

  function initializeDashboard() {
    if (!Auth.checkAuth()) {
      return;
    }

    loadDashboard();
  }

  return {
    initializeDashboard,
    loadDashboard,
    renderDashboardContent,
  };
})();