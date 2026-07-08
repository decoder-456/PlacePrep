import 'dotenv/config';
import { uploadStreamToCloudinary } from './config/cloudinary.js';

(async () => {
  try {
    const buffer = Buffer.from('dummy pdf content');
    console.log('Uploading dummy file to Cloudinary...');
    const result = await uploadStreamToCloudinary(buffer, {
      folder: 'placehub/resumes',
      resource_type: 'raw',
      public_id: 'test_resume_123',
    });
    console.log('Upload Result:', result);
    process.exit(0);
  } catch (err) {
    console.error('Upload Failed:', err.message);
    process.exit(1);
  }
})();
