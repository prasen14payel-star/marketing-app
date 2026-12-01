import express from 'express';
import { mountApiRoutes } from '../serverApi';

const app = express();
app.use(express.json({ limit: '10mb' }));
mountApiRoutes(app);

export default app;
