const Validation = (() => {
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function validateEmail(email) {
    const value = (email || '').trim();

    if (!value) {
      return 'Email is required.';
    }

    if (!EMAIL_RE.test(value)) {
      return 'Please enter a valid email address.';
    }

    return '';
  }

  function validatePassword(password) {
    const value = password || '';

    if (!value) {
      return 'Password is required.';
    }

    if (value.length < 6) {
      return 'Password must be at least 6 characters long.';
    }

    return '';
  }

  function validateLoginForm(formData = {}) {
    const errors = {};
    const emailError = validateEmail(formData.email);
    const passwordError = validatePassword(formData.password);

    if (emailError) {
      errors.email = emailError;
    }

    if (passwordError) {
      errors.password = passwordError;
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
    };
  }

  return {
    validateEmail,
    validatePassword,
    validateLoginForm,
  };
})();