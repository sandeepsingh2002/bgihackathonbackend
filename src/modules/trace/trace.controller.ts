import { Response } from 'express';
import { Request } from 'express';
import * as traceService from './trace.service';

export const getTrace = async (req: Request, res: Response): Promise<void> => {
  try {
    const traceId = Array.isArray(req.params.traceId) ? req.params.traceId[0] : req.params.traceId;
    const data = await traceService.getPublicTrace(traceId);
    res.status(200).json(data);
  } catch (error: any) {
    res.status(404).json({
      error: error.message || 'Trace not found',
    });
  }
};
