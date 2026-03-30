import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { createNotification } from './notificationController';

export const register = async (req: Request, res: Response) => {
  try {
    const { email, password, full_name } = req.body;
    
    // Validate input
    if (!email || !password || !full_name) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    
    // Check if user exists
    const [existing] = await pool.execute(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );
    
    if ((existing as any[]).length > 0) {
      return res.status(400).json({ message: 'Email already registered' });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Create user
    const [result] = await pool.execute(
      'INSERT INTO users (email, password_hash, full_name, role) VALUES (?, ?, ?, ?)',
      [email, hashedPassword, full_name, 'user']
    );
    
    const userId = (result as any).insertId;
    
    // ========== CREATE NOTIFICATIONS FOR NEW USER ==========
    
    // 1. Notify all admin users about new registration
    const [admins] = await pool.execute(
      'SELECT id FROM users WHERE role = "admin"'
    );
    
    for (const admin of admins as any[]) {
      await createNotification(
        admin.id,
        'New User Registered',
        `${full_name} (${email}) has registered on the platform`,
        'info',
        '/admin/users',
        { 
          userId: userId, 
          userName: full_name,
          userEmail: email,
          registeredAt: new Date().toISOString()
        },
        'new_user'
      );
    }
    
    // 2. Welcome notification for new user
    await createNotification(
      userId,
      'Welcome to NIC Application Management System',
      `Welcome ${full_name}! Thank you for registering. Please complete your application to get started.`,
      'success',
      '/personal-details',
      { 
        userId: userId,
        registeredAt: new Date().toISOString()
      },
      'system_update'
    );
    
    console.log(`✅ Notifications created for new user: ${full_name} (ID: ${userId})`);
    
    // Generate token with role
    const token = jwt.sign(
      { 
        id: userId, 
        email, 
        full_name, 
        role: 'user' 
      },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '7d' }
    );
    
    res.status(201).json({
      message: 'Registration successful',
      token,
      user: { id: userId, email, full_name, role: 'user' }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    
    // Validate input
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    
    // Get user
    const [users] = await pool.execute(
      'SELECT id, email, full_name, password_hash, role FROM users WHERE email = ?',
      [email]
    );
    
    const user = (users as any[])[0];
    
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    // Verify password
    const isValid = await bcrypt.compare(password, user.password_hash);
    
    if (!isValid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    // Generate token with ALL user information INCLUDING role
    const token = jwt.sign(
      { 
        id: user.id, 
        email: user.email, 
        full_name: user.full_name, 
        role: user.role  // CRITICAL: Make sure role is included
      },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '7d' }
    );
    
    console.log('✅ Login successful - Token created for user:', {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role
    });
    
    res.json({
      message: 'Login successful',
      token,
      user: { 
        id: user.id, 
        email: user.email, 
        full_name: user.full_name, 
        role: user.role 
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getMe = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }
    
    const [users] = await pool.execute(
      'SELECT id, email, full_name, role FROM users WHERE id = ?',
      [userId]
    );
    
    const user = (users as any[])[0];
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ user });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};