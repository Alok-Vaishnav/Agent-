export function getHealth(_req, res) {
  res.status(200).json({
    status: 'ok',
    message: 'AI Code Fix Agent backend is running',
  });
}
