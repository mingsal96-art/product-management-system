const CategoryDetailPage = (() => {
  /**
   * Live API shapes used by this page:
   * GET /categories -> { data: [{ id, name }] }
   * GET /products   -> { data: [{ id, title, image, price, categories:[{id,name}], created_at, ... }] }
   * Note: GET /categories/:id returns 405, so category is resolved from the list.
   */
  const state = {
    categoryId: null,
    category: null,
    relatedProducts: [],
    filteredProducts: [],
    searchTerm: '',
    sortValue: 'default',
    currentView: localStorage.getItem('categoryDetailView') || 'table',
    currentPage: 1,
    pageSize: 6,
  };

  let deleteModal = null;
  let selectedProductId = null;
  let actionsBound = false;

  function getCategoryIdFromUrl() {
    return new URLSearchParams(window.location.search).get('id');
  }

  function getCategoryId(category) {
    return category?.id ?? null;
  }

  function getCategoryName(category) {
    return category?.name || 'Unnamed Category';
  }

  function getCategoryImage(category, products) {
    if (category?.image) return category.image;
    if (Array.isArray(products) && products.length && products[0]?.image) {
      return products[0].image;
    }
    return 'assets/images/default-category.jpg';
  }

  function getCategoryCreatedAt(category, products) {
    if (category?.created_at) {
      return formatDate(category.created_at);
    }

    const dates = (products || [])
      .map((product) => product?.created_at)
      .filter(Boolean)
      .map((value) => new Date(value))
      .filter((date) => !Number.isNaN(date.getTime()))
      .sort((a, b) => a - b);

    return dates.length ? formatDate(dates[0]) : '—';
  }

  function getProductId(product) {
    return product?.id ?? null;
  }

  function getProductTitle(product) {
    return product?.title || 'Untitled Product';
  }

  function getProductDescription(product) {
    return product?.description || product?.detail || product?.story || '';
  }

  function getProductPrice(product) {
    const value = Number(product?.price);
    return Number.isFinite(value) ? value : 0;
  }

  function getProductImage(product) {
    return product?.image || 'assets/images/default-product.jpg';
  }

  function getProductCreatedAt(product) {
    return product?.created_at ? formatDate(product.created_at) : '—';
  }

  function getProductCategoryNames(product) {
    if (Array.isArray(product?.categories) && product.categories.length) {
      return product.categories.map((item) => item?.name || 'Uncategorized').join(', ');
    }
    return 'Uncategorized';
  }

  function getProductCategoryIds(product) {
    if (!Array.isArray(product?.categories)) return [];
    return product.categories
      .map((item) => item?.id)
      .filter((id) => id !== null && id !== undefined)
      .map(String);
  }

  function normalizeCategories(payload) {
    return typeof normalizeApiList === 'function'
      ? normalizeApiList(payload, ['categories', 'items'])
      : (Array.isArray(payload) ? payload : []);
  }

  function normalizeProducts(payload) {
    return typeof normalizeApiList === 'function'
      ? normalizeApiList(payload, ['products', 'items'])
      : (Array.isArray(payload) ? payload : []);
  }

  function applyFilters({ resetPage = true } = {}) {
    let result = [...state.relatedProducts];

    if (state.searchTerm) {
      const keyword = state.searchTerm.toLowerCase();
      result = result.filter((product) => {
        const title = getProductTitle(product).toLowerCase();
        const description = getProductDescription(product).toLowerCase();
        const categoryNames = getProductCategoryNames(product).toLowerCase();
        return title.includes(keyword) || description.includes(keyword) || categoryNames.includes(keyword);
      });
    }

    result = sortProducts(result);
    state.filteredProducts = result;
    if (resetPage) state.currentPage = 1;
    renderPage();
  }

  function sortProducts(list) {
    const products = [...list];

    switch (state.sortValue) {
      case 'price-asc':
        return products.sort((a, b) => getProductPrice(a) - getProductPrice(b));
      case 'price-desc':
        return products.sort((a, b) => getProductPrice(b) - getProductPrice(a));
      case 'name-asc':
        return products.sort((a, b) => getProductTitle(a).localeCompare(getProductTitle(b)));
      case 'name-desc':
        return products.sort((a, b) => getProductTitle(b).localeCompare(getProductTitle(a)));
      case 'newest':
        return products.sort((a, b) => {
          const dateA = new Date(a?.created_at || 0).getTime();
          const dateB = new Date(b?.created_at || 0).getTime();
          return dateB - dateA;
        });
      case 'oldest':
        return products.sort((a, b) => {
          const dateA = new Date(a?.created_at || 0).getTime();
          const dateB = new Date(b?.created_at || 0).getTime();
          return dateA - dateB;
        });
      default:
        return products;
    }
  }

  function renderEmptyState(message) {
    return `
      <div class="empty-state p-4">
        <div>
          <div class="fs-2 mb-3">📦</div>
          <h4 class="mb-2">${escapeHTML(message || 'No related products found.')}</h4>
          <p class="mb-0 text-muted">Try another search or sort option.</p>
        </div>
      </div>
    `;
  }

  function renderNotFound(message) {
    const root = document.getElementById('categoryDetailRoot');
    if (!root) return;

    root.innerHTML = `
      <div class="empty-state p-4">
        <div>
          <div class="fs-2 mb-3">📂</div>
          <h4 class="mb-2">Category Not Found</h4>
          <p class="mb-0 text-muted">${escapeHTML(message || 'This category may have been deleted.')}</p>
          <a href="categories.html" class="btn btn-primary mt-3">← Back to Categories</a>
        </div>
      </div>
    `;
  }

  function renderErrorState(message) {
    const root = document.getElementById('categoryDetailRoot');
    if (!root) return;

    root.innerHTML = `
      <div class="alert alert-danger" role="alert">
        <div class="fw-semibold">⚠️ Unable to load category detail</div>
        <div class="mt-2">${escapeHTML(message || 'Please try again.')}</div>
        <button type="button" class="btn btn-primary mt-3" id="retryCategoryDetailBtn">Try Again</button>
      </div>
    `;

    document.getElementById('retryCategoryDetailBtn')?.addEventListener('click', () => loadCategoryDetail());
  }

  function renderCategoryInfo() {
    const category = state.category;
    const id = getCategoryId(category);
    const name = escapeHTML(getCategoryName(category));
    const image = getCategoryImage(category, state.relatedProducts);
    const created = escapeHTML(getCategoryCreatedAt(category, state.relatedProducts));
    const count = state.relatedProducts.length;

    return `
      <div class="page-header-card p-3 p-md-4 mb-4">
        <div class="row g-4 align-items-center">
          <div class="col-12 col-md-4 col-xl-3">
            <div class="category-card-hero">
              <img
                src="${image}"
                alt="${name}"
                class="category-card-image"
                onerror="this.onerror=null;this.src='assets/images/default-category.jpg'"
              />
            </div>
          </div>
          <div class="col-12 col-md-8 col-xl-9">
            <div class="d-flex justify-content-between align-items-start flex-wrap gap-3">
              <div>
                <div class="text-muted small mb-1">Category #${escapeHTML(String(id ?? ''))}</div>
                <h2 class="fw-bold mb-2">${name}</h2>
                <div class="d-flex flex-wrap gap-2 mb-3">
                  <span class="badge text-bg-primary">${count} Product${count === 1 ? '' : 's'}</span>
                  <span class="badge text-bg-light border">Created: ${created}</span>
                </div>
                <p class="text-muted mb-0">
                  Related products are loaded from the API and filtered by this category id.
                </p>
              </div>
              <div class="d-flex gap-2">
                <a href="categories.html" class="btn btn-outline-secondary">← Back</a>
                <a href="product-form.html" class="btn btn-primary">+ Add Product</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderToolbar() {
    return `
      <div class="toolbar-panel p-3 p-md-4 mb-4">
        <div class="row g-3 align-items-end">
          <div class="col-12 col-lg-5">
            <label class="form-label mb-1" for="relatedProductSearch">Search Products</label>
            <div class="input-group">
              <span class="input-group-text">🔍</span>
              <input
                id="relatedProductSearch"
                type="search"
                class="form-control"
                placeholder="Search product..."
                value="${escapeHTML(state.searchTerm)}"
              />
            </div>
          </div>

          <div class="col-12 col-md-6 col-lg-4">
            <label class="form-label mb-1" for="relatedProductSort">Sort</label>
            <select id="relatedProductSort" class="form-select">
              <option value="default">Sort By</option>
              <option value="name-asc">Name: A → Z</option>
              <option value="name-desc">Name: Z → A</option>
              <option value="price-asc">Price: Low → High</option>
              <option value="price-desc">Price: High → Low</option>
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
            </select>
          </div>

          <div class="col-12 col-md-6 col-lg-3">
            <label class="form-label mb-1 d-block">View</label>
            <div class="btn-group w-100" role="group" aria-label="Related products view">
              <button type="button" id="relatedTableViewBtn" class="btn ${state.currentView === 'table' ? 'btn-primary' : 'btn-outline-primary'}">📋 Table</button>
              <button type="button" id="relatedCardViewBtn" class="btn ${state.currentView === 'card' ? 'btn-primary' : 'btn-outline-primary'}">▦ Card</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderTableView(items) {
    if (!items.length) {
      return renderEmptyState(state.searchTerm ? 'No products match your search.' : 'No products in this category yet.');
    }

    return `
      <div class="table-responsive">
        <div class="categories-view-label mb-3">TABLE VIEW</div>
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>ID</th>
              <th>Image</th>
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((product) => {
      const id = getProductId(product);
      const title = escapeHTML(getProductTitle(product));
      return `
                <tr>
                  <td class="fw-semibold">${escapeHTML(String(id ?? '—'))}</td>
                  <td>
                    <img
                      src="${getProductImage(product)}"
                      alt="${title}"
                      class="category-table-image"
                      onerror="this.onerror=null;this.src='assets/images/default-product.jpg'"
                    />
                  </td>
                  <td>${title}</td>
                  <td>${escapeHTML(getProductCategoryNames(product))}</td>
                  <td>${formatPrice(getProductPrice(product))}</td>
                  <td>${escapeHTML(getProductCreatedAt(product))}</td>
                  <td>
                    <div class="d-flex gap-2">
                      <button type="button" class="btn btn-sm btn-outline-primary view-related-product-btn" data-product-id="${escapeHTML(String(id))}" title="View">👁</button>
                      <button type="button" class="btn btn-sm btn-outline-secondary edit-related-product-btn" data-product-id="${escapeHTML(String(id))}" title="Edit">✏️</button>
                      <button type="button" class="btn btn-sm btn-outline-danger delete-related-product-btn" data-product-id="${escapeHTML(String(id))}" title="Delete">🗑️</button>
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
    if (!items.length) {
      return renderEmptyState(state.searchTerm ? 'No products match your search.' : 'No products in this category yet.');
    }

    return `
      <div class="categories-view-label mb-3">CARD VIEW</div>
      <div class="row g-3 row-cols-1 row-cols-md-2 row-cols-xl-3">
        ${items.map((product) => {
      const id = getProductId(product);
      const title = escapeHTML(getProductTitle(product));
      return `
            <div class="col">
              <div class="category-card h-100 p-3">
                <img
                  src="${getProductImage(product)}"
                  alt="${title}"
                  class="category-card-image mb-3"
                  style="height: 180px; border-radius: 0.9rem;"
                  onerror="this.onerror=null;this.src='assets/images/default-product.jpg'"
                />
                <h5 class="fw-semibold mb-2">${title}</h5>
                <p class="text-muted mb-1">${escapeHTML(getProductCategoryNames(product))}</p>
                <p class="fw-bold mb-1">${formatPrice(getProductPrice(product))}</p>
                <p class="text-muted small mb-3">Created: ${escapeHTML(getProductCreatedAt(product))}</p>
                <div class="d-flex gap-2">
                  <button type="button" class="btn btn-sm btn-primary flex-fill view-related-product-btn" data-product-id="${escapeHTML(String(id))}">👁 View</button>
                  <button type="button" class="btn btn-sm btn-outline-secondary edit-related-product-btn" data-product-id="${escapeHTML(String(id))}" title="Edit">✏️</button>
                  <button type="button" class="btn btn-sm btn-outline-danger delete-related-product-btn" data-product-id="${escapeHTML(String(id))}" title="Delete">🗑️</button>
                </div>
              </div>
            </div>
          `;
    }).join('')}
      </div>
    `;
  }

  function bindToolbarEvents() {
    const searchInput = document.getElementById('relatedProductSearch');
    const sortSelect = document.getElementById('relatedProductSort');

    if (searchInput) {
      searchInput.addEventListener('input', debounce((event) => {
        state.searchTerm = event.target.value.trim();
        applyFilters({ resetPage: true });
      }, 300));
    }

    if (sortSelect) {
      sortSelect.value = state.sortValue;
      sortSelect.addEventListener('change', (event) => {
        state.sortValue = event.target.value || 'default';
        applyFilters({ resetPage: true });
      });
    }

    document.getElementById('relatedTableViewBtn')?.addEventListener('click', () => setView('table'));
    document.getElementById('relatedCardViewBtn')?.addEventListener('click', () => setView('card'));
  }

  function setView(view) {
    state.currentView = view === 'card' ? 'card' : 'table';
    localStorage.setItem('categoryDetailView', state.currentView);
    renderPage();
  }

  function renderPage() {
    const root = document.getElementById('categoryDetailRoot');
    if (!root || !state.category) return;

    const {
      items,
      currentPage,
      totalPages,
      totalItems,
      startIndex,
      endIndex,
    } = getPaginatedItems(state.filteredProducts, state.currentPage, state.pageSize);

    state.currentPage = currentPage;

    root.innerHTML = `
      ${renderCategoryInfo()}
      ${renderToolbar()}

      <div class="categories-results-panel p-3 p-md-4 mb-4">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <h5 class="fw-bold mb-0">Related Products</h5>
          <div class="text-muted small fw-semibold">
            Showing ${startIndex}–${endIndex} of ${totalItems} products
          </div>
        </div>

        <div class="transition-fade">
          ${state.currentView === 'table' ? renderTableView(items) : renderCardView(items)}
        </div>

        <div class="mt-4" id="relatedProductsPagination"></div>
      </div>
    `;

    bindToolbarEvents();

    const paginationHost = document.getElementById('relatedProductsPagination');
    if (paginationHost) {
      paginationHost.innerHTML = createPagination(currentPage, totalPages);
      bindPagination(paginationHost, (page) => {
        state.currentPage = page;
        renderPage();
      });
    }
  }

  function handleProductActions(event) {
    const viewButton = event.target.closest('.view-related-product-btn');
    if (viewButton) {
      const productId = viewButton.dataset.productId;
      if (productId) window.location.href = `product-detail.html?id=${encodeURIComponent(productId)}`;
      return;
    }

    const editButton = event.target.closest('.edit-related-product-btn');
    if (editButton) {
      const productId = editButton.dataset.productId;
      if (productId) window.location.href = `product-form.html?id=${encodeURIComponent(productId)}`;
      return;
    }

    const deleteButton = event.target.closest('.delete-related-product-btn');
    if (deleteButton) {
      openDeleteModal(deleteButton.dataset.productId);
    }
  }

  function openDeleteModal(productId) {
    const product = state.relatedProducts.find((item) => String(getProductId(item)) === String(productId));
    if (!product) {
      showError('Product not found.');
      return;
    }

    selectedProductId = String(productId);

    const title = document.getElementById('deleteProductTitle');
    const id = document.getElementById('deleteProductId');
    const price = document.getElementById('deleteProductPrice');
    const image = document.getElementById('deleteProductImage');

    if (title) title.textContent = getProductTitle(product);
    if (id) id.textContent = `#${getProductId(product)}`;
    if (price) price.textContent = formatPrice(getProductPrice(product));
    if (image) {
      image.src = getProductImage(product);
      image.onerror = () => {
        image.onerror = null;
        image.src = 'assets/images/default-product.jpg';
      };
    }

    deleteModal = bootstrap.Modal.getOrCreateInstance(document.getElementById('deleteProductModal'));
    deleteModal.show();
  }

  function handleDeleteError(error) {
    const message = String(error?.message || '').toLowerCase();

    if (message.includes('401') || message.includes('unauthorized') || message.includes('login')) {
      Auth.removeToken();
      Auth.removeUser();
      window.location.href = 'index.html';
      return 'Your session has expired. Please log in again.';
    }
    if (message.includes('403') || message.includes('forbidden')) {
      return 'You do not have permission to delete this product.';
    }
    if (message.includes('404') || message.includes('not found')) {
      return 'Product not found.';
    }
    if (message.includes('network') || message.includes('failed to fetch')) {
      return 'Network error. Please check your internet connection.';
    }

    return error?.message || 'Unable to delete product.';
  }

  async function handleDeleteConfirm() {
    if (!selectedProductId) return;

    const confirmButton = document.getElementById('confirmDeleteProductButton');
    const cancelButton = document.getElementById('cancelDeleteProductButton');

    if (confirmButton) {
      confirmButton.disabled = true;
      confirmButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Deleting...';
    }
    if (cancelButton) cancelButton.disabled = true;

    try {
      await apiDelete(`/products/${selectedProductId}`);

      state.relatedProducts = state.relatedProducts.filter(
        (product) => String(getProductId(product)) !== String(selectedProductId)
      );

      showSuccess('Product deleted successfully!');
      deleteModal?.hide();
      applyFilters({ resetPage: false });
    } catch (error) {
      showError(handleDeleteError(error));
    } finally {
      selectedProductId = null;
      if (confirmButton) {
        confirmButton.disabled = false;
        confirmButton.textContent = 'Delete';
      }
      if (cancelButton) cancelButton.disabled = false;
    }
  }

  async function loadCategoryDetail() {
    const root = document.getElementById('categoryDetailRoot');
    if (!root) return;

    state.categoryId = getCategoryIdFromUrl();
    if (!state.categoryId) {
      renderNotFound('Missing category id in the URL.');
      return;
    }

    showLoading(root);

    try {
      const [categoriesResponse, productsResponse] = await Promise.all([
        apiGet('/categories'),
        apiGet('/products'),
      ]);

      const categories = normalizeCategories(categoriesResponse);
      const products = normalizeProducts(productsResponse);

      const category = categories.find((item) => String(getCategoryId(item)) === String(state.categoryId));
      if (!category) {
        renderNotFound();
        return;
      }

      state.category = category;
      state.relatedProducts = products.filter((product) => (
        getProductCategoryIds(product).includes(String(state.categoryId))
      ));
      state.searchTerm = '';
      state.sortValue = 'default';
      state.currentPage = 1;

      applyFilters({ resetPage: true });
    } catch (error) {
      console.error('Category detail failed:', error);

      if (String(error.message || '').toLowerCase().includes('401')) {
        Auth.removeToken();
        Auth.removeUser();
        window.location.href = 'index.html';
        return;
      }

      renderErrorState(error.message || 'Something went wrong while loading category detail.');
    } finally {
      hideLoading(root);
    }
  }

  function initialize() {
    if (!Auth.checkAuth()) return;

    const confirmButton = document.getElementById('confirmDeleteProductButton');
    confirmButton?.addEventListener('click', handleDeleteConfirm);

    const modalEl = document.getElementById('deleteProductModal');
    if (modalEl) {
      deleteModal = bootstrap.Modal.getOrCreateInstance(modalEl);
    }

    const root = document.getElementById('categoryDetailRoot');
    if (root && !actionsBound) {
      root.addEventListener('click', handleProductActions);
      actionsBound = true;
    }

    loadCategoryDetail();
  }

  return {
    initialize,
    loadCategoryDetail,
  };
})();
