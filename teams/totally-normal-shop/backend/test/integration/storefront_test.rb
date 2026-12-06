require "test_helper"

class StorefrontTest < ActionDispatch::IntegrationTest
  test "lists products" do
    get "/products"
    assert_response :success
    assert_equal Product.order(:id).pluck(:name), response.parsed_body.pluck("name")
  end

  test "filters products by category" do
    get "/products", params: { category_id: categories(:bait).id }
    assert_equal [ "Goat Detector" ], response.parsed_body.pluck("name")
  end

  test "shows a product" do
    product = products(:bridge)
    get "/products/#{product.id}"
    assert_equal({
      "id" => product.id, "name" => "Slightly Used Bridge", "price" => 99999, "availability" => true,
      "category" => { "id" => product.category_id, "name" => "Bridges" }, "image_url" => nil
    }, response.parsed_body)
  end

  test "lists and shows categories" do
    get "/categories"
    assert_equal %w[Bait Bridges Empty], response.parsed_body.pluck("name")

    get "/categories/#{categories(:bait).id}"
    assert_equal "Bait", response.parsed_body["name"]
  end

  test "returns 404 for missing records" do
    get "/products/0"
    assert_response :not_found
    assert_equal "Not found", response.parsed_body["error"]
  end

  test "has no public write endpoints" do
    post "/products", params: { product: { name: "Nope" } }
    assert_response :not_found
  end

  test "does not allow anonymous direct uploads" do
    assert_no_difference("ActiveStorage::Blob.count") do
      post "/rails/active_storage/direct_uploads", as: :json, params: {
        blob: { filename: "a.png", byte_size: 1, checksum: "x", content_type: "image/png" }
      }
    end
    assert_response :not_found
  end
end
