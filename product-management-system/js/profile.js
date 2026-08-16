/* =========================================================
   profile.js  — Product Admin | User Profile Logic
   =========================================================
   Responsibilities:
   ▸ Fetch profile data from API (fallback to local session)
   ▸ Render user profile card
   ▸ Handle profile edit form and modal
   ========================================================= */

const Profile = (() => {
  let currentUserData = {};
  let editModalInstance = null;

  /* ────────────────────────────────────────────────────────
     API Fetch
  ──────────────────────────────────────────────────────── */
  async function fetchProfileData() {
    try {
      // Attempt to get from API first
      const endpoint = CONFIG.API_ENDPOINTS.profile || '/profile';
      const response = await apiGet(endpoint);
      
      // Merge with what Auth knows
      currentUserData = {
        ...Auth.getUser(),
        ...response.data
      };
    } catch (err) {
      console.warn("Failed to fetch profile from API, falling back to local Auth session", err);
      currentUserData = Auth.getUser() || {};
    }
  }

  /* ────────────────────────────────────────────────────────
     Rendering
  ──────────────────────────────────────────────────────── */
  function renderProfile() {
    const name = currentUserData.name || currentUserData.full_name || currentUserData.first_name || currentUserData.email || 'User';
    const email = currentUserData.email || '—';
    const phone = currentUserData.phone || currentUserData.phone_number || '—';
    const role = Auth.getRole();
    
    // Format Role
    const roleMap = { admin: 'Admin', user: 'User', manager: 'Manager' };
    const displayRole = roleMap[role] || role;

    // Display fields
    const avatarEl = document.getElementById('profileAvatarLarge');
    if (avatarEl) avatarEl.textContent = name.charAt(0).toUpperCase();

    const nameEl = document.getElementById('profileNameDisplay');
    if (nameEl) nameEl.textContent = name;

    const emailEl = document.getElementById('profileEmailDisplay');
    if (emailEl) emailEl.textContent = email;

    const phoneEl = document.getElementById('profilePhoneDisplay');
    if (phoneEl) phoneEl.textContent = phone;

    const roleEl = document.getElementById('profileRoleDisplay');
    if (roleEl) roleEl.textContent = `Role: ${displayRole}`;
  }

  /* ────────────────────────────────────────────────────────
     Edit Profile Flow
  ──────────────────────────────────────────────────────── */
  function setupEditModal() {
    const editBtn = document.getElementById('editProfileBtn');
    const saveBtn = document.getElementById('saveProfileBtn');
    
    const nameInput = document.getElementById('editNameInput');
    const phoneInput = document.getElementById('editPhoneInput');
    
    if (editBtn) {
      editBtn.addEventListener('click', () => {
        // Pre-fill form
        const name = currentUserData.name || currentUserData.full_name || currentUserData.first_name || '';
        const phone = currentUserData.phone || currentUserData.phone_number || '';
        
        nameInput.value = name;
        phoneInput.value = phone;

        editModalInstance = bootstrap.Modal.getOrCreateInstance(document.getElementById('editProfileModal'));
        editModalInstance.show();
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener('click', async () => {
        const newName = nameInput.value.trim();
        const newPhone = phoneInput.value.trim();

        if (!newName) {
          if (typeof showError === 'function') showError("Name cannot be empty.");
          return;
        }

        saveBtn.disabled = true;
        saveBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...';

        try {
          // Attempt API update - often PUT /profile
          const endpoint = CONFIG.API_ENDPOINTS.profile || '/profile';
          try {
            await apiRequest('PUT', endpoint, { name: newName, phone: newPhone });
          } catch (apiErr) {
            console.warn("API Profile update failed. Proceeding to update local session only.", apiErr);
            // Ignore API error for UI purposes if it's missing
          }

          // Update local session
          currentUserData.name = newName;
          currentUserData.phone = newPhone;
          Auth.saveUser(currentUserData);
          
          // Re-render UI
          renderProfile();
          Session.populateNavbar(); // from session.js

          if (typeof showSuccess === 'function') showSuccess("Profile updated successfully!");
          
          if (editModalInstance) editModalInstance.hide();
        } catch (err) {
          if (typeof showError === 'function') showError(err.message || "Failed to update profile.");
        } finally {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save Changes';
        }
      });
    }
  }

  /* ────────────────────────────────────────────────────────
     Init
  ──────────────────────────────────────────────────────── */
  async function init() {
    await fetchProfileData();
    renderProfile();
    setupEditModal();
  }

  return { init, fetchProfileData, renderProfile };
})();
