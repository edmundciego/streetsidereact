// Append only fixed metric names and durations; never include request data.
function appendServerTiming(res, metrics) {
  if (!res || res.headersSent) return;
  const entries = Object.entries(metrics)
    .filter(([, duration]) => Number.isFinite(duration) && duration >= 0)
    .map(([name, duration]) => `${name};dur=${duration.toFixed(1)}`);
  if (!entries.length) return;
  const existing = res.getHeader("Server-Timing");
  res.setHeader("Server-Timing", [...(existing ? [existing] : []), ...entries].join(", "));
}

module.exports = { appendServerTiming };
