(function () {
  const modalId = 'SubscriptionModal';

  function getFocusableElements(container) {
    return Array.from(container.querySelectorAll('a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'));
  }

  function openModal(modal, trigger) {
    const dialog = modal.querySelector('.subscription-modal__dialog');

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('subscription-modal-open');

    if (trigger) {
      modal.dataset.returnFocus = 'true';
      window.subscriptionModalTrigger = trigger;
      trigger.setAttribute('aria-expanded', 'true');
    }

    requestAnimationFrame(function () {
      dialog.focus();
    });
  }

  function closeModal(modal) {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('subscription-modal-open');

    const trigger = window.subscriptionModalTrigger;
    if (trigger) {
      trigger.setAttribute('aria-expanded', 'false');
      trigger.focus();
      window.subscriptionModalTrigger = null;
    }
  }

  document.addEventListener('click', function (event) {
    const openButton = event.target.closest('[data-subscription-open]');
    if (openButton) {
      const modal = document.getElementById(modalId);
      if (modal) {
        event.preventDefault();
        openModal(modal, openButton);
      }
      return;
    }

    const closeButton = event.target.closest('[data-subscription-close]');
    if (closeButton) {
      const modal = closeButton.closest('.subscription-modal');
      if (modal) {
        event.preventDefault();
        closeModal(modal);
      }
    }
  });

  document.addEventListener('keydown', function (event) {
    const modal = document.getElementById(modalId);
    if (!modal || !modal.classList.contains('is-open')) {
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal(modal);
      return;
    }

    if (event.key !== 'Tab') {
      return;
    }

    const focusableElements = getFocusableElements(modal);
    if (focusableElements.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusableElements[0];
    const last = focusableElements[focusableElements.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
})();
