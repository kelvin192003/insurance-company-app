import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { createNotification } from './notificationController';

export const register = async (req: Request, res: Response) => {
  try {
    const { email, password, full_name, phone } = req.body;
    
    // Validate input
    if (!email || !password || !full_name) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    
    // Check if user exists
    const existing = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );
    
    if (existing.rows.length > 0) {
      return res.status(400).json({ message: 'Email already registered' });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Create user - include phone number
    const result = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, phone, role) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING id, email, full_name, phone, role`,
      [email, hashedPassword, full_name, phone || null, 'user']
    );
    
    const user = result.rows[0];
    const userId = user.id;
    
    // ========== CREATE NOTIFICATIONS FOR NEW USER ==========
    
    // 1. Notify all admin users about new registration
    const admins = await pool.query(
      `SELECT id FROM users WHERE role = 'admin'`
    );
    
    for (const admin of admins.rows) {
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
          userPhone: phone,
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
    
    // Generate token with user info
    const token = jwt.sign(
      { 
        id: userId, 
        email, 
        full_name, 
        phone: phone || null,
        role: 'user' 
      },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '7d' }
    );
    
    res.status(201).json({
      message: 'Registration successful',
      token,
      user: { 
        id: userId, 
        email, 
        full_name, 
        phone: phone || null,
        role: 'user' 
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    
    console.log('=== LOGIN ATTEMPT ===');
    console.log('Email:', email);
    console.log('Password entered:', password);
    
    const users = await pool.query(
      'SELECT id, email, full_name, password_hash, role FROM users WHERE email = $1',
      [email]
    );
    
    console.log('User found:', users.rows.length > 0);
    
    if (users.rows.length === 0) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    const user = users.rows[0];
    console.log('Stored hash:', user.password_hash);
    
    const isValid = await bcrypt.compare(password, user.password_hash);
    console.log('Password match result:', isValid);
    
    if (!isValid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    // Update last login
    await pool.query(
      'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1',
      [user.id]
    );
    
    const token = jwt.sign(
      { 
        id: user.id, 
        email: user.email, 
        full_name: user.full_name, 
        role: user.role 
      },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '7d' }
    );
    
    console.log('Login successful for:', email);
    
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
    
    const users = await pool.query(
      'SELECT id, email, full_name, phone, role FROM users WHERE id = $1',
      [userId]
    );
    
    const user = users.rows[0];
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ 
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        phone: user.phone,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};