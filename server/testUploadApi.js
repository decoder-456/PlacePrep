import 'dotenv/config';
import mongoose from 'mongoose';
import User from './models/User.js';
import jwt from 'jsonwebtoken';

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to DB');
    
    // Find any user or create one
    let user = await User.findOne({ email: 'test_upload@example.com' });
    if (!user) {
      user = await User.create({
        name: 'Test Upload',
        email: 'test_upload@example.com',
        password: 'password123',
        role: 'student',
        isVerified: true
      });
    }

    const token = jwt.sign({ sub: user._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    
    const formData = new FormData();
    const blob = new Blob(['dummy pdf content'], { type: 'application/pdf' });
    formData.append('resume', blob, 'test_resume.pdf');
    formData.append('college', 'Test College');

    console.log('Sending upload request...');
    const response = await fetch('http://localhost:5001/api/profiles/me', {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });

    const data = await response.json();
    console.log('API Response:', response.status, data);

    process.exit(0);
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
})();
