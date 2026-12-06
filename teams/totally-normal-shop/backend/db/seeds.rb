# Idempotent: safe to run repeatedly with bin/rails db:seed.
{
  "Bridges" => [ [ "Slightly Used Bridge", 99_999, true ], [ "Bridge Toll Booth", 4_999, true ] ],
  "Bait" => [ [ "Bag of Fresh Bait", 420, true ], [ "Goat Detector", 1_337, false ] ]
}.each do |category_name, products|
  category = Category.find_or_create_by!(name: category_name)

  products.each do |name, price, availability|
    category.products.find_or_create_by!(name: name) do |product|
      product.price = price
      product.availability = availability
    end
  end
end
