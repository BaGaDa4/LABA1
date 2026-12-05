const state = { queries: 0, totalMs: 0, errors: 0 };

module.exports = {
  recordQuery(ms) { state.queries++; state.totalMs += ms; },
  recordError() { state.errors++; },
  snapshot() {
    return {
      queries: state.queries,
      avgTime: state.queries ? Number((state.totalMs / state.queries).toFixed(2)) : 0,
      errors: state.errors,
    };
  },
};