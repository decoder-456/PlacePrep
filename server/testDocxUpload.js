import 'dotenv/config';
import { uploadStreamToCloudinary } from './config/cloudinary.js';
import fs from 'fs';
import { Document, Packer, Paragraph, TextRun } from 'docx';

(async () => {
  try {
    // Generate a real DOCX file
    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({
            children: [new TextRun("Hello World! This is a real DOCX file.")],
          }),
        ],
      }],
    });
    
    const buffer = await Packer.toBuffer(doc);
    
    console.log('Uploading real DOCX to Cloudinary with auto...');
    const result = await uploadStreamToCloudinary(buffer, {
      folder: 'placehub/resumes',
      resource_type: 'auto',
      public_id: 'test_resume_docx',
    });
    console.log('Upload Result:', result);
    process.exit(0);
  } catch (err) {
    console.error('Upload Failed:', err.message);
    process.exit(1);
  }
})();
