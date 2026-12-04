# backend

Rails 8.1 JSON API (SQLite, Active Storage on local disk).

```sh
bin/setup --skip-server   # install gems, create the database
bin/rails db:seed         # sample data
bin/rails server          # http://localhost:3000
bin/rails test
```

## Endpoints

| Public (read-only)                | Admin (HTTP basic)                              |
| --------------------------------- | ----------------------------------------------- |
| `GET /products[?category_id=1]`   | `GET, POST /admin/products`                     |
| `GET /products/:id`               | `GET, PATCH, DELETE /admin/products/:id`        |
| `GET /categories`                 | `GET, POST /admin/categories`                   |
| `GET /categories/:id`             | `GET, PATCH, DELETE /admin/categories/:id`      |

`price` is an integer in cents. Categories that still have products can't be deleted.
Writes accept JSON, or multipart when uploading an image:

```sh
curl -u admin:admin localhost:3000/admin/products \
  -F 'product[name]=Club' -F 'product[price]=500' \
  -F 'product[category_id]=1' -F 'product[image]=@club.png'
```

## JavaScript integration

The examples use plain `fetch`, so they work in any framework without dependencies.
The browser's origin must be listed in `CORS_ORIGINS`.

### Client

```js
// api.js
const API_URL = "http://localhost:3000"; // read this from your build's env config

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error ?? `Request failed with status ${status}`);
    this.status = status;
    this.errors = body?.errors ?? {}; // validation messages by field
  }
}

export async function api(path, { method = "GET", body, auth, signal } = {}) {
  const headers = { Accept: "application/json" };
  if (auth) headers.Authorization = `Basic ${btoa(`${auth.username}:${auth.password}`)}`;

  // For FormData, the browser sets the multipart Content-Type itself.
  if (body && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }

  const response = await fetch(`${API_URL}${path}`, { method, headers, body, signal });
  // Deletes have no body, and some errors (such as 401) aren't JSON.
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data);
  return data;
}
```

### Reading the catalog

```js
import { api } from "./api.js";

const categories = await api("/categories");
const products = await api("/products");
const inCategory = await api(`/products?category_id=${categories[0].id}`);
const product = await api(`/products/${products[0].id}`);
```

Lists are plain arrays, without pagination. A product looks like this:

```json
{
  "id": 1,
  "name": "Slightly Used Bridge",
  "price": 99999,
  "availability": true,
  "category": { "id": 1, "name": "Bridges" },
  "image_url": null
}
```

A category has `id`, `name` and `image_url`. `image_url` is an absolute URL that can go
straight into `<img src>`, or `null` when there is no image.

The API doesn't store a currency, so choose one when formatting prices:

```js
const formatPrice = (cents) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

formatPrice(99999); // "$999.99"
```

### Admin writes

Ask the admin for the credentials at runtime. Never put them in frontend code or build-time
env variables, since those ship to every visitor. Use HTTPS in production.

Wrap attributes in a `product` or `category` key:

```js
import { api } from "./api.js";

const auth = { username: "admin", password: "admin" }; // from a login form

const created = await api("/admin/products", {
  method: "POST",
  auth,
  body: { product: { name: "Club", price: 500, category_id: 1, availability: true } },
});

await api(`/admin/products/${created.id}`, {
  method: "PATCH",
  auth,
  body: { product: { availability: false } }, // only the fields that change
});

await api(`/admin/products/${created.id}`, { method: "DELETE", auth }); // null
```

To upload an image (PNG, JPEG, GIF or WebP, up to 5 MB), send `FormData` instead:

```js
async function uploadProductImage(id, file, auth) {
  const body = new FormData();
  body.append("product[image]", file); // e.g. fileInput.files[0]
  return api(`/admin/products/${id}`, { method: "PATCH", auth, body });
}
```

### Handling errors

| Status | Meaning                              | Body                                           |
| ------ | ------------------------------------ | ---------------------------------------------- |
| `401`  | Missing or wrong credentials         | Not JSON                                       |
| `404`  | No such record                       | `{ "error": "Not found" }`                     |
| `422`  | Validation failed, or delete refused | `{ "errors": { "name": ["can't be blank"] } }` |

```js
import { api, ApiError } from "./api.js";

try {
  await api("/admin/products", { method: "POST", auth, body: { product: { name: "" } } });
} catch (error) {
  if (!(error instanceof ApiError)) throw error; // network or CORS failure
  if (error.status === 422) console.log(error.errors); // { name: ["can't be blank"], ... }
  else console.log(error.message);
}
```

Messages that don't belong to one field, such as refusing to delete a category that still has
products, are under `errors.base`.

## Environment

| Variable                           | Default                                       |
| ---------------------------------- | --------------------------------------------- |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | `admin` / `admin`; required in production     |
| `CORS_ORIGINS` (comma-separated)   | `http://localhost:5173,http://localhost:3001` |
