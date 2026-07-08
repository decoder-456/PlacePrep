import mongoose from 'mongoose';
import 'dotenv/config';
import User from './models/User.js';
import SeniorProfile from './models/SeniorProfile.js';

async function fix() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const seniors = await User.find({ role: 'senior' });
    let created = 0;
    for (const senior of seniors) {
      const exists = await SeniorProfile.findOne({ user: senior._id });
      if (!exists) {
        await SeniorProfile.create({ user: senior._id });
        created++;
      }
    }
    console.log(`Created ${created} missing SeniorProfiles.`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

fix();
