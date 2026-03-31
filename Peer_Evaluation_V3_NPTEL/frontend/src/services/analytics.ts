export const getAnalytics = async () => {
  const res = await fetch("http://localhost:5000/api/analytics/overview");
  return res.json();
};