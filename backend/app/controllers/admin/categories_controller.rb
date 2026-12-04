class Admin::CategoriesController < Admin::BaseController
  before_action :set_category, only: %i[show update destroy]

  def index
    @categories = Category.with_attached_image.order(:name)
    render "categories/index"
  end

  def show
    render "categories/show"
  end

  def create
    @category = Category.new(category_params)

    if @category.save
      render "categories/show", status: :created
    else
      render_errors @category
    end
  end

  def update
    if @category.update(category_params)
      render "categories/show"
    else
      render_errors @category
    end
  end

  def destroy
    if @category.destroy
      head :no_content
    else
      render_errors @category
    end
  end

  private
    def set_category
      @category = Category.find(params[:id])
    end

    def category_params
      params.expect(category: [ :name, :image ])
    end
end
