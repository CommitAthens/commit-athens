class Admin::BaseController < ApplicationController
  include ActionController::HttpAuthentication::Basic::ControllerMethods

  # Outside production the credentials default to admin/admin. In production
  # they are required, and the app refuses to boot without them.
  def self.credential(name)
    ENV[name].presence || (Rails.env.local? ? "admin" : raise("#{name} must be set"))
  end

  http_basic_authenticate_with name: credential("ADMIN_USERNAME"), password: credential("ADMIN_PASSWORD")

  # Raised when `image` is a string that isn't a valid Active Storage signed id.
  rescue_from ActiveSupport::MessageVerifier::InvalidSignature do
    render json: { errors: { image: [ "is invalid" ] } }, status: :unprocessable_entity
  end

  private
    def render_errors(record)
      render json: { errors: record.errors }, status: :unprocessable_entity
    end
end
