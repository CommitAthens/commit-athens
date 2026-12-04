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

## Environment

| Variable                           | Default                                       |
| ---------------------------------- | --------------------------------------------- |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | `admin` / `admin`; required in production     |
| `CORS_ORIGINS` (comma-separated)   | `http://localhost:5173,http://localhost:3001` |
