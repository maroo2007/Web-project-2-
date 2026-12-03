import path from 'node:path';
import express from 'express';
import { createApp } from './app.js';
import { config } from './config.js';

// Local development server. On Vercel the same app runs from /api/index.js.
const app = createApp();
app.use('/uploads', express.static(path.resolve('uploads')));
app.listen(config.port, () => console.log(`MuseQuest API on http://localhost:${config.port}`));
