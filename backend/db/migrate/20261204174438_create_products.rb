class CreateProducts < ActiveRecord::Migration[8.0]
  def change
    create_table :products do |t|
      t.string :name, null: false
      t.references :category, null: false, foreign_key: true
      t.integer :price, null: false
      t.boolean :availability, null: false, default: true

      t.timestamps
    end
  end
end
