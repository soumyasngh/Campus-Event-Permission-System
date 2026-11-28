import mongoose from 'mongoose';

const connectToDatabase = async () => {
  const { MONGODB_URI } = process.env;

  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI is not set. Add it to backend/.env.');
  }

  const connection = await mongoose.connect(MONGODB_URI, { family: 4 });
  console.log(`MongoDB connected: ${connection.connection.host}`);

  return connection;
};

export default connectToDatabase;
