const CategoryFormPage = (() => {
    const categoryForm = document.getElementById('categoryForm');
    const categoryNameInput = document.getElementById('categoryName');
    const descriptionInput = document.getElementById('description');
    const imageSelect = document.getElementById('categoryImage');
    const imagePreview = document.getElementById('imagePreview');
    const previewCategoryName = document.getElementById('previewCategoryName');
    const previewDescription = document.getElementById('previewDescription');
    const submitButton = document.getElementById('submitButton');
    const cancelButton = document.getElementById('cancelButton');
    const pageTitle = document.getElementById('pageTitle');
    const pageSubtitle = document.getElementById('pageSubtitle');
    const categoryLoadingState = document.getElementById('categoryLoadingState');

    let categoryId = null;
    let isEditMode = false;
    let originalCategory = null;
    let formChanged = false;

    function getCategoryId() {
        const params = new URLSearchParams(window.location.search);
        categoryId = params.get('id');
        isEditMode = Boolean(categoryId);
        return categoryId;
    }

    function setFormMode() {
        if (!pageTitle || !pageSubtitle || !submitButton) return;

        if (isEditMode) {
            pageTitle.textContent = 'Edit Category';
            pageSubtitle.textContent = 'Update category information.';
            submitButton.innerHTML = '✓ Update Category';
        } else {
            pageTitle.textContent = 'Create Category';
            pageSubtitle.textContent = 'Add a new category to your store.';
            submitButton.innerHTML = '+ Create Category';
        }
    }

    function setFieldState(input, isValid) {
        if (!input) return;

        input.classList.remove('is-valid', 'is-invalid');
        input.classList.add(isValid ? 'is-valid' : 'is-invalid');
    }

    function updatePreview() {
        if (!categoryNameInput || !descriptionInput || !imagePreview || !previewCategoryName || !previewDescription) return;

        const name = categoryNameInput.value.trim() || 'Category Name';
        const description = descriptionInput.value.trim() || 'Add a short description for your category.';
        const selectedImage = imageSelect?.value || 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80';

        previewCategoryName.textContent = name;
        previewDescription.textContent = description;
        imagePreview.src = selectedImage;
        imagePreview.alt = name;
    }

    function updateImagePreview() {
        updatePreview();
    }

    function validateCategoryForm() {
        let isValid = true;

        const categoryName = categoryNameInput.value.trim();
        if (!categoryName || categoryName.length < 2 || categoryName.length > 50) {
            setFieldState(categoryNameInput, false);
            isValid = false;
        } else {
            setFieldState(categoryNameInput, true);
        }

        const description = descriptionInput.value.trim();
        if (description && (description.length < 2 || description.length > 500)) {
            setFieldState(descriptionInput, false);
            isValid = false;
        } else {
            setFieldState(descriptionInput, true);
        }

        if (!imageSelect.value) {
            setFieldState(imageSelect, false);
            isValid = false;
        } else {
            setFieldState(imageSelect, true);
        }

        if (categoryForm) {
            categoryForm.classList.add('was-validated');
        }

        return isValid;
    }

    function getCategoryFormData() {
        return {
            name: categoryNameInput.value.trim(),
            description: descriptionInput.value.trim(),
            image: imageSelect.value.trim(),
        };
    }

    function handleApiError(error) {
        const message = (error && error.message) ? error.message.toLowerCase() : '';

        if (message.includes('not found') || message.includes('404')) {
            return 'Category not found.';
        }

        if (message.includes('already exists') || message.includes('duplicate') || message.includes('conflict') || message.includes('409')) {
            return 'Category already exists.';
        }

        if (message.includes('login') || message.includes('unauthorized') || message.includes('401')) {
            Auth.removeToken();
            Auth.removeUser();
            window.location.href = 'index.html';
            return 'Your session has expired. Please log in again.';
        }

        if (message.includes('422') || message.includes('validation')) {
            return 'Please check the category information.';
        }

        if (message.includes('400')) {
            return 'The category data is invalid.';
        }

        if (message.includes('500')) {
            return 'Server error. Please try again later.';
        }

        if (message.includes('network') || message.includes('failed to fetch')) {
            return 'Network error. Please check your internet connection.';
        }

        return error && error.message ? error.message : 'Unable to save category.';
    }

    function handleFormChange() {
        if (!categoryForm) return;
        formChanged = true;
    }

    function checkUnsavedChanges() {
        if (!formChanged) return true;
        return window.confirm('You have unsaved changes. Are you sure you want to leave?');
    }

    function handleCancel() {
        if (formChanged && !checkUnsavedChanges()) {
            return;
        }
        window.location.href = 'categories.html';
    }

    function resetForm() {
        if (!categoryForm) return;
        categoryForm.reset();
        categoryForm.classList.remove('was-validated');
        categoryForm.querySelectorAll('.is-valid, .is-invalid').forEach((field) => field.classList.remove('is-valid', 'is-invalid'));
        formChanged = false;
        updatePreview();
    }

    async function loadCategory() {
        if (!isEditMode || !categoryId) {
            updatePreview();
            return;
        }

        if (!categoryForm || !categoryLoadingState) return;

        categoryForm.classList.add('d-none');
        categoryLoadingState.classList.remove('d-none');
        showLoading(categoryLoadingState);

        try {
            const category = await apiGet(`/categories/${categoryId}`);
            const normalizedCategory = typeof normalizeApiItem === 'function'
                ? normalizeApiItem(category)
                : (category && category.data ? category.data : category);

            if (!normalizedCategory) {
                categoryLoadingState.innerHTML = `
          <div class="fw-semibold text-danger">⚠️ Category Not Found</div>
          <div class="mt-2 text-muted">This category may have been deleted or does not exist.</div>
          <a href="categories.html" class="btn btn-link px-0 mt-3 text-decoration-none">← Back to Categories</a>
        `;
                return;
            }

            originalCategory = normalizedCategory;
            populateForm(normalizedCategory);
            updatePreview();
            formChanged = false;
        } catch (error) {
            const message = handleApiError(error);
            categoryLoadingState.innerHTML = `
        <div class="fw-semibold text-danger">⚠️ Unable to load category</div>
        <div class="mt-2 text-muted">${escapeHTML(message)}</div>
        <a href="categories.html" class="btn btn-link px-0 mt-3 text-decoration-none">← Back to Categories</a>
      `;
        } finally {
            hideLoading(categoryLoadingState);
            categoryForm.classList.remove('d-none');
            categoryLoadingState.classList.remove('d-none');
        }
    }

    function populateForm(category) {
        if (!categoryNameInput || !descriptionInput || !imageSelect) return;

        categoryNameInput.value = category.name || '';
        descriptionInput.value = category.description || '';

        const imageValue = category.image || '';
        if (imageValue) {
            imageSelect.value = imageValue;
        } else {
            imageSelect.value = '';
        }
    }

    async function createCategory() {
        const requestData = getCategoryFormData();

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Creating...';
        }

        try {
            await apiPost('/categories', requestData);
            showSuccess('Category created successfully!');
            setTimeout(() => {
                window.location.href = 'categories.html';
            }, 400);
        } catch (error) {
            showError(handleApiError(error));
        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.innerHTML = isEditMode ? '✓ Update Category' : '+ Create Category';
            }
        }
    }

    async function updateCategory() {
        const requestData = getCategoryFormData();

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Updating...';
        }

        try {
            await apiPut(`/categories/${categoryId}`, requestData);
            showSuccess('Category updated successfully!');
            setTimeout(() => {
                window.location.href = 'categories.html';
            }, 400);
        } catch (error) {
            showError(handleApiError(error));
        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.innerHTML = '✓ Update Category';
            }
        }
    }

    function handleSubmit(event) {
        event.preventDefault();

        if (!validateCategoryForm()) {
            showError('Please correct the highlighted fields.');
            return;
        }

        if (isEditMode) {
            updateCategory();
            return;
        }

        createCategory();
    }

    function initializeCategoryForm() {
        if (!categoryForm || !categoryNameInput || !descriptionInput || !imageSelect) {
            return;
        }

        if (!Auth.checkAuth()) {
            return;
        }

        getCategoryId();
        setFormMode();

        categoryNameInput.addEventListener('input', () => {
            formChanged = true;
            updatePreview();
        });
        descriptionInput.addEventListener('input', () => {
            formChanged = true;
            updatePreview();
        });
        imageSelect.addEventListener('change', () => {
            formChanged = true;
            updateImagePreview();
        });
        categoryForm.addEventListener('submit', handleSubmit);
        if (cancelButton) {
            cancelButton.addEventListener('click', handleCancel);
        }

        window.addEventListener('beforeunload', (event) => {
            if (formChanged) {
                event.preventDefault();
                event.returnValue = '';
            }
        });

        if (isEditMode) {
            loadCategory();
        } else {
            formChanged = false;
            updatePreview();
        }
    }

    return {
        initializeCategoryForm,
        getCategoryId,
        setFormMode,
        loadCategory,
        populateForm,
        validateCategoryForm,
        getCategoryFormData,
        handleSubmit,
        createCategory,
        updateCategory,
        updatePreview,
        updateImagePreview,
        handleCancel,
        resetForm,
        handleApiError,
        checkUnsavedChanges,
    };
})();
