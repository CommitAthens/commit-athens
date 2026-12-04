class ProductsController < ApplicationController
  def index
    @products = Product.with_attached_image.includes(:category).order(:id)
    @products = @products.where(category_id: params[:category_id]) if params[:category_id].present?
  end

  def show
    @product = Product.find(params[:id])
  end
end
