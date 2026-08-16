const ProductFormPage = (() => {
  const productForm = document.getElementById('productForm');
  const pageTitle = document.getElementById('pageTitle');
  const pageSubtitle = document.getElementById('pageSubtitle');
  const productTitleInput = document.getElementById('productTitle');
  const productPriceInput = document.getElementById('productPrice');
  const productCategorySelect = document.getElementById('productCategory');
  const productRatingSelect = document.getElementById('productRating');
  const productImageSelect = document.getElementById('productImage');
  const productDescriptionInput = document.getElementById('productDescription');
  const imagePreview = document.getElementById('imagePreview');
  const previewTitle = document.getElementById('previewTitle');
  const previewCategory = document.getElementById('previewCategory');
  const previewPrice = document.getElementById('previewPrice');
  const previewRating = document.getElementById('previewRating');
  const previewDescription = document.getElementById('previewDescription');
  const submitButton = document.getElementById('submitButton');
  const cancelButton = document.getElementById('cancelButton');
  const backToProductsButton = document.getElementById('backToProductsButton');
  const categoryStatus = document.getElementById('categoryStatus');
  const productFormState = document.getElementById('productFormState');
  const productFormStateMessage = document.getElementById('productFormStateMessage');
  const productNotFoundState = document.getElementById('productNotFoundState');
  const productNotFoundTitle = document.getElementById('productNotFoundTitle');
  const productNotFoundMessage = document.getElementById('productNotFoundMessage');
  const notFoundBackButton = document.getElementById('notFoundBackButton');
  const formColumn = document.querySelector('.product-form-column');
  const previewColumn = document.querySelector('.product-preview-column');

  let editMode = false;
  let productId = null;
  let currentProduct = null;
  let allCategories = [];
  let formChanged = false;
  let isSubmitting = false;

  function getProductId() {
    const params = new URLSearchParams(window.location.search);
    return params.get('id');
  }

  function detectFormMode() {
    productId = getProductId();
    editMode = Boolean(productId);
    return editMode;
  }

  function isValidProductId(id) {
    return !id || /^\d+$/.test(String(id));
  }

  function updateFormUI() {
    if (editMode) {
      if (pageTitle) pageTitle.textContent = 'Edit Product';
      if (pageSubtitle) pageSubtitle.textContent = 'Update product information';
      if (submitButton) submitButton.innerHTML = '✓ Update Product';
      document.title = 'Edit Product';
      return;
    }

    if (pageTitle) pageTitle.textContent = 'Create Product';
    if (pageSubtitle) pageSubtitle.textContent = 'Add a new product to your store';
    if (submitButton) submitButton.innerHTML = '✓ Create Product';
    document.title = 'Create Product';
  }

  function getCategoryId(category) {
    return category?.id ?? category?._id ?? category?.category_id ?? null;
  }

  function getCategoryName(category) {
    return category?.name || category?.title || category?.category_name || 'Unnamed Category';
  }

  function normalizeCategories(response) {
    if (typeof normalizeApiList === 'function') {
      return normalizeApiList(response, ['categories', 'items']);
    }

    if (Array.isArray(response)) return response;
    if (response && Array.isArray(response.data)) return response.data;
    if (response && Array.isArray(response.categories)) return response.categories;
    return [];
  }

  function normalizeProduct(response) {
    if (typeof normalizeApiItem === 'function') {
      return normalizeApiItem(response);
    }

    if (!response) return null;
    if (response.data && typeof response.data === 'object' && !Array.isArray(response.data)) return response.data;
    return response;
  }

  function readProductTitle(product) {
    return product?.title || product?.name || product?.product_name || '';
  }

  function readProductPrice(product) {
    const value = Number(product?.price ?? product?.amount ?? product?.unit_price ?? '');
    return Number.isFinite(value) ? value : '';
  }

  function readProductDescription(product) {
    return product?.description || product?.detail || product?.story || product?.summary || '';
  }

  function readProductImage(product) {
    return product?.image || product?.thumbnail || product?.image_url || product?.images?.[0] || '';
  }

  function readProductRating(product) {
    const rating = product?.rating;
    const value = typeof rating === 'object'
      ? Number(rating?.rate ?? rating?.value ?? '')
      : Number(rating ?? product?.average_rating ?? product?.stars ?? '');
    return Number.isFinite(value) && value > 0 ? value : '';
  }

  function readProductCategoryId(product) {
    if (Array.isArray(product?.categories) && product.categories.length) {
      return getCategoryId(product.categories[0]);
    }

    if (product?.category && typeof product.category === 'object') {
      return getCategoryId(product.category);
    }

    return product?.categoryId ?? product?.category_id ?? product?.category ?? '';
  }

  function readProductCategoryName(product) {
    if (Array.isArray(product?.categories) && product.categories.length) {
      return getCategoryName(product.categories[0]);
    }

    if (product?.category && typeof product.category === 'object') {
      return getCategoryName(product.category);
    }

    return product?.category_name || 'Selected Category';
  }

  function setFieldState(input, isValid) {
    if (!input) return;
    input.classList.remove('is-valid', 'is-invalid');
    input.classList.add(isValid ? 'is-valid' : 'is-invalid');
  }

  function resetValidation() {
    if (!productForm) return;
    productForm.classList.remove('was-validated');
    productForm.querySelectorAll('.is-valid, .is-invalid').forEach((field) => {
      field.classList.remove('is-valid', 'is-invalid');
    });
  }

  function showFormArea() {
    productFormState?.classList.add('d-none');
    productNotFoundState?.classList.add('d-none');
    formColumn?.classList.remove('d-none');
    previewColumn?.classList.remove('d-none');
  }

  function showFormLoading(message = 'Loading product...') {
    formColumn?.classList.add('d-none');
    previewColumn?.classList.add('d-none');
    productNotFoundState?.classList.add('d-none');
    productFormState?.classList.remove('d-none');
    if (productFormStateMessage) productFormStateMessage.textContent = message;
  }

  function showProductNotFound(title = 'Product Not Found', message = "This product doesn't exist.") {
    formColumn?.classList.add('d-none');
    previewColumn?.classList.add('d-none');
    productFormState?.classList.add('d-none');
    productNotFoundState?.classList.remove('d-none');
    if (productNotFoundTitle) productNotFoundTitle.textContent = title;
    if (productNotFoundMessage) productNotFoundMessage.textContent = message;
  }

  async function loadCategories() {
    if (!productCategorySelect || !submitButton) return false;

    productCategorySelect.disabled = true;
    submitButton.disabled = true;
    productCategorySelect.innerHTML = '<option value="">Loading categories...</option>';

    try {
      const response = await apiGet('/categories');
      allCategories = normalizeCategories(response);
      populateCategorySelect();

      if (!allCategories.length) {
        throw new Error('No categories are available.');
      }

      if (categoryStatus) categoryStatus.classList.add('d-none');
      productCategorySelect.disabled = false;
      submitButton.disabled = false;
      return true;
    } catch (error) {
      allCategories = [];
      populateCategorySelect();
      productCategorySelect.disabled = true;
      submitButton.disabled = true;

      const message = handleApiError(error, 'Unable to load categories.');
      if (categoryStatus) {
        categoryStatus.textContent = message;
        categoryStatus.classList.remove('d-none');
      }

      showError(message);
      return false;
    }
  }

  function populateCategorySelect() {
    if (!productCategorySelect) return;

    productCategorySelect.innerHTML = '<option value="">Select Category</option>';

    allCategories.forEach((category) => {
      const id = getCategoryId(category);
      if (id === null || id === undefined) return;

      const option = document.createElement('option');
      option.value = String(id);
      option.textContent = getCategoryName(category);
      productCategorySelect.appendChild(option);
    });
  }

  function ensureSelectOption(select, value, label) {
    if (!select || value === null || value === undefined || value === '') return;

    const stringValue = String(value);
    const optionExists = Array.from(select.options).some((option) => option.value === stringValue);
    if (optionExists) return;

    const option = document.createElement('option');
    option.value = stringValue;
    option.textContent = label || stringValue;
    option.dataset.generatedOption = 'true';
    select.appendChild(option);
  }

  function getSelectedCategoryName() {
    const selectedOption = productCategorySelect?.selectedOptions?.[0];
    return selectedOption && selectedOption.value ? selectedOption.textContent : 'Category';
  }

  function getProductFormData() {
    return {
      title: productTitleInput.value.trim(),
      categoryId: productCategorySelect.value,
      category: getSelectedCategoryName(),
      price: Number(productPriceInput.value),
      rating: Number(productRatingSelect.value),
      image: productImageSelect.value,
      description: productDescriptionInput.value.trim(),
    };
  }

  function validateProductForm() {
    if (!productForm) return false;

    const productData = getProductFormData();
    let isValid = true;

    resetValidation();

    if (!productData.title || productData.title.length < 2) {
      setFieldState(productTitleInput, false);
      isValid = false;
    } else {
      setFieldState(productTitleInput, true);
    }

    if (!productData.categoryId) {
      setFieldState(productCategorySelect, false);
      isValid = false;
    } else {
      setFieldState(productCategorySelect, true);
    }

    if (!Number.isFinite(productData.price) || productData.price <= 0) {
      setFieldState(productPriceInput, false);
      isValid = false;
    } else {
      setFieldState(productPriceInput, true);
    }

    if (!Number.isFinite(productData.rating) || productData.rating <= 0 || productData.rating > 5) {
      setFieldState(productRatingSelect, false);
      isValid = false;
    } else {
      setFieldState(productRatingSelect, true);
    }

    if (!productData.image) {
      setFieldState(productImageSelect, false);
      isValid = false;
    } else {
      setFieldState(productImageSelect, true);
    }

    if (!productData.description || productData.description.length < 2) {
      setFieldState(productDescriptionInput, false);
      isValid = false;
    } else {
      setFieldState(productDescriptionInput, true);
    }

    productForm.classList.add('was-validated');
    return isValid;
  }

  function updateProductPreview() {
    if (!productForm) return;

    const productData = getProductFormData();
    const title = productData.title || 'Product Name';
    const category = productData.categoryId ? productData.category : 'Category';
    const price = Number.isFinite(productData.price) ? productData.price : 0;
    const rating = Number.isFinite(productData.rating) && productData.rating > 0 ? productData.rating : 0;
    const description = productData.description || 'Product description';
    const image = productData.image || 'assets/images/default-product.jpg';

    if (previewTitle) previewTitle.textContent = title;
    if (previewCategory) previewCategory.textContent = category;
    if (previewPrice) previewPrice.textContent = formatPrice(price);
    if (previewRating) previewRating.textContent = `⭐ ${rating}`;
    if (previewDescription) previewDescription.textContent = description;

    if (imagePreview) {
      imagePreview.src = image;
      imagePreview.alt = title;
      imagePreview.onerror = () => {
        imagePreview.onerror = null;
        imagePreview.src = 'assets/images/default-product.jpg';
      };
    }
  }

  function buildProductPayload(productData) {
    const categoryId = Number(productData.categoryId);

    return {
      title: productData.title,
      price: productData.price,
      description: productData.description,
      detail: productData.description,
      story: productData.description,
      condition: currentProduct?.condition || 'New',
      image: productData.image,
      categories: Number.isFinite(categoryId) ? [categoryId] : [],
      category_id: Number.isFinite(categoryId) ? categoryId : null,
    };
  }

  function setSubmitLoading(isLoadingState) {
    if (!submitButton) return;

    submitButton.disabled = isLoadingState;

    if (isLoadingState) {
      submitButton.innerHTML = editMode
        ? '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Updating...'
        : '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Creating...';
      return;
    }

    submitButton.innerHTML = editMode ? '✓ Update Product' : '✓ Create Product';
  }

  async function loadProductForEdit() {
    if (!editMode || !productId) return;

    showFormLoading('Loading product...');

    try {
      const response = await apiGet(`/products/${productId}`);
      currentProduct = normalizeProduct(response);

      if (!currentProduct || Array.isArray(currentProduct)) {
        showProductNotFound();
        return;
      }

      fillProductForm(currentProduct);
      updateProductPreview();
      resetValidation();
      formChanged = false;
      showFormArea();
    } catch (error) {
      const message = handleApiError(error, 'Failed to load product.');

      if (message === 'Product not found.') {
        showProductNotFound();
        return;
      }

      showProductNotFound('Unable to Load Product', message);
      showError(message);
    }
  }

  function fillProductForm(product) {
    const categoryId = readProductCategoryId(product);
    const categoryName = readProductCategoryName(product);
    const image = readProductImage(product);
    const rating = readProductRating(product);

    ensureSelectOption(productCategorySelect, categoryId, categoryName);
    ensureSelectOption(productImageSelect, image, 'Current Product Image');
    ensureSelectOption(productRatingSelect, rating, `⭐ ${Number(rating).toFixed(1)}`);

    productTitleInput.value = readProductTitle(product);
    productPriceInput.value = readProductPrice(product);
    productCategorySelect.value = categoryId ? String(categoryId) : '';
    productRatingSelect.value = rating ? String(rating) : '';
    productImageSelect.value = image;
    productDescriptionInput.value = readProductDescription(product);
  }

  async function createProduct(productData = getProductFormData()) {
    return apiPost('/products', buildProductPayload(productData));
  }

  async function updateProduct(productData = getProductFormData()) {
    return apiPut(`/products/${productId}`, buildProductPayload(productData));
  }

  function handleApiError(error, fallbackMessage = 'Failed to save product.') {
    const message = String(error?.message || '').toLowerCase();

    if (message.includes('401') || message.includes('unauthorized') || message.includes('login')) {
      Auth.removeToken();
      Auth.removeUser();
      window.location.href = 'index.html';
      return 'Your session has expired. Please log in again.';
    }

    if (message.includes('404') || message.includes('not found')) {
      return 'Product not found.';
    }

    if (message.includes('403') || message.includes('forbidden')) {
      return 'You do not have permission to save products.';
    }

    if (message.includes('409') || message.includes('already exists') || message.includes('duplicate')) {
      return 'A product with this information already exists.';
    }

    if (message.includes('422') || message.includes('validation')) {
      return 'Please check the highlighted product information.';
    }

    if (message.includes('400') || message.includes('invalid')) {
      return 'Invalid product data.';
    }

    if (message.includes('500') || message.includes('server')) {
      return 'Server error. Please try again later.';
    }

    if (message.includes('network') || message.includes('failed to fetch')) {
      return 'Unable to connect to server.';
    }

    return error?.message || fallbackMessage;
  }

  async function handleProductSubmit(event) {
    event.preventDefault();

    if (isSubmitting) return;

    if (!validateProductForm()) {
      showError('Please correct the highlighted fields.');
      return;
    }

    isSubmitting = true;
    setSubmitLoading(true);

    try {
      const productData = getProductFormData();

      if (editMode) {
        await updateProduct(productData);
        showSuccess('Product updated successfully!');
      } else {
        await createProduct(productData);
        showSuccess('Product created successfully!');
      }

      formChanged = false;
      setTimeout(() => {
        window.location.href = 'products.html';
      }, 700);
    } catch (error) {
      showError(handleApiError(error, editMode ? 'Failed to update product.' : 'Failed to create product.'));
    } finally {
      isSubmitting = false;
      setSubmitLoading(false);
    }
  }

  function userConfirmedLeave() {
    if (!formChanged || isSubmitting) return true;
    return window.confirm('You have unsaved changes. Leave?');
  }

  function handleCancel(event) {
    if (event) event.preventDefault();
    if (!userConfirmedLeave()) return;
    window.location.href = 'products.html';
  }

  function handleFormChange() {
    formChanged = true;
    updateProductPreview();
  }

  function attachEvents() {
    if (!productForm) return;

    productForm.addEventListener('submit', handleProductSubmit);
    productTitleInput.addEventListener('input', handleFormChange);
    productPriceInput.addEventListener('input', handleFormChange);
    productCategorySelect.addEventListener('change', handleFormChange);
    productRatingSelect.addEventListener('change', handleFormChange);
    productImageSelect.addEventListener('change', handleFormChange);
    productDescriptionInput.addEventListener('input', handleFormChange);
    cancelButton?.addEventListener('click', handleCancel);
    backToProductsButton?.addEventListener('click', handleCancel);
    notFoundBackButton?.addEventListener('click', handleCancel);

    window.addEventListener('beforeunload', (event) => {
      if (!formChanged || isSubmitting) return;
      event.preventDefault();
      event.returnValue = '';
    });
  }

  async function initializeProductForm() {
    if (!Auth.checkAuth()) return;

    if (!productForm || !productTitleInput || !productPriceInput || !productCategorySelect || !productRatingSelect || !productImageSelect || !productDescriptionInput) {
      return;
    }

    attachEvents();
    detectFormMode();
    updateFormUI();

    if (!isValidProductId(productId)) {
      showProductNotFound('Invalid Product ID', 'The product ID in the URL is invalid.');
      return;
    }

    updateProductPreview();
    const categoriesLoaded = await loadCategories();

    if (!categoriesLoaded) {
      showFormArea();
      formChanged = false;
      return;
    }

    if (editMode) {
      await loadProductForEdit();
    } else {
      showFormArea();
      formChanged = false;
    }
  }

  return {
    initializeProductForm,
    getProductId,
    detectFormMode,
    loadCategories,
    populateCategorySelect,
    loadProductForEdit,
    fillProductForm,
    getProductFormData,
    validateProductForm,
    updateProductPreview,
    handleProductSubmit,
    createProduct,
    updateProduct,
    setSubmitLoading,
    handleCancel,
    handleFormChange,
    showProductNotFound,
    handleApiError,
  };
})();
