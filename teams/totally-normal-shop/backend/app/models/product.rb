class Product < ApplicationRecord
  include HasImage

  MAX_PRICE = 2_147_483_647 # largest value the integer column accepts

  belongs_to :category

  validates :name, presence: true
  validates :price, numericality: { only_integer: true, in: 0..MAX_PRICE }
  validates :availability, inclusion: { in: [ true, false ] }
end
