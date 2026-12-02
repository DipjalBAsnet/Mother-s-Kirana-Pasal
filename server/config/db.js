const dns = require('dns');
const mongoose = require('mongoose');

/**
 * Connects to MongoDB using the URI from environment variables.
 * Exits the process on initial connection failure so we fail fast.
 */
const connectDB = async () => {
  try {
    // On some Windows networks, Node's default DNS resolver fails SRV lookups
    // (querySrv ECONNREFUSED) for mongodb+srv:// URIs. Using public DNS fixes this.
    if (process.env.MONGO_URI?.startsWith('mongodb+srv://')) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    }

    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
