(() => {
  const root = document.querySelector('.customer-profile');
  const shell = document.querySelector('[data-profile-root]');
  if (!root || !shell) return;

  const syncModalState = () => {
    const hasOpenModal = Boolean(root.querySelector('[data-profile-form]:not([hidden])'));
    root.toggleAttribute('data-profile-modal-open', hasOpenModal);
  };

  const setEditing = (key, editing) => {
    const view = root.querySelector(`[data-profile-view="${key}"]`);
    const form = root.querySelector(`[data-profile-form="${key}"]`);
    const note = root.querySelector(`[data-profile-note="${key}"]`);

    if (!form) return;

    root.querySelectorAll('[data-profile-form]').forEach((profileForm) => {
      if (profileForm !== form) {
        profileForm.hidden = true;
      }
    });

    if (view) view.hidden = false;
    form.hidden = !editing;
    syncModalState();
    if (note) note.hidden = true;

    if (editing && typeof form.scrollTo === 'function') {
      form.scrollTo({ top: 0 });
    }
  };

  const setNote = (key, message, isError = false) => {
    const note = root.querySelector(`[data-profile-note="${key}"]`);
    if (!note) return;

    note.textContent = message;
    note.hidden = false;
    note.toggleAttribute('data-error', isError);
  };

  const buildProxyUrl = (path) => {
    const proxyBase = shell.dataset.profileAppProxyPath || '/apps/softrae';
    return `${proxyBase.replace(/\/$/, '')}${path}`;
  };

  const buildEndpoint = () => {
    return buildProxyUrl('/shopify/customer/profile');
  };

  const buildApiUrl = (path) => {
    return buildProxyUrl(path);
  };

  const requestJson = async (url, options = {}) => {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {})
      },
      ...options,
      body: options.body && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data || data.code !== 0) {
      throw new Error((data && data.message) || 'Request failed');
    }

    return data.data;
  };

  const saveProfile = async (payload) => {
    const response = await fetch(buildEndpoint(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data || data.code !== 0) {
      throw new Error((data && data.message) || 'Profile save failed');
    }

    return data.data;
  };

  const setPointsStatus = (data) => {
    const balance = root.querySelector('[data-points-balance]');
    const status = root.querySelector('[data-points-status]');
    const checkinState = root.querySelector('[data-checkin-state]');
    const checkinMessage = root.querySelector('[data-checkin-message]');
    const checkinButton = root.querySelector('[data-checkin-button]');

    const pointsBalance = Number(data.pointsBalance || 0);
    const lifetimePointsEarned = Number(data.lifetimePointsEarned || pointsBalance || 0);
    const pointsAwarded = Number(data.pointsAwarded || 0);

    if (balance) balance.textContent = pointsBalance;
    if (status) {
      status.textContent = pointsAwarded > 0
        ? `+${pointsAwarded} points added. ${lifetimePointsEarned} lifetime points earned.`
        : `${lifetimePointsEarned} lifetime points earned.`;
    }

    if (data.checkedInToday) {
      if (checkinState) checkinState.textContent = 'Done';
      if (checkinMessage) {
        checkinMessage.textContent = pointsAwarded > 0
          ? `Check-in complete. You earned ${pointsAwarded} points.`
          : 'You have already checked in today.';
      }
      if (checkinButton) {
        checkinButton.disabled = true;
        checkinButton.textContent = 'Checked in';
      }
    } else {
      if (checkinState) checkinState.textContent = 'Ready';
      if (checkinMessage) checkinMessage.textContent = `Check in today to earn ${data.dailyCheckinPoints || 10} points.`;
      if (checkinButton) {
        checkinButton.disabled = false;
        checkinButton.textContent = 'Check in';
      }
    }
  };

  const loadPointsStatus = async () => {
    const customerId = shell.dataset.profileCustomerId;
    if (!customerId) {
      const balance = root.querySelector('[data-points-balance]');
      const status = root.querySelector('[data-points-status]');
      const button = root.querySelector('[data-checkin-button]');

      if (balance) balance.textContent = '--';
      if (status) status.textContent = 'Sign in to view points.';
      if (button) button.disabled = true;
      return;
    }

    const params = new URLSearchParams({
      email: shell.dataset.profileEmail || ''
    });

    const data = await requestJson(buildApiUrl(`/api/points/status?${params.toString()}`));
    setPointsStatus(data);
  };

  const clearAddressForm = (form) => {
    [
      'addressId',
      'firstName',
      'lastName',
      'company',
      'address1',
      'address2',
      'city',
      'province',
      'country',
      'zip',
      'phone'
    ].forEach((field) => {
      if (form.elements[field]) {
        form.elements[field].value = '';
      }
    });

    if (form.elements.defaultAddress) {
      form.elements.defaultAddress.checked = false;
    }
  };

  const getMissingAddressFields = (address) => {
    const required = [
      ['address1', 'Address line 1'],
      ['city', 'City'],
      ['country', 'Country / Region'],
      ['zip', 'ZIP / Postal code']
    ];

    return required
      .filter(([key]) => !String(address[key] || '').trim())
      .map(([, label]) => label);
  };

  root.addEventListener('click', (event) => {
    const editButton = event.target.closest('[data-profile-edit]');
    const cancelButton = event.target.closest('[data-profile-cancel]');
    const addAddressButton = event.target.closest('[data-profile-add-address]');
    const editAddressButton = event.target.closest('[data-profile-edit-address]');
    const checkinButton = event.target.closest('[data-checkin-button]');

    if (editButton) {
      setEditing(editButton.dataset.profileEdit, true);
    }

    if (addAddressButton) {
      const form = root.querySelector('[data-profile-form="address"]');
      if (form) {
        clearAddressForm(form);
      }
      setEditing('address', true);
      setNote('address', 'Fill in the new shipping address, then save.');
    }

    if (editAddressButton) {
      const form = root.querySelector('[data-profile-form="address"]');
      if (form) {
        form.elements.addressId.value = editAddressButton.dataset.addressId || '';
        form.elements.firstName.value = editAddressButton.dataset.addressFirstName || '';
        form.elements.lastName.value = editAddressButton.dataset.addressLastName || '';
        form.elements.company.value = editAddressButton.dataset.addressCompany || '';
        form.elements.address1.value = editAddressButton.dataset.addressAddress1 || '';
        form.elements.address2.value = editAddressButton.dataset.addressAddress2 || '';
        form.elements.city.value = editAddressButton.dataset.addressCity || '';
        form.elements.province.value = editAddressButton.dataset.addressProvince || '';
        form.elements.country.value = editAddressButton.dataset.addressCountry || '';
        form.elements.zip.value = editAddressButton.dataset.addressZip || '';
        form.elements.phone.value = editAddressButton.dataset.addressPhone || '';
        form.elements.defaultAddress.checked = editAddressButton.dataset.addressDefault === 'true';
      }
      setEditing('address', true);
    }

    if (cancelButton) {
      setEditing(cancelButton.dataset.profileCancel, false);
    }

    if (checkinButton) {
      const customerId = shell.dataset.profileCustomerId;
      if (!customerId) {
        return;
      }

      checkinButton.disabled = true;
      checkinButton.textContent = 'Checking in';

      requestJson(buildApiUrl('/api/points/checkin'), {
        method: 'POST',
        body: {
          email: shell.dataset.profileEmail || ''
        }
      })
        .then((data) => {
          setPointsStatus(data);
        })
        .catch((error) => {
          const message = root.querySelector('[data-checkin-message]');
          if (message) message.textContent = error.message || 'Check-in failed.';
          checkinButton.disabled = false;
          checkinButton.textContent = 'Check in';
        });
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;

    const openForm = root.querySelector('[data-profile-form]:not([hidden])');
    if (openForm) {
      setEditing(openForm.dataset.profileForm, false);
    }
  });

  root.addEventListener('change', (event) => {
    if (event.target.matches('[name="defaultAddress"]')) {
      setNote('address', event.target.checked
        ? 'This address will become the default after you save.'
        : 'Default shipping address will not be changed.');
    }
  });

  root.addEventListener('submit', async (event) => {
    const form = event.target.closest('[data-profile-form]');
    if (!form) return;

    event.preventDefault();

    const key = form.dataset.profileForm;
    const formData = new FormData(form);
    const customerId = shell.dataset.profileCustomerId;

    if (!customerId) {
      setNote(key, 'Please sign in before saving your profile.', true);
      return;
    }

    const addressPayload = key === 'address'
      ? {
        firstName: formData.get('firstName') || undefined,
        lastName: formData.get('lastName') || undefined,
        company: formData.get('company') || undefined,
        address1: formData.get('address1') || undefined,
        address2: formData.get('address2') || undefined,
        city: formData.get('city') || undefined,
        province: formData.get('province') || undefined,
        country: formData.get('country') || undefined,
        zip: formData.get('zip') || undefined,
        phone: formData.get('phone') || undefined
      }
      : undefined;

    if (key === 'address') {
      const missing = getMissingAddressFields(addressPayload);
      if (missing.length > 0) {
        setNote(key, `${missing.join(', ')} ${missing.length > 1 ? 'are' : 'is'} required.`, true);
        return;
      }
    }

    const payload = {
      addressId: formData.get('addressId') || undefined,
      firstName: key === 'contact' ? formData.get('firstName') || undefined : undefined,
      lastName: key === 'contact' ? formData.get('lastName') || undefined : undefined,
      email: key === 'contact' ? formData.get('email') || undefined : undefined,
      defaultAddress: formData.get('defaultAddress') === 'on',
      address: addressPayload
    };

    const saveButton = form.querySelector('[type="submit"]');
    if (saveButton) {
      saveButton.disabled = true;
      saveButton.textContent = 'Saving';
    }

    try {
      const result = await saveProfile(payload);

      if (key === 'contact') {
        const customer = result && result.customer;
        const firstName = customer ? customer.first_name || '' : formData.get('firstName') || '';
        const lastName = customer ? customer.last_name || '' : formData.get('lastName') || '';
        const email = customer ? customer.email : formData.get('email') || '';
        const firstNameDisplay = root.querySelector('[data-profile-display="firstName"]');
        const lastNameDisplay = root.querySelector('[data-profile-display="lastName"]');
        const emailDisplay = root.querySelector('[data-profile-display="email"]');

        if (firstNameDisplay) firstNameDisplay.textContent = firstName || 'Not set';
        if (lastNameDisplay) lastNameDisplay.textContent = lastName || 'Not set';
        if (emailDisplay) emailDisplay.textContent = email;
      }

      if (key === 'address') {
        if (result && result.address && result.address.id) {
          shell.dataset.profileAddressId = result.address.id;
        }

        setNote(key, 'Saved successfully. Refreshing addresses...');
        setEditing(key, false);
        window.setTimeout(() => window.location.reload(), 500);
        return;
      }

      setEditing(key, false);
      setNote(key, 'Saved successfully.');
    } catch (error) {
      setNote(key, error.message || 'Profile save failed.', true);
    } finally {
      if (saveButton) {
        saveButton.disabled = false;
        saveButton.textContent = 'Save';
      }
    }
  });

  loadPointsStatus().catch(() => {
    const balance = root.querySelector('[data-points-balance]');
    const status = root.querySelector('[data-points-status]');
    if (balance) balance.textContent = '--';
    if (status) status.textContent = 'Points are temporarily unavailable.';
  });
})();
