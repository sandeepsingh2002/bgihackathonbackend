import { Router } from 'express';
import * as traceController from './trace.controller';

const router = Router();

router.get('/trace/:traceId', traceController.getTrace);

export default router;
