export function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'The requested resource was not found.',
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err?.code === 11000) {
    return res.status(409).json({
      error: 'A record with that value already exists.',
    });
  }

  if (err?.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Submitted data failed validation.',
    });
  }

  if (err?.name === 'CastError') {
    return res.status(404).json({
      error: 'The requested resource was not found.',
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Malformed JSON request body.',
    });
  }

  // Log only safe summary without secrets or request bodies
  console.error('Unhandled server error:', err?.message || 'Unknown error');
  return res.status(500).json({
    error: 'Something went wrong on our end. Please try again in a moment.',
  });
}
