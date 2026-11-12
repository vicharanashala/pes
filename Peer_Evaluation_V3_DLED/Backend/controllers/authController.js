import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { User } from '../models/User.js';
import sendEmail from '../utils/sendEmail.js';
import { Course } from '../models/Course.js';
import emailValidator from 'email-validator';
import { Batch } from '../models/Batch.js';
import { VerificationCode } from '../models/VerificationCode.js';

const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET || 'default_secret', {
    expiresIn: '30d'
  });
};

const generateVerificationCode = () => {
  return Math.floor(1000 + Math.random() * 9000).toString();
};

const validatePassword = (password) => {
  const minLength = 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

  const errors = [];
  
  if (password.length < minLength) {
    errors.push(`Password must be at least ${minLength} characters long`);
  }
  if (!hasUppercase) {
    errors.push('Password must contain at least one uppercase letter');
  }
  if (!hasLowercase) {
    errors.push('Password must contain at least one lowercase letter');
  }
  if (!hasNumber) {
    errors.push('Password must contain at least one number');
  }
  if (!hasSpecialChar) {
    errors.push('Password must contain at least one special character');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

export const sendVerificationCode = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      return res.status(400).json({
        message: 'Password does not meet requirements!',
        errors: passwordValidation.errors
      });
    }

    const emailIsValid = emailValidator.validate(email);
    if (!emailIsValid) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    const validRoles = ['student', 'teacher', 'admin'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ message: 'Invalid role specified' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const verificationCode = generateVerificationCode();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await VerificationCode.deleteMany({ email });

    await VerificationCode.create({
      email,
      code: verificationCode,
      registrationData: {
        name,
        email,
        password: hashedPassword,
        role,
      },
      expiresAt,
    });

    const verificationHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9f9f9;">
        <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #4b3c70; margin: 0; font-size: 28px;">Email Verification</h1>
            <p style="color: #666; margin: 10px 0 0 0; font-size: 16px;">Peer Evaluation System</p>
          </div>
          
          <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h2 style="color: #333; margin: 0 0 15px 0; font-size: 20px;">Hi ${name},</h2>
            <p style="color: #555; line-height: 1.6; margin: 0 0 15px 0;">
              Thank you for registering with the Peer Evaluation System. To complete your registration, please verify your email address using the verification code below:
            </p>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <div style="background-color: #4b3c70; color: white; font-size: 32px; font-weight: bold; padding: 20px; border-radius: 8px; letter-spacing: 8px; display: inline-block;">
              ${verificationCode}
            </div>
          </div>

          <div style="background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="color: #856404; margin: 0; font-size: 14px;">
              <strong>⚠️ Important:</strong> This verification code will expire in 10 minutes. If you didn't request this verification, please ignore this email.
            </p>
          </div>

          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
            <p style="color: #888; font-size: 14px; margin: 0;">
              Best regards,<br/>
              <strong>PES Team</strong>
            </p>
          </div>
        </div>
      </div>
    `;

    await sendEmail(email, 'Email Verification Code - Peer Evaluation System', verificationHtml);

    res.status(200).json({
      message: 'Verification code sent to your email. Please check your inbox.',
      email: email,
      requiresVerification: true
    });

  } catch (error) {
    res.status(500).json({
      message: 'Failed to send verification code',
      error: error.message
    });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({ message: 'Email and verification code are required!' });
    }

    const verificationRecord = await VerificationCode.findOne({ 
      email, 
      code 
    });

    if (!verificationRecord) {
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    if (verificationRecord.expiresAt < new Date()) {
      await VerificationCode.deleteMany({ email });
      
      return res.status(400).json({ 
        message: 'Verification code has expired. Please start registration again.',
        redirectToRegister: true 
      });
    }

    const { registrationData } = verificationRecord;
    
    const existingUser = await User.findOne({ email: registrationData.email });
    if (existingUser) {
      await VerificationCode.deleteOne({ _id: verificationRecord._id });
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    const user = await User.create({
      name: registrationData.name,
      email: registrationData.email,
      password: registrationData.password,
      role: registrationData.role,
      isVerified: true,
    });

    await VerificationCode.deleteOne({ _id: verificationRecord._id });

    const token = generateToken(user._id, user.role);

    const welcomeHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9f9f9;">
        <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #4b3c70; margin: 0; font-size: 28px;">🎉 Welcome to PES!</h1>
            <p style="color: #666; margin: 10px 0 0 0; font-size: 16px;">Peer Evaluation System</p>
          </div>
          
          <div style="background-color: #d4edda; border: 1px solid #c3e6cb; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h2 style="color: #155724; margin: 0 0 15px 0; font-size: 20px;">Registration Successful! ✅</h2>
            <p style="color: #155724; margin: 0;">Your email has been verified and your account has been created successfully.</p>
          </div>

          <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="color: #333; margin: 0 0 15px 0;">Account Details:</h3>
            <ul style="color: #555; line-height: 1.8; margin: 0; padding-left: 20px;">
              <li><strong>Name:</strong> ${user.name}</li>
              <li><strong>Email:</strong> ${user.email}</li>
              <li><strong>Role:</strong> ${user.role.charAt(0).toUpperCase() + user.role.slice(1)}</li>
            </ul>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <p style="color: #555; line-height: 1.6; margin: 0;">
              You can now log in to the Peer Evaluation System and start exploring the features available to you.
            </p>
          </div>

          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
            <p style="color: #888; font-size: 14px; margin: 0;">
              Welcome aboard!<br/>
              <strong>PES Team</strong>
            </p>
          </div>
        </div>
      </div>
    `;

    try {
      await sendEmail(user.email, 'Welcome to Peer Evaluation System! 🎉', welcomeHtml);
    } catch (emailError) {
      console.log('Welcome email failed to send:', emailError.message);
    }

    res.status(201).json({
      message: 'Email verified successfully! Registration completed.',
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
      }
    });

  } catch (error) {
    res.status(500).json({
      message: 'Email verification failed',
      error: error.message
    });
  }
};

export const resendVerificationCode = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ 
        message: 'User already exists with this email. Please login instead.',
        redirectToLogin: true 
      });
    }

    const existingVerification = await VerificationCode.findOne({ email });
    if (!existingVerification) {
      return res.status(400).json({ 
        message: 'No pending registration found for this email. Please start registration again.',
        redirectToRegister: true 
      });
    }

    const verificationCode = generateVerificationCode();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    existingVerification.code = verificationCode;
    existingVerification.expiresAt = expiresAt;
    await existingVerification.save();

    const { registrationData } = existingVerification;
    const verificationHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9f9f9;">
        <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #4b3c70; margin: 0; font-size: 28px;">New Verification Code</h1>
            <p style="color: #666; margin: 10px 0 0 0; font-size: 16px;">Peer Evaluation System</p>
          </div>
          
          <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h2 style="color: #333; margin: 0 0 15px 0; font-size: 20px;">Hi ${registrationData.name},</h2>
            <p style="color: #555; line-height: 1.6; margin: 0 0 15px 0;">
              Here's your new verification code to complete your registration:
            </p>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <div style="background-color: #4b3c70; color: white; font-size: 32px; font-weight: bold; padding: 20px; border-radius: 8px; letter-spacing: 8px; display: inline-block;">
              ${verificationCode}
            </div>
          </div>

          <div style="background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="color: #856404; margin: 0; font-size: 14px;">
              <strong>⚠️ Important:</strong> This verification code will expire in 10 minutes.
            </p>
          </div>

          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
            <p style="color: #888; font-size: 14px; margin: 0;">
              Best regards,<br/>
              <strong>PES Team</strong>
            </p>
          </div>
        </div>
      </div>
    `;

    await sendEmail(email, 'New Verification Code - Peer Evaluation System', verificationHtml);

    console.log(`New verification code sent to ${email}: ${verificationCode}`);

    res.status(200).json({
      message: 'New verification code sent to your email'
    });

  } catch (error) {
    res.status(500).json({
      message: 'Failed to resend verification code',
      error: error.message
    });
  }
};

export const registerUser = async (req, res) => {
  const { name, email, password, role = 'student' } = req.body;

  try {
    const normalizedEmail = email?.trim().toLowerCase();
    if (!name?.trim() || !normalizedEmail || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      return res.status(400).json({
        message: 'Password does not meet requirements!',
        errors: passwordValidation.errors
      });
    }

    const validRoles = ['student', 'teacher', 'admin'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ message: 'Invalid role specified.' });
    }

    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists.' });
    }

    const emailIsValid = emailValidator.validate(normalizedEmail);
    if (!emailIsValid) {
      return res.status(400).json({ message: 'Email address does not exist or is invalid.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role,
      isVerified: true,
    });

    const welcomeHtml = `
      <div style="font-family:Arial,sans-serif; padding:20px;">
        <h2>Welcome to the Peer Evaluation System</h2>
        <p>Hi ${user.name},</p>
        <p>Thank you for registering on the <strong>Peer Evaluation System</strong>.</p>
        <p>Your account has been successfully created with the following details:</p>
        <ul>
          <li><strong>Email:</strong> ${user.email}</li>
          <li><strong>Role:</strong> ${user.role}</li>
        </ul>
        <p>We're excited to have you onboard!</p>
        <br/>
        <p>Best regards,<br/>PES Team</p>
      </div>
    `;

    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      await sendEmail(user.email, 'Welcome to Peer Evaluation System', welcomeHtml);
    }

    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id, user.role),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const loginUser = async (req, res) => {
  const emailAddress = req.body.email?.trim().toLowerCase();
  const { password } = req.body;

  try {
    if (!emailAddress || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: emailAddress });
    
    if (!user) {
      const pendingRegistration = await VerificationCode.findOne({ email: emailAddress });
      if (pendingRegistration) {
        return res.status(400).json({ 
          message: 'Please complete your registration by verifying your email.',
          requiresVerification: true,
          email: emailAddress
        });
      }
      return res.status(400).json({ message: 'User not found.' });
    }

    if (!user.isVerified) {
      const verificationCode = generateVerificationCode();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      await VerificationCode.deleteMany({ email: emailAddress });

      await VerificationCode.create({
        email: emailAddress,
        code: verificationCode,
        registrationData: {
          name: user.name,
          email: user.email,
          password: user.password,
          role: user.role,
        },
        expiresAt,
      });

      const verificationHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Email Verification Required</h2>
          <p>Hi ${user.name},</p>
          <p>Your account needs email verification. Use this code:</p>
          <div style="text-align: center; font-size: 24px; font-weight: bold; padding: 20px; background: #f0f0f0; margin: 20px 0;">
            ${verificationCode}
          </div>
          <p>This code expires in 10 minutes.</p>
        </div>
      `;

      if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
        await sendEmail(emailAddress, 'Email Verification Required', verificationHtml);
      }

      return res.status(400).json({ 
        message: 'Please verify your email. We\'ve sent a verification code to your email.',
        requiresVerification: true,
        email: emailAddress
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid credentials!' });

    res.status(200).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id, user.role)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getProfile = async (req, res) => {
  if (!req.user) return res.status(404).json({ message: 'User not found' });

  res.status(200).json({
    _id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    role: req.user.role,
    isTA: req.user.isTA
  });
};

export const forgotPassword = async (req, res) => {
  const emailAddress = req.body.email?.trim().toLowerCase();

  try {
    if (!emailAddress) {
      return res.status(400).json({ message: 'Email is required.' });
    }

    const user = await User.findOne({ email: emailAddress });
    if (!user) {
      return res.status(404).json({ message: 'No account exists with this email.' });
    }

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return res.status(503).json({
        message: 'Password recovery email is not configured. Please contact an administrator.'
      });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.tokenExpiry = Date.now() + 3600000;
    await user.save();

    const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
    const resetLink = `${clientUrl}/reset-password/${resetToken}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9f9f9;">
        <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          
          <!-- Header -->
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #4b3c70; margin: 0; font-size: 28px;">🔐 Password Reset</h1>
            <p style="color: #666; margin: 10px 0 0 0; font-size: 16px;">Peer Evaluation System</p>
          </div>
          
          <!-- Main Content -->
          <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h2 style="color: #333; margin: 0 0 15px 0; font-size: 20px;">Hi ${user.name || 'User'},</h2>
            <p style="color: #555; line-height: 1.6; margin: 0 0 15px 0;">
              We received a request to reset your password for your Peer Evaluation System account. 
              Click the button below to create a new password.
            </p>
          </div>

          <!-- Reset Button -->
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetLink}" style="
              display: inline-block;
              background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
              color: white;
              padding: 15px 30px;
              text-decoration: none;
              border-radius: 8px;
              font-size: 16px;
              font-weight: 600;
              box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3);
              transition: all 0.2s;
            ">
              Reset My Password
            </a>
          </div>

          <!-- Expiry Warning -->
          <div style="background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="color: #856404; margin: 0; font-size: 14px;">
              <strong>⏰ Important:</strong> This reset link will expire in <strong>1 hour</strong> for security reasons.
            </p>
          </div>

          <!-- Alternative Link -->
          <div style="background-color: #e9ecef; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="color: #6c757d; margin: 0 0 10px 0; font-size: 14px;">
              <strong>Can't click the button?</strong> Copy and paste this link into your browser:
            </p>
            <p style="color: #667eea; word-break: break-all; margin: 0; font-size: 12px;">
              ${resetLink}
            </p>
          </div>

          <!-- Security Notice -->
          <div style="background-color: #d1ecf1; border: 1px solid #bee5eb; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="color: #0c5460; margin: 0; font-size: 14px;">
              <strong>🛡️ Security Notice:</strong> If you didn't request this password reset, please ignore this email. 
              Your account remains secure and no changes will be made.
            </p>
          </div>

          <!-- Footer -->
          <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
            <p style="color: #888; font-size: 14px; margin: 0 0 10px 0;">
              Need help? Contact our support team
            </p>
            <p style="color: #888; font-size: 14px; margin: 0;">
              Best regards,<br/>
              <strong>PES Team</strong>
            </p>
          </div>
          
        </div>
        
        <!-- Footer Disclaimer -->
        <div style="text-align: center; margin-top: 20px;">
          <p style="color: #999; font-size: 12px; margin: 0;">
            This email was sent from an automated system. Please do not reply to this email.
          </p>
        </div>
      </div>
    `;
    await sendEmail(
      user.email,
      'Password Reset for Peer Evaluation System',
      html
    );

    res.status(200).json({ message: 'Reset link sent to your email.' });
  } catch (err) {
    console.error('Password recovery email error:', err.message);
    res.status(500).json({ message: 'Unable to send password recovery email.' });
  }
};

export const resetPassword = async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  try {
    if (!token || !password) {
      return res.status(400).json({ message: 'Reset token and new password are required.' });
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      return res.status(400).json({
        message: 'Password does not meet requirements!',
        errors: passwordValidation.errors
      });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetToken: hashedToken,
      tokenExpiry: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired token!' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    user.password = hashedPassword;
    user.resetToken = null;
    user.tokenExpiry = null;

    await user.save();

    res.status(200).json({ message: 'Password has been reset successfully!' });
  } catch (err) {
    res.status(500).json({ message: 'Server error!' });
  }
};

export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found!' });

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Current password is incorrect!' });

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.status(200).json({ message: 'Password changed successfully! Logging out...' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};
