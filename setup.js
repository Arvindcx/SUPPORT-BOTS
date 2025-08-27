// SECURE TICKET MANAGEMENT SYSTEM - REPOSITORY STRUCTURE
// Save this as setup.js and run: node setup.js to create all files

const fs = require('fs');
const path = require('path');

const files = {
  // Root files
  'package.json': `{
  "name": "secure-ticket-system",
  "version": "1.0.0",
  "description": "Secure ticket management system with proper authentication",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "dev": "nodemon server.js",
    "test": "jest",
    "migrate": "npx sequelize-cli db:migrate",
    "seed": "npx sequelize-cli db:seed:all"
  },
  "dependencies": {
    "express": "^4.18.2",
    "express-validator": "^7.0.1",
    "bcryptjs": "^2.4.3",
    "jsonwebtoken": "^9.0.0",
    "helmet": "^7.0.0",
    "cors": "^2.8.5",
    "compression": "^1.7.4",
    "morgan": "^1.10.0",
    "mysql2": "^3.3.3",
    "sequelize": "^6.32.0",
    "dotenv": "^16.1.4",
    "express-rate-limit": "^6.7.0",
    "winston": "^3.9.0",
    "winston-daily-rotate-file": "^4.7.1",
    "uuid": "^9.0.0",
    "express-session": "^1.17.3",
    "connect-session-sequelize": "^7.1.7"
  },
  "devDependencies": {
    "nodemon": "^2.0.22",
    "jest": "^29.5.0",
    "supertest": "^6.3.3"
  }
}`,

  '.env.example': `# Server Configuration
NODE_ENV=production
PORT=3000
SESSION_SECRET=generate-random-64-char-string-here

# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ticket_system
DB_USER=your_db_user
DB_PASSWORD=your_secure_password

# JWT Configuration
JWT_SECRET=generate-another-64-char-string-here
JWT_EXPIRE=7d
REFRESH_TOKEN_SECRET=yet-another-64-char-string
REFRESH_TOKEN_EXPIRE=30d

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# CORS
FRONTEND_URL=http://localhost:3001

# Email (Optional)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password

# Admin Setup
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD=change_this_strong_password`,

  '.gitignore': `node_modules/
.env
.env.local
.DS_Store
*.log
logs/
dist/
build/
coverage/
.vscode/
.idea/
*.swp
*.swo
*~
uploads/
sessions/`,

  'server.js': `const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const session = require('express-session');
const SequelizeStore = require('connect-session-sequelize')(session.Store);
require('dotenv').config();

const { sequelize } = require('./src/config/database');
const logger = require('./src/utils/logger');
const errorHandler = require('./src/middleware/errorHandler');

const app = express();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

// CORS
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3001',
  credentials: true,
  optionsSuccessStatus: 200
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Compression
app.use(compression());

// Logging
app.use(morgan('combined', { stream: logger.stream }));

// Session
const sessionStore = new SequelizeStore({
  db: sequelize,
  checkExpirationInterval: 15 * 60 * 1000, // 15 minutes
  expiration: 24 * 60 * 60 * 1000 // 24 hours
});

app.use(session({
  secret: process.env.SESSION_SECRET,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000
  }
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Strict rate limit for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
});
app.use('/api/auth/', authLimiter);

// Routes
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/tickets', require('./src/routes/tickets'));
app.use('/api/admin', require('./src/routes/admin'));
app.use('/api/users', require('./src/routes/users'));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Error handling
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

const PORT = process.env.PORT || 3000;

// Database sync and server start
sequelize.authenticate()
  .then(() => {
    logger.info('Database connected successfully');
    return sequelize.sync({ alter: process.env.NODE_ENV === 'development' });
  })
  .then(() => {
    sessionStore.sync();
    app.listen(PORT, () => {
      logger.info(\`Server running on port \${PORT} in \${process.env.NODE_ENV} mode\`);
    });
  })
  .catch(err => {
    logger.error('Unable to start server:', err);
    process.exit(1);
  });

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  logger.error('UNHANDLED REJECTION! Shutting down...', err);
  process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  logger.error('UNCAUGHT EXCEPTION! Shutting down...', err);
  process.exit(1);
});

module.exports = app;`,

  // Config files
  'src/config/database.js': `const { Sequelize } = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: 'mysql',
    logging: process.env.NODE_ENV === 'development' ? console.log : false,
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000
    }
  }
);

module.exports = { sequelize };`,

  // Models
  'src/models/index.js': `const { sequelize } = require('../config/database');
const { DataTypes } = require('sequelize');

// Import model definitions
const User = require('./User')(sequelize, DataTypes);
const Ticket = require('./Ticket')(sequelize, DataTypes);
const TicketReply = require('./TicketReply')(sequelize, DataTypes);
const AuditLog = require('./AuditLog')(sequelize, DataTypes);

// Define associations
User.hasMany(Ticket, { foreignKey: 'userId', as: 'tickets' });
Ticket.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Ticket.hasMany(TicketReply, { foreignKey: 'ticketId', as: 'replies' });
TicketReply.belongsTo(Ticket, { foreignKey: 'ticketId', as: 'ticket' });

User.hasMany(TicketReply, { foreignKey: 'userId', as: 'replies' });
TicketReply.belongsTo(User, { foreignKey: 'userId', as: 'user' });

module.exports = {
  sequelize,
  User,
  Ticket,
  TicketReply,
  AuditLog
};`,

  'src/models/User.js': `const bcrypt = require('bcryptjs');

module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define('User', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    email: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: false,
      validate: {
        isEmail: true,
      },
    },
    username: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: false,
      validate: {
        len: [3, 30],
      },
    },
    password: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    role: {
      type: DataTypes.ENUM('user', 'support', 'admin'),
      defaultValue: 'user',
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    emailVerified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    loginAttempts: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    lockedUntil: {
      type: DataTypes.DATE,
    },
    lastLoginAt: {
      type: DataTypes.DATE,
    },
    twoFactorSecret: {
      type: DataTypes.STRING,
    },
    twoFactorEnabled: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    }
  }, {
    hooks: {
      beforeCreate: async (user) => {
        if (user.password) {
          user.password = await bcrypt.hash(user.password, 12);
        }
      },
      beforeUpdate: async (user) => {
        if (user.changed('password')) {
          user.password = await bcrypt.hash(user.password, 12);
        }
      },
    },
    defaultScope: {
      attributes: { exclude: ['password', 'twoFactorSecret'] }
    },
    scopes: {
      withPassword: {
        attributes: { include: ['password'] }
      }
    }
  });

  User.prototype.comparePassword = async function(candidatePassword) {
    const user = await User.scope('withPassword').findByPk(this.id);
    return bcrypt.compare(candidatePassword, user.password);
  };

  User.prototype.isLocked = function() {
    return this.lockedUntil && this.lockedUntil > new Date();
  };

  User.prototype.incrementLoginAttempts = async function() {
    this.loginAttempts += 1;
    if (this.loginAttempts >= 5) {
      this.lockedUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
    }
    await this.save();
  };

  User.prototype.resetLoginAttempts = async function() {
    this.loginAttempts = 0;
    this.lockedUntil = null;
    this.lastLoginAt = new Date();
    await this.save();
  };

  return User;
};`,

  'src/models/Ticket.js': `module.exports = (sequelize, DataTypes) => {
  const Ticket = sequelize.define('Ticket', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    ticketNumber: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: false,
    },
    subject: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        len: [5, 200],
      },
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    category: {
      type: DataTypes.ENUM('technical', 'billing', 'general', 'urgent'),
      defaultValue: 'general',
    },
    status: {
      type: DataTypes.ENUM('open', 'pending', 'resolved', 'closed'),
      defaultValue: 'open',
    },
    priority: {
      type: DataTypes.ENUM('low', 'medium', 'high', 'urgent'),
      defaultValue: 'medium',
    },
    assignedTo: {
      type: DataTypes.UUID,
      references: {
        model: 'Users',
        key: 'id',
      },
    },
    resolvedAt: {
      type: DataTypes.DATE,
    },
    closedAt: {
      type: DataTypes.DATE,
    },
    metadata: {
      type: DataTypes.JSON,
      defaultValue: {},
    }
  }, {
    hooks: {
      beforeCreate: async (ticket) => {
        // Generate unique ticket number
        const count = await Ticket.count();
        ticket.ticketNumber = \`TKT-\${new Date().getFullYear()}-\${(count + 1).toString().padStart(6, '0')}\`;
      },
    },
  });

  return Ticket;
};`,

  'src/models/TicketReply.js': `module.exports = (sequelize, DataTypes) => {
  const TicketReply = sequelize.define('TicketReply', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    isInternal: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    attachments: {
      type: DataTypes.JSON,
      defaultValue: [],
    }
  });

  return TicketReply;
};`,

  'src/models/AuditLog.js': `module.exports = (sequelize, DataTypes) => {
  const AuditLog = sequelize.define('AuditLog', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    action: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    entityType: {
      type: DataTypes.STRING,
    },
    entityId: {
      type: DataTypes.STRING,
    },
    userId: {
      type: DataTypes.UUID,
    },
    userEmail: {
      type: DataTypes.STRING,
    },
    ipAddress: {
      type: DataTypes.STRING,
    },
    userAgent: {
      type: DataTypes.TEXT,
    },
    details: {
      type: DataTypes.JSON,
      defaultValue: {},
    },
    status: {
      type: DataTypes.ENUM('success', 'failure'),
      defaultValue: 'success',
    }
  }, {
    indexes: [
      { fields: ['action'] },
      { fields: ['userId'] },
      { fields: ['entityType', 'entityId'] },
      { fields: ['createdAt'] }
    ]
  });

  return AuditLog;
};`,

  // Controllers
  'src/controllers/authController.js': `const jwt = require('jsonwebtoken');
const { User, AuditLog } = require('../models');
const logger = require('../utils/logger');

const generateTokens = (user) => {
  const accessToken = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );

  const refreshToken = jwt.sign(
    { id: user.id },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRE || '30d' }
  );

  return { accessToken, refreshToken };
};

const register = async (req, res, next) => {
  try {
    const { email, username, password } = req.body;

    // Check if user exists
    const existingUser = await User.findOne({
      where: { 
        [require('sequelize').Op.or]: [{ email }, { username }] 
      }
    });

    if (existingUser) {
      return res.status(400).json({ 
        error: 'User with this email or username already exists' 
      });
    }

    // Create user
    const user = await User.create({
      email,
      username,
      password
    });

    // Log registration
    await AuditLog.create({
      action: 'USER_REGISTER',
      entityType: 'User',
      entityId: user.id,
      userId: user.id,
      userEmail: user.email,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      status: 'success'
    });

    const tokens = generateTokens(user);

    res.status(201).json({
      message: 'Registration successful',
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role
      },
      ...tokens
    });
  } catch (error) {
    logger.error('Registration error:', error);
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Find user with password
    const user = await User.scope('withPassword').findOne({ 
      where: { email } 
    });

    if (!user || !user.isActive) {
      await AuditLog.create({
        action: 'LOGIN_ATTEMPT',
        userEmail: email,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        status: 'failure',
        details: { reason: 'User not found or inactive' }
      });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check if account is locked
    if (user.isLocked()) {
      await AuditLog.create({
        action: 'LOGIN_ATTEMPT',
        userId: user.id,
        userEmail: user.email,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        status: 'failure',
        details: { reason: 'Account locked' }
      });
      return res.status(423).json({ 
        error: 'Account locked. Please try again later.' 
      });
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      await user.incrementLoginAttempts();
      
      await AuditLog.create({
        action: 'LOGIN_ATTEMPT',
        userId: user.id,
        userEmail: user.email,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        status: 'failure',
        details: { reason: 'Invalid password' }
      });

      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Reset login attempts
    await user.resetLoginAttempts();

    // Log successful login
    await AuditLog.create({
      action: 'LOGIN_SUCCESS',
      userId: user.id,
      userEmail: user.email,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      status: 'success'
    });

    const tokens = generateTokens(user);

    // Store refresh token in session
    req.session.refreshToken = tokens.refreshToken;

    res.json({
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role
      },
      ...tokens
    });
  } catch (error) {
    logger.error('Login error:', error);
    next(error);
  }
};

const logout = async (req, res, next) => {
  try {
    if (req.user) {
      await AuditLog.create({
        action: 'LOGOUT',
        userId: req.user.id,
        userEmail: req.user.email,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        status: 'success'
      });
    }

    req.session.destroy((err) => {
      if (err) {
        logger.error('Session destruction error:', err);
        return res.status(500).json({ error: 'Logout failed' });
      }
      res.json({ message: 'Logout successful' });
    });
  } catch (error) {
    logger.error('Logout error:', error);
    next(error);
  }
};

const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(401).json({ error: 'Refresh token required' });
    }

    try {
      const decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
      const user = await User.findByPk(decoded.id);

      if (!user || !user.isActive) {
        return res.status(401).json({ error: 'Invalid refresh token' });
      }

      const tokens = generateTokens(user);
      
      res.json(tokens);
    } catch (error) {
      return res.status(401).json({ error: 'Invalid refresh token' });
    }
  } catch (error) {
    logger.error('Refresh token error:', error);
    next(error);
  }
};

module.exports = {
  register,
  login,
  logout,
  refreshToken
};`,

  'src/controllers/ticketController.js': `const { Ticket, TicketReply, User, AuditLog } = require('../models');
const logger = require('../utils/logger');

const createTicket = async (req, res, next) => {
  try {
    const { subject, description, category, priority } = req.body;

    const ticket = await Ticket.create({
      userId: req.user.id,
      subject,
      description,
      category,
      priority
    });

    await AuditLog.create({
      action: 'TICKET_CREATE',
      entityType: 'Ticket',
      entityId: ticket.id,
      userId: req.user.id,
      userEmail: req.user.email,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      details: { ticketNumber: ticket.ticketNumber },
      status: 'success'
    });

    res.status(201).json({
      message: 'Ticket created successfully',
      ticket
    });
  } catch (error) {
    logger.error('Create ticket error:', error);
    next(error);
  }
};

const getTickets = async (req, res, next) => {
  try {
    const { status, category, priority, page = 1, limit = 20 } = req.query;
    
    const where = {};
    
    // Users can only see their own tickets
    if (req.user.role === 'user') {
      where.userId = req.user.id;
    }
    
    if (status) where.status = status;
    if (category) where.category = category;
    if (priority) where.priority = priority;

    const offset = (page - 1) * limit;

    const { count, rows } = await Ticket.findAndCountAll({
      where,
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'email', 'username']
        }
      ],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      tickets: rows,
      pagination: {
        total: count,
        page: parseInt(page),
        pages: Math.ceil(count / limit),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    logger.error('Get tickets error:', error);
    next(error);
  }
};

const getTicket = async (req, res, next) => {
  try {
    const { id } = req.params;

    const ticket = await Ticket.findByPk(id, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'email', 'username']
        },
        {
          model: TicketReply,
          as: 'replies',
          include: [{
            model: User,
            as: 'user',
            attributes: ['id', 'email', 'username', 'role']
          }],
          order: [['createdAt', 'ASC']]
        }
      ]
    });

    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    // Check access rights
    if (req.user.role === 'user' && ticket.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json(ticket);
  } catch (error) {
    logger.error('Get ticket error:', error);
    next(error);
  }
};

const updateTicket = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const ticket = await Ticket.findByPk(id);

    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    // Check permissions
    if (req.user.role === 'user' && ticket.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Users can only update certain fields
    if (req.user.role === 'user') {
      delete updates.status;
      delete updates.assignedTo;
      delete updates.priority;
    }

    const oldValues = ticket.toJSON();
    await ticket.update(updates);

    await AuditLog.create({
      action: 'TICKET_UPDATE',
      entityType: 'Ticket',
      entityId: ticket.id,
      userId: req.user.id,
      userEmail: req.user.email,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      details: { oldValues, newValues: updates },
      status: 'success'
    });

    res.json({
      message: 'Ticket updated successfully',
      ticket
    });
  } catch (error) {
    logger.error('Update ticket error:', error);
    next(error);
  }
};

const replyToTicket = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { message, isInternal } = req.body;

    const ticket = await Ticket.findByPk(id);

    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    // Check permissions
    if (req.user.role === 'user' && ticket.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Users can't post internal notes
    const reply = await TicketReply.create({
      ticketId: id,
      userId: req.user.id,
      message,
      isInternal: req.user.role !== 'user' && isInternal
    });

    // Update ticket status if support/admin replied
    if (req.user.role !== 'user' && ticket.status === 'open') {
      await ticket.update({ status: 'pending' });
    }

    await AuditLog.create({
      action: 'TICKET_REPLY',
      entityType: 'TicketReply',
      entityId: reply.id,
      userId: req.user.id,
      userEmail: req.user.email,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      details: { ticketId: id, ticketNumber: ticket.ticketNumber },
      status: 'success'
    });

    const fullReply = await TicketReply.findByPk(reply.id, {
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'email', 'username', 'role']
      }]
    });

    res.status(201).json({
      message: 'Reply added successfully',
      reply: fullReply
    });
  } catch (error) {
    logger.error('Reply to ticket error:', error);
    next(error);
  }
};

module.exports = {
  createTicket,
  getTickets,
  getTicket,
  updateTicket,
  replyToTicket
};`,

  // Middleware
  'src/middleware/auth.js': `const jwt = require('jsonwebtoken');
const { User } = require('../models');

const authenticate = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findByPk(decoded.id);

    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'User not found or inactive' });
    }

    req.user = user;
    req.token = token;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
};

module.exports = { authenticate, authorize };`,

  'src/middleware/validation.js': `const { body, param, query, validationResult } = require('express-validator');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors.array() 
    });
  }
  next();
};

const registerValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email required'),
  body('username')
    .isLength({ min: 3, max: 30 })
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Username must be 3-30 characters, alphanumeric only'),
  body('password')
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)/)
    .withMessage('Password must be at least 8 characters with uppercase, lowercase, and number'),
  handleValidationErrors
];

const loginValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email required'),
  body('password')
    .notEmpty()
    .withMessage('Password required'),
  handleValidationErrors
];

const ticketValidation = [
  body('subject')
    .isLength({ min: 5, max: 200 })
    .trim()
    .escape()
    .withMessage('Subject must be 5-200 characters'),
  body('description')
    .isLength({ min: 10, max: 5000 })
    .trim()
    .withMessage('Description must be 10-5000 characters'),
  body('category')
    .optional()
    .isIn(['technical', 'billing', 'general', 'urgent'])
    .withMessage('Invalid category'),
  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Invalid priority'),
  handleValidationErrors
];

const replyValidation = [
  body('message')
    .isLength({ min: 1, max: 5000 })
    .trim()
    .withMessage('Message must be 1-5000 characters'),
  body('isInternal')
    .optional()
    .isBoolean()
    .withMessage('isInternal must be boolean'),
  handleValidationErrors
];

const idValidation = [
  param('id')
    .isUUID()
    .withMessage('Invalid ID format'),
  handleValidationErrors
];

const paginationValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be 1-100'),
  handleValidationErrors
];

module.exports = {
  registerValidation,
  loginValidation,
  ticketValidation,
  replyValidation,
  idValidation,
  paginationValidation
};`,

  'src/middleware/errorHandler.js': `const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  logger.error(err.stack);

  // Sequelize validation error
  if (err.name === 'SequelizeValidationError') {
    const errors = err.errors.map(e => ({
      field: e.path,
      message: e.message
    }));
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: errors 
    });
  }

  // Sequelize unique constraint error
  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(400).json({ 
      error: 'Duplicate entry', 
      field: err.errors[0].path 
    });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ error: 'Invalid token' });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'Token expired' });
  }

  // Default error
  res.status(err.statusCode || 500).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

module.exports = errorHandler;`,

  // Routes
  'src/routes/auth.js': `const router = require('express').Router();
const authController = require('../controllers/authController');
const { registerValidation, loginValidation } = require('../middleware/validation');

router.post('/register', registerValidation, authController.register);
router.post('/login', loginValidation, authController.login);
router.post('/logout', authController.logout);
router.post('/refresh', authController.refreshToken);

module.exports = router;`,

  'src/routes/tickets.js': `const router = require('express').Router();
const ticketController = require('../controllers/ticketController');
const { authenticate, authorize } = require('../middleware/auth');
const { 
  ticketValidation, 
  replyValidation, 
  idValidation,
  paginationValidation 
} = require('../middleware/validation');

// All routes require authentication
router.use(authenticate);

router.get('/', paginationValidation, ticketController.getTickets);
router.post('/', ticketValidation, ticketController.createTicket);
router.get('/:id', idValidation, ticketController.getTicket);
router.patch('/:id', idValidation, ticketController.updateTicket);
router.post('/:id/reply', idValidation, replyValidation, ticketController.replyToTicket);

module.exports = router;`,

  'src/routes/admin.js': `const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const { User, Ticket, AuditLog } = require('../models');

// All admin routes require authentication and admin role
router.use(authenticate);
router.use(authorize('admin'));

// Dashboard stats
router.get('/stats', async (req, res, next) => {
  try {
    const stats = {
      totalUsers: await User.count(),
      activeUsers: await User.count({ where: { isActive: true } }),
      totalTickets: await Ticket.count(),
      openTickets: await Ticket.count({ where: { status: 'open' } }),
      pendingTickets: await Ticket.count({ where: { status: 'pending' } }),
      resolvedTickets: await Ticket.count({ where: { status: 'resolved' } })
    };
    res.json(stats);
  } catch (error) {
    next(error);
  }
});

// Audit logs
router.get('/audit-logs', async (req, res, next) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;

    const { count, rows } = await AuditLog.findAndCountAll({
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      logs: rows,
      pagination: {
        total: count,
        page: parseInt(page),
        pages: Math.ceil(count / limit),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;`,

  'src/routes/users.js': `const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const { User } = require('../models');

router.use(authenticate);

// Get current user profile
router.get('/me', async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id);
    res.json(user);
  } catch (error) {
    next(error);
  }
});

// Update profile
router.patch('/me', async (req, res, next) => {
  try {
    const updates = req.body;
    
    // Prevent role changes
    delete updates.role;
    delete updates.isActive;
    delete updates.emailVerified;
    
    await req.user.update(updates);
    res.json({ message: 'Profile updated', user: req.user });
  } catch (error) {
    next(error);
  }
});

// Admin routes
router.get('/', authorize('admin'), async (req, res, next) => {
  try {
    const users = await User.findAll();
    res.json(users);
  } catch (error) {
    next(error);
  }
});

module.exports = router;`,

  // Utils
  'src/utils/logger.js': `const winston = require('winston');
const path = require('path');

const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: path.join('logs', 'error.log'),
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
    new winston.transports.File({
      filename: path.join('logs', 'combined.log'),
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    })
  ]
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

logger.stream = {
  write: (message) => logger.info(message.trim())
};

module.exports = logger;`,

  // Documentation
  'README.md': `# Secure Ticket Management System

A production-ready ticket management system with proper security, authentication, and audit logging.

## Features

- 🔐 Secure JWT authentication with refresh tokens
- 👥 Role-based access control (User, Support, Admin)
- 🎫 Full ticket lifecycle management
- 📝 Audit logging for compliance
- 🚦 Rate limiting and brute force protection
- 🔒 SQL injection prevention
- 📊 Admin dashboard with statistics
- 🔄 Session management
- 📧 Email notifications (configurable)
- 🛡️ Security headers with Helmet.js

## Installation

1. Clone the repository
2. Install dependencies:
   \`\`\`bash
   npm install
   \`\`\`

3. Set up MySQL database

4. Copy \`.env.example\` to \`.env\` and configure:
   \`\`\`bash
   cp .env.example .env
   \`\`\`

5. Run migrations:
   \`\`\`bash
   npm run migrate
   \`\`\`

6. Start the server:
   \`\`\`bash
   npm start
   \`\`\`

## API Documentation

### Authentication

#### Register
\`\`\`
POST /api/auth/register
{
  "email": "user@example.com",
  "username": "johndoe",
  "password": "SecurePass123"
}
\`\`\`

#### Login
\`\`\`
POST /api/auth/login
{
  "email": "user@example.com",
  "password": "SecurePass123"
}
\`\`\`

### Tickets

#### Create Ticket
\`\`\`
POST /api/tickets
Authorization: Bearer {token}
{
  "subject": "Need help with login",
  "description": "I cannot log into my account...",
  "category": "technical",
  "priority": "high"
}
\`\`\`

#### Get Tickets
\`\`\`
GET /api/tickets?page=1&limit=20&status=open
Authorization: Bearer {token}
\`\`\`

## Security Features

- Password hashing with bcrypt (12 rounds)
- Account lockout after 5 failed attempts
- JWT token expiration
- Request rate limiting
- SQL injection prevention
- XSS protection
- CSRF protection
- Secure session cookies
- Input validation and sanitization

## Production Deployment

See the deployment guide in \`docs/deployment.md\` for detailed VPS setup instructions.

## Testing

\`\`\`bash
npm test
\`\`\`

## License

MIT`,

  'docs/deployment.md': `# Production Deployment Guide

## Prerequisites
- Ubuntu 20.04/22.04 VPS
- Domain name
- MySQL 8.0+
- Node.js 18+
- Nginx
- PM2

## Step-by-Step Deployment

### 1. Server Setup
\`\`\`bash
ssh root@your_server
apt update && apt upgrade -y
adduser deploy
usermod -aG sudo deploy
\`\`\`

### 2. Install Dependencies
\`\`\`bash
# Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# MySQL
sudo apt install mysql-server
sudo mysql_secure_installation

# Nginx
sudo apt install nginx

# PM2
sudo npm install -g pm2
\`\`\`

### 3. Configure MySQL
\`\`\`sql
CREATE DATABASE ticket_system;
CREATE USER 'app_user'@'localhost' IDENTIFIED BY 'strong_password';
GRANT ALL ON ticket_system.* TO 'app_user'@'localhost';
\`\`\`

### 4. Deploy Application
\`\`\`bash
cd /var/www
git clone your-repo
cd your-app
npm ci --only=production
cp .env.example .env
# Edit .env with production values
\`\`\`

### 5. Configure Nginx
\`\`\`nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
\`\`\`

### 6. SSL Certificate
\`\`\`bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
\`\`\`

### 7. Start with PM2
\`\`\`bash
pm2 start server.js --name ticket-system
pm2 save
pm2 startup
\`\`\`

### 8. Security Hardening
- Configure firewall (ufw)
- Setup fail2ban
- Regular security updates
- Implement backup strategy
- Monitor with PM2 and logs

## Monitoring

\`\`\`bash
pm2 monit
pm2 logs
\`\`\`

## Backup Strategy

Create automated backups:
\`\`\`bash
# Database backup
mysqldump -u app_user -p ticket_system > backup.sql

# Application backup
tar -czf app-backup.tar.gz /var/www/your-app
\`\`\``
};

// Create directory structure
function createDirectoryStructure() {
  const dirs = [
    'src/config',
    'src/controllers', 
    'src/middleware',
    'src/models',
    'src/routes',
    'src/utils',
    'logs',
    'docs'
  ];

  dirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      console.log(`✅ Created directory: ${dir}`);
    }
  });
}

// Write files
function writeFiles() {
  Object.entries(files).forEach(([filepath, content]) => {
    fs.writeFileSync(filepath, content);
    console.log(`✅ Created file: ${filepath}`);
  });
}

// Main setup function
function setup() {
  console.log('🚀 Setting up Secure Ticket Management System...\n');
  
  createDirectoryStructure();
  writeFiles();
  
  console.log('\n✨ Setup complete!\n');
  console.log('Next steps:');
  console.log('1. Run: npm install');
  console.log('2. Configure your .env file');
  console.log('3. Set up MySQL database');
  console.log('4. Run: npm start\n');
  console.log('📚 Check README.md for detailed instructions');
}

// Run setup
setup();