class Category < ApplicationRecord
  include HasImage

  has_many :products, dependent: :restrict_with_error

  validates :name, presence: true
end
