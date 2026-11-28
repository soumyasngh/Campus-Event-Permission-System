import 'dotenv/config';
import app from './app.js';
import connectToDatabase from './config/database.js';

const port = Number(process.env.PORT) || 5000;

if (process.env.MONGODB_URI) {
  connectToDatabase().catch((error) => {
    console.error(`MongoDB connection failed: ${error.message}`);
  });
} else {
  console.warn('MONGODB_URI is not set; starting without a database connection.');
}

app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
