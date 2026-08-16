const ProductsPage = (() => {
  let allProducts = [];
  let filteredProducts = [];
  let allCategories = [];
  let currentPage = 1;
  let itemsPerPage = 6;
  let currentView = localStorage.getItem('productView') || 'table';
  let searchKeyword = '';
  let selectedCategory = 'all';
  let currentSort = 'default';

  function getProductId(product) {
    return product?.id ?? product?._id ?? product?.product_id ?? null;
  }

  function getProductTitle(product) {
    return product?.title || product?.name || product?.product_name || 'Untitled Product';
  }

  function getProductDescription(product) {
    return product?.description || product?.detail || product?.summary || 'No description available.';
  }

  function getProductCategory(product) {
    if (Array.isArray(product?.categories) && product.categories.length) {
      return product.categories.map((item) => item?.name || item?.title || 'Uncategorized').join(', ');
    }

    if (product?.category && typeof product.category === 'object') {
      return product.category.name || product.category.title || 'Uncategorized';
    }

    if (typeof product?.category === 'string' && product.category.trim()) {
      return product.category;
    }

    return product?.category_name || 'Uncategorized';
  }

  function getProductCategoryIds(product) {
    if (Array.isArray(product?.categories) && product.categories.length) {
      return product.categories
        .map((item) => item?.id ?? item?._id ?? item?.category_id)
        .filter((id) => id !== null && id !== undefined)
        .map(String);
    }

    if (product?.category && typeof product.category === 'object') {
      const id = product.category.id ?? product.category._id ?? product.category.category_id;
      return id === null || id === undefined ? [] : [String(id)];
    }

    const fallback = product?.category_id ?? product?.categoryId ?? null;
    return fallback === null || fallback === undefined ? [] : [String(fallback)];
  }

  function getProductImage(product) {
    return product?.image || product?.thumbnail || product?.image_url || product?.images?.[0] || 'assets/images/default-product.jpg';
  }

  function getProductPrice(product) {
    const val = Number(product?.price ?? product?.amount ?? product?.unit_price ?? 0);
    return Number.isFinite(val) ? val : 0;
  }

  function getProductRating(product) {
    const rating = product?.rating;
    const rawValue = typeof rating === 'object'
      ? (rating?.rate ?? rating?.value ?? 0)
      : (rating ?? product?.average_rating ?? product?.stars ?? 0);
    const val = Number(rawValue);
    return Number.isFinite(val) ? val : 0;
  }

  function getCategoryId(category) {
    return category?.id ?? category?._id ?? category?.category_id ?? null;
  }

  function getCategoryName(category) {
    return category?.name || category?.title || category?.category_name || 'Unnamed Category';
  }

  function normalizeProducts(data) {
    if (typeof normalizeApiList === 'function') {
      return normalizeApiList(data, ['products', 'items']);
    }

    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.data)) return data.data;
    if (data && Array.isArray(data.products)) return data.products;
    return [];
  }

  function normalizeCategories(data) {
    if (typeof normalizeApiList === 'function') {
      return normalizeApiList(data, ['categories', 'items']);
    }

    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.data)) return data.data;
    if (data && Array.isArray(data.categories)) return data.categories;
    return [];
  }

  function showEmptyState() {
    return `
      <div class="empty-state p-4">
        <div>
          <div class="fs-2 mb-3">📦</div>
          <h4 class="mb-2">No Products Found</h4>
          <p class="mb-0 text-muted">Start by adding a product.</p>
          <a href="product-form.html" class="btn btn-primary mt-3">+ Add Product</a>
        </div>
      </div>
    `;
  }

  function showSearchEmptyState() {
    return `
      <div class="empty-state p-4">
        <div>
          <div class="fs-2 mb-3">🔍</div>
          <h4 class="mb-2">No products match your search.</h4>
          <p class="mb-0 text-muted">Try a different keyword or category.</p>
        </div>
      </div>
    `;
  }

  function populateCategoryFilter() {
    const categoryFilter = document.getElementById('categoryFilter');
    if (!categoryFilter) return;

    const options = ['<option value="all">All Categories</option>'];
    allCategories.forEach((category) => {
      const id = getCategoryId(category);
      const name = getCategoryName(category);
      if (id === null || id === undefined) return;
      options.push(`<option value="${escapeHTML(String(id))}">${escapeHTML(name)}</option>`);
    });

    categoryFilter.innerHTML = options.join('');
    categoryFilter.value = selectedCategory;
  }

  function sortProducts(list) {
    const products = [...list];

    switch (currentSort) {
      case 'price-asc':
        return products.sort((a, b) => getProductPrice(a) - getProductPrice(b));
      case 'price-desc':
        return products.sort((a, b) => getProductPrice(b) - getProductPrice(a));
      case 'rating-desc':
        return products.sort((a, b) => getProductRating(b) - getProductRating(a));
      case 'rating-asc':
        return products.sort((a, b) => getProductRating(a) - getProductRating(b));
      case 'name-asc':
        return products.sort((a, b) => getProductTitle(a).localeCompare(getProductTitle(b)));
      case 'name-desc':
        return products.sort((a, b) => getProductTitle(b).localeCompare(getProductTitle(a)));
      default:
        return products;
    }
  }

  function applyProductFilters({ resetPage = true } = {}) {
    let result = [...allProducts];

    if (searchKeyword) {
      const keyword = searchKeyword.toLowerCase();
      result = result.filter((product) => {
        const title = getProductTitle(product).toLowerCase();
        const description = getProductDescription(product).toLowerCase();
        const category = getProductCategory(product).toLowerCase();
        return title.includes(keyword) || description.includes(keyword) || category.includes(keyword);
      });
    }

    if (selectedCategory !== 'all') {
      const selectedValue = String(selectedCategory);
      result = result.filter((product) => {
        const ids = getProductCategoryIds(product);
        const names = getProductCategory(product).toLowerCase().split(',').map((part) => part.trim());
        return ids.includes(selectedValue) || names.includes(selectedValue.toLowerCase());
      });
    }

    filteredProducts = sortProducts(result);
    if (resetPage) currentPage = 1;
    renderProducts();
  }

  function renderTableView(items) {
    if (!items.length) return showSearchEmptyState();

    return `
      <div class="table-responsive products-table-wrap">
        <div class="products-view-label mb-3">TABLE VIEW</div>
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Image</th>
              <th scope="col">Product</th>
              <th scope="col">Category</th>
              <th scope="col">Price</th>
              <th scope="col">Rating</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((product) => {
      const id = getProductId(product) ?? '—';
      const name = escapeHTML(getProductTitle(product));
      const category = escapeHTML(getProductCategory(product));
      const image = getProductImage(product);
      const price = formatPrice(getProductPrice(product));
      const rating = getProductRating(product).toFixed(1);

      return `
                <tr>
                  <td class="fw-semibold">${escapeHTML(String(id))}</td>
                  <td>
                    <img
                      src="${image}"
                      class="product-image"
                      alt="${name}"
                      width="50"
                      height="50"
                      onerror="this.onerror=null;this.src='assets/images/default-product.jpg'"
                    />
                  </td>
                  <td>${name}</td>
                  <td>${category}</td>
                  <td>${price}</td>
                  <td>⭐ ${rating}</td>
                  <td>
                    <div class="d-flex gap-2">
                      <button type="button" class="btn btn-sm btn-outline-primary view-product-btn" data-product-id="${escapeHTML(String(id))}" title="View">👁</button>
                      <button type="button" class="btn btn-sm btn-outline-secondary edit-product-btn" data-product-id="${escapeHTML(String(id))}" title="Edit">✏️</button>
                      <button type="button" class="btn btn-sm btn-outline-danger delete-product-btn" data-product-id="${escapeHTML(String(id))}" title="Delete">🗑️</button>
                    </div>
                  </td>
                </tr>
              `;
    }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderCardView(items) {
    if (!items.length) return showSearchEmptyState();

    return `
      <div class="products-view-label mb-3">CARD VIEW</div>
      <div class="row g-3 row-cols-1 row-cols-md-2 row-cols-xl-3">
        ${items.map((product) => {
      const id = getProductId(product) ?? '';
      const name = escapeHTML(getProductTitle(product));
      const category = escapeHTML(getProductCategory(product));
      const image = getProductImage(product);
      const price = formatPrice(getProductPrice(product));
      const rating = getProductRating(product).toFixed(1);

      return `
            <div class="col">
              <div class="product-card p-3 h-100">
                <img src="${image}" class="product-card-image mb-3" alt="${name}" onerror="this.onerror=null;this.src='assets/images/default-product.jpg'" />
                <h5 class="fw-semibold mb-2">${name}</h5>
                <p class="text-muted mb-2">${category}</p>
                <p class="fw-bold mb-2">${price}</p>
                <p class="mb-3">⭐ ${rating}</p>
                <div class="d-flex gap-2">
                  <button type="button" class="btn btn-primary flex-fill view-product-btn" data-product-id="${escapeHTML(String(id))}">View</button>
                  <button type="button" class="btn btn-outline-secondary edit-product-btn" data-product-id="${escapeHTML(String(id))}" title="Edit">✏️</button>
                  <button type="button" class="btn btn-outline-danger delete-product-btn" data-product-id="${escapeHTML(String(id))}" title="Delete">🗑️</button>
                </div>
              </div>
            </div>
          `;
    }).join('')}
      </div>
    `;
  }

  function renderPageHeader() {
    return `
      <div class="page-header-card p-3 p-md-4 mb-4">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h2 class="fw-bold mb-1">Product Management</h2>
            <p class="text-muted mb-0">Manage your products and inventory.</p>
          </div>
          <a href="product-form.html" class="btn btn-primary">+ Add Product</a>
        </div>
      </div>
    `;
  }

  function renderToolbar() {
    return `
      <div class="toolbar-panel p-3 p-md-4 mb-4">
        <div class="row g-3 align-items-end">
          <div class="col-12">
            <label class="form-label mb-1" for="productSearch">Search</label>
            <div class="input-group">
              <span class="input-group-text">🔍</span>
              <input
                id="productSearch"
                type="search"
                class="form-control"
                placeholder="Search product..."
                value="${escapeHTML(searchKeyword)}"
              />
            </div>
          </div>

          <div class="col-12 col-md-4 col-xl-3">
            <label class="form-label mb-1" for="categoryFilter">Category</label>
            <select id="categoryFilter" class="form-select" aria-label="Category filter"></select>
          </div>

          <div class="col-12 col-md-4 col-xl-3">
            <label class="form-label mb-1" for="sortProduct">Sort By</label>
            <select id="sortProduct" class="form-select" aria-label="Sort products">
              <option value="default">Sort By</option>
              <option value="price-asc">Price: Low → High</option>
              <option value="price-desc">Price: High → Low</option>
              <option value="rating-desc">Rating: High → Low</option>
              <option value="rating-asc">Rating: Low → High</option>
              <option value="name-asc">Name: A → Z</option>
              <option value="name-desc">Name: Z → A</option>
            </select>
          </div>

          <div class="col-12 col-md-4 col-xl-3">
            <label class="form-label mb-1 d-block">View</label>
            <div class="btn-group w-100" role="group" aria-label="Product view toggle">
              <button type="button" id="tableViewButton" class="btn ${currentView === 'table' ? 'btn-primary' : 'btn-outline-primary'}">📋 Table</button>
              <button type="button" id="cardViewButton" class="btn ${currentView === 'card' ? 'btn-primary' : 'btn-outline-primary'}">▦ Card</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function bindToolbarEvents() {
    populateCategoryFilter();

    const searchInput = document.getElementById('productSearch');
    const categoryFilter = document.getElementById('categoryFilter');
    const sortSelect = document.getElementById('sortProduct');

    if (searchInput) {
      searchInput.addEventListener('input', debounce((event) => handleSearch(event), 300));
    }

    if (categoryFilter) {
      categoryFilter.value = selectedCategory;
      categoryFilter.addEventListener('change', handleCategoryFilter);
    }

    if (sortSelect) {
      sortSelect.value = currentSort;
      sortSelect.addEventListener('change', handleSort);
    }

    document.getElementById('tableViewButton')?.addEventListener('click', () => setView('table'));
    document.getElementById('cardViewButton')?.addEventListener('click', () => setView('card'));
  }

  function renderProducts() {
    const root = document.getElementById('productsRoot');
    if (!root) return;

    if (!allProducts.length) {
      root.innerHTML = `${renderPageHeader()}${showEmptyState()}`;
      return;
    }

    const {
      items: visibleProducts,
      currentPage: page,
      totalPages,
      totalItems,
      startIndex,
      endIndex,
    } = getPaginatedItems(filteredProducts, currentPage, itemsPerPage);

    currentPage = page;

    root.innerHTML = `
      ${renderPageHeader()}
      ${renderToolbar()}

      <div class="products-results-panel p-3 p-md-4 mb-4">
        <div class="mb-3 text-muted small fw-semibold">
          Showing ${startIndex}–${endIndex} of ${totalItems} products
        </div>
        ${currentView === 'table' ? renderTableView(visibleProducts) : renderCardView(visibleProducts)}
        <div class="mt-4" id="productsPagination"></div>
      </div>
    `;

    bindToolbarEvents();

    const paginationHost = document.getElementById('productsPagination');
    if (paginationHost) {
      paginationHost.innerHTML = createPagination(currentPage, totalPages);
      bindPagination(paginationHost, (nextPage) => {
        currentPage = nextPage;
        renderProducts();
      });
    }
  }

  function setView(viewName) {
    currentView = viewName === 'card' ? 'card' : 'table';
    localStorage.setItem('productView', currentView);
    renderProducts();
  }

  function handleSearch(event) {
    searchKeyword = event.target.value.trim();
    applyProductFilters({ resetPage: true });
  }

  function handleCategoryFilter(event) {
    selectedCategory = event.target.value || 'all';
    applyProductFilters({ resetPage: true });
  }

  function handleSort(event) {
    currentSort = event.target.value || 'default';
    applyProductFilters({ resetPage: true });
  }

  function handleViewProduct(productId) {
    if (!productId) return;
    const target = new URL('product-detail.html', window.location.href);
    target.searchParams.set('id', productId);
    window.location.href = target.toString();
  }

  function handleEditProduct(productId) {
    if (!productId) return;
    const target = new URL('product-form.html', window.location.href);
    target.searchParams.set('id', productId);
    window.location.href = target.toString();
  }

  function handleDeleteProduct(productId) {
    if (!productId) return;
    showToast('Delete functionality will be implemented in a future step.', 'warn');
  }

  function handleProductActions(event) {
    const viewButton = event.target.closest('.view-product-btn');
    if (viewButton) {
      handleViewProduct(viewButton.dataset.productId);
      return;
    }

    const editButton = event.target.closest('.edit-product-btn');
    if (editButton) {
      handleEditProduct(editButton.dataset.productId);
      return;
    }

    const deleteButton = event.target.closest('.delete-product-btn');
    if (deleteButton) {
      handleDeleteProduct(deleteButton.dataset.productId);
    }
  }

  async function loadProducts() {
    const root = document.getElementById('productsRoot');
    if (!root) return;

    showLoading(root);

    try {
      const [productsData, categoriesData] = await Promise.all([
        apiGet('/products'),
        apiGet('/categories'),
      ]);

      allProducts = normalizeProducts(productsData);
      allCategories = normalizeCategories(categoriesData);
      applyProductFilters({ resetPage: true });
    } catch (error) {
      console.error('Failed to load products:', error);

      if ((error.message || '').toLowerCase().includes('401')) {
        Auth.removeToken();
        Auth.removeUser();
        window.location.href = 'index.html';
        return;
      }

      root.innerHTML = `
        ${renderPageHeader()}
        <div class="empty-state p-4">
          <div>
            <div class="fs-2 mb-3">⚠️</div>
            <h4 class="mb-2">Failed to load products</h4>
            <p class="mb-0 text-muted">${escapeHTML(error.message || 'Something went wrong while loading products.')}</p>
            <button type="button" class="btn btn-primary mt-3" id="tryAgainBtn">Try Again</button>
          </div>
        </div>
      `;

      document.getElementById('tryAgainBtn')?.addEventListener('click', () => loadProducts());
    } finally {
      hideLoading(root);
    }
  }

  function initializeProducts() {
    if (!Auth.checkAuth()) return;

    const root = document.getElementById('productsRoot');
    if (!root) return;

    root.addEventListener('click', handleProductActions);
    loadProducts();
  }

  return {
    initializeProducts,
    loadProducts,
    applyProductFilters,
    renderProducts,
    handleSearch,
    handleCategoryFilter,
    handleSort,
    setView,
    handleProductActions,
    handleViewProduct,
    handleEditProduct,
    handleDeleteProduct,
    populateCategoryFilter,
    sortProducts,
  };
})();
