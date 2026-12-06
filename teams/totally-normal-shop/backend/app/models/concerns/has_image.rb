module HasImage
  extend ActiveSupport::Concern

  IMAGE_TYPES = %w[image/png image/jpeg image/gif image/webp].freeze
  MAX_IMAGE_SIZE = 5.megabytes

  included do
    has_one_attached :image
    validate :image_is_acceptable, if: -> { image.attached? }
  end

  private
    def image_is_acceptable
      errors.add(:image, "must be a PNG, JPEG, GIF or WebP") unless image_type.in?(IMAGE_TYPES)
      errors.add(:image, "must be at most 5 MB") if image.byte_size > MAX_IMAGE_SIZE
    end

    # Active Storage falls back to the client's declared type when it doesn't
    # recognise the contents, so check a new upload's leading bytes ourselves.
    def image_type
      upload = attachment_changes["image"]&.attachable
      return image.content_type unless upload.is_a?(ActionDispatch::Http::UploadedFile)

      upload.rewind
      Marcel::Magic.by_magic(upload.read(4.kilobytes).to_s)&.type
    ensure
      upload.rewind if upload.is_a?(ActionDispatch::Http::UploadedFile)
    end
end
