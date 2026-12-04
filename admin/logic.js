//deployed Rails API URL
const API_URL = 'http://localhost:3000';

// ---------------------- Helpers ----------------------

// Validates an integer price in cents (e.g. 4999 for €49.99)
function validatePriceCents(cents) {
  if (!Number.isInteger(cents) || cents < 0) {
    throw new Error('Price must be a non-negative integer in cents.');
  }
  return cents;
}

// Converts decimal user input (e.g. "49.99") to integer cents (4999)
function eurosToCents(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error('Price must be a positive number.');
  }
  return validatePriceCents(Math.round(num * 100));
}

// Formats integer cents for UI display (change currency to "USD" if needed)
function formatPrice(cents) {
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR'
  }).format(cents / 100);
}

// Removes accents for accent-insensitive search
function removeAccents(text) {
  return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// ---------------------- API Client ----------------------

class ApiError extends Error {
  constructor(status, body) {
    let message = body?.error || `Request failed with status ${status}`;
    if (status === 401) {
      message = 'Invalid admin username or password.';
    } else if (status === 422 && body?.errors) {
      message = Object.entries(body.errors)
        .map(([field, msgs]) => (field === 'base' ? msgs.join(', ') : `${field}: ${msgs.join(', ')}`))
        .join(' | ');
    }
    super(message);
    this.status = status;
    this.errors = body?.errors || {};
  }
}

async function api(path, { method = 'GET', body, auth, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (auth) {
    headers.Authorization = `Basic ${btoa(`${auth.username}:${auth.password}`)}`;
  }

  // For FormData, the browser sets the multipart Content-Type header automatically
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }

  const response = await fetch(`${API_URL}${path}`, { method, headers, body, signal });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data);
  return data;
}

// ---------------------- Product ----------------------

class Product {
  #id;
  #name;
  #category;
  #price; // integer in cents
  #availability;
  #imageUrl;

  constructor(id, name, category, priceCents, availability, imageUrl = null) {
    this.#id = id;
    this.#name = String(name).trim();
    this.#category = category || { id: null, name: 'Uncategorized' };
    this.#price = validatePriceCents(Number(priceCents));
    this.#availability = Boolean(availability);
    this.#imageUrl = imageUrl;
  }

  getId() { return this.#id; }
  getName() { return this.#name; }
  getCategory() { return this.#category.name; }
  getCategoryId() { return this.#category.id; }
  getPrice() { return this.#price; } // returns integer cents
  getAvailability() { return this.#availability; }
  getImageUrl() { return this.#imageUrl; }

  toJSON() {
    return {
      id: this.#id,
      name: this.#name,
      category: this.#category,
      price: this.#price,
      availability: this.#availability,
      image_url: this.#imageUrl
    };
  }

  static fromJSON(data) {
    return new Product(
      data.id,
      data.name,
      data.category,
      data.price,
      data.availability,
      data.image_url ?? null
    );
  }
}

// ---------------------- ProductStore ----------------------

class ProductStore {
  #products = [];
  #categories = [];
  #auth = null; // kept in memory only, never persisted in code/storage

  async signIn(username, password) {
    const candidate = { username: username.trim(), password };
    // Verify credentials against the protected admin endpoint
    const productsData = await api('/admin/products', { auth: candidate });
    this.#auth = candidate;
    this.#products = productsData.map((item) => Product.fromJSON(item));
  }

  signOut() {
    this.#auth = null;
  }

  getAuthUsername() {
    return this.#auth ? this.#auth.username : null;
  }

  isAuthenticated() {
    return this.#auth !== null;
  }

  #requireAuth() {
    if (!this.#auth) {
      throw new Error('Please sign in as admin first.');
    }
    return this.#auth;
  }

  #indexOf(id) {
    const num = Number(id);
    return this.#products.findIndex((p) => p.getId() === num);
  }

  async load() {
    const [categoriesData, productsData] = await Promise.all([
      api('/categories'),
      api('/products')
    ]);
    this.#categories = categoriesData;
    this.#products = productsData.map((item) => Product.fromJSON(item));
  }

  getCategories() {
    return [...this.#categories];
  }

  getAll() {
    return [...this.#products];
  }

  findById(id) {
    const index = this.#indexOf(id);
    if (index === -1) throw new Error(`Product #${id} not found.`);
    return this.#products[index];
  }

  #buildPayload({ name, categoryId, priceCents, availability, imageFile }) {
    if (priceCents !== undefined) validatePriceCents(priceCents);

    if (imageFile) {
      const formData = new FormData();
      if (name !== undefined) formData.append('product[name]', name.trim());
      if (categoryId !== undefined) formData.append('product[category_id]', String(categoryId));
      if (priceCents !== undefined) formData.append('product[price]', String(priceCents));
      if (availability !== undefined) formData.append('product[availability]', String(Boolean(availability)));
      formData.append('product[image]', imageFile);
      return formData;
    }

    const product = {};
    if (name !== undefined) product.name = name.trim();
    if (categoryId !== undefined) product.category_id = Number(categoryId);
    if (priceCents !== undefined) product.price = priceCents;
    if (availability !== undefined) product.availability = Boolean(availability);
    return { product };
  }

  async add({ name, categoryId, priceCents, availability, imageFile = null }) {
    const auth = this.#requireAuth();
    const body = this.#buildPayload({ name, categoryId, priceCents, availability, imageFile });
    const created = await api('/admin/products', { method: 'POST', auth, body });
    const product = Product.fromJSON(created);
    this.#products.push(product);
    return product;
  }

  async update(id, { name, categoryId, priceCents, availability, imageFile = null }) {
    const auth = this.#requireAuth();
    const body = this.#buildPayload({ name, categoryId, priceCents, availability, imageFile });
    const updated = await api(`/admin/products/${id}`, { method: 'PATCH', auth, body });
    const product = Product.fromJSON(updated);
    const index = this.#indexOf(id);
    if (index !== -1) this.#products[index] = product;
    return product;
  }

  async delete(id) {
    const auth = this.#requireAuth();
    const product = this.findById(id);
    await api(`/admin/products/${id}`, { method: 'DELETE', auth });
    const index = this.#indexOf(id);
    this.#products.splice(index, 1);
    return { product, index };
  }

  search(keyword = '', categoryId = '') {
    const term = removeAccents(keyword).trim().toUpperCase();
    return this.#products.filter((p) => {
      const matchesKeyword = term === '' || removeAccents(p.getName()).toUpperCase().includes(term);
      const matchesCategory = categoryId === '' || String(p.getCategoryId()) === String(categoryId);
      return matchesKeyword && matchesCategory;
    });
  }
}