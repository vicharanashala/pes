import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config(); 

const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGO_URI;
    if (!mongoURI) {
      throw new Error('MONGO_URI is not defined in environment variables');
    }
    const sanitizedURI = mongoURI.replace(/@2006/g, '%402006');
    await mongoose.connect(sanitizedURI);
    console.log('MongoDB Connected...');
  } catch (err: any) {
    console.error(err.message);
   
    process.exit(1);
  }
};

export default connectDB;