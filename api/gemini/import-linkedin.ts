import express from 'express';
import { createVercelPostApp, handleImportLinkedIn } from '../../server/handlers.ts';

export const config = {
  api: {
    bodyParser: false,
  },
};

const jsonParser = express.json({ limit: '512kb' });

const parseJsonIfNeeded: express.RequestHandler = (req, res, next) => {
  if (
    req.body &&
    typeof req.body === 'object' &&
    Object.keys(req.body as Record<string, unknown>).length > 0
  ) {
    next();
    return;
  }
  jsonParser(req, res, next);
};

export default createVercelPostApp([parseJsonIfNeeded], handleImportLinkedIn);
