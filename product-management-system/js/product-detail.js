const ProductDetailPage = (() => {
  const productContainer = document.getElementById('productContainer');
  const productLoadingState = document.getElementById('productLoadingState');
  const productErrorState = document.getElementById('productErrorState');
  const productNotFoundState = document.getElementById('productNotFoundState');
  const productErrorMessage = document.getElementById('productErrorMessage');
  const productImage = document.getElementById('productImage');
  const productTitle = document.getElementById('productTitle');
  const productPrice = document.getElementById('productPrice');
  const productCategory = document.getElementById('productCategory');
  const productRating = document.getElementById('productRating');
  const productDescription = document.getElementById('productDescription');
  const productIdElement = document.getElementById('productId');
  const editButton = document.getElementById('editProductButton');
  const deleteButton = document.getElementById('deleteProductButton');
  const bottomEditButton = document.getElementById('bottomEditProductButton');
  const bottomDeleteButton = document.getElementById('bottomDeleteProductButton');
  const backButton = document.getElementById('backButton');
  const tryAgainButton = document.getElementById('tryAgainButton');
  const breadcrumbProductName = document.getElementById('breadcrumbProductName');
  const infoProductId = document.getElementById('infoProductId');
  const infoProductCategory = document.getElementById('infoProductCategory');
  const infoProductPrice = document.getElementById('infoProductPrice');
  const infoProductRating = document.getElementById('infoProductRating');
  const infoProductCreated = document.getElementById('infoProductCreated');
  const descriptionCardText = document.getElementById('descriptionCardText');

  let productId = null;
  let product = null;
  let isLoading = false;

  function getProductId() {
    const params = new URLSearchParams(window.location.search);
    return params.get('id');
  }

  function normalizeProduct(response) {
    if (typeof normalizeApiItem === 'function') {
      return normalizeApiItem(response);
    }

    if (!response) return null;
    if (response.data && typeof response.data === 'object' && !Array.isArray(response.data)) {
      return response.data;
    }
    return response;
  }

  function readProductId(productData) {
    return productData?.id ?? productData?._id ?? productData?.product_id ?? productId ?? '';
  }

  function readProductTitle(productData) {
    return productData?.title || productData?.name || productData?.product_name || 'Untitled Product';
  }

  function readProductPrice(productData) {
    const value = Number(productData?.price ?? productData?.amount ?? productData?.unit_price ?? 0);
    return Number.isFinite(value) ? value : 0;
  }

  function readProductDescription(productData) {
    return productData?.description || productData?.detail || productData?.story || productData?.summary || 'No description available.';
  }

  function readProductCategory(productData) {
    if (Array.isArray(productData?.categories) && productData.categories.length) {
      return productData.categories
        .map((category) => category?.name || category?.title || category?.category_name || 'Uncategorized')
        .join(', ');
    }

    if (productData?.category && typeof productData.category === 'object') {
      return productData.category.name || productData.category.title || productData.category.category_name || 'Uncategorized';
    }

    return productData?.category || productData?.category_name || 'Uncategorized';
  }

  function readProductImage(productData) {
    return productData?.image || productData?.thumbnail || productData?.image_url || productData?.images?.[0] || 'assets/images/default-product.jpg';
  }

  function hideAllStates() {
    productContainer?.classList.add('d-none');
    productLoadingState?.classList.add('d-none');
    productErrorState?.classList.add('d-none');
    productNotFoundState?.classList.add('d-none');
  }

  function setText(element, value) {
    if (element) {
      element.textContent = value;
    }
  }

  function renderRating(productData) {
    const ratingSource = productData?.rating;
    const ratingValue = typeof ratingSource === 'object'
      ? Number(ratingSource?.rate ?? ratingSource?.value ?? 0)
      : Number(ratingSource ?? productData?.average_rating ?? productData?.stars ?? 0);
    const reviewCount = typeof ratingSource === 'object'
      ? Number(ratingSource?.count ?? ratingSource?.reviews ?? 0)
      : Number(productData?.rating_count ?? productData?.review_count ?? 0);
    const safeRating = Number.isFinite(ratingValue) ? ratingValue : 0;
    const safeReviews = Number.isFinite(reviewCount) ? reviewCount : 0;

    return safeReviews > 0
      ? `⭐ ${safeRating.toFixed(1)} (${safeReviews} reviews)`
      : `⭐ ${safeRating.toFixed(1)}`;
  }

  function renderProductImage(productData) {
    if (!productImage) return;

    productImage.src = readProductImage(productData);
    productImage.alt = readProductTitle(productData);
    productImage.onerror = () => {
      productImage.onerror = null;
      productImage.src = 'assets/images/default-product.jpg';
    };
  }

  function renderProduct() {
    if (!product) return;

    const id = readProductId(product);
    const title = readProductTitle(product);
    const category = readProductCategory(product);
    const price = formatPrice(readProductPrice(product));
    const rating = renderRating(product);
    const description = readProductDescription(product);
    const createdDate = product?.created_at || product?.createdAt || product?.created || '';

    renderProductImage(product);
    setText(productTitle, title);
    setText(productPrice, price);
    setText(productCategory, category);
    setText(productRating, rating);
    setText(productDescription, description);
    setText(productIdElement, `#${id}`);
    setText(breadcrumbProductName, title);
    setText(infoProductId, `#${id}`);
    setText(infoProductCategory, category);
    setText(infoProductPrice, price);
    setText(infoProductRating, rating);
    setText(infoProductCreated, createdDate ? formatDate(createdDate) : '—');
    setText(descriptionCardText, description);

    if (editButton) editButton.dataset.productId = String(id);
    if (deleteButton) deleteButton.dataset.productId = String(id);
    if (bottomEditButton) bottomEditButton.dataset.productId = String(id);
    if (bottomDeleteButton) bottomDeleteButton.dataset.productId = String(id);

    hideAllStates();
    productContainer?.classList.remove('d-none');
  }

  function handleApiError(error) {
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

    if (message.includes('network') || message.includes('failed to fetch')) {
      return 'Unable to connect to server.';
    }

    return error?.message || 'Something went wrong while loading the product.';
  }

  async function loadProduct() {
    if (!productId || isLoading) return;

    isLoading = true;
    hideAllStates();
    productLoadingState?.classList.remove('d-none');
    if (productLoadingState) {
      showLoading(productLoadingState);
      const loadingText = productLoadingState.querySelector('p');
      if (loadingText) loadingText.textContent = 'Loading product...';
    }

    try {
      const response = await apiGet(`/products/${productId}`);
      product = normalizeProduct(response);

      if (!product || (Array.isArray(product) && !product.length)) {
        showProductNotFound();
        return;
      }

      renderProduct();
    } catch (error) {
      const friendlyMessage = handleApiError(error);

      if (friendlyMessage === 'Product not found.') {
        showProductNotFound();
      } else {
        showProductError(friendlyMessage);
      }
    } finally {
      isLoading = false;
      if (productLoadingState) hideLoading(productLoadingState);
      productLoadingState?.classList.add('d-none');
    }
  }

  function handleEditProduct(event) {
    const selectedProductId = event?.currentTarget?.dataset?.productId || productId;
    if (!selectedProductId) return;
    window.location.href = `product-form.html?id=${encodeURIComponent(selectedProductId)}`;
  }

  function handleDeleteProduct(event) {
    const selectedProductId = event?.currentTarget?.dataset?.productId || productId;
    if (!selectedProductId) return;
    showToast('Delete product will be implemented in Step 18.', 'warn');
  }

  function handleBackToProducts() {
    window.location.href = 'products.html';
  }

  function showProductNotFound() {
    hideAllStates();
    productNotFoundState?.classList.remove('d-none');
  }

  function showProductError(message = 'Something went wrong while loading the product.') {
    hideAllStates();
    setText(productErrorMessage, message);
    productErrorState?.classList.remove('d-none');
    showError(message);
  }

  function attachEvents() {
    backButton?.addEventListener('click', handleBackToProducts);
    tryAgainButton?.addEventListener('click', loadProduct);
    editButton?.addEventListener('click', handleEditProduct);
    bottomEditButton?.addEventListener('click', handleEditProduct);
    deleteButton?.addEventListener('click', handleDeleteProduct);
    bottomDeleteButton?.addEventListener('click', handleDeleteProduct);
    document.querySelectorAll('.back-to-products-btn').forEach((button) => {
      button.addEventListener('click', handleBackToProducts);
    });
  }

  function initializeProductDetail() {
    if (!Auth.checkAuth()) return;

    attachEvents();
    productId = getProductId();

    if (!productId) {
      showProductNotFound();
      return;
    }

    loadProduct();
  }

  return {
    initializeProductDetail,
    getProductId,
    loadProduct,
    renderProduct,
    renderRating,
    renderProductImage,
    handleEditProduct,
    handleDeleteProduct,
    handleBackToProducts,
    showProductNotFound,
    showProductError,
  };
})();
