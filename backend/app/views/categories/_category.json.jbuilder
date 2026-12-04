json.extract! category, :id, :name
json.image_url category.image.attached? ? rails_blob_url(category.image) : nil
