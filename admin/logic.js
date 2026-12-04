// ---------------------- Helper funcs ----------------------

// checks if price is a valid number and throws an error if not
function validatePrice(price) {
  const numPrice = Number(price); // makes sure price is turned into an actual number ('25' -> 25 or 'abc' -> NaN)
  if (!Number.isFinite(numPrice) || numPrice <= 0){
    throw new Error('Η τιμή πρέπει να είναι θετικός αριθμός.');
  }
  return numPrice;
}

// removes accents from greek text
function removeAccents(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// ---------------------- Product ----------------------

class Product {

  #id;
  #name;
  #category;
  #price;
  #availability;

  constructor(id, name, category, price, availability) {
    this.#id = id;
    this.#name = name.trim().toUpperCase();
    this.#category = category.trim().toUpperCase();
    this.#price = validatePrice(price);
    this.#availability = Boolean(availability);
  }

  // getters

  getId() { return this.#id; }

  getName() { return this.#name; }

  getCategory() { return this.#category; }

  getPrice() { return this.#price; }

  getAvailability() { return this.#availability; }

  // editors

  editName(newName) { this.#name = newName.trim().toUpperCase(); }

  editCategory(newCategory) { this.#category = newCategory.trim().toUpperCase(); }

  editPrice(newPrice) {
    this.#price = validatePrice(newPrice);
  }

  editAvailability(newAvailability) { this.#availability = Boolean(newAvailability); }

  toString() {
    return `#${this.#id} ${this.#name} (${this.#category}) - €${this.#price} - ${
      this.#availability ? 'Διαθέσιμο' : 'Μη διαθέσιμο'
    }`;
  }

  toJSON() {
    return {
      id: this.#id,
      name: this.#name,
      category: this.#category,
      price: this.#price,
      availability: this.#availability,
    };
  }

   // rebuilds product from a plain object read from localStorage
  static fromJSON(data) {
    return new Product(data.id, data.name, data.category, data.price, data.availability);
  }
}

// ---------------------- ProductStore ----------------------

class ProductStore {
  #idCounter = 1; // keeps track of the next product ID
  #lastDeleted = null; // holds whatever delete() returns

  static STORAGE_KEY = 'eshop_products';

  #products = [];

  // helper func to find index of requested id
  #indexOf(id) {
    const num = Number(id); // converts id value to number
    if (!Number.isInteger(num)) return -1;   // if id is not a number

    return this.#products.findIndex((p) => p.getId() === num);
  }

  constructor() {
      this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(ProductStore.STORAGE_KEY);
      const data = raw ? JSON.parse(raw) : [];
      this.#products = data.map((item) => Product.fromJSON(item));
      const length = this.#products.length;
      if (length === 0){
        this.#idCounter = 1;

      } else {
        const ids = this.#products.map((p) => p.getId()); // builds new array with products mapped to the id
        this.#idCounter = Math.max(...ids) + 1; // finds max id and adds 1.
      }

    } catch (err) {
      console.error('Αδύνατη φόρτωση προϊόντων, λίστα κενή:', err);
      this.#products = [];
      this.#idCounter = 1;
    }
  }

  save() {
    localStorage.setItem(ProductStore.STORAGE_KEY, JSON.stringify(this.#products));
  }

  getAll() {
    return [...this.#products]; // return array copy to prevent external changes to the actual products array
  }

  add(name, category, price, availability) {
    const product = new Product(this.#idCounter, name, category, price, availability);
    this.#products.push(product);
    this.#idCounter++;
    this.save();
    return product;
  }

  findById(id) {
    const index = this.#indexOf(id); // finds index of product with given id in the array
    if (index === -1) {
      throw new Error(`Δεν βρέθηκε προϊόν με id '${id}'`);
    }

    return this.#products[index];
  }

  update(id, newData) {
    const product = this.findById(id); // throws if not found
    if (newData.price !== undefined) product.editPrice(newData.price);
    if (newData.name !== undefined) product.editName(newData.name);
    if (newData.category !== undefined) product.editCategory(newData.category);
    if (newData.availability !== undefined) product.editAvailability(newData.availability);

    this.save();
  }

  delete(id) {
    const product = this.findById(id); // throws if not found
    const index = this.#products.indexOf(product); // position of that object
    this.#products.splice(index, 1);
    this.save();

    this.#lastDeleted = { product: product, index: index };
    return this.#lastDeleted;
  }

  undoDelete(){
    if ( this.#lastDeleted === null ) {
      throw new Error(`Δεν υπάρχει κανένα προϊόν που να έχει διαγραφεί.`);
    }
    this.#products.splice(this.#lastDeleted.index, 0, this.#lastDeleted.product); // inserts product at index and shifts everything to the right
    this.#lastDeleted = null;
    this.save();
  }

  // keyword matches the name
  search(keyword = '', category = '') {
    const term = removeAccents(keyword).trim().toUpperCase(); // removes accents, turns to Upper case
    return this.#products.filter((p) => {
      const matchesKeyword = term === '' || removeAccents(p.getName()).toUpperCase().includes(term);
      const matchesCategory = category === '' || p.getCategory() === category.trim().toUpperCase();
      return matchesKeyword && matchesCategory;
    });
  }
}