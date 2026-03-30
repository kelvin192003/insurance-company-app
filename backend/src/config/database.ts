import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

export const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '0111049027',
  database: process.env.DB_NAME || 'insurance_applications',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

export const initDatabase = async () => {
  try {
    const connection = await pool.getConnection();
    console.log('✅ MySQL Database connected successfully');
    
    // Test query to show current database
    const [result] = await connection.execute('SELECT DATABASE() as current_db');
    console.log('Current database:', (result as any)[0].current_db);
    
    // Show all tables
    const [tables] = await connection.execute('SHOW TABLES');
    console.log('Tables in database:', tables);
    
    connection.release();
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    process.exit(1);
  }
};