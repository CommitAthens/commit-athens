json.extract! product, :id, :name, :price, :availability
json.category product.category, :id, :name
json.image_url product.image.attached? ? rails_blob_url(product.image) : nil
