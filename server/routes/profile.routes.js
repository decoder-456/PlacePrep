import { Router } from "express";
import * as profileController from "../controllers/profile.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { uploadResumeMiddleware } from "../middleware/upload.middleware.js";
import fs from "fs";

const router = Router();

router.get("/seniors", profileController.getSeniors);
router.get("/seniors/:id", profileController.getSeniorById);

router.get("/me", authenticate, profileController.getMyProfile);
router.put("/me", authenticate, profileController.updateMyProfile);

// Resume upload, visibility toggle, and delete (available to every logged-in role)
router.post(
  "/me/resume",
  authenticate,
  uploadResumeMiddleware,
  profileController.uploadMyResume,
);
router.patch(
  "/me/resume/visibility",
  authenticate,
  profileController.toggleResumeVisibility,
);
router.delete("/me/resume", authenticate, profileController.deleteMyResume);

// View another user's public resume (or own/admin)
router.get("/:userId/resume", authenticate, profileController.getUserResume);

router.post("/cp-handles", authenticate, profileController.saveCpHandles);
router.get(
  "/compare/:seniorId",
  authenticate,
  profileController.compareProfiles,
);

router.post("/log-error", (req, res) => {
  fs.appendFileSync("frontend-error.log", JSON.stringify(req.body) + "\n");
  res.send("ok");
});

export default router;
