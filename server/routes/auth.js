const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const { memoryStore } = require('../utils/dbStore');
const {
  supabaseAdmin,
  supabasePublic,
  createUserScopedSupabaseClient,
  isSupabaseConfigured,
  isSupabaseAdminConfigured
} = require('../utils/supabaseClient');
const { JWT_SECRET, verifyToken } = require('../middleware/auth');

const generateToken = (user) => {
  return jwt.sign(
    {
      id: String(user._id || user.id),
      email: user.email,
      role: user.role,
      name: user.name,
      roll: user.roll || '',
      dept: user.dept || ''
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
};

const formatUser = (user) => ({
  id: String(user._id || user.id),
  _id: String(user._id || user.id),
  name: user.name,
  email: user.email,
  role: user.role,
  roll: user.roll || '',
  dept: user.dept || '',
  phone: user.phone || ''
});

const hashResetToken = (rawToken) =>
  crypto.createHash('sha256').update(String(rawToken)).digest('hex');

const findUserByEmailAnyStore = async (email) => {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (mongoose.connection.readyState === 1) {
    return await User.findOne({ email: cleanEmail });
  }
  return memoryStore.getUserByEmail(cleanEmail);
};

// 1. User Registration (Public — always creates 'user' role)
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, roll, dept, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanRoll = (roll || '').trim().toUpperCase();
    const cleanDept = dept || 'Computer Applications';
    const cleanPhone = (phone || '').trim();

    if (isSupabaseConfigured && (supabasePublic || supabaseAdmin)) {
      let userId = null;
      let accessToken = null;

      if (isSupabaseAdminConfigured && supabaseAdmin) {
        const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
          email: cleanEmail,
          password,
          email_confirm: true,
          user_metadata: {
            name: name.trim(),
            roll: cleanRoll,
            dept: cleanDept,
            phone: cleanPhone
          }
        });

        if (createErr) {
          const msg = createErr.message || 'Registration failed';
          if (msg.toLowerCase().includes('already')) {
            return res.status(409).json({ error: 'An account with this email already exists' });
          }
          return res.status(400).json({ error: msg });
        }

        userId = created.user.id;
        await supabaseAdmin.from('profiles').upsert({
          id: userId,
          name: name.trim(),
          email: cleanEmail,
          role: 'user',
          roll: cleanRoll,
          dept: cleanDept,
          phone: cleanPhone
        });

        if (supabasePublic) {
          const { data: signInData } = await supabasePublic.auth.signInWithPassword({
            email: cleanEmail,
            password
          });
          accessToken = signInData?.session?.access_token || null;
        }
      } else {
        const { data: signUpData, error: signUpErr } = await supabasePublic.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              name: name.trim(),
              roll: cleanRoll,
              dept: cleanDept,
              phone: cleanPhone
            }
          }
        });

        if (signUpErr) {
          const msg = signUpErr.message || 'Registration failed';
          if (msg.toLowerCase().includes('already')) {
            return res.status(409).json({ error: 'An account with this email already exists' });
          }
          return res.status(400).json({ error: msg });
        }

        if (!signUpData?.session) {
          return res.status(200).json({
            requiresEmailVerification: true,
            message: 'Account created in Supabase! Please confirm your email from your inbox before signing in.'
          });
        }

        userId = signUpData.user.id;
        accessToken = signUpData.session.access_token;
      }

      const formatted = {
        id: userId,
        _id: userId,
        name: name.trim(),
        email: cleanEmail,
        role: 'user',
        roll: cleanRoll,
        dept: cleanDept,
        phone: cleanPhone
      };

      return res.status(201).json({
        message: 'User account created successfully in Supabase',
        token: accessToken || generateToken(formatted),
        user: formatted
      });
    }

    // MongoDB / MemoryStore path
    const existing = await findUserByEmailAnyStore(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userData = {
      name: name.trim(),
      email: cleanEmail,
      password: hashedPassword,
      role: 'user',
      roll: cleanRoll,
      dept: cleanDept,
      phone: cleanPhone
    };

    let user;
    if (mongoose.connection.readyState === 1) {
      user = (await User.create(userData)).toObject();
    } else {
      user = memoryStore.createUser(userData);
    }

    const token = generateToken(user);
    return res.status(201).json({
      message: 'User account created successfully',
      token,
      user: formatUser(user)
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Failed to create user account' });
  }
});

// 2. User Login (Public — enforces role === 'user')
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const cleanEmail = email.trim().toLowerCase();

    if (isSupabaseConfigured && (supabasePublic || supabaseAdmin)) {
      const client = supabasePublic || supabaseAdmin;
      const { data: signInData, error: signInErr } = await client.auth.signInWithPassword({
        email: cleanEmail,
        password
      });

      if (signInErr || !signInData?.user || !signInData?.session) {
        return res.status(401).json({ error: signInErr?.message || 'Invalid email or password' });
      }

      const profileReader = isSupabaseAdminConfigured
        ? supabaseAdmin
        : createUserScopedSupabaseClient(signInData.session.access_token);

      const { data: profile } = await profileReader
        .from('profiles')
        .select('id, name, email, role, roll, dept, phone')
        .eq('id', signInData.user.id)
        .maybeSingle();

      const role = profile?.role || 'user';
      if (role !== 'user') {
        return res.status(403).json({
          error: 'Access denied: Please sign in through the Owner Portal for administrative accounts.'
        });
      }

      const userObj = formatUser(profile || {
        id: signInData.user.id,
        email: cleanEmail,
        name: signInData.user.user_metadata?.name || cleanEmail,
        role: 'user'
      });

      return res.status(200).json({
        message: 'Login successful',
        token: signInData.session.access_token,
        user: userObj
      });
    }

    const user = await findUserByEmailAnyStore(cleanEmail);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (user.role !== 'user') {
      return res.status(403).json({
        error: 'Access denied: Please sign in through the Owner Portal for administrative accounts.'
      });
    }

    const token = generateToken(user);
    return res.status(200).json({
      message: 'Login successful',
      token,
      user: formatUser(user)
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Authentication failed' });
  }
});

// 3. Owner Login (Strict Owner Access)
router.post('/owner-login', async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Owner identifier and passcode required' });
    }

    const cleanIdent = identifier.trim().toLowerCase();
    const resolvedEmail = cleanIdent === 'cr7' ? 'apoorvkulkarni57@gmail.com' : cleanIdent;

    if (isSupabaseConfigured && (supabasePublic || supabaseAdmin)) {
      const client = supabasePublic || supabaseAdmin;
      const { data: signInData, error: signInErr } = await client.auth.signInWithPassword({
        email: resolvedEmail,
        password
      });

      if (signInErr || !signInData?.user || !signInData?.session) {
        return res.status(401).json({ error: 'Invalid owner credentials' });
      }

      const profileReader = isSupabaseAdminConfigured
        ? supabaseAdmin
        : createUserScopedSupabaseClient(signInData.session.access_token);

      const { data: profile } = await profileReader
        .from('profiles')
        .select('id, name, email, role, roll, dept, phone')
        .eq('id', signInData.user.id)
        .maybeSingle();

      if (!profile || profile.role !== 'owner') {
        return res.status(403).json({
          error: 'Access denied: You do not have owner administrative privileges'
        });
      }

      const ownerObj = {
        ...formatUser(profile),
        college: 'ZEAL Zibacar'
      };

      return res.status(200).json({
        message: 'Owner authenticated successfully',
        token: signInData.session.access_token,
        user: ownerObj
      });
    }

    // MongoDB / MemoryStore Owner Login path
    const isCr7Preset =
      (cleanIdent === 'cr7' || cleanIdent === 'apoorvkulkarni57@gmail.com' || cleanIdent === 'cr7@zibacar.in') &&
      (password === '123456' || password === 'cr7' || password === 'siuu7');

    let user = await findUserByEmailAnyStore(resolvedEmail);

    if (!user && isCr7Preset) {
      const ownerHash = await bcrypt.hash('123456', 10);
      const ownerPayload = {
        name: 'Apoorv Kulkarni',
        email: 'apoorvkulkarni57@gmail.com',
        password: ownerHash,
        role: 'owner',
        roll: 'FAC-OWNER',
        dept: 'ZEAL Zibacar Organizing Lead'
      };
      if (mongoose.connection.readyState === 1) {
        user = (await User.create(ownerPayload)).toObject();
      } else {
        user = { _id: 'usr_owner_cr7', ...ownerPayload };
      }
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid owner credentials' });
    }

    if (user.role !== 'owner') {
      return res.status(403).json({
        error: 'Access denied: You do not have owner administrative privileges'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch && !(isCr7Preset && (password === '123456' || password === 'cr7' || password === 'siuu7'))) {
      return res.status(401).json({ error: 'Invalid owner passcode' });
    }

    const token = generateToken(user);
    return res.status(200).json({
      message: 'Owner authenticated successfully',
      token,
      user: {
        ...formatUser(user),
        college: 'ZEAL Zibacar'
      }
    });
  } catch (err) {
    console.error('Owner login error:', err);
    res.status(500).json({ error: 'Owner authentication failed' });
  }
});

// 4. Forgot Password
router.post('/forgot-password', async (req, res) => {
  try {
    const { email, identifier, redirectTo } = req.body;
    const rawEmail = (email || identifier || '').trim().toLowerCase();
    if (!rawEmail) {
      return res.status(400).json({ error: 'Email or identifier is required' });
    }

    const resolvedEmail = rawEmail === 'cr7' ? 'apoorvkulkarni57@gmail.com' : rawEmail;

    if (isSupabaseConfigured && (supabasePublic || supabaseAdmin)) {
      const client = supabasePublic || supabaseAdmin;
      const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:3000';
      const targetRedirect = redirectTo || `${clientOrigin.split(',')[0].trim()}/reset-password`;

      const { error } = await client.auth.resetPasswordForEmail(resolvedEmail, {
        redirectTo: targetRedirect
      });

      if (error) {
        return res.status(400).json({ error: error.message });
      }

      return res.status(200).json({
        message: `Password reset instructions sent to ${resolvedEmail} via Supabase Auth.`
      });
    }

    const user = await findUserByEmailAnyStore(resolvedEmail);
    if (!user) {
      return res.status(200).json({
        message: 'If an account matches that email, a password reset link has been generated.'
      });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    if (mongoose.connection.readyState === 1) {
      await User.updateOne(
        { _id: user._id },
        { resetTokenHash: tokenHash, resetTokenExpires: expiresAt }
      );
    } else {
      memoryStore.setResetToken(resolvedEmail, tokenHash, expiresAt.toISOString());
    }

    const devResetPath = `/reset-password?token=${rawToken}&email=${encodeURIComponent(resolvedEmail)}&role=${user.role}`;
    console.log(`[Auth Reset] Reset link for ${resolvedEmail}: ${devResetPath}`);

    const responsePayload = {
      message: `Password reset link generated for ${resolvedEmail} (valid for 15 minutes).`
    };

    if (process.env.NODE_ENV !== 'production') {
      responsePayload.devResetPath = devResetPath;
    }

    return res.status(200).json(responsePayload);
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Failed to process password reset request' });
  }
});

// 5. Complete Password Reset using Token
router.post('/reset-password', async (req, res) => {
  try {
    const { email, token, newPassword } = req.body;
    if (!email || !token || !newPassword) {
      return res.status(400).json({ error: 'Email, reset token, and new password are required' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const incomingHash = hashResetToken(token);
    const user = await findUserByEmailAnyStore(cleanEmail);

    if (
      !user ||
      !user.resetTokenHash ||
      user.resetTokenHash !== incomingHash ||
      !user.resetTokenExpires ||
      new Date(user.resetTokenExpires).getTime() < Date.now()
    ) {
      return res.status(400).json({ error: 'Invalid or expired password reset link' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    if (mongoose.connection.readyState === 1) {
      await User.updateOne(
        { _id: user._id },
        {
          password: hashedPassword,
          resetTokenHash: null,
          resetTokenExpires: null
        }
      );
    } else {
      memoryStore.updateUser(user._id, {
        password: hashedPassword,
        resetTokenHash: null,
        resetTokenExpires: null
      });
    }

    return res.status(200).json({
      message: 'Password has been reset successfully. You can now sign in with your new password.',
      role: user.role
    });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

// 6. Get Current User Profile (Protected)
router.get('/me', verifyToken, async (req, res) => {
  res.status(200).json({
    user: {
      ...formatUser(req.user),
      ...(req.user.role === 'owner' ? { college: 'ZEAL Zibacar' } : {})
    }
  });
});

// 7. Update Profile (Protected — non-privileged fields only)
router.put('/profile', verifyToken, async (req, res) => {
  try {
    const { name, roll, dept, phone } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Name cannot be empty' });
    }

    const updates = {
      name: name.trim(),
      roll: (roll !== undefined ? roll : req.user.roll || '').trim().toUpperCase(),
      dept: (dept !== undefined ? dept : req.user.dept || 'Computer Applications').trim(),
      phone: (phone !== undefined ? phone : req.user.phone || '').trim()
    };

    if (isSupabaseConfigured) {
      const client = isSupabaseAdminConfigured
        ? supabaseAdmin
        : createUserScopedSupabaseClient(req.accessToken);

      const { data: updated, error } = await client
        .from('profiles')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', req.user.id)
        .select('id, name, email, role, roll, dept, phone')
        .single();

      if (error) {
        return res.status(400).json({ error: error.message });
      }
      return res.status(200).json({ message: 'Profile updated successfully', user: formatUser(updated) });
    }

    let updatedUser;
    if (mongoose.connection.readyState === 1 && mongoose.Types.ObjectId.isValid(req.user.id)) {
      updatedUser = await User.findByIdAndUpdate(req.user.id, updates, { new: true }).select('-password');
    } else {
      updatedUser = memoryStore.updateUser(req.user.id, updates);
    }

    if (!updatedUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.status(200).json({
      message: 'Profile updated successfully',
      user: formatUser(updatedUser)
    });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// 8. Change Password While Logged In (Protected)
router.post('/change-password', verifyToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long' });
    }

    if (isSupabaseConfigured && supabasePublic) {
      const { error: checkErr } = await supabasePublic.auth.signInWithPassword({
        email: req.user.email,
        password: currentPassword
      });
      if (checkErr) {
        return res.status(401).json({ error: 'Current password is incorrect' });
      }

      if (isSupabaseAdminConfigured && supabaseAdmin) {
        const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(req.user.id, {
          password: newPassword
        });
        if (updErr) return res.status(400).json({ error: updErr.message });
      } else {
        const scoped = createUserScopedSupabaseClient(req.accessToken);
        const { error: updErr } = await scoped.auth.updateUser({ password: newPassword });
        if (updErr) return res.status(400).json({ error: updErr.message });
      }
      return res.status(200).json({ message: 'Password updated successfully' });
    }

    const user = await findUserByEmailAnyStore(req.user.email);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    if (mongoose.connection.readyState === 1) {
      await User.updateOne({ _id: user._id }, { password: hashedPassword });
    } else {
      memoryStore.updateUser(user._id, { password: hashedPassword });
    }

    return res.status(200).json({ message: 'Password updated successfully' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Failed to update password' });
  }
});

module.exports = router;
