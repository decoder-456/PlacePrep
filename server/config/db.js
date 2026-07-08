import mongoose from 'mongoose';

const MAX_RETRIES = 5;
const RETRY_DELAY = 5000;

let retryCount = 0;

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      maxPoolSize: 50,
      minPoolSize: 5,
    });

    console.log(`[MongoDB] Connected: ${conn.connection.host}`);
    retryCount = 0;

    mongoose.connection.on('error', (err) => {
      console.error('[MongoDB] Connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('[MongoDB] Disconnected — attempting reconnect...');
      if (retryCount < MAX_RETRIES) {
        retryCount++;
        setTimeout(connectDB, RETRY_DELAY);
      }
    });
  } catch (err) {
    console.error(`[MongoDB] Connection failed (attempt ${retryCount + 1}/${MAX_RETRIES}):`, err.message);
    if (retryCount < MAX_RETRIES) {
      retryCount++;
      setTimeout(connectDB, RETRY_DELAY);
    } else {
      console.error('[MongoDB] Max retries reached. Exiting.');
      process.exit(1);
    }
  }
};

export default connectDB;
