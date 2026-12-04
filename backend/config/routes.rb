Rails.application.routes.draw do
  # Health check: 200 if the app boots with no exceptions, otherwise 500.
  get "up" => "rails/health#show", as: :rails_health_check

  # Active Storage's direct upload endpoint is unauthenticated, which would let
  # anyone store files here. Images are uploaded through the admin API instead.
  post "rails/active_storage/direct_uploads", to: ->(_env) { [ 404, {}, [] ] }

  defaults format: :json do
    resources :categories, only: %i[index show]
    resources :products, only: %i[index show]

    namespace :admin do
      resources :categories, only: %i[index show create update destroy]
      resources :products, only: %i[index show create update destroy]
    end
  end
end
