// Percentile theo nearest-rank trên mảng đã sắp xếp tăng dần.
const percentile = (sorted, p) => sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];

const round1 = (value) => Math.round(value * 10) / 10;

/** Thống kê độ trễ (ms) từ mảng số; mảng rỗng thì các chỉ số là null. */
const computeLatencyStats = (latencies) => {
    if (latencies.length === 0) return { count: 0, avg: null, p50: null, p95: null, max: null };
    const sorted = [...latencies].sort((a, b) => a - b);
    const sum = sorted.reduce((total, value) => total + value, 0);
    return {
        count: sorted.length,
        avg: round1(sum / sorted.length),
        p50: percentile(sorted, 50),
        p95: percentile(sorted, 95),
        max: sorted[sorted.length - 1]
    };
};

module.exports = { computeLatencyStats };
