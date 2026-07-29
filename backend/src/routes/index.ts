import { Router } from 'express';
import authRouter from '../modules/auth/auth.controller';
import sensorsRouter from '../modules/sensors/sensors.controller';
import areasRouter from '../modules/areas/areas.controller';

const router = Router();
router.use('/auth', authRouter);
router.use('/sensors', sensorsRouter);
router.use('/areas', areasRouter);

export default router;
