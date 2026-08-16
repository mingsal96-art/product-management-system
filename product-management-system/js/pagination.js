function getPaginatedItems(items, currentPage, itemsPerPage) {
  const totalItems = Array.isArray(items) ? items.length : 0;
  const safeItemsPerPage = Number(itemsPerPage) > 0 ? Number(itemsPerPage) : 5;
  const safeCurrentPage = Math.max(1, Number(currentPage) || 1);
  const totalPages = Math.max(1, Math.ceil(totalItems / safeItemsPerPage));
  const normalizedPage = Math.min(safeCurrentPage, totalPages);
  const startIndex = (normalizedPage - 1) * safeItemsPerPage;

  return {
    items: Array.isArray(items) ? items.slice(startIndex, startIndex + safeItemsPerPage) : [],
    currentPage: normalizedPage,
    totalPages,
    totalItems,
    startIndex: totalItems ? startIndex + 1 : 0,
    endIndex: totalItems ? Math.min(startIndex + safeItemsPerPage, totalItems) : 0,
  };
}

function createPagination(currentPage, totalPages, onChange) {
  if (!Number.isFinite(totalPages) || totalPages <= 1) {
    return '';
  }

  const safeCurrentPage = Math.max(1, Number(currentPage) || 1);
  const normalizedPage = Math.min(safeCurrentPage, totalPages);
  const pageButtons = [];

  pageButtons.push(`
    <li class="page-item ${normalizedPage === 1 ? 'disabled' : ''}">
      <button class="page-link" type="button" data-page="${Math.max(1, normalizedPage - 1)}" ${normalizedPage === 1 ? 'disabled' : ''}>Previous</button>
    </li>
  `);

  for (let page = 1; page <= totalPages; page += 1) {
    pageButtons.push(`
      <li class="page-item ${page === normalizedPage ? 'active' : ''}">
        <button class="page-link" type="button" data-page="${page}">${page}</button>
      </li>
    `);
  }

  pageButtons.push(`
    <li class="page-item ${normalizedPage === totalPages ? 'disabled' : ''}">
      <button class="page-link" type="button" data-page="${Math.min(totalPages, normalizedPage + 1)}" ${normalizedPage === totalPages ? 'disabled' : ''}>Next →</button>
    </li>
  `);

  const html = `
    <nav aria-label="Pagination">
      <ul class="pagination justify-content-center mb-0">
        ${pageButtons.join('')}
      </ul>
    </nav>
  `;

  return html;
}

function bindPagination(root, onChange) {
  if (!root || typeof onChange !== 'function') return;

  root.querySelectorAll('[data-page]').forEach((button) => {
    button.addEventListener('click', () => {
      if (button.disabled || button.parentElement?.classList.contains('disabled')) return;
      const nextPage = Number(button.dataset.page);
      if (Number.isFinite(nextPage) && nextPage > 0) {
        onChange(nextPage);
      }
    });
  });
}
