require "test_helper"

class AdminTest < ActionDispatch::IntegrationTest
  AUTH = { "Authorization" => ActionController::HttpAuthentication::Basic.encode_credentials(
    ENV["ADMIN_USERNAME"].presence || "admin", ENV["ADMIN_PASSWORD"].presence || "admin"
  ) }.freeze
  BAD_AUTH = { "Authorization" => ActionController::HttpAuthentication::Basic.encode_credentials("admin", "wrong") }.freeze

  test "rejects missing and wrong credentials" do
    %w[products categories].each do |resource|
      get "/admin/#{resource}"
      assert_response :unauthorized
      get "/admin/#{resource}", headers: BAD_AUTH
      assert_response :unauthorized
    end

    assert_no_difference("Product.count") { delete "/admin/products/#{products(:bridge).id}" }
    assert_response :unauthorized
  end

  test "lists and shows" do
    get "/admin/products", headers: AUTH
    assert_equal 2, response.parsed_body.size
    get "/admin/categories/#{categories(:bait).id}", headers: AUTH
    assert_equal "Bait", response.parsed_body["name"]
  end

  test "creates a product with an image that can be downloaded" do
    post "/admin/products", headers: AUTH, params: { product: {
      name: "Club", price: 500, category_id: categories(:bait).id, image: file_fixture_upload("pixel.png", "image/png")
    } }
    assert_response :created
    assert_equal true, response.parsed_body["availability"]

    get response.parsed_body["image_url"]
    follow_redirect!
    assert_response :success
    assert_equal file_fixture("pixel.png").binread, response.body
  end

  test "rejects invalid products" do
    post "/admin/products", headers: AUTH, as: :json, params: { product: { price: 1.5, availability: nil } }
    assert_response :unprocessable_entity
    assert_equal %w[availability category name price], response.parsed_body["errors"].keys.sort

    patch "/admin/products/#{products(:bridge).id}", headers: AUTH, as: :json, params: { product: { price: 2**40 } }
    assert_response :unprocessable_entity
  end

  test "rejects invalid images" do
    [ file_fixture_upload("note.txt", "image/png"), "garbage" ].each do |image|
      patch "/admin/products/#{products(:bridge).id}", headers: AUTH, params: { product: { image: image } }
      assert_response :unprocessable_entity
      assert_equal [ "image" ], response.parsed_body["errors"].keys
    end
  end

  test "updates and deletes a product" do
    product = products(:bridge)
    patch "/admin/products/#{product.id}", headers: AUTH, as: :json, params: { product: { availability: false } }
    assert_response :success
    assert_not product.reload.availability

    delete "/admin/products/#{product.id}", headers: AUTH
    assert_response :no_content
    assert_not Product.exists?(product.id)
  end

  test "creates and updates a category" do
    post "/admin/categories", headers: AUTH, params: { category: { name: "Clubs", image: file_fixture_upload("pixel.png", "image/png") } }
    assert_response :created
    assert response.parsed_body["image_url"]

    patch "/admin/categories/#{response.parsed_body["id"]}", headers: AUTH, as: :json, params: { category: { name: "" } }
    assert_response :unprocessable_entity
  end

  test "only deletes categories without products" do
    delete "/admin/categories/#{categories(:bait).id}", headers: AUTH
    assert_response :unprocessable_entity
    assert Category.exists?(categories(:bait).id)

    delete "/admin/categories/#{categories(:empty).id}", headers: AUTH
    assert_response :no_content
  end
end
