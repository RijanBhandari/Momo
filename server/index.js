const express = require('express');
const path = require('path');                 // ADD
const mongoose = require('mongoose');
const cors = require('cors');
const User = require('./models/User');
const authRoutes = require('./routes/auth');
const entries = require('./routes/entries')

require('dotenv').config();

const app = express();
app.set('trust proxy', 1);                    // ADD

// Middleware
app.use(cors())
app.use(express.json());

app.get('/health', (req, res) => {
    res.json({ok: true});
});


// Mount authentication Routes
app.use('/api/auth', authRoutes);

//Mount entries Routes
app.use('/api/entries', entries);

// Serve the built React app in production  
if (process.env.NODE_ENV === 'production') {
    const dist = path.resolve(__dirname, 'client-dist');
    app.use(express.static(dist));
    app.use((req, res) => res.sendFile(path.join(dist, 'index.html')));
}


const PORT = process.env.PORT;
const MONGO_URI = process.env.MONGO_URI;


mongoose
.connect(MONGO_URI)
.then(() => {
    console.log('Connected to MongoDB');
    app.listen(PORT, ()=> {
        console.log(`Server running on http://localhost:${PORT}`);
    });
})

.catch((err) => {
    console.error('MongoDB connection error', err);
});