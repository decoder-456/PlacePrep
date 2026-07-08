import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export const uploadToCloudinary = async (filePath, options = {}) => {
  if (!process.env.CLOUDINARY_API_KEY) {
    console.warn("Cloudinary API key missing, mocking successful upload.");
    return {
      secure_url: 'https://dummyimage.com/600x400/000/fff&text=Mock+Image',
      public_id: 'mock_image_123',
      format: 'png',
    };
  }

  const defaultOptions = {
    folder: 'placehub',
    resource_type: 'auto',
    use_filename: true,
    unique_filename: true,
    overwrite: false,
    ...options,
  };
  return cloudinary.uploader.upload(filePath, defaultOptions);
};

export const uploadStreamToCloudinary = (buffer, options = {}) => {
  if (!process.env.CLOUDINARY_API_KEY) {
    console.warn("Cloudinary API key missing, mocking successful upload.");
    return Promise.resolve({
      secure_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      public_id: options.public_id ? `${options.folder || 'placehub'}/${options.public_id}` : 'mock_resume_123',
      format: 'pdf',
    });
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'placehub',
        resource_type: 'auto',
        ...options,
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result?.secure_url || !result?.public_id) {
          return reject(new Error('Cloudinary upload did not return file metadata'));
        }
        resolve(result);
      }
    );
    stream.end(buffer);
  });
};

export const deleteFromCloudinary = async (publicId, resourceType = 'image') => {
  if (!process.env.CLOUDINARY_API_KEY) {
    console.warn("Cloudinary API key missing, mocking successful deletion.");
    return Promise.resolve({ result: 'ok' });
  }
  return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
};

export default cloudinary;
