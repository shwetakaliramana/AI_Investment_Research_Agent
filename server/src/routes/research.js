import express from 'express';
import { runResearchGraph, setEmitter, removeEmitter } from '../graph/researchGraph.js';

const router = express.Router();

/**
 * GET /api/research?company=Apple
 * Streams research results via Server-Sent Events (SSE)
 */
router.get('/research', async (req, res) => {
  const company = req.query.company?.trim();

  if (!company) {
    return res.status(400).json({ error: 'Company name is required' });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is not configured. Please set it in server/.env' });
  }

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
  res.flushHeaders();

  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  // SSE emit helper
  const emit = (event, data) => {
    try {
      res.write(`data: ${JSON.stringify({ event, ...data })}\n\n`);
    } catch (e) {
      // Client disconnected
    }
  };

  // Register emitter for this request
  setEmitter(requestId, emit);

  // Handle client disconnect
  req.on('close', () => {
    removeEmitter(requestId);
  });

  try {
    emit('status', { message: 'Research initiated', company });

    await runResearchGraph(company, requestId);

    emit('done', { requestId });
  } catch (error) {
    console.error('Research graph error:', error);
    emit('error', {
      message: error.message || 'An unexpected error occurred',
      node: 'system'
    });
    emit('done', { requestId, error: true });
  } finally {
    removeEmitter(requestId);
    res.end();
  }
});

export default router;
