const CategoriesPage = (() => {
  let selectedCategoryId = null;
  let selectedCategoryName = null;
  let editingCategoryId = null;
  let deleteModal = null;
  let formModal = null;
  let actionsBound = false;
  let formEventsBound = false;

  const state = {
    allCategories: [],
    allProducts: [],
    currentView: localStorage.getItem('categoryView') || 'table',
    searchTerm: '',
    currentPage: 1,
    pageSize: 6,
  };

  const CATEGORY_ICONS = {
    computer: '💻',
    laptop: '💻',
    phone: '📱',
    book: '📚',
    books: '📚',
    clothes: '👕',
    food: '🍔',
    car: '🚗',
    watch: '⌚',
    accessaries: '🎧',
    accessories: '🎧',
  };

  const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80';

  function getCategoryId(category) {
    return category?.id ?? category?._id ?? category?.category_id ?? null;
  }

  function getCategoryName(category) {
    return category?.name || category?.title || category?.category_name || 'Unnamed Category';
  }

  function getCategoryDescription(category) {
    return category?.description || category?.details || category?.summary || category?.content || '';
  }

  function getCategoryCreatedAt(category) {
    const raw = category?.created_at || category?.createdAt || category?.created || category?.date || null;
    if (!raw) return '—';
    return typeof formatDate === 'function' ? formatDate(raw) : String(raw).slice(0, 7);
  }

  function getCategoryImage(category) {
    return category?.image || category?.thumbnail || category?.image_url || category?.images?.[0] || 'assets/images/default-category.jpg';
  }

  function getCategoryIcon(category) {
    const name = getCategoryName(category).toLowerCase();
    for (const [key, icon] of Object.entries(CATEGORY_ICONS)) {
      if (name.includes(key)) return icon;
    }
    return '📂';
  }

  function getProductTitle(product) {
    return product?.title || product?.name || product?.product_name || 'Untitled Product';
  }

  function getProductPrice(product) {
    const value = Number(product?.price ?? product?.amount ?? product?.unit_price ?? 0);
    return Number.isFinite(value) ? value : 0;
  }

  function getProductRating(product) {
    const rating = product?.rating;
    const raw = typeof rating === 'object'
      ? (rating?.rate ?? rating?.value ?? 0)
      : (rating ?? product?.average_rating ?? product?.stars ?? 0);
    const value = Number(raw);
    return Number.isFinite(value) ? value : 0;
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

  function getProductsForCategory(category) {
    const categoryId = getCategoryId(category);
    if (categoryId === null || categoryId === undefined) return [];

    return (state.allProducts || []).filter((product) => (
      getProductCategoryIds(product).includes(String(categoryId))
    ));
  }

  function getProductCount(category) {
    if (typeof category?.products_count === 'number') return category.products_count;
    if (typeof category?.product_count === 'number') return category.product_count;
    if (Array.isArray(category?.products)) return category.products.length;
    return getProductsForCategory(category).length;
  }

  function getFeaturedProduct(category) {
    const products = getProductsForCategory(category);
    if (!products.length) return null;

    return [...products].sort((a, b) => (
      getProductRating(b) - getProductRating(a) || getProductPrice(b) - getProductPrice(a)
    ))[0];
  }

  function normalizeCategories(rawCategories) {
    if (typeof normalizeApiList === 'function') {
      return normalizeApiList(rawCategories, ['categories', 'items']);
    }
    if (Array.isArray(rawCategories)) return rawCategories;
    if (rawCategories && Array.isArray(rawCategories.data)) return rawCategories.data;
    if (rawCategories && Array.isArray(rawCategories.categories)) return rawCategories.categories;
    return [];
  }

  function normalizeProducts(rawProducts) {
    if (typeof normalizeApiList === 'function') {
      return normalizeApiList(rawProducts, ['products', 'items']);
    }
    if (Array.isArray(rawProducts)) return rawProducts;
    if (rawProducts && Array.isArray(rawProducts.data)) return rawProducts.data;
    if (rawProducts && Array.isArray(rawProducts.products)) return rawProducts.products;
    return [];
  }

  function normalizeCategoryItem(payload) {
    if (typeof normalizeApiItem === 'function') return normalizeApiItem(payload);
    if (!payload) return null;
    if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) return payload.data;
    return payload;
  }

  function getFilteredCategories() {
    const keyword = state.searchTerm.trim().toLowerCase();
    const source = state.allCategories || [];
    if (!keyword) return source;

    return source.filter((category) => {
      const name = getCategoryName(category).toLowerCase();
      const description = getCategoryDescription(category).toLowerCase();
      const featured = getFeaturedProduct(category);
      const featuredTitle = featured ? getProductTitle(featured).toLowerCase() : '';
      return name.includes(keyword) || description.includes(keyword) || featuredTitle.includes(keyword);
    });
  }

  function renderProductDetailsBlock(category) {
    const featured = getFeaturedProduct(category);
    const categoryName = escapeHTML(getCategoryName(category));
    const count = getProductCount(category);

    if (!featured) {
      return `
        <div class="category-product-details">
          <div class="mb-1"><span class="detail-label">Products:</span> ${count}</div>
          <div class="text-muted">No products in this category yet.</div>
        </div>
      `;
    }

    const productName = escapeHTML(getProductTitle(featured));
    const price = formatPrice(getProductPrice(featured));
    const rating = getProductRating(featured).toFixed(1);

    return `
      <div class="category-product-details">
        <div class="mb-1"><span class="detail-label">Products:</span> ${count}</div>
        <div><span class="detail-label">Product:</span> ${productName}</div>
        <div><span class="detail-label">Price:</span> ${price}</div>
        <div><span class="detail-label">Category:</span> ${categoryName}</div>
        <div><span class="detail-label">Rating:</span> ⭐ ${rating}</div>
      </div>
    `;
  }

  function renderPageHeader() {
    return `
      <div class="page-header-card p-3 p-md-4 mb-4">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h2 class="fw-bold mb-1">Category Management</h2>
            <p class="text-muted mb-0">Manage your product categories.</p>
          </div>
          <button type="button" class="btn btn-primary" id="openAddCategoryModalBtn">+ Add Category</button>
        </div>
      </div>
    `;
  }

  function renderToolbar() {
    return `
      <div class="toolbar-panel p-3 p-md-4 mb-4">
        <div class="row g-3 align-items-end">
          <div class="col-12 col-lg-8">
            <label class="form-label mb-1" for="searchInput">Search Category</label>
            <div class="input-group">
              <span class="input-group-text">🔍</span>
              <input
                id="searchInput"
                type="search"
                class="form-control"
                placeholder="Search category..."
                value="${escapeHTML(state.searchTerm)}"
              />
            </div>
          </div>

          <div class="col-12 col-lg-4">
            <label class="form-label mb-1 d-block">View</label>
            <div class="btn-group w-100" role="group" aria-label="Category view toggle">
              <button type="button" id="tableViewBtn" class="btn ${state.currentView === 'table' ? 'btn-primary' : 'btn-outline-primary'}">📋 Table</button>
              <button type="button" id="cardViewBtn" class="btn ${state.currentView === 'card' ? 'btn-primary' : 'btn-outline-primary'}">▦ Card</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderTableView(items) {
    if (!items.length) {
      return `
        <div class="empty-state p-4">
          <div>
            <div class="fs-2 mb-3">📂</div>
            <h4 class="mb-2">No categories match your search.</h4>
            <p class="mb-0 text-muted">Try another keyword.</p>
          </div>
        </div>
      `;
    }

    return `
      <div class="table-responsive">
        <div class="categories-view-label mb-3">TABLE VIEW</div>
        <table class="table table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Image</th>
              <th scope="col">Category</th>
              <th scope="col">Products / Details</th>
              <th scope="col">Created</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((category) => {
      const id = getCategoryId(category) ?? '—';
      const name = escapeHTML(getCategoryName(category));
      const image = getCategoryImage(category);
      const icon = getCategoryIcon(category);
      const created = escapeHTML(getCategoryCreatedAt(category));

      return `
                <tr>
                  <td class="fw-semibold">${escapeHTML(String(id))}</td>
                  <td>
                    <div class="category-thumb-wrap">
                      <img
                        src="${image}"
                        alt="${name}"
                        class="category-table-image"
                        onerror="this.onerror=null;this.style.display='none';this.nextElementSibling.classList.remove('d-none');"
                      />
                      <span class="category-thumb-fallback d-none">${icon}</span>
                    </div>
                  </td>
                  <td class="fw-semibold">${name}</td>
                  <td>${renderProductDetailsBlock(category)}</td>
                  <td>${created}</td>
                  <td>
                    <div class="d-flex gap-2">
                      <button type="button" class="btn btn-sm btn-outline-primary view-category-btn" data-category-id="${escapeHTML(String(id))}" title="View">👁</button>
                      <button type="button" class="btn btn-sm btn-outline-secondary edit-category-btn" data-category-id="${escapeHTML(String(id))}" title="Edit">✏️</button>
                      <button type="button" class="btn btn-sm btn-outline-danger delete-category-btn" data-category-id="${escapeHTML(String(id))}" title="Delete">🗑️</button>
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
      return `
        <div class="empty-state p-4">
          <div>
            <div class="fs-2 mb-3">📂</div>
            <h4 class="mb-2">No categories match your search.</h4>
            <p class="mb-0 text-muted">Try another keyword.</p>
          </div>
        </div>
      `;
    }

    return `
      <div class="categories-view-label mb-3">CARD VIEW</div>
      <div class="row g-4">
        ${items.map((category) => {
      const id = getCategoryId(category) ?? '';
      const name = escapeHTML(getCategoryName(category));
      const image = getCategoryImage(category);
      const icon = getCategoryIcon(category);
      const count = getProductCount(category);

      return `
            <div class="col-12 col-md-6 col-xl-4">
              <div class="category-card h-100 p-3">
                <div class="category-card-hero mb-3">
                  <img
                    src="${image}"
                    alt="${name}"
                    class="category-card-image"
                    onerror="this.onerror=null;this.style.display='none';this.nextElementSibling.classList.remove('d-none');"
                  />
                  <div class="category-card-icon d-none">${icon}</div>
                </div>
                <h5 class="fw-bold mb-2 text-center">${name}</h5>
                <p class="text-muted text-center mb-3">${count} Product${count === 1 ? '' : 's'}</p>
                ${renderProductDetailsBlock(category)}
                <div class="d-flex gap-2 mt-3">
                  <button type="button" class="btn btn-sm btn-outline-primary flex-fill view-category-btn" data-category-id="${escapeHTML(String(id))}" title="View">👁</button>
                  <button type="button" class="btn btn-sm btn-outline-secondary flex-fill edit-category-btn" data-category-id="${escapeHTML(String(id))}" title="Edit">✏️</button>
                  <button type="button" class="btn btn-sm btn-outline-danger flex-fill delete-category-btn" data-category-id="${escapeHTML(String(id))}" title="Delete">🗑️</button>
                </div>
              </div>
            </div>
          `;
    }).join('')}
      </div>
    `;
  }

  function bindToolbarEvents() {
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
      searchInput.addEventListener('input', debounce((event) => {
        state.searchTerm = event.target.value.trim();
        state.currentPage = 1;
        renderCategories();
      }, 300));
    }

    document.getElementById('tableViewBtn')?.addEventListener('click', () => setView('table'));
    document.getElementById('cardViewBtn')?.addEventListener('click', () => setView('card'));
    document.getElementById('openAddCategoryModalBtn')?.addEventListener('click', () => openAddModal());
  }

  function setView(view) {
    state.currentView = view === 'card' ? 'card' : 'table';
    localStorage.setItem('categoryView', state.currentView);
    renderCategories();
  }

  function renderCategories() {
    const root = document.getElementById('categoriesRoot');
    if (!root) return;

    const filtered = getFilteredCategories();

    if (!state.allCategories.length) {
      root.innerHTML = `
        ${renderPageHeader()}
        <div class="empty-state p-4">
          <div>
            <div class="fs-2 mb-3">📂</div>
            <h4 class="mb-2">No Categories Found</h4>
            <p class="mb-0 text-muted">Create your first category.</p>
            <button type="button" class="btn btn-primary mt-3" id="openAddCategoryModalBtn">+ Add Category</button>
          </div>
        </div>
      `;
      document.getElementById('openAddCategoryModalBtn')?.addEventListener('click', () => openAddModal());
      return;
    }

    const {
      items: currentItems,
      currentPage,
      totalPages,
      totalItems,
      startIndex,
      endIndex,
    } = getPaginatedItems(filtered, state.currentPage, state.pageSize);

    state.currentPage = currentPage;

    root.innerHTML = `
      ${renderPageHeader()}
      ${renderToolbar()}

      <div class="categories-results-panel p-3 p-md-4 mb-4">
        <div class="mb-3 text-muted small fw-semibold">
          Showing ${startIndex}–${endIndex} of ${totalItems} categories
        </div>
        <div id="categoriesViewContainer" class="transition-fade">
          ${state.currentView === 'table' ? renderTableView(currentItems) : renderCardView(currentItems)}
        </div>
        <div class="mt-4" id="categoriesPagination"></div>
      </div>
    `;

    bindToolbarEvents();

    const paginationHost = document.getElementById('categoriesPagination');
    if (paginationHost) {
      paginationHost.innerHTML = createPagination(currentPage, totalPages);
      bindPagination(paginationHost, (page) => {
        state.currentPage = page;
        renderCategories();
      });
    }
  }

  function showErrorState(message) {
    const root = document.getElementById('categoriesRoot');
    if (!root) return;

    root.innerHTML = `
      ${renderPageHeader()}
      <div class="alert alert-danger mb-0" role="alert">
        <div class="fw-semibold">⚠️ Unable to load categories</div>
        <div class="mt-2">${escapeHTML(message || 'Please try again.')}</div>
        <button type="button" class="btn btn-primary mt-3" id="tryAgainCategoriesBtn">Try Again</button>
      </div>
    `;

    document.getElementById('openAddCategoryModalBtn')?.addEventListener('click', () => openAddModal());
    document.getElementById('tryAgainCategoriesBtn')?.addEventListener('click', () => loadCategories());
  }

  function getModalElements() {
    return {
      form: document.getElementById('categoryModalForm'),
      title: document.getElementById('categoryFormModalLabel'),
      nameInput: document.getElementById('modalCategoryName'),
      descriptionInput: document.getElementById('modalCategoryDescription'),
      imageSelect: document.getElementById('modalCategoryImage'),
      submitButton: document.getElementById('categoryModalSubmitButton'),
      loading: document.getElementById('categoryModalLoading'),
      fields: document.getElementById('categoryModalFields'),
      previewImage: document.getElementById('modalCategoryPreviewImage'),
      previewName: document.getElementById('modalCategoryPreviewName'),
      previewDescription: document.getElementById('modalCategoryPreviewDescription'),
    };
  }

  function resetModalValidation() {
    const { form, nameInput, descriptionInput, imageSelect } = getModalElements();
    form?.classList.remove('was-validated');
    [nameInput, descriptionInput, imageSelect].forEach((input) => {
      input?.classList.remove('is-valid', 'is-invalid');
    });
  }

  function updateModalPreview() {
    const {
      nameInput,
      descriptionInput,
      imageSelect,
      previewImage,
      previewName,
      previewDescription,
    } = getModalElements();

    if (previewName) previewName.textContent = nameInput?.value.trim() || 'Category Name';
    if (previewDescription) {
      previewDescription.textContent = descriptionInput?.value.trim() || 'Add a short description for your category.';
    }
    if (previewImage) previewImage.src = imageSelect?.value || DEFAULT_IMAGE;
  }

  function setModalMode(isEdit) {
    const { title, submitButton } = getModalElements();
    if (title) title.textContent = isEdit ? 'Edit Category' : 'Add Category';
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.innerHTML = isEdit ? '✓ Update Category' : '+ Create Category';
    }
  }

  function setModalLoading(isLoading) {
    const { loading, fields, submitButton } = getModalElements();
    loading?.classList.toggle('d-none', !isLoading);
    fields?.classList.toggle('d-none', isLoading);
    if (submitButton) submitButton.disabled = isLoading;
  }

  function fillModalForm(category = null) {
    const { nameInput, descriptionInput, imageSelect } = getModalElements();
    const image = category ? getCategoryImage(category) : '';

    if (nameInput) nameInput.value = category ? getCategoryName(category) : '';
    if (descriptionInput) descriptionInput.value = category ? getCategoryDescription(category) : '';

    if (imageSelect) {
      if (image && !Array.from(imageSelect.options).some((option) => option.value === image)) {
        const option = document.createElement('option');
        option.value = image;
        option.textContent = 'Current Category Image';
        imageSelect.appendChild(option);
      }
      imageSelect.value = image || '';
    }

    resetModalValidation();
    updateModalPreview();
  }

  function openAddModal() {
    editingCategoryId = null;
    setModalMode(false);
    setModalLoading(false);
    fillModalForm(null);
    formModal = bootstrap.Modal.getOrCreateInstance(document.getElementById('categoryFormModal'));
    formModal.show();
  }

  async function openEditModal(categoryId) {
    editingCategoryId = categoryId ? String(categoryId) : null;
    setModalMode(true);
    setModalLoading(false);

    const localCategory = state.allCategories.find((item) => String(getCategoryId(item)) === String(categoryId));
    if (!localCategory) {
      showError('Category not found.');
      return;
    }

    fillModalForm(localCategory);
    formModal = bootstrap.Modal.getOrCreateInstance(document.getElementById('categoryFormModal'));
    formModal.show();
  }

  function validateModalForm() {
    const { form, nameInput, descriptionInput, imageSelect } = getModalElements();
    let isValid = true;

    const name = nameInput?.value.trim() || '';
    if (!name || name.length < 2 || name.length > 50) {
      nameInput?.classList.add('is-invalid');
      nameInput?.classList.remove('is-valid');
      isValid = false;
    } else {
      nameInput?.classList.add('is-valid');
      nameInput?.classList.remove('is-invalid');
    }

    const description = descriptionInput?.value.trim() || '';
    if (description && (description.length < 2 || description.length > 500)) {
      descriptionInput?.classList.add('is-invalid');
      descriptionInput?.classList.remove('is-valid');
      isValid = false;
    } else {
      descriptionInput?.classList.remove('is-invalid');
      if (description) descriptionInput?.classList.add('is-valid');
      else descriptionInput?.classList.remove('is-valid');
    }

    if (!imageSelect?.value) {
      imageSelect?.classList.add('is-invalid');
      imageSelect?.classList.remove('is-valid');
      isValid = false;
    } else {
      imageSelect?.classList.add('is-valid');
      imageSelect?.classList.remove('is-invalid');
    }

    form?.classList.add('was-validated');
    return isValid;
  }

  function getModalFormData() {
    const { nameInput, descriptionInput, imageSelect } = getModalElements();
    return {
      name: nameInput?.value.trim() || '',
      description: descriptionInput?.value.trim() || '',
      image: imageSelect?.value.trim() || '',
    };
  }

  function handleFormError(error, fallback) {
    const message = String(error?.message || '').toLowerCase();

    if (message.includes('already exists') || message.includes('duplicate') || message.includes('conflict') || message.includes('409')) {
      return 'Category already exists.';
    }
    if (message.includes('not found') || message.includes('404')) return 'Category not found.';
    if (message.includes('unauthorized') || message.includes('login') || message.includes('401')) {
      Auth.removeToken();
      Auth.removeUser();
      window.location.href = 'index.html';
      return 'Your session has expired. Please log in again.';
    }
    if (message.includes('forbidden') || message.includes('403')) return 'You do not have permission to save categories.';
    if (message.includes('network') || message.includes('failed to fetch')) {
      return 'Network error. Please check your internet connection.';
    }

    return error?.message || fallback || 'Unable to save category.';
  }

  async function refreshAfterMutation({ keepPage = false } = {}) {
    const root = document.getElementById('categoriesRoot');
    if (root) showLoading(root);

    try {
      const [categoriesResponse, productsResponse] = await Promise.all([
        apiGet('/categories'),
        apiGet('/products'),
      ]);

      state.allCategories = normalizeCategories(categoriesResponse);
      state.allProducts = normalizeProducts(productsResponse);
      if (!keepPage) state.currentPage = 1;
      renderCategories();
    } catch (error) {
      showError(handleFormError(error, 'Saved, but failed to refresh the list.'));
      renderCategories();
    } finally {
      if (root) hideLoading(root);
    }
  }

  async function handleModalSubmit(event) {
    event.preventDefault();
    if (!validateModalForm()) return;

    const payload = getModalFormData();
    const { submitButton } = getModalElements();
    const isEdit = Boolean(editingCategoryId);

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.innerHTML = isEdit
        ? '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Updating...'
        : '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Creating...';
    }

    try {
      if (isEdit) {
        await apiPut(`/categories/${editingCategoryId}`, payload);
        showSuccess('Category updated successfully!');
      } else {
        await apiPost('/categories', payload);
        showSuccess('Category created successfully!');
      }

      formModal?.hide();
      await refreshAfterMutation({ keepPage: isEdit });
    } catch (error) {
      showError(handleFormError(error, isEdit ? 'Unable to update category.' : 'Unable to create category.'));
      setModalMode(isEdit);
    } finally {
      if (submitButton && document.getElementById('categoryFormModal')?.classList.contains('show')) {
        setModalMode(isEdit);
      }
    }
  }

  function handleCategoryActions(event) {
    const addButton = event.target.closest('#openAddCategoryModalBtn');
    if (addButton) {
      openAddModal();
      return;
    }

    const viewButton = event.target.closest('.view-category-btn');
    if (viewButton) {
      const categoryId = viewButton.dataset.categoryId;
      if (categoryId) {
        window.location.href = `category-detail.html?id=${encodeURIComponent(categoryId)}`;
      }
      return;
    }

    const editButton = event.target.closest('.edit-category-btn');
    if (editButton) {
      openEditModal(editButton.dataset.categoryId);
      return;
    }

    const deleteButton = event.target.closest('.delete-category-btn');
    if (deleteButton) {
      openDeleteModal(deleteButton.dataset.categoryId);
    }
  }

  function openDeleteModal(categoryId) {
    const category = state.allCategories.find((item) => String(getCategoryId(item)) === String(categoryId));
    const title = document.getElementById('deleteCategoryTitle');
    const id = document.getElementById('deleteCategoryId');
    const image = document.getElementById('deleteCategoryImage');

    selectedCategoryId = categoryId ? String(categoryId) : null;
    selectedCategoryName = category ? getCategoryName(category) : 'Category';

    if (title) title.textContent = selectedCategoryName;
    if (id) id.textContent = category ? `#${getCategoryId(category)}` : `#${categoryId}`;
    if (image) {
      image.src = category ? getCategoryImage(category) : 'assets/images/default-category.jpg';
      image.onerror = () => {
        image.onerror = null;
        image.src = 'assets/images/default-category.jpg';
      };
    }

    const modalEl = document.getElementById('deleteCategoryModal');
    if (!modalEl) return;

    deleteModal = bootstrap.Modal.getOrCreateInstance(modalEl);
    deleteModal.show();
  }

  function resetDeleteState() {
    selectedCategoryId = null;
    selectedCategoryName = null;

    const confirmButton = document.getElementById('deleteCategoryConfirmButton');
    const cancelButton = document.getElementById('cancelDeleteButton');
    if (confirmButton) {
      confirmButton.disabled = false;
      confirmButton.textContent = 'Delete';
    }
    if (cancelButton) cancelButton.disabled = false;
  }

  function handleDeleteError(error) {
    const message = (error && error.message) ? error.message.toLowerCase() : '';

    if (message.includes('being used by products') || message.includes('used by products') || message.includes('cannot be deleted')) {
      return 'This category is currently used by one or more products. Remove or move those products first.';
    }
    if (message.includes('not found') || message.includes('404')) return 'Category not found.';
    if (message.includes('forbidden') || message.includes('403')) return 'You do not have permission to delete this category.';
    if (message.includes('unauthorized') || message.includes('login') || message.includes('401')) {
      Auth.removeToken();
      Auth.removeUser();
      window.location.href = 'index.html';
      return 'Your session has expired. Please log in again.';
    }
    if (message.includes('network') || message.includes('failed to fetch')) {
      return 'Network error. Please check your internet connection.';
    }

    return error && error.message ? error.message : 'Unable to delete category.';
  }

  async function handleDeleteConfirm() {
    if (!selectedCategoryId) return;

    const confirmButton = document.getElementById('deleteCategoryConfirmButton');
    const cancelButton = document.getElementById('cancelDeleteButton');

    if (confirmButton) {
      confirmButton.disabled = true;
      confirmButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Deleting...';
    }
    if (cancelButton) cancelButton.disabled = true;

    try {
      await apiDelete(`/categories/${selectedCategoryId}`);
      showSuccess('Category deleted successfully!');
      deleteModal?.hide();
      await refreshAfterMutation({ keepPage: true });
    } catch (error) {
      showError(handleDeleteError(error));
    } finally {
      resetDeleteState();
    }
  }

  async function loadCategories() {
    const root = document.getElementById('categoriesRoot');
    if (!root) return;

    showLoading(root);

    try {
      const [categoriesResponse, productsResponse] = await Promise.all([
        apiGet('/categories'),
        apiGet('/products'),
      ]);

      state.allCategories = normalizeCategories(categoriesResponse);
      state.allProducts = normalizeProducts(productsResponse);
      state.currentPage = 1;
      renderCategories();
    } catch (error) {
      console.error('Load categories failed:', error);

      if (String(error.message || '').toLowerCase().includes('401')) {
        Auth.removeToken();
        Auth.removeUser();
        window.location.href = 'index.html';
        return;
      }

      showErrorState(error.message || 'Something went wrong while loading categories.');
    } finally {
      hideLoading(root);
    }
  }

  function bindFormModalEvents() {
    if (formEventsBound) return;

    const {
      form,
      nameInput,
      descriptionInput,
      imageSelect,
    } = getModalElements();

    form?.addEventListener('submit', handleModalSubmit);
    nameInput?.addEventListener('input', updateModalPreview);
    descriptionInput?.addEventListener('input', updateModalPreview);
    imageSelect?.addEventListener('change', updateModalPreview);

    formEventsBound = true;
  }

  function initializeCategories() {
    if (!Auth.checkAuth()) return;

    const deleteConfirmButton = document.getElementById('deleteCategoryConfirmButton');
    if (deleteConfirmButton) {
      deleteConfirmButton.addEventListener('click', handleDeleteConfirm);
    }

    const deleteModalEl = document.getElementById('deleteCategoryModal');
    if (deleteModalEl) {
      deleteModal = bootstrap.Modal.getOrCreateInstance(deleteModalEl);
    }

    const formModalEl = document.getElementById('categoryFormModal');
    if (formModalEl) {
      formModal = bootstrap.Modal.getOrCreateInstance(formModalEl);
    }

    bindFormModalEvents();

    const root = document.getElementById('categoriesRoot');
    if (root && !actionsBound) {
      root.addEventListener('click', handleCategoryActions);
      actionsBound = true;
    }

    loadCategories();
  }

  return {
    initializeCategories,
    loadCategories,
    renderCategories,
    setView,
    openAddModal,
    openEditModal,
    openDeleteModal,
    handleDeleteConfirm,
  };
})();
