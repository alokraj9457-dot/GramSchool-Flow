const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/gramschool';
mongoose.connect(MONGODB_URI)
  .then(() => console.log('Connected to MongoDB successfully.'))
  .catch(err => console.error('MongoDB connection error:', err));

// Schema Definition
const TeacherConfigSchema = new mongoose.Schema({
  teacherId: { type: String, required: true, unique: true },
  selections: { type: Map, of: [String], default: {} },
  updatedAt: { type: Date, default: Date.now }
});

const TeacherConfig = mongoose.model('TeacherConfig', TeacherConfigSchema);

// API Endpoints
// 1. Save configuration
app.post('/api/teacher/config', async (req, res) => {
  const { teacherId, selections } = req.body;

  if (!teacherId) {
    return res.status(400).json({ error: 'teacherId is required' });
  }

  try {
    const config = await TeacherConfig.findOneAndUpdate(
      { teacherId },
      { selections, updatedAt: new Date() },
      { new: true, upsert: true }
    );
    res.status(200).json({ message: 'Configuration saved successfully', config });
  } catch (error) {
    console.error('Error saving config:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 2. Retrieve configuration
app.get('/api/teacher/config/:teacherId', async (req, res) => {
  const { teacherId } = req.params;

  try {
    const config = await TeacherConfig.findOne({ teacherId });
    if (!config) {
      return res.status(404).json({ error: 'Configuration not found' });
    }
    res.status(200).json(config);
  } catch (error) {
    console.error('Error fetching config:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
