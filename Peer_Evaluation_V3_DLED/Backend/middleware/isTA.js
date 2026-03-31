export const isTA = (req, res, next) => {
  if (!req.user || !req.user.isTA) {
    return res.status(403).json({ message: "Access denied. TA only." });
  }
  next();
};