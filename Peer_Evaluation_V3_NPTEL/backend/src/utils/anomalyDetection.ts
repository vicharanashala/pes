export const detectAnomalies = (marks: number[]) => {
  if (!marks || marks.length === 0) {
    return {
      mean: 0,
      stdDev: 0,
      isAnomaly: false,
      thresholdMultiplier: 2,
      lowerBound: 0,
      upperBound: 0,
    };
  }

  const mean = marks.reduce((a, b) => a + b, 0) / marks.length;

  const variance =
    marks.reduce((sum, mark) => sum + Math.pow(mark - mean, 2), 0) /
    marks.length;

  const stdDev = Math.sqrt(variance);

  // Use a tighter threshold for small arrays where outliers are harder to catch.
  // n <= 4: highly sensitive, n <= 6: moderately sensitive, else default.
  const thresholdMultiplier =
    marks.length <= 4 ? 1 : marks.length <= 6 ? 1.5 : 2;
  const lowerBound = mean - thresholdMultiplier * stdDev;
  const upperBound = mean + thresholdMultiplier * stdDev;

  const isAnomaly = marks.some(
    (mark) => mark > upperBound || mark < lowerBound
  );

  return {
    mean,
    stdDev,
    isAnomaly,
    thresholdMultiplier,
    lowerBound,
    upperBound,
  };
};