/**
 * Role-based access control middleware.
 * Use after authenticate middleware.
 */

/**
 * Require specific roles (OR logic — any matching role grants access).
 * @param {...string} roles - Allowed roles
 */
export const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${roles.join(' or ')}`,
      });
    }
    return next();
  };
};

/**
 * Require 'senior' or 'admin' role.
 */
export const requireSenior = requireRole('senior', 'admin');

/**
 * Require 'admin' role.
 */
export const requireAdmin = requireRole('admin');

/**
 * Allow only own resource or admin.
 */
export const requireOwnership = (Model, paramName = "id", ownerField = "author") => 
  async (req, res, next) => {
    try {
      const doc = await Model.findById(req.params[paramName]);
      if (!doc) return res.status(404).json({ success: false, message: "Not found" });
      if (doc[ownerField]?.toString() !== req.user._id.toString() 
          && req.user.role !== "admin") {
        return res.status(403).json({ success: false, message: "You can only modify your own content" });
      }
      req.resource = doc;
      next();
    } catch (err) {
      next(err);
    }
  };

/**
 * Verified email required.
 */
export const requireVerified = (req, res, next) => {
  if (!req.user?.isVerified) {
    return res.status(403).json({
      success: false,
      message: 'Please verify your email address before accessing this resource',
    });
  }
  return next();
};
