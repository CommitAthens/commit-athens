class Admin::ProductsController < Admin::BaseController
  before_action :set_product, only: %i[show update destroy]

  def index
    @products = Product.with_attached_image.includes(:category).order(:id)
    render "products/index"
  end

  def show
    render "products/show"
  end

  def create
    @product = Product.new(product_params)

    if @product.save
      render "products/show", status: :created
    else
      render_errors @product
    end
  end

  def update
    if @product.update(product_params)
      render "products/show"
    else
      render_errors @product
    end
  end

  def destroy
    if @product.destroy
      head :no_content
    else
      render_errors @product
    end
  end

  private
    def set_product
      @product = Product.find(params[:id])
    end

    def product_params
      params.expect(product: [ :name, :category_id, :price, :availability, :image ])
    end
end
