class CategoriesController < ApplicationController
  def index
    @categories = Category.with_attached_image.order(:name)
  end

  def show
    @category = Category.find(params[:id])
  end
end
