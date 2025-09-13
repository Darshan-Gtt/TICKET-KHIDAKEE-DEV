const mongoose = require('mongoose');

const initializeDatabase = async () => {
    try {
        console.log("Connecting to MongoDB...");
        await mongoose.connect(process.env.MONGO_URI, {
        });

        console.log("Connected to MongoDB:", mongoose.connection.host);
    } catch (err) {
        console.error("Database initialization error:", err.message);
    }
};

module.exports = initializeDatabase;