import { Router } from 'express';
import authRouter from '../modules/auth/auth.controller';
import sensorsRouter from '../modules/sensors/sensors.controller';
import areasRouter from '../modules/areas/areas.controller';
import iotRouter from '../modules/iot/iot.controller';
import tracksRouter from '../modules/tracks/tracks.controller';
import satellitesRouter from '../modules/satellites/satellites.controller';
import alertsRouter from '../modules/alerts/alerts.controller';
import alertRulesRouter from '../modules/alerts/alert-rules.controller';
import aiRouter from '../modules/ai/ai.controller';
import graphRouter from '../modules/graph/graph.controller';
import ingestRouter from '../modules/ingest/ingest.controller';

const router = Router();
router.use('/auth', authRouter);
router.use('/sensors', sensorsRouter);
router.use('/areas', areasRouter);
router.use('/iot', iotRouter);
router.use('/tracks', tracksRouter);
router.use('/satellites', satellitesRouter);
router.use('/alerts', alertsRouter);
router.use('/alert-rules', alertRulesRouter);
router.use('/ai', aiRouter);
router.use('/graph', graphRouter);
router.use('/ingest', ingestRouter);

export default router;
