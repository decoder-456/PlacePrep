import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  console.log('Connected to DB');
  await mongoose.connection.db.collection('platformcaches').deleteMany({});
  await mongoose.connection.db.collection('cpstats').deleteMany({});
  console.log('Cleared platformcaches and cpstats collections.');
  process.exit(0);
}).catch(console.error);
