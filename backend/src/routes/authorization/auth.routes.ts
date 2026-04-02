import express from 'express';

import { registerUser,loginUser,sendOtpEmail,verifyOtp, forgotPassword, resetPassword ,addTA,getAllTAs, deleteTA} from '../../controllers/authorization/auth.controller.ts';

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/send', sendOtpEmail);
router.post('/verify', verifyOtp);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post("/add-ta", addTA);
router.get("/all-tas",getAllTAs);
router.delete("/delete-ta/:id",deleteTA);
export default router;


